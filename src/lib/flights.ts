import { normalizeType } from '@/data/aircraftTypes';
import { AIRPORTS } from '@/data/airports';
import { greatCircleAngle } from '@/lib/geo';
import { DEMO_FLIGHTS } from '@/data/demoFlights';

export interface Flight {
  id: string;
  callsign: string;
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

export async function fetchSquawk(sq: number): Promise<RawAircraft[]> {
  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), 6000);
  try {
    const r = await fetch(`https://api.adsb.lol/v2/sqk/${sq}`, { signal: ac.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const json = await r.json();
    return json.ac || [];
  } finally {
    clearTimeout(to);
  }
}

function nearestAirport(lat: number, lon: number): string {
  let best = '';
  let bestDist = 9;
  for (const k in AIRPORTS) {
    const a = AIRPORTS[k];
    if (!a) continue;
    const d = greatCircleAngle(lat, lon, a.lat, a.lon);
    if (d < bestDist) {
      bestDist = d;
      best = k;
    }
  }
  return best;
}

export async function loadFlights(fetchFeed: (sq: number) => Promise<RawAircraft[]> = fetchSquawk): Promise<{ flights: Flight[]; live: boolean }> {
  try {
    const results = await Promise.all([fetchFeed(7700), fetchFeed(7600)]);
    const all = results.flat().filter((a) => a.lat != null && a.lon != null);
    if (!all.length) throw new Error('empty feed');
    return {
      flights: all.map((a) => {
        const t = normalizeType(a.t, a.desc);
        return {
          id: a.hex,
          callsign: (a.flight || a.r || a.hex).trim(),
          icaoType: (a.t || '').toUpperCase(),
          typeName: t.name,
          shape: t.shape,
          winglet: t.winglet,
          size: t.size,
          squawk: Number(a.squawk),
          lat: a.lat as number,
          lon: a.lon as number,
          heading: a.track ?? a.true_heading ?? 0,
          alt: a.alt_baro === 'ground' ? 0 : Number(a.alt_baro) || 0,
          vs: a.baro_rate || a.geom_rate || 0,
          gs: a.gs || 400,
          dest: nearestAirport(a.lat as number, a.lon as number),
          demo: false,
        };
      }),
      live: true,
    };
  } catch {
    return { flights: DEMO(), live: false };
  }
}

function DEMO(): Flight[] {
  return DEMO_FLIGHTS.map((f) => {
    const t = normalizeType(f.icaoType);
    return {
      id: f.id,
      callsign: f.callsign,
      icaoType: f.icaoType,
      typeName: t.name,
      shape: t.shape,
      winglet: t.winglet,
      size: t.size,
      squawk: f.squawk,
      lat: f.lat,
      lon: f.lon,
      heading: f.heading,
      alt: f.alt,
      vs: f.vs,
      gs: f.gs,
      dest: f.dest,
      demo: true,
    };
  });
}

export { nearestAirport };
