import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as airportStyleMod from '@/three/airportStyle';
import { liveryFor } from '@/data/liveries';
import type { Flight } from '@/lib/flights';
export type MapTheme = 'dark' | 'basic' | 'satellite';
export interface MapOverlays {
thunderstorms: boolean;
heavyRain: boolean;
snow: boolean;
tfrs: boolean;
noFlyZones: boolean;
}
interface Entry {
f: Flight;
g: THREE.Group;
pos: THREE.Vector3;
target: THREE.Vector3;
}
function computeNightTerminator(): GeoJSON.Feature {
const now = new Date();
const startOfYear = Date.UTC(now.getUTCFullYear(), 0, 1);
const dayOfYear = (now.getTime() - startOfYear) / 86400_000;
const decRad = (23.44 * Math.PI / 180) * Math.sin(((2 * Math.PI) / 365.25) * (dayOfYear - 81));
const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
const sunLon = (12 - utcHours) * 15;
const nightPoleLat = decRad >= 0 ? -89.9 : 89.9;
const ring: Array<[number, number]> = [];
for (let lon = -180; lon <= 180; lon += 4) {
const ha = ((lon - sunLon) * Math.PI) / 180;
const latRad = Math.atan(-Math.cos(ha) / Math.tan(decRad || 0.001));
ring.push([lon, Math.max(-85, Math.min(85, (latRad * 180) / Math.PI))]);
}
ring.push([180, nightPoleLat], [-180, nightPoleLat], ring[0]!);
return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}
function buildStyle(theme: MapTheme): string | maplibregl.StyleSpecification {
if (theme === 'satellite') {
return {
version: 8,
sources: {
sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 17 },
},
layers: [{ id: 'sat-layer', type: 'raster', source: 'sat' }],
};
}
if (theme === 'basic') {
return 'https://tiles.openfreemap.org/styles/liberty';
}
return {
version: 8,
sources: {
base: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 12 },
labels: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 12 },
openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
},
layers: [
{ id: 'dark-base', type: 'raster', source: 'base' },
{ id: 'dark-labels', type: 'raster', source: 'labels' },
{ id: 'aeroway-runway', type: 'line', source: 'openmaptiles', 'source-layer': 'aeroway', filter: ['==', 'class', 'runway'], paint: { 'line-color': '#38bdf8', 'line-width': 3 } },
{ id: 'aeroway-taxiway', type: 'line', source: 'openmaptiles', 'source-layer': 'aeroway', filter: ['==', 'class', 'taxiway'], paint: { 'line-color': '#fbbf24', 'line-width': 1.2 } },
],
};
}
function glbFor(callsign: string, shape: string): string {
const cs = callsign.toUpperCase();
if (cs.startsWith('UAL') && shape === 'heavy') return '/ual_7772.glb';
if (cs.startsWith('UAL')) return '/ual_a321nx.glb';
if (shape === 'heavy') return '/ual_7876.glb';
return '/wht_a322.glb';
}
function makeWhite2dSvg(shape: string): string {
const paths: Record<string, string> = {
heavy: 'M12 2L14 9L22 14V16L14 13.5V19L17 21V22.5L12 21L7 22.5V21L10 19V13.5L2 16V14L10 9L12 2Z',
jet: 'M12 2L13.6 9.5L21 14V15.8L13.6 13.5V19L16.5 21V22.2L12 21L7.5 22.2V21L10.4 19V13.5L3 15.8V14L10.4 9.5L12 2Z',
regional: 'M12 3L13.3 10L19.5 14V15.5L13.3 13.8V19L15.5 20.8V22L12 21L8.5 22V20.8L10.7 19V13.8L4.5 15.5V14L10.7 10L12 3Z',
heli: 'M12 6C13.7 6 15 7.5 15 10V14L13 16V20H15V21.5H9V20H11V16L9 14V10C9 7.5 10.3 6 12 6ZM4 10H20V11.5H4V10Z',
prop: 'M12 3L13.2 9.5L20 12V13.5L13.2 12.2V19L16 20.8V22L12 21L8 22V20.8L10.8 19V12.2L4 13.5V12L10.8 9.5L12 3Z',
};
const d = paths[shape] || paths['jet'];
return 'data:image/svg+xml;utf8,' + encodeURIComponent(
''
);
}
export class MapScene {
    private map: maplibregl.Map;
    private scene = new THREE.Scene();
    private camera = new THREE.Camera();
    private renderer!: THREE.WebGLRenderer;
    private loader = new GLTFLoader();
    private entries = new Map<string, Entry>();
    private markers2d = new Map<string, maplibregl.Marker>();
    private focusId: string | null = null;
    private follow = false;
    private isolate = false;
    private is3d = true;
    private overlays: MapOverlays = { thunderstorms: false, heavyRain: false, snow: false, tfrs: false, noFlyZones: false };
    private radarTileUrl = '';
    private liveTfrs: Array<GeoJSON.Feature> = [];
    private liveNoFly: Array<GeoJSON.Feature> = [];
    private solarTimer: ReturnType<typeof setInterval>;
    constructor(container: HTMLElement, private onSelect: (id: string | null) => void) {
    maplibregl.setWorkerUrl('/maplibre-worker.mjs');
    maplibregl.setWorkerCount(2);
    container.style.width = '100vw';
    container.style.height = '100vh';
    this.map = new maplibregl.Map({ container, style: buildStyle('dark'), center: [-30, 35], zoom: 2.1, pitch: 42, bearing: 0, attributionControl: false });
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(1, 2, 1.5);
    this.scene.add(sun);
    this.map.on('style.load', () => {
    try {
    const m = this.map as unknown as { setProjection?: (p: { type: string }) => void; setSky?: (s: Record<string, unknown>) => void };
    m.setProjection?.({ type: 'globe' });
    m.setSky?.({ 'sky-color': '#070d1b', 'horizon-color': '#38bdf8', 'fog-color': '#1e3a8a', 'sky-horizon-blend': 0.8, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.85, 6, 0.65, 12, 0] });
    } catch { /* ignore */ }
    try {
    const fn = Object.values(airportStyleMod).find((v) => typeof v === 'function');
    if (fn) (fn as (m: unknown) => void)(this.map);
    } catch { /* ignore */ }
    this.addDayNightLayer();
    this.add3dLayer();
    this.applyOverlays();
    this.map.getCanvas().dataset['mapReady'] = 'true';
    this.map.getCanvas().dataset['projection'] = String(this.map.getProjection().type);
    });
    this.solarTimer = setInterval(() => this.updateDayNight(), 60_000);
    this.loadRadarTimestamp();
    this.loadLiveAirspace();
    }
    private addDayNightLayer() {
    try {
    if (this.map.getSource('solar-night')) return;
    this.map.addSource('solar-night', { type: 'geojson', data: computeNightTerminator() });
    this.map.addLayer({ id: 'solar-night-fill', type: 'fill', source: 'solar-night', paint: { 'fill-color': '#02050c', 'fill-opacity': 0.42 } });
    this.map.addLayer({ id: 'solar-twilight-line', type: 'line', source: 'solar-night', paint: { 'line-color': '#f59e0b', 'line-width': 1.5, 'line-opacity': 0.55 } });
    } catch { /* ignore */ }
    }
    private updateDayNight() {
    try {
    const src = this.map.getSource('solar-night') as maplibregl.GeoJSONSource | undefined;
    src?.setData(computeNightTerminator());
    } catch { /* ignore */ }
    }
    private async loadLiveAirspace() {
    try {
    const r = await fetch('/api/squawk?airspace=1');
    if (!r.ok) return;
    const j = await r.json();
    if (Array.isArray(j.tfrs)) this.liveTfrs = j.tfrs;
    if (Array.isArray(j.noFlyZones)) this.liveNoFly = j.noFlyZones;
    this.applyOverlays();
    } catch { /* ignore */ }
    }
    private async loadRadarTimestamp() {
    try {
    const r = await fetch('https://api.rainviewer.com/public/weather-maps.json');
    const j = await r.json();
    const past = j?.radar?.past;
    const last = Array.isArray(past) && past.length ? past[past.length - 1] : null;
    if (last?.path) this.radarTileUrl = 'https://tilecache.rainviewer.com' + last.path + '/256/{z}/{x}/{y}/2/1_1.png';
    this.applyOverlays();
    } catch { /* ignore */ }
    }
    setTheme(theme: MapTheme) { this.map.setStyle(buildStyle(theme)); }
    setOverlays(next: MapOverlays) { this.overlays = next; this.applyOverlays(); }
    private applyOverlays() {
    if (!this.map.isStyleLoaded()) return;
    const hasWeather = this.overlays.thunderstorms || this.overlays.heavyRain || this.overlays.snow;
    if (this.map.getLayer('wx-radar')) this.map.removeLayer('wx-radar');
    if (this.map.getSource('wx-radar')) this.map.removeSource('wx-radar');
    if (hasWeather && this.radarTileUrl) {
    this.map.addSource('wx-radar', { type: 'raster', tiles: [this.radarTileUrl], tileSize: 256, maxzoom: 10 });
    const hue = this.overlays.snow ? 195 : this.overlays.thunderstorms ? -35 : 0;
    this.map.addLayer({ id: 'wx-radar', type: 'raster', source: 'wx-radar', paint: { 'raster-opacity': 0.68, 'raster-hue-rotate': hue, 'raster-saturation': 0.5 } });
    }
    if (this.map.getLayer('airspace-fill')) this.map.removeLayer('airspace-fill');
    if (this.map.getLayer('airspace-line')) this.map.removeLayer('airspace-line');
    if (this.map.getSource('airspace-zones')) this.map.removeSource('airspace-zones');
    const features: Array<GeoJSON.Feature> = [];
    if (this.overlays.noFlyZones) features.push(...this.liveNoFly);
    if (this.overlays.tfrs) features.push(...this.liveTfrs);
    if (features.length > 0) {
    this.map.addSource('airspace-zones', { type: 'geojson', data: { type: 'FeatureCollection', features } });
    this.map.addLayer({ id: 'airspace-fill', type: 'fill', source: 'airspace-zones', paint: { 'fill-color': '#ef4444', 'fill-opacity': 0.24 } });
    this.map.addLayer({ id: 'airspace-line', type: 'line', source: 'airspace-zones', paint: { 'line-color': '#f87171', 'line-width': 2 } });
    }
    }
    private add3dLayer() {
    if (this.map.getLayer('aircraft-3d')) return;
    this.map.addLayer({
    id: 'aircraft-3d', type: 'custom', renderingMode: '3d',
    onAdd: (_m, gl) => { this.renderer = new THREE.WebGLRenderer({ canvas: this.map.getCanvas(), context: gl, antialias: true }); this.renderer.autoClear = false; },
    render: (_gl, matrix) => {
    for (const e of this.entries.values()) {
    e.pos.lerp(e.target, 0.15);
    e.g.position.copy(e.pos);
    e.g.visible = this.is3d && (!this.isolate || this.focusId === e.f.id);
    }
    if (this.follow && this.focusId) {
    const cur = this.entries.get(this.focusId);
    if (cur) this.map.setCenter([cur.f.lon, cur.f.lat]);
    }
    this.camera.projectionMatrix = new THREE.Matrix4().fromArray(matrix.defaultProjectionData.fallbackMatrix);
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
    this.map.triggerRepaint();
    },
    });
    }
    async setFlights(list: Array<Flight>) {
    const keep = new Set(list.map((f) => f.id));
    for (const [id, e] of this.entries.entries()) {
    if (!keep.has(id)) { this.scene.remove(e.g); this.entries.delete(id); this.markers2d.get(id)?.remove(); this.markers2d.delete(id); }
    }
    for (const f of list) {
    const mc = maplibregl.MercatorCoordinate.fromLngLat([f.lon, f.lat], Math.max(80, f.alt * 0.3048));
    const sc = mc.meterInMercatorCoordinateUnits() * 140;
    const target = new THREE.Vector3(mc.x, mc.y, mc.z);
    let e = this.entries.get(f.id);
    if (!e) {
    const g = new THREE.Group();
    const liv = liveryFor(f.callsign);
    this.loader.load(glbFor(f.callsign, f.shape), (gltf) => { g.add(gltf.scene); }, undefined, () => { g.add(new THREE.Mesh(new THREE.BoxGeometry(2, 0.4, 2.4), new THREE.MeshStandardMaterial({ color: liv.top }))); });
    g.scale.set(sc, sc, sc);
    g.position.copy(target);
    this.scene.add(g);
    e = { f, g, pos: target.clone(), target };
    this.entries.set(f.id, e);
    } else { e.f = f; e.target.copy(target); e.g.scale.set(sc, sc, sc); }
    e.g.rotation.set(Math.PI / 2, (-f.heading * Math.PI) / 180, 0);
    let mk = this.markers2d.get(f.id);
    if (!mk) {
    const el = document.createElement('img');
    el.src = makeWhite2dSvg(f.shape);
    el.style.width = '28px';
    el.style.height = '28px';
    el.style.cursor = 'pointer';
    el.onclick = (ev) => { ev.stopPropagation(); this.onSelect(f.id); };
    mk = new maplibregl.Marker({ element: el, rotationAlignment: 'map' }).setLngLat([f.lon, f.lat]).addTo(this.map);
    this.markers2d.set(f.id, mk);
    }
    mk.setLngLat([f.lon, f.lat]).setRotation(f.heading);
    mk.getElement().style.display = !this.is3d && (!this.isolate || this.focusId === f.id) ? 'block' : 'none';
    }}
    flyToAirport(lat: number, lon: number) { this.map.flyTo({ center: [lon, lat], zoom: 13.5, pitch: this.is3d ? 62 : 0, duration: 1400 }); }
    setFocus(id: string | null) { this.focusId = id; const e = id ? this.entries.get(id) : null; if (e) this.map.flyTo({ center: [e.f.lon, e.f.lat], zoom: 12.2, pitch: this.is3d ? 62 : 0, duration: 1200 }); }
    setTilt(v: boolean) { this.is3d = v; this.map.easeTo({ pitch: v ? 60 : 0, duration: 600 }); for (const [id, mk] of this.markers2d.entries()) mk.getElement().style.display = !v && (!this.isolate || this.focusId === id) ? 'block' : 'none'; }
    setFollow(v: boolean) { this.follow = v; }
    setIsolate(v: boolean) { this.isolate = v; for (const [id, mk] of this.markers2d.entries()) mk.getElement().style.display = !this.is3d && (!v || this.focusId === id) ? 'block' : 'none'; }
    zoomBy(d: number) { this.map.zoomTo(this.map.getZoom() + d, { duration: 250 }); }
    dispatchArff(id: string) { const e = this.entries.get(id); return e ? 'ARFF units dispatched to ' + e.f.callsign + ' position.' : ''; }
    dispose() { clearInterval(this.solarTimer); this.map.remove(); }
    }