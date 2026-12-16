import * as THREE from 'three';
import { DEG, llToVec } from '@/lib/geo';

export const EARTH_RADIUS = 6371008.8;

/** Local affine conversion used only as the globe blends into Mercator at zoom 11–12.
 * CPU-side matrix multiplication keeps airport-scale translations out of float32 shaders.
 * All three axes are conformal Mercator units, as in MercatorCoordinate.fromLngLat.
 */
export function sphereToMercator(lat: number, lon: number): THREE.Matrix4 {
  const la = lat * DEG;
  const lo = lon * DEG;
  const cos = Math.max(0.0001, Math.cos(la));
  const east = new THREE.Vector3(Math.cos(lo), 0, -Math.sin(lo));
  const north = new THREE.Vector3(-Math.sin(la) * Math.sin(lo), Math.cos(la), -Math.sin(la) * Math.cos(lo));
  const up = llToVec(lat, lon);
  const x = east.multiplyScalar(1 / (2 * Math.PI * cos));
  const y = north.multiplyScalar(-1 / (2 * Math.PI * cos));
  const z = up.clone().multiplyScalar(1 / (2 * Math.PI * cos));
  const centerX = (lon + 180) / 360;
  const centerY = (1 - Math.log(Math.tan(Math.PI / 4 + la / 2)) / Math.PI) / 2;
  return new THREE.Matrix4().set(
    x.x, x.y, x.z, centerX - x.dot(up),
    y.x, y.y, y.z, centerY - y.dot(up),
    z.x, z.y, z.z, -z.dot(up),
    0, 0, 0, 1,
  );
}

export function aircraftScale(zoom: number): number {
  // Readable symbols at orbit; approximately 50–70m original models at airport zoom.
  return Math.max(0.00018, Math.pow(2, -Math.max(0, zoom - 4)));
}

export function headingBasis(lat: number, lon: number, heading: number): THREE.Matrix4 {
  const la = lat * DEG, lo = lon * DEG, hd = heading * DEG;
  const up = llToVec(lat, lon);
  const east = new THREE.Vector3(Math.cos(lo), 0, -Math.sin(lo));
  const north = new THREE.Vector3(-Math.sin(la) * Math.sin(lo), Math.cos(la), -Math.sin(la) * Math.cos(lo));
  const forward = north.multiplyScalar(Math.cos(hd)).add(east.multiplyScalar(Math.sin(hd))).normalize();
  // With a +Z nose, the +X basis is up × forward (a proper rotation, not a reflection).
  const right = up.clone().cross(forward).normalize();
  return new THREE.Matrix4().makeBasis(right, up, forward);
}
