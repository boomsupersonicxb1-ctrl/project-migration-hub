import type { FeatureCollection, LineString, Point } from 'geojson';
import type { Flight } from './flights';
import { AIRPORTS } from '@/data/airports';
import { bearing, moveAlong } from './geo';

export const GLOW_AIRPORTS = ['JFK', 'LAX', 'DCA', 'ORD', 'ATL', 'LHR', 'SNN'];

export function activeAirportTargets(flights: Pick<Flight, 'dest' | 'squawk'>[]): FeatureCollection<Point> {
  const codes = [...new Set(flights.map((flight) => flight.dest))];
  return { type: 'FeatureCollection', features: codes.flatMap((code) => {
    const airport = AIRPORTS[code];
    if (!airport || !GLOW_AIRPORTS.includes(code)) return [];
    return [{ type: 'Feature' as const, properties: { code, color: flights.some((flight) => flight.dest === code && flight.squawk === 7700) ? '#ff445e' : '#ffbc3e' }, geometry: { type: 'Point' as const, coordinates: [airport.lon, airport.lat] } }];
  }) };
}

/** Decorative endpoint/approach lights derived from map geometry, not operational lighting data. */
export function runwayLights(aeroways: FeatureCollection<LineString>): { markers: FeatureCollection<Point>; approaches: FeatureCollection<LineString> } {
  const markers: FeatureCollection<Point> = { type: 'FeatureCollection', features: [] };
  const approaches: FeatureCollection<LineString> = { type: 'FeatureCollection', features: [] };
  const runwayEnds = aeroways.features.filter((f) => f.properties?.['class'] === 'runway').flatMap((f) => {
    const coordinates = f.geometry.coordinates;
    const first = coordinates[0], second = coordinates[1], last = coordinates.at(-1), previous = coordinates.at(-2);
    return first && second && last && previous ? [{ end: first, inside: second }, { end: last, inside: previous }] : [];
  });
  for (const { end, inside } of runwayEnds) {
    const lon = end[0], lat = end[1], inLon = inside[0], inLat = inside[1];
    if (lon === undefined || lat === undefined || inLon === undefined || inLat === undefined) continue;
    // Ignore tile-boundary splits and duplicated endpoints instead of inventing thresholds there.
    if (runwayEnds.some((other) => other.end !== end && Math.hypot((other.end[0] ?? 0) - lon, (other.end[1] ?? 0) - lat) < 0.0003)) continue;
    const hd = bearing(inLat, inLon, lat, lon);
    const [redLat, redLon] = moveAlong(lat, lon, hd, 30 / 6371008.8);
    markers.features.push(
      { type: 'Feature', properties: { color: '#37ffb0', kind: 'threshold' }, geometry: { type: 'Point', coordinates: [lon, lat] } },
      { type: 'Feature', properties: { color: '#ff3957', kind: 'end' }, geometry: { type: 'Point', coordinates: [redLon, redLat] } },
    );
    const [approachLat, approachLon] = moveAlong(lat, lon, hd, 700 / 6371008.8);
    approaches.features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[lon, lat], [approachLon, approachLat]] } });
  }
  return { markers, approaches };
}
