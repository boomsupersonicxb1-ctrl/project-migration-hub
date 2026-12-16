import * as THREE from 'three';
import type { Livery } from '@/data/liveries';
import type { Flight } from '@/lib/flights';
import { buildAircraftModel } from '@/three/aircraftModel';
import { llToVec, moveAlong, bearing, greatCircleAngle, DEG } from '@/lib/geo';
import { AIRPORTS } from '@/data/airports';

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

function labelSprite(text: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.textAlign = 'center';
  ctx.fillText(text, 128, 46);
  const tex = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  s.scale.set(0.16, 0.04, 1);
  return s;
}

export async function createFlightTrack(
  flight: Flight,
  world: THREE.Group,
): Promise<FlightTrack> {
  const livery = (await import('@/data/liveries')).liveryFor(flight.callsign);
  const col = flight.squawk === 7700 ? RED : AMBER;

  const mesh = await buildAircraftModel(livery, {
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
const EARTH_R = 6_371_000;

/**
 * Zoom-dependent scale factor: 1 at orbit, shrinking toward roughly true
 * aircraft size as the camera descends to the runway, so planes read at
 * every zoom level from space to taxiway.
 */
function zoomFactor(zoom: number): number {
  if (zoom <= 5) return 1;
  return Math.pow(10, -((zoom - 5) / 9) * 2.1);
}

/**
 * Advance one flight track for frame `dt`, at sim speed multiplier.
 * Handles: live movement along the great circle, nose pointing dead-ahead
 * along the diversion arc, smooth bank into the turn, pulsing radar ring,
 * fading trail, and the dashed diversion arc toward the destination.
 */
export function updateTrack(
  track: FlightTrack,
  dt: number,
  elapsed: number,
  zoom = 3,
): void {
  const F = track.flight;
  const ap = AIRPORTS[track.dest];
  if (!ap) return;

  if (F.demo) {
    track.heading = bearing(track.lat, track.lon, ap.lat, ap.lon);
  }

  // advance along the surface (25x real time at orbit, real time on final)
  const timeScale = zoom <= 5 ? 25 : Math.max(1, 25 - (zoom - 5) * 5);
  const step = (F.gs / 3440 / 3600) * timeScale * dt;
  [track.lat, track.lon] = moveAlong(track.lat, track.lon, track.heading, step);

  if (F.demo && greatCircleAngle(track.lat, track.lon, ap.lat, ap.lon) < 0.02) {
    track.lat = track.lat0;
    track.lon = track.lon0;
  }

  // smooth turn toward destination bearing (nose always along the arc)
  const targetHdg = F.demo
    ? track.heading
    : bearing(track.lat, track.lon, ap.lat, ap.lon);
  let dh = ((targetHdg - track.heading + 540) % 360) - 180;
  const turnRate = Math.min(Math.abs(dh), 90) * 0.4 * dt;
  if (Math.abs(dh) > 0.01) track.heading += Math.sign(dh) * turnRate;

  // bank proportional to turn rate, eased
  const targetBank = Math.max(-0.5, Math.min(0.5, (dh * DEG) * 2.2));
  track.bank += (targetBank - track.bank) * Math.min(1, dt * 3);

  const alt = F.alt;
  // altitude exaggerated at orbit, near-true as the camera closes in
  const sFactor = zoomFactor(zoom);
  const altExagg = zoom <= 5 ? 12 : Math.max(2, 12 - (zoom - 5));
  const altM = Math.min(alt, 45000) * 0.3048;
  const r = 1 + (altM / EARTH_R) * altExagg;
  const pos = llToVec(track.lat, track.lon, r);
  const up = pos.clone().normalize();

  // orientation: forward along heading, up away from globe, then roll into bank
  const la = track.lat * DEG;
  const lo = track.lon * DEG;
  const hd = track.heading * DEG;
  const east = new THREE.Vector3(Math.cos(lo), 0, -Math.sin(lo));
  const north = new THREE.Vector3(-Math.sin(la) * Math.sin(lo), Math.cos(la), -Math.sin(la) * Math.cos(lo));
  const dir = north.multiplyScalar(Math.cos(hd)).add(east.multiplyScalar(Math.sin(hd))).normalize();

  const right = up.clone().cross(dir).normalize();
  const trueUp = dir.clone().cross(right).normalize();
  const m4 = new THREE.Matrix4().makeBasis(right, trueUp, dir);
  track.mesh.quaternion.setFromRotationMatrix(m4);
  // roll into the bank around the forward axis
  track.mesh.rotateZ(-track.bank);
  track.mesh.position.copy(pos);
  track.mesh.scale.setScalar(track.baseScale * sFactor);
  track.glow.position.copy(pos);
  track.glow.scale.setScalar(0.15 * sFactor);
  track.hit.position.copy(pos);
  track.glow.material.opacity = 0.55 + 0.35 * Math.sin(elapsed * 6 + track.phase);

  // pulsing emergency radar ring
  const ph = (elapsed * 0.5 + track.phase) % 1;
  track.ring.position.copy(up.clone().multiplyScalar(1 + (altM / EARTH_R) * altExagg * 0.5));
  track.ring.quaternion.setFromUnitVectors(Z_AXIS, up);
  track.ring.scale.setScalar((0.03 + 0.11 * ph) * sFactor);
  (track.ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - ph);
  // fading trail behind the aircraft
  const tp = track.trail.geometry.attributes['position'] as THREE.BufferAttribute;
  const tc = track.trail.geometry.attributes['color'] as THREE.BufferAttribute;
  const N = tp.count;
  for (let i = 0; i < N; i++) {
    const [a, b] = moveAlong(track.lat, track.lon, track.heading + 180, i * 0.011 * sFactor);
    const q = llToVec(a, b, r);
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
  const lift = (0.015 + 0.05 * Math.min(om, 1.5) / 1.5) * sFactor + 0.0002;
  track.arc.visible = om > 0.01;
  if (track.arc.visible) {
    for (let i = 0; i < ar.count; i++) {
      const k = i / (ar.count - 1);
      const q = up
        .clone()
        .multiplyScalar(Math.sin((1 - k) * om))
        .addScaledVector(b, Math.sin(k * om))
        .divideScalar(Math.sin(om))
        .normalize()
        .multiplyScalar(r + (1.004 - r) * k + lift * Math.sin(Math.PI * k));
      ar.setXYZ(i, q.x, q.y, q.z);
    }
    ar.needsUpdate = true;
    track.arc.computeLineDistances();
  }
}
