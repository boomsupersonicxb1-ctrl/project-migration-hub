import * as maplibregl from 'maplibre-gl';
import type {
  AddLayerObject,
  CustomLayerInterface,
  CustomRenderMethodInput,
  MapMouseEvent,
} from 'maplibre-gl';
import * as THREE from 'three';
import 'maplibre-gl/dist/maplibre-gl.css';
import { createFlightTrack, disposeTrack, updateTrack, type FlightTrack } from '@/three/flightTrack';
import type { Flight } from '@/lib/flights';
import { clampZoom, focusZoom, isFlightVisible } from '@/lib/map-controls';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

export interface MapSceneOptions {
  onSelect: (id: string | null) => void;
}

/**
 * MapLibre globe-projection map with a custom Three.js layer rendering the
 * aircraft. Under globe projection MapLibre's mainMatrix projects the unit
 * sphere, placing a lat/lon point at
 *   x = sin(lon)cos(lat), y = sin(lat), z = cos(lon)cos(lat)
 * which is exactly the convention used by llToVec in lib/geo.ts — so the
 * plane meshes, trails, rings and diversion arcs can be positioned directly
 * in that space with no additional transforms.
 */
export class MapScene {
  private map: maplibregl.Map;
  private scene3 = new THREE.Scene();
  private group = new THREE.Group();
  private camera = new THREE.Camera();
  private renderer: THREE.WebGLRenderer | null = null;
  private tracks: FlightTrack[] = [];
  private clock = new THREE.Clock();
  private raf = 0;
  private disposed = false;
  private selectedId: string | null = null;
  private follow = false;
  private isolate = false;
  private flightGeneration = 0;
  private lastFollowAt = 0;
  private onSelect: (id: string | null) => void;

  constructor(container: HTMLElement, onSelect: (id: string | null) => void) {
    this.onSelect = onSelect;
    maplibregl.setWorkerUrl('/maplibre-worker.mjs');
    maplibregl.setWorkerCount(2);
    this.scene3.add(new THREE.AmbientLight(0xffffff, 1.8));
    const sunlight = new THREE.DirectionalLight(0xffffff, 2);
    sunlight.position.set(4, 2, 5);
    this.scene3.add(sunlight);

    this.map = new maplibregl.Map({
      container,
      style: STYLE_URL,
      center: [-30, 42],
      zoom: 2.2,
      maxZoom: 18,
      attributionControl: false,
      canvasContextAttributes: { antialias: true, preserveDrawingBuffer: true },
    });

    this.map.on('style.load', () => {
      this.map.setProjection({ type: 'vertical-perspective' });
      this.liftBaseMap();
      this.styleAeroways();
      this.map.addLayer(this.planeLayer());
      this.map.on('click', this.onMapClick);
    });

    this.map.on('error', (e) => {
      console.warn('MapLibre error', e);
    });

    this.map.on('load', () => {
      this.map.getCanvas().dataset['mapReady'] = 'true';
    });
    this.map.on('moveend', () => {
      this.map.getCanvas().dataset['zoom'] = String(this.map.getZoom());
      this.map.getCanvas().dataset['pitch'] = String(this.map.getPitch());
    });

    this.loop();
  }

  /**
   * The OpenFreeMap dark style is near-pure black on land and water, which
   * reads as a featureless black ball at globe zoom. Lift land, ocean and
   * buildings to slate tones so continents are visible from space while
   * keeping the night-ops feel.
   */
  private liftBaseMap(): void {
    const set = (layer: string, prop: string, value: unknown) => {
      if (this.map.getLayer(layer)) {
        // property names are validated at runtime; types are over-narrow
        (this.map.setPaintProperty as (l: string, p: string, v: unknown) => void)(layer, prop, value);
      }
    };
    // ocean
    set('water', 'fill-color', '#132635');
    set('waterway', 'line-color', '#1d3a50');
    // land
    set('background', 'background-color', '#1b2530');
    set('landcover_ice_shelf', 'fill-color', '#2a3644');
    set('landcover_glacier', 'fill-color', '#2a3644');
    set('landuse_residential', 'fill-color', '#212c38');
    set('landcover_wood', 'fill-color', '#1f3326');
    set('landuse_park', 'fill-color', '#1f3326');
    // buildings and roads: faint but visible
    set('building', 'fill-color', '#26313d');
    set('highway_minor', 'line-color', '#33414f');
    set('highway_major_casing', 'line-color', '#3d4c5c');
    set('highway_major_inner', 'line-color', '#4d5f70');
    set('railway', 'line-color', '#33414f');
    set('boundary_country_z0-4', 'line-color', '#3f4f60');
    set('boundary_country_z5-', 'line-color', '#3f4f60');
  }

  /** FlightDeck-style night-ops styling for every aeroway layer. */
  private styleAeroways(): void {
    const style = this.map.getStyle();
    const src = 'openmaptiles';
    if (!style.sources[src]) return;
    const beforeId = style.layers.find((l: { type?: string; id?: string }) => l.type === 'symbol')?.id;
    const add = (layer: AddLayerObject) => {
      try {
        this.map.addLayer(layer, beforeId);
      } catch {
        /* source-layer missing in this tile version */
      }
    };

    const aeroway = (id: string, filter: unknown, paint: Record<string, unknown>): AddLayerObject =>
      ({
        id,
        type: paint['line-color'] !== undefined ? 'line' : 'fill',
        source: src,
        'source-layer': 'aeroway',
        filter,
        paint,
      }) as unknown as AddLayerObject;

    const isClass = (c: string) => ['==', ['get', 'class'], c];

    // dark asphalt fills: aprons, runways, helipads
    add(aeroway('sq-apron-fill', isClass('apron'), { 'fill-color': '#0c1118', 'fill-opacity': 0.92 }));
    add(aeroway('sq-helipad-fill', isClass('helipad'), { 'fill-color': '#10151f', 'fill-opacity': 0.92 }));
    add(aeroway('sq-runway-fill', isClass('runway'), { 'fill-color': '#141a24', 'fill-opacity': 0.95 }));

    // white runway threshold / centerline markings (dashed overlay)
    add(
      aeroway('sq-runway-markings', isClass('runway'), {
        'line-color': '#e8f1ff',
        'line-width': ['interpolate', ['exponential', 2], ['zoom'], 12, 0.5, 18, 2],
        'line-dasharray': [2, 3],
        'line-opacity': 0.55,
      }),
    );

    // blue taxiway edge lights
    add(
      aeroway('sq-taxiway-edge', isClass('taxiway'), {
        'line-color': '#3fa9ff',
        'line-width': ['interpolate', ['exponential', 2], ['zoom'], 12, 0.6, 18, 2.4],
        'line-blur': 0.8,
        'line-opacity': 0.7,
      }),
    );

    // glowing yellow taxiway centerlines
    add(
      aeroway('sq-taxiway-centerline', isClass('taxiway'), {
        'line-color': '#ffd940',
        'line-width': ['interpolate', ['exponential', 2], ['zoom'], 12, 0.8, 18, 3],
        'line-blur': 1.4,
        'line-opacity': 0.95,
      }),
    );

    // green centerline dots
    add(
      aeroway('sq-centerline-dots', isClass('taxiway'), {
        'line-color': '#00e676',
        'line-width': ['interpolate', ['exponential', 2], ['zoom'], 14, 1.2, 18, 3.6],
        'line-dasharray': [0.05, 3],
        'line-opacity': 1,
      }),
    );

    // red hold-short stop bars (dashed red along taxiway approaches)
    add(
      aeroway('sq-holdshort', isClass('taxiway'), {
        'line-color': '#ff3b30',
        'line-width': ['interpolate', ['exponential', 2], ['zoom'], 14, 1.5, 18, 3.5],
        'line-dasharray': [0.2, 8],
        'line-opacity': 0.6,
      }),
    );
  }

  /** Custom layer rendering the Three.js aircraft into the map's GL context. */
  private planeLayer(): CustomLayerInterface {
    return {
      id: 'sq-3d-planes',
      type: 'custom',
      renderingMode: '3d',
      onAdd: (_map, gl) => {
        this.renderer = new THREE.WebGLRenderer({
          canvas: gl.canvas as HTMLCanvasElement,
          context: gl as unknown as WebGLRenderingContext,
          antialias: true,
          alpha: true,
        });
        this.renderer.autoClear = false;
        this.scene3.add(this.group);
      },
      render: (_gl: WebGL2RenderingContext, args: CustomRenderMethodInput) => {
        if (!this.renderer) return;
        const m = new THREE.Matrix4().fromArray(args.defaultProjectionData.mainMatrix);
        this.camera.projectionMatrix.copy(m);
        this.camera.projectionMatrixInverse.copy(m).invert();
        this.renderer.resetState();
        this.renderer.render(this.scene3, this.camera);
      },
    };
  }

  private onMapClick = (e: MapMouseEvent): void => {
    let best: { id: string; d: number } | null = null;
    for (const t of this.tracks) {
      const p = this.map.project({ lng: t.flight.lon, lat: t.flight.lat });
      const d = Math.hypot(p.x - e.point.x, p.y - e.point.y);
      if (d < 40 && (!best || d < best.d)) best = { id: t.flight.id, d };
    }
    this.onSelect(best ? best.id : null);
  };

  private loop = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.clock.elapsedTime;

    for (const track of this.tracks) {
      updateTrack(track, dt, t, this.map.getZoom());
      this.applyVisibility(track);
    }

    // follow mode: keep the selected plane centred
    if (this.follow && this.selectedId && !this.map.isMoving() && t - this.lastFollowAt > 1.5) {
      const track = this.tracks.find((x) => x.flight.id === this.selectedId);
      if (track) {
        this.lastFollowAt = t;
        this.map.panTo({ lng: track.lon, lat: track.lat }, { duration: 1400 });
      }
    }

    this.map.triggerRepaint();
    this.map.getCanvas().dataset['visibleAircraft'] = String(this.tracks.filter((track) => track.mesh.visible).length);
    this.map.getCanvas().dataset['selectedLatitude'] = String(this.tracks.find((track) => track.flight.id === this.selectedId)?.lat ?? '');
  };

  async setFlights(flights: Flight[]): Promise<void> {
    const generation = ++this.flightGeneration;
    for (const t of this.tracks) disposeTrack(t, this.group);
    this.tracks = [];
    for (const f of flights) {
      const track = await createFlightTrack(f, this.group);
      if (this.disposed || generation !== this.flightGeneration) {
        disposeTrack(track, this.group);
        return;
      }
      this.tracks.push(track);
      this.applyVisibility(track);
    }
  }

  setFocus(id: string | null): void {
    this.selectedId = id;
    this.setIsolate(this.isolate);
    if (!id) {
      this.map.flyTo({ center: [-30, 42], zoom: 2.2, pitch: 0, duration: 1000 });
      return;
    }
    const track = this.tracks.find((x) => x.flight.id === id);
    if (track) {
      this.map.flyTo({
        center: { lng: track.lon, lat: track.lat },
        zoom: focusZoom(track.flight.alt),
        pitch: 60,
        duration: 1600,
      });
    }
  }

  setFollow(on: boolean): void {
    this.follow = on;
    this.lastFollowAt = 0;
  }

  setIsolate(on: boolean): void {
    this.isolate = on;
    for (const t of this.tracks) {
      this.applyVisibility(t);
    }
  }

  private applyVisibility(t: FlightTrack): void {
    const visible = isFlightVisible(t.flight.id, this.selectedId, this.isolate);
    t.mesh.visible = visible;
    t.glow.visible = visible;
    t.ring.visible = visible;
    t.trail.visible = visible;
    t.arc.visible = t.arc.visible && visible;
  }

  setView3d(on: boolean): void {
    this.map.easeTo({ pitch: on ? 60 : 0, duration: 800 });
  }

  replay(): void {
    for (const t of this.tracks) {
      t.lat = t.lat0;
      t.lon = t.lon0;
      t.heading = t.flight.heading;
    }
    const canvas = this.map.getCanvas();
    canvas.dataset['replays'] = String(Number(canvas.dataset['replays'] ?? 0) + 1);
  }

  zoomBy(delta: number): void {
    this.map.easeTo({ zoom: clampZoom(this.map.getZoom() + delta), duration: 300 });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    ++this.flightGeneration;
    for (const track of this.tracks) disposeTrack(track, this.group);
    this.tracks = [];
    this.renderer?.dispose();
    this.map.remove();
  }
}
