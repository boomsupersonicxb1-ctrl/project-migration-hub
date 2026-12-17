import type { Flight } from './flights';
import type { FeatureCollection, LineString } from 'geojson';
import { greatCircleAngle } from './geo';

export type TaxiPoint = [number, number];
export function canDispatchArff(flight: Pick<Flight, 'alt' | 'gs'>): boolean {
  return Number.isFinite(flight.alt) && flight.alt >= 0 && flight.alt <= 100 && flight.gs >= 0 && flight.gs <= 80;
}
const distance = (a: TaxiPoint, b: TaxiPoint) => greatCircleAngle(a[1], a[0], b[1], b[0]) * 6371008.8;

/** Route on real taxiway segments. Last short access leg is a simulated apron approach. */
export function arffTaxiwayRoute(geometry: FeatureCollection<LineString>, plane: TaxiPoint): TaxiPoint[] {
  const points: TaxiPoint[] = [];
  const edges: Map<number, number>[] = [];
  const keys = new Map<string, number>();
  const node = (point: TaxiPoint) => {
    const key = point.map((v) => v.toFixed(5)).join(',');
    let i = keys.get(key);
    if (i === undefined) { i = points.length; keys.set(key, i); points.push(point); edges.push(new Map()); }
    return i;
  };
  for (const feature of geometry.features) {
    if (feature.properties?.['class'] !== 'taxiway') continue;
    let prev: number | undefined;
    for (const p of feature.geometry.coordinates) {
      if (p[0] === undefined || p[1] === undefined) continue;
      const point: TaxiPoint = [p[0], p[1]];
      if (distance(point, plane) > 6000) { prev = undefined; continue; }
      const current = node(point);
      if (prev !== undefined) {
        const start = points[prev];
        if (start) { const length = distance(start, point); edges[prev]?.set(current, length); edges[current]?.set(prev, length); }
      }
      prev = current;
    }
  }
  if (!points.length) return [];
  // Join clipped endpoints of neighboring vector tiles, without inventing long taxiways.
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    const a = points[i], b = points[j];
    if (a && b && Math.abs(a[0] - b[0]) < 0.0004 && Math.abs(a[1] - b[1]) < 0.0004) {
      const gap = distance(a, b);
      if (gap < 30) { edges[i]?.set(j, gap); edges[j]?.set(i, gap); }
    }
  }
  let target = 0;
  points.forEach((point, i) => { if (distance(point, plane) < distance(points[target] ?? point, plane)) target = i; });
  if (distance(points[target] ?? plane, plane) > 350) return [];
  const costs = points.map(() => Infinity), parents = points.map(() => -1), visited = new Set<number>();
  costs[target] = 0;
  for (let step = 0; step < points.length; step++) {
    let current = -1, best = Infinity;
    costs.forEach((cost, i) => { if (!visited.has(i) && cost < best) { current = i; best = cost; } });
    if (current < 0) break;
    visited.add(current);
    for (const [next, length] of edges[current] ?? []) {
      if (best + length < (costs[next] ?? Infinity)) { costs[next] = best + length; parents[next] = current; }
    }
  }
  let start = target;
  costs.forEach((cost, i) => { if (Number.isFinite(cost) && cost <= 1400 && cost > (costs[start] ?? 0)) start = i; });
  if ((costs[start] ?? 0) < 80) return [];
  const route: TaxiPoint[] = [];
  for (let i = start; i >= 0; i = parents[i] ?? -1) { const p = points[i]; if (p) route.push(p); if (i === target) break; }
  // Stop short of the aircraft rather than driving through its fuselage.
  const last = route.at(-1);
  if (last && distance(last, plane) > 30) route.push([plane[0] + (last[0] - plane[0]) * 0.15, plane[1] + (last[1] - plane[1]) * 0.15]);
  return route;
}
