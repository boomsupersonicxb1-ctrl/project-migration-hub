import * as maplibregl from 'maplibre-gl';
import type {
  CustomLayerInterface,
  CustomRenderMethodInput,
  MapMouseEvent,
} from 'maplibre-gl';
import * as THREE from 'three';
import 'maplibre-gl/dist/maplibre-gl.css';
import { createFlightTrack, disposeTrack, updateTrack, type FlightTrack } from '@/three/flightTrack';
import type { Flight } from '@/lib/flights';
import { clampZoom, focusZoom, isFlightVisible, flightPadding } from '@/lib/map-controls';
import { sphereToMercator } from './mapProjection';
import { styleAirports, updateAirportTargets, pulseAirportTargets } from './airportStyle';
import { ArffConvoy } from './arff';
import { arffTaxiwayRoute, canDispatchArff } from '@/lib/arff';
import aeroways from '@/data/airport-aeroways.json';
import type { FeatureCollection, LineString } from 'geojson';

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
  private convoys = new Map<string, ArffConvoy>();
  private motionPaused = false;
  private onSelect: (id: string | null) => void;

  constructor(container: HTMLElement, onSelect: (id: string | null) => void) {
    this.onSelect = onSelect;
    this.motionPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    maplibregl.setWorkerUrl('/maplibre-worker.mjs');
    maplibregl.setWorkerCount(2);
    this.scene3.add(new THREE.AmbientLight(0xffffff, 1.8));
    const sunlight = new THREE.DirectionalLight(0xffffff, 2);
    sunlight.position.set(4, 2, 5);
    const fill = new THREE.DirectionalLight(0xd9f2ff, 2.5);
    fill.position.set(-4, 3, -5);
    this.scene3.add(fill);
    this.scene3.add(sunlight);

    this.map = new maplibregl.Map({
      container,
      style: STYLE_URL,
      center: [-30, 42],
      zoom: 2.2,
      maxZoom: 18,
      pitch: 55,
      attributionControl: { compact: true },
      canvasContextAttributes: { antialias: true, preserveDrawingBuffer: true },
    });

    this.map.on('style.load', () => {
      this.map.setProjection({ type: 'globe' });
      this.liftBaseMap();
      styleAirports(this.map);
      updateAirportTargets(this.map, this.tracks.map((t) => t.flight));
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

    this.map.on('dragstart', () => { this.follow = false; });
    this.map.getCanvas().dataset['projection'] = 'globe';
    this.map.getCanvas().dataset['autoRotate'] = 'false';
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
        // Render each aircraft around its own GPS origin. MapLibre's globe switches
        // seamlessly to Mercator at airport zoom; blend the same projection matrices.
        const data = args.defaultProjectionData;
        const globe = new THREE.Matrix4().fromArray(data.mainMatrix);
        const flat = new THREE.Matrix4().fromArray(data.fallbackMatrix);
        const transition = data.projectionTransition;
        const visibility = this.tracks.map((track) => [track.mesh.visible, track.glow.visible, track.ring.visible, track.trail.visible, track.arc.visible]);
        for (const convoy of this.convoys.values()) convoy.group.visible = false;
        for (const track of this.tracks) {
          track.mesh.visible = track.glow.visible = track.ring.visible = track.trail.visible = track.arc.visible = false;
        }
        for (let index = 0; index < this.tracks.length; index++) {
          const track = this.tracks[index];
          const visible = visibility[index];
          if (!track || !visible?.[0]) continue;
          const anchor = track.mesh.position.clone();
          const origin = new THREE.Matrix4().makeTranslation(anchor.x, anchor.y, anchor.z);
          const sphericalMatrix = globe.clone().multiply(origin);
          const flatMatrix = flat.clone().multiply(sphereToMercator(track.lat, track.lon)).multiply(origin);
          const blended = new THREE.Matrix4();
          for (let i = 0; i < 16; i++) blended.elements[i] = (sphericalMatrix.elements[i] ?? 0) * transition + (flatMatrix.elements[i] ?? 0) * (1 - transition);
          this.camera.projectionMatrix.copy(blended);
          this.camera.projectionMatrixInverse.copy(blended).invert();
          this.group.position.copy(anchor).negate();
          track.mesh.visible = visible[0] ?? false;
          track.glow.visible = visible[1] ?? false;
          track.ring.visible = visible[2] ?? false;
          track.trail.visible = (visible[3] ?? false) && transition > 0.99;
          track.arc.visible = (visible[4] ?? false) && transition > 0.99;
          const convoy = this.convoys.get(track.flight.id);
          if (convoy) convoy.group.visible = true;
          this.renderer.resetState();
          this.renderer.render(this.scene3, this.camera);
          if (convoy) convoy.group.visible = false;
          const projected = new THREE.Vector3().applyMatrix4(blended);
          if (track.flight.id === this.selectedId) {
            const canvas = this.map.getCanvas();
            canvas.dataset['aircraftX'] = String((projected.x + 1) / 2 * canvas.clientWidth);
            canvas.dataset['aircraftY'] = String((1 - projected.y) / 2 * canvas.clientHeight);
            canvas.dataset['aircraftScale'] = String(track.mesh.scale.x);
            canvas.dataset['aircraftModel'] = String(track.mesh.userData['modelPath']);
            canvas.dataset['arffTrucks'] = String(convoy ? 3 : 0);
            canvas.dataset['arffProgress'] = convoy?.arrived ? 'arrived' : 'driving';
          }
          track.mesh.visible = track.glow.visible = track.ring.visible = track.trail.visible = track.arc.visible = false;
        }
        this.group.position.set(0, 0, 0);
        this.tracks.forEach((track, index) => {
          const visible = visibility[index];
          if (!visible) return;
          track.mesh.visible = visible[0] ?? false;
          track.glow.visible = visible[1] ?? false;
          track.ring.visible = visible[2] ?? false;
          track.trail.visible = visible[3] ?? false;
          track.arc.visible = visible[4] ?? false;
        });
        this.map.getCanvas().dataset['projectionTransition'] = String(transition);

      },
    };
  }

  private onMapClick = (e: MapMouseEvent): void => {
    let best: { id: string; d: number } | null = null;
    for (const t of this.tracks) {
      if (!t.mesh.visible) continue;
      const p = this.map.project({ lng: t.lon, lat: t.lat });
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
      updateTrack(track, this.motionPaused ? 0 : dt, t, this.map.getZoom());
      this.applyVisibility(track);
    }

    for (const convoy of this.convoys.values()) { convoy.paused = this.motionPaused; convoy.update(dt, t, this.map.getZoom()); }
    if (this.map.isStyleLoaded()) pulseAirportTargets(this.map, t, !this.motionPaused);

    // follow mode: keep the selected plane centred
    if (this.follow && this.selectedId && !this.map.isMoving() && t - this.lastFollowAt > 1.5) {
      const track = this.tracks.find((x) => x.flight.id === this.selectedId);
      if (track) {
        this.lastFollowAt = t;
        this.map.easeTo({ center: [track.lon, track.lat], padding: this.focusPadding(), duration: 1400 });
      }
    }

    this.map.triggerRepaint();
    this.map.getCanvas().dataset['visibleAircraft'] = String(this.tracks.filter((track) => track.mesh.visible).length);
    this.map.getCanvas().dataset['selectedLatitude'] = String(this.tracks.find((track) => track.flight.id === this.selectedId)?.lat ?? '');
  };

  async setFlights(flights: Flight[]): Promise<void> {
    const generation = ++this.flightGeneration;
    if (this.map.getSource('sq-active-airports')) updateAirportTargets(this.map, flights);
    for (const t of this.tracks) disposeTrack(t, this.group);
    for (const [id, convoy] of this.convoys) { if (!flights.some((f) => f.id === id && canDispatchArff(f))) { convoy.dispose(); this.convoys.delete(id); } }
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
    if (this.selectedId) this.setFocus(this.selectedId);
  }

  dispatchArff(): string {
    const track = this.tracks.find((t) => t.flight.id === this.selectedId);
    if (!track || !canDispatchArff(track.flight)) return 'Available only for ground incidents';
    if (this.convoys.has(track.flight.id)) return '3 ARFF trucks dispatched · simulation';
    const route = arffTaxiwayRoute(aeroways as FeatureCollection<LineString>, [track.lon, track.lat]);
    if (route.length < 2) return 'No connected taxiway route near this aircraft';
    const convoy = new ArffConvoy(route);
    this.convoys.set(track.flight.id, convoy);
    this.group.add(convoy.group);
    this.map.easeTo({ center: [track.lon, track.lat], zoom: 16, padding: this.focusPadding(), duration: 800 });
    return '3 ARFF trucks dispatched · simulation';
  }

  setMotionPaused(paused: boolean): void { this.motionPaused = paused; }

  setFocus(id: string | null): void {
    this.selectedId = id;
    this.setIsolate(this.isolate);
    if (!id) {
      this.map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
      return;
    }
    const track = this.tracks.find((x) => x.flight.id === id);
    if (track) {
      this.map.flyTo({
        center: { lng: track.lon, lat: track.lat },
        zoom: focusZoom(track.flight.alt),
        pitch: 55,
        padding: this.focusPadding(),
        duration: 1600,
      });
    }
  }

  private focusPadding() {
    const canvas = this.map.getCanvas();
    const card = document.querySelector('.flight-hud')?.getBoundingClientRect();
    return flightPadding(canvas.clientHeight, card?.height ?? 0);
  }

  refreshFraming(): void {
    if (!this.selectedId || this.disposed) return;
    this.map.setPadding(this.focusPadding());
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
    this.map.easeTo({ pitch: on ? 55 : 0, padding: this.focusPadding(), duration: 800 });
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
    this.convoys.forEach((convoy) => convoy.dispose());
    this.convoys.clear();
    this.renderer?.dispose();
    this.map.remove();
  }
}
