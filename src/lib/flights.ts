import { normalizeType } from '@/data/aircraftTypes';
import { AIRPORTS } from '@/data/airports';
import { DEMO_FLIGHTS } from '@/data/demoFlights';
import { greatCircleAngle, radiansToNm } from '@/lib/geo';

export interface Flight {
  id: string;
  callsign: string;
  registration: string;
  aircraftAge: string;
  origin: string;
  scheduledTime: string;
  estimatedTime: string;
  incidentNote?: string;
  icaoType: string;
  typeName: string;
  shape: ReturnType<typeof normalizeType>['shape'];
  winglet: ReturnType<typeof normalizeType>['winglet'];
  size: number;
  squawk: number;
  lat: number;
  lon: number;
  heading: number;
  alt: number;
  vs: number;
  gs: number;
  dest: string;
  demo: boolean;
}

export interface RawAircraft {
  hex: string;
  flight?: string;
  r?: string;
  t?: string;
  desc?: string;
  year?: string | number;
  squawk?: string;
  lat?: number;
  lon?: number;
  track?: number;
  true_heading?: number;
  alt_baro?: number | string;
  baro_rate?: number;
  geom_rate?: number;
  gs?: number;
}

interface RouteAirport {
  icao?: string;
  iata?: string;
}

interface RouteSetItem {
  callsign?: string;
  _airports?: RouteAirport[];
}

export async function fetchSquawk(sq: number): Promise<RawAircraft[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`https://api.adsb.lol/v2/sqk/${sq}`, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const json = (await response.json()) as { ac?: RawAircraft[] };
    return Array.isArray(json.ac) ? json.ac : [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchCallsign(callsign: string): Promise<RawAircraft[]> {
  const clean = callsign.trim().toUpperCase();
  if (!clean) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(
      `https://api.adsb.lol/v2/callsign/${encodeURIComponent(clean)}`,
      { signal: controller.signal },
    );
    if (!response.ok) return [];
    const json = (await response.json()) as { ac?: RawAircraft[] };
    return Array.isArray(json.ac) ? json.ac : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchRouteset(
  planes: { callsign: string; lat: number; lon: number }[],
): Promise<Record<string, { origin: string; dest: string }>> {
  const routes: Record<string, { origin: string; dest: string }> = {};
  if (!planes.length) return routes;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch('https://api.adsb.lol/api/0/routeset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planes }),
      signal: controller.signal,
    });
    if (!response.ok) return routes;
    const data = (await response.json()) as unknown;
    if (!Array.isArray(data)) return routes;

    for (const item of data as RouteSetItem[]) {
      const airports = item._airports;
      if (!item.callsign || !Array.isArray(airports) || airports.length < 2) continue;
      const originAirport = airports[0];
      const destinationAirport = airports[airports.length - 1];
      const origin = originAirport?.icao || originAirport?.iata || '';
      const dest = destinationAirport?.icao || destinationAirport?.iata || '';
      routes[item.callsign.trim()] = { origin, dest };
    }
  } catch {
    // Route enrichment is optional; position and emergency data remain live.
  } finally {
    clearTimeout(timeout);
  }
  return routes;
}

function nearestAirport(lat: number, lon: number): string {
  let best = '';
  let bestDistance = 9;
  for (const code in AIRPORTS) {
    const airport = AIRPORTS[code];
    if (!airport) continue;
    const distance = greatCircleAngle(lat, lon, airport.lat, airport.lon);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = code;
    }
  }
  return best;
}

function formatEtaUtc(distanceNm: number, groundSpeedKts: number, altitude: number): string {
  if (altitude <= 50) return 'ON GROUND';
  const speed = Math.max(140, groundSpeedKts || 350);
  const minutes = Math.max(1, Math.round((distanceNm / speed) * 60));
  const eta = new Date(Date.now() + minutes * 60_000);
  const hours = String(eta.getUTCHours()).padStart(2, '0');
  const mins = String(eta.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${mins}Z (~${minutes}m)`;
}

function computeAge(year?: string | number): string {
  const numericYear = Number(year);
  const currentYear = new Date().getUTCFullYear();
  if (!numericYear || numericYear < 1950 || numericYear > currentYear) return 'N/A (ADS-B)';
  const age = Math.max(0.1, Number((currentYear - numericYear + 0.4).toFixed(1)));
  return `${age} yrs (${numericYear})`;
}

function demoFlights(): Flight[] {
  return DEMO_FLIGHTS.map((flight) => {
    const type = normalizeType(flight.icaoType);
    return {
      id: flight.id,
      callsign: flight.callsign,
      registration: 'DEMO',
      aircraftAge: 'Demo aircraft',
      origin: 'DEMO',
      scheduledTime: 'Simulated flight',
      estimatedTime: flight.alt <= 50 ? 'ON GROUND' : 'DEMO',
      icaoType: flight.icaoType,
      typeName: type.name,
      shape: type.shape,
      winglet: type.winglet,
      size: type.size,
      squawk: flight.squawk,
      lat: flight.lat,
      lon: flight.lon,
      heading: flight.heading,
      alt: flight.alt,
      vs: flight.vs,
      gs: flight.gs,
      dest: flight.dest,
      demo: true,
    };
  });
}

export async function loadFlights(
  fetchFeed: (sq: number) => Promise<RawAircraft[]> = fetchSquawk,
  trackedCallsigns: string[] = [],
  fetchTrackedCallsign: (callsign: string) => Promise<RawAircraft[]> = fetchCallsign,
): Promise<{ flights: Flight[]; live: boolean }> {
  const requests = [
    ...([7700, 7600, 7500] as const).map((squawk) =>
      Promise.resolve().then(() => fetchFeed(squawk)),
    ),
    ...trackedCallsigns.map((callsign) =>
      Promise.resolve().then(() => fetchTrackedCallsign(callsign)),
    ),
  ];
  const results = await Promise.allSettled(requests);
  if (!results.some((result) => result.status === 'fulfilled')) {
    return { flights: demoFlights(), live: false };
  }

  const groups = results.map((result) => (result.status === 'fulfilled' ? result.value : []));
  const [sq7700 = [], sq7600 = [], sq7500 = [], ...customGroups] = groups;
  const byHex = new Map<
    string,
    { raw: RawAircraft; forcedIncident: boolean; feedSquawk?: 7700 | 7600 | 7500 }
  >();
  const emergencyGroups: Array<[RawAircraft[], 7700 | 7600 | 7500]> = [
    [sq7700, 7700],
    [sq7600, 7600],
    [sq7500, 7500],
  ];

  for (const [aircraft, feedSquawk] of emergencyGroups) {
    for (const raw of aircraft) {
      if (raw.hex && raw.lat != null && raw.lon != null) {
        byHex.set(raw.hex, { raw, forcedIncident: false, feedSquawk });
      }
    }
  }
  for (const raw of customGroups.flat()) {
    if (raw.hex && raw.lat != null && raw.lon != null && !byHex.has(raw.hex)) {
      byHex.set(raw.hex, { raw, forcedIncident: true });
    }
  }

  const entries = Array.from(byHex.values());
  const routeInput = entries
    .filter((entry) => entry.raw.flight && entry.raw.lat != null && entry.raw.lon != null)
    .map((entry) => ({
      callsign: entry.raw.flight!.trim(),
      lat: entry.raw.lat as number,
      lon: entry.raw.lon as number,
    }));
  const routes = await fetchRouteset(routeInput);

  const flights = entries.map(({ raw, forcedIncident, feedSquawk }) => {
    const type = normalizeType(raw.t, raw.desc);
    const callsign = (raw.flight || raw.r || raw.hex).trim();
    const nearest = nearestAirport(raw.lat as number, raw.lon as number);
    const airport = AIRPORTS[nearest];
    const distanceNm = airport
      ? radiansToNm(greatCircleAngle(raw.lat as number, raw.lon as number, airport.lat, airport.lon))
      : 25;
    const groundSpeed = raw.gs ?? 380;
    const altitude = raw.alt_baro === 'ground' ? 0 : Number(raw.alt_baro) || 0;
    const route = routes[callsign];
    const parsedSquawk = Number(raw.squawk);
    const squawk = [7700, 7600, 7500].includes(parsedSquawk)
      ? parsedSquawk
      : (feedSquawk ?? (Number.isFinite(parsedSquawk) ? parsedSquawk : 0));

    return {
      id: raw.hex,
      callsign,
      registration: (raw.r || raw.hex.toUpperCase()).trim(),
      aircraftAge: computeAge(raw.year),
      origin: route?.origin || 'ENROUTE',
      scheduledTime: route?.dest ? `Dest ${route.dest}` : 'Unscheduled / Diverting',
      estimatedTime: formatEtaUtc(distanceNm, groundSpeed, altitude),
      ...(forcedIncident ? { incidentNote: 'NON-7700 TRACKED INCIDENT' } : {}),
      icaoType: (raw.t || '').toUpperCase(),
      typeName: type.name,
      shape: type.shape,
      winglet: type.winglet,
      size: type.size,
      squawk,
      lat: raw.lat as number,
      lon: raw.lon as number,
      heading: raw.track ?? raw.true_heading ?? 0,
      alt: altitude,
      vs: raw.baro_rate || raw.geom_rate || 0,
      gs: groundSpeed,
      dest: nearest,
      demo: false,
    };
  });

  return { flights, live: true };
}

export { nearestAirport };
