import { normalizeType } from '@/data/aircraftTypes';
import { AIRPORTS } from '@/data/airports';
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
shape: ReturnType['shape'];
winglet: ReturnType['winglet'];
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
async function fetchFromHost(url: string): Promise<Array> {
const ac = new AbortController();
const to = setTimeout(() => ac.abort(), 5000);
try {
const r = await fetch(url, { signal: ac.signal });
if (!r.ok) return new Array();
const json = await r.json();
const list = Array.isArray(json.ac) ? json.ac : Array.isArray(json.aircraft) ? json.aircraft : [];
return list as Array;
} catch {
return new Array();
} finally {
clearTimeout(to);
}
}
export async function fetchSquawk(sq: number): Promise<Array> {
const [lol, live, fi] = await Promise.all([
fetchFromHost('https://api.adsb.lol/v2/sqk/' + sq),
fetchFromHost('https://api.airplanes.live/v2/sqk/' + sq),
fetchFromHost('https://opendata.adsb.fi/api/v2/sqk/' + sq),
]);
const merged = new Map<string, RawAircraft>();
for (const a of [...lol, ...live, ...fi]) {
if (a && a.hex && a.lat != null && a.lon != null) {
const prev = merged.get(a.hex);
merged.set(a.hex, prev ? { ...prev, ...a, year: a.year || prev.year, r: a.r || prev.r } : a);
}
}
return Array.from(merged.values());
}
async function fetchRouteset(
    planes: Array<{ callsign: string; lat: number; lon: number }>,
    ): Promise<Record<string, { origin: string; dest: string }>> {
    const out: Record<string, { origin: string; dest: string }> = {};
    if (!planes.length) return out;
    try {
    const res = await fetch('https://api.adsb.lol/api/0/routeset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ planes }),
    });
    if (!res.ok) return out;
    const data = await res.json();
    if (Array.isArray(data)) {
    for (const item of data) {
    if (item?.callsign && Array.isArray(item._airports) && item._airports.length >= 2) {
    const first = item._airports.at(0);
    const last = item._airports.at(-1);
    out[item.callsign.trim()] = {
    origin: first?.icao || first?.iata || '',
    dest: last?.icao || last?.iata || '',
    };
    }
    }
    }
    } catch { /* optional */ }
    return out;
    }
    function nearestAirport(lat: number, lon: number): string {
    let best = '';
    let bestDist = 9;
    for (const k in AIRPORTS) {
    const a = AIRPORTS[k];
    if (!a) continue;
    const d = greatCircleAngle(lat, lon, a.lat, a.lon);
    if (d < bestDist) { bestDist = d; best = k; }
    }
    return best;
    }
    function formatEtaUtc(distNm: number, gsKts: number, alt: number): string {
    if (alt <= 50) return 'ON GROUND';
    const speed = Math.max(140, gsKts || 350);
    const mins = Math.max(1, Math.round((distNm / speed) * 60));
    const eta = new Date(Date.now() + mins * 60_000);
    return String(eta.getUTCHours()).padStart(2, '0') + ':' + String(eta.getUTCMinutes()).padStart(2, '0') + 'Z (~' + mins + 'm)';
    }
    function computeAge(year?: string | number): string {
    const y = Number(year);
    if (!y || y < 1950 || y > new Date().getUTCFullYear()) return 'N/A (ADS-B)';
    return Math.max(0.1, Number((new Date().getUTCFullYear() - y + 0.4).toFixed(1))) + ' yrs (' + y + ')';
    }
    export async function loadFlights(
    fetchFeed: (sq: number) => Promise<Array> = fetchSquawk,
    ): Promise<{ flights: Array; live: boolean }> {
    try {
    const [sq7700, sq7600, sq7500] = await Promise.all([
    fetchFeed(7700).catch(() => new Array()),
    fetchFeed(7600).catch(() => new Array()),
    fetchFeed(7500).catch(() => new Array()),
    ]);
    const byHex = new Map<string, RawAircraft>();
    for (const a of [...sq7700, ...sq7600, ...sq7500]) {
    if (a.lat != null && a.lon != null) byHex.set(a.hex, a);
    }
    const entries = Array.from(byHex.values());
    if (!entries.length) return { flights: new Array(), live: true };
    const routeInput = entries
    .filter((a) => a.flight && a.lat != null && a.lon != null)
    .map((a) => ({ callsign: a.flight!.trim(), lat: a.lat as number, lon: a.lon as number }));
    const routes = await fetchRouteset(routeInput);
    return {
    flights: entries.map((a) => {
    const t = normalizeType(a.t, a.desc);
    const cs = (a.flight || a.r || a.hex).trim();
    const nearest = nearestAirport(a.lat as number, a.lon as number);
    const ap = AIRPORTS[nearest];
    const distNm = ap ? radiansToNm(greatCircleAngle(a.lat as number, a.lon as number, ap.lat, ap.lon)) : 25;
    const gs = a.gs ?? 380;
    const alt = a.alt_baro === 'ground' ? 0 : Number(a.alt_baro) || 0;
    const route = routes[cs];
    const sq = Number(a.squawk);
    return {
    id: a.hex,
    callsign: cs,
    registration: (a.r || a.hex.toUpperCase()).trim(),
    aircraftAge: computeAge(a.year),
    origin: route?.origin || 'ENROUTE',
    scheduledTime: route?.dest ? 'Dest ' + route.dest : 'Unscheduled / Diverting',
    estimatedTime: formatEtaUtc(distNm, gs, alt),
    icaoType: (a.t || '').toUpperCase(),
    typeName: t.name,
    shape: t.shape,
    winglet: t.winglet,
    size: t.size,
    squawk: sq === 7700 || sq === 7600 || sq === 7500 ? sq : 7700,
    lat: a.lat as number,
    lon: a.lon as number,
    heading: a.track ?? a.true_heading ?? 0,
    alt,
    vs: a.baro_rate || a.geom_rate || 0,
    gs,
    dest: nearest,
    demo: false,
    };
    }),
    live: true,
    };
    } catch {
    return { flights: new Array(), live: true };
    }
    }
    export { nearestAirport };