import * as THREE from 'three';
import type { Livery } from '@/data/liveries';
import type { Flight } from '@/lib/flights';
import { buildAircraftModel } from '@/three/aircraftModel';
import { llToVec, moveAlong, bearing, greatCircleAngle, DEG } from '@/lib/geo';
import { AIRPORTS } from '@/data/airports';
import { aircraftScale, EARTH_RADIUS, headingBasis } from './mapProjection';
export const RED = 0xff2a3d;
export const AMBER = 0xffb020;
export interface FlightTrack {
flight: Flight;
livery: Livery;
color: THREE.Color;
lat: number;
lon: number;
heading: number;
lat0: number;
lon0: number;
initialAlt: number;
phase: number;
dest: string;
bank: number;
/** model scale set by the aircraft builder, before zoom adaptation */
baseScale: number;
mesh: THREE.Group;
glow: THREE.Sprite;
hit: THREE.Mesh;
ring: THREE.Mesh;
trail: THREE.Line;
arc: THREE.Line;
}
let glowTexture: THREE.Texture | null = null;
function getGlowTexture(): THREE.Texture {
if (glowTexture) return glowTexture;
const c = document.createElement('canvas');
c.width = 128;
c.height = 128;
const ctx = c.getContext('2d')!;
const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
grad.addColorStop(0, '#fff');
grad.addColorStop(0.25, '#fff8');
grad.addColorStop(1, '#0000');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 128, 128);
glowTexture = new THREE.CanvasTexture(c);
return glowTexture;
}
export async function createFlightTrack(
flight: Flight,
world: THREE.Group,
): Promise {
const livery = (await import('@/data/liveries')).liveryFor(flight.callsign);
const col = flight.squawk === 7700 ? RED : AMBER;
const mesh = await buildAircraftModel(livery, {
icao: flight.icaoType,
callsign: flight.callsign,
shape: flight.shape,
winglet: flight.winglet,
typeName: flight.typeName,
size: flight.size,
});
const glow = new THREE.Sprite(
new THREE.SpriteMaterial({
map: getGlowTexture(),
color: col,
blending: THREE.AdditiveBlending,
depthWrite: false,
transparent: true,
}),
);
glow.scale.setScalar(0.15);
const ring = new THREE.Mesh(
new THREE.RingGeometry(0.9, 1, 48),
new THREE.MeshBasicMaterial({
color: col,
transparent: true,
side: THREE.DoubleSide,
blending: THREE.AdditiveBlending,
depthWrite: false,
}),
);
const hit = new THREE.Mesh(
new THREE.SphereGeometry(0.07, 8, 8),
new THREE.MeshBasicMaterial({ visible: false }),
);
hit.userData['id'] = flight.id;
const trailN = 30;
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(trailN * 3, 3));
trailGeo.setAttribute('color', new THREE.Float32BufferAttribute(trailN * 3, 3));
const trail = new THREE.Line(
trailGeo,
new THREE.LineBasicMaterial({
vertexColors: true,
transparent: true,
blending: THREE.AdditiveBlending,
depthWrite: false,
}),
);
trail.frustumCulled = false;
const arcGeo = new THREE.BufferGeometry();
arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(49 * 3, 3));
const arc = new THREE.Line(
arcGeo,
new THREE.LineDashedMaterial({
color: 0xffe9a8,
dashSize: 0.022,
gapSize: 0.016,
transparent: true,
opacity: 0.9,
}),
);
arc.frustumCulled = false;
mesh.traverse((object) => { object.frustumCulled = false; });
glow.frustumCulled = false;
ring.frustumCulled = false;
world.add(mesh, glow, hit, ring, trail, arc);
return {
flight,
livery,
color: new THREE.Color(col),
lat: flight.lat,
lon: flight.lon,
heading: flight.heading,
lat0: flight.lat,
lon0: flight.lon,
initialAlt: flight.alt,
phase: Math.random(),
dest: flight.dest,
bank: 0,
baseScale: mesh.scale.x,
mesh,
glow,
hit,
ring,
trail,
arc,
};
}
export function disposeTrack(track: FlightTrack, world: THREE.Group): void {
world.remove(track.mesh, track.glow, track.hit, track.ring, track.trail, track.arc);
track.mesh.traverse((o) => {
if (o instanceof THREE.Mesh) {
o.geometry.dispose();
if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
else o.material.dispose();
}
});
}
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const EARTH_R = EARTH_RADIUS;
export function updateTrack(
track: FlightTrack,
dt: number,
elapsed: number,
zoom = 3,
): void {
const F = track.flight;
const ap = AIRPORTS[track.dest];
if (!ap) return;
const prevHeading = track.heading;
if (F.demo) {
track.heading = bearing(track.lat, track.lon, ap.lat, ap.lon);
}
// Smooth FlightDeck-style wing bank on heading changes
let dHdg = ((track.heading - prevHeading + 540) % 360) - 180;
const targetBank = Math.max(-18, Math.min(18, dHdg * 12));
track.bank += (targetBank - track.bank) * Math.min(1, dt * 4);
let pitchDeg = 0;
// Demo flights cruise level and ONLY slope down on final landing approach (~15 NM out)
if (F.demo && track.initialAlt > 100) {
const timeScale = zoom <= 5 ? 25 : 1;
const speedKts = Math.max(150, F.speed || 380);
const distM = speedKts * 0.514444 * dt * timeScale;
const stepDeg = (distM / EARTH_R) / DEG;
[track.lat, track.lon] = moveAlong(track.lat, track.lon, track.heading, stepDeg);
const remAngle = greatCircleAngle(track.lat, track.lon, ap.lat, ap.lon);
const remMeters = remAngle * EARTH_R;
const approachRadiusM = 28000; // ~15 NM final approach zone
if (remMeters < Math.max(80, distM * 1.5)) {
// Reset loop cleanly after touchdown rollout
track.lat = track.lat0;
track.lon = track.lon0;
F.alt = track.initialAlt;
pitchDeg = 0;
} else if (remMeters < approachRadiusM) {
// Smooth 3-degree final landing glide slope + runway touchdown flare
const approachFrac = remMeters / approachRadiusM; // 1.0 at 15 NM -> 0.0 at runway
const approachTopAlt = Math.min(track.initialAlt, 4500);
F.alt = Math.round(approachTopAlt * Math.pow(approachFrac, 1.15));
if (F.alt > 60) {
pitchDeg = -3.0; // Clean 3-degree ILS landing slope
} else if (F.alt > 5) {
pitchDeg = 2.0 * (1 - F.alt / 60); // Smooth nose-up landing flare just before wheels touch down
} else {
pitchDeg = 0; // Level on landing gear during runway rollout
}
} else {
// Level cruise before final approach
F.alt = track.initialAlt;
pitchDeg = 0;
}
} else if (!F.demo) {
track.lat = F.lat;
track.lon = F.lon;
track.heading = F.heading;
// Live flights only pitch on final approach (< 4,500 ft) or takeoff climb
if (F.alt > 60 && F.alt < 4500 && (F.vspeed || 0) < -300) {
pitchDeg = -3.0;
} else if (F.alt >= 5 && F.alt <= 60 && (F.vspeed || 0) < -100) {
pitchDeg = 2.0; // Flare
} else if (F.alt > 50 && F.alt < 5000 && (F.vspeed || 0) > 400) {
pitchDeg = 8.0; // Takeoff climb
}
}
const sFactor = aircraftScale(zoom);
const altM = Math.max(1.5, F.alt * 0.3048);
const r = 1 + altM / EARTH_R;
const pos = llToVec(track.lat, track.lon, r);
const up = llToVec(track.lat, track.lon);
const basis = headingBasis(track.lat, track.lon, track.heading);
if (pitchDeg !== 0) {
basis.multiply(new THREE.Matrix4().makeRotationAxis(X_AXIS, -pitchDeg * DEG));
}
if (Math.abs(track.bank) > 0.05 && F.alt > 50) {
basis.multiply(new THREE.Matrix4().makeRotationAxis(Z_AXIS, track.bank * DEG));
}
track.mesh.quaternion.setFromRotationMatrix(basis);
track.mesh.position.copy(pos);
track.mesh.scale.setScalar(track.baseScale * sFactor);
track.glow.position.copy(pos);
track.glow.scale.setScalar(0.15 * sFactor);
track.hit.position.copy(pos);
(track.glow.material as THREE.SpriteMaterial).opacity = 0.55 + 0.35 * Math.sin(elapsed * 4 + track.phase * 6);
// pulsing emergency radar ring
const ph = (elapsed * 0.5 + track.phase) % 1;
track.ring.position.copy(up.clone().multiplyScalar(1 + 2 / EARTH_R));
track.ring.quaternion.setFromUnitVectors(Z_AXIS, up);
track.ring.scale.setScalar((0.03 + 0.11 * ph) * sFactor);
(track.ring.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * 0.65;
// fading trail behind the aircraft
const tp = track.trail.geometry.attributes['position'] as THREE.BufferAttribute;
const tc = track.trail.geometry.attributes['color'] as THREE.BufferAttribute;
const N = tp.count;
const trailStep = Math.min(0.12, Math.max(0.0004, 0.08 * sFactor));
for (let i = 0; i < N; i++) {
const [a, b] = moveAlong(track.lat, track.lon, (track.heading + 180) % 360, i * trailStep);
const trailAltM = Math.max(1.5, (F.alt + i * (F.alt < 4500 && F.alt > 50 ? 120 : 0)) * 0.3048);
const q = llToVec(a, b, 1 + trailAltM / EARTH_R);
tp.setXYZ(i, q.x, q.y, q.z);
const f = 1 - i / N;
tc.setXYZ(i, track.color.r * f, track.color.g * f, track.color.b * f);
}
tp.needsUpdate = true;
tc.needsUpdate = true;
// dashed diversion arc toward destination airport
const b = llToVec(ap.lat, ap.lon);
const om = up.angleTo(b);
const ar = track.arc.geometry.attributes['position'] as THREE.BufferAttribute;
const lift = ((0.015 + 0.05 * Math.sin(Math.min(om, 1.5))) / 1.5) * Math.min(1, sFactor * 4);
track.arc.visible = om > 0.002;
if (track.arc.visible) {
for (let i = 0; i < ar.count; i++) {
const k = i / (ar.count - 1);
const q = up
.clone()
.multiplyScalar(Math.sin((1 - k) * om))
.addScaledVector(b, Math.sin(k * om))
.divideScalar(Math.sin(om))
.normalize()
.multiplyScalar(r * (1 - k) + (1 + 2 / EARTH_R) * k + lift * Math.sin(Math.PI * k));
ar.setXYZ(i, q.x, q.y, q.z);
}
ar.needsUpdate = true;