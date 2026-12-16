import * as THREE from 'three';

export const DEG = Math.PI / 180;

/** lat/lon (degrees) -> 3D point on sphere of radius r */
export function llToVec(lat: number, lon: number, r = 1): THREE.Vector3 {
  return new THREE.Vector3(
    r * Math.cos(lat * DEG) * Math.sin(lon * DEG),
    r * Math.sin(lat * DEG),
    r * Math.cos(lat * DEG) * Math.cos(lon * DEG),
  );
}

/** Move along a great-circle from a point, distance d (radians) on bearing hd (degrees). */
export function moveAlong(
  lat: number,
  lon: number,
  hd: number,
  d: number,
): [number, number] {
  const p = lat * DEG;
  const l = lon * DEG;
  const b = hd * DEG;
  const p2 = Math.asin(
    Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(b),
  );
  const l2 =
    l +
    Math.atan2(
      Math.sin(b) * Math.sin(d) * Math.cos(p),
      Math.cos(d) - Math.sin(p) * Math.sin(p2),
    );
  return [p2 / DEG, ((l2 / DEG + 540) % 360) - 180];
}

/** Initial bearing (degrees) from a to b. */
export function bearing(
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number,
): number {
  const p1 = aLat * DEG;
  const p2 = bLat * DEG;
  const dl = (bLon - aLon) * DEG;
  return (
    (Math.atan2(
      Math.sin(dl) * Math.cos(p2),
      Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl),
    ) /
      DEG +
      360) %
    360
  );
}

/** Great-circle central angle between two lat/lon points (radians). */
export function greatCircleAngle(
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number,
): number {
  return llToVec(aLat, aLon).angleTo(llToVec(bLat, bLon));
}

/** Radians -> nautical miles along the surface. */
export const radiansToNm = (a: number): number => Math.round(a * 3440);
