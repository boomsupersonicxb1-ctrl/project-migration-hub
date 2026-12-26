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
export async function fetchSquawk(sq: number): Promise<RawAircraft[]> {
try {
const r = await fetch('/api/squawk');
if (r.ok) {
const json = await r.json();
const list = Array.isArray(json.ac) ? (json.ac as RawAircraft[]) : new Array();
return list.filter((a) => Number(a.squawk || 7700) === sq);
}
} catch { /* fallback below */ }
try {
const r = await fetch('https://api.adsb.lol/v2/sqk/' + sq);
if (!r.ok) return new Array();
const json = await r.json();
return Array.isArray(json.ac) ? (json.ac as RawAircraft[]) : new Array();
} catch {
throw new Error('Flight provider unavailable');
}
}
export async function fetchCallsign(callsign: string): Promise<RawAircraft[]> {
const r = await fetch('https://api.adsb.lol/v2/callsign/' + encodeURIComponent(callsign.trim().toUpperCase()));
if (!r.ok) return [];
const json = await r.json();
return Array.isArray(json.ac) ? json.ac as RawAircraft[] : [];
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
fetchFeed: (sq: number) => Promise<RawAircraft[]> = fetchSquawk,
trackedCallsigns: string[] = [],
fetchTrackedCallsign: (callsign: string) => Promise<RawAircraft[]> = fetchCallsign,
): Promise<{ flights: Flight[]; live: boolean }> {
try {
const results = await Promise.allSettled([
fetchFeed(7700), fetchFeed(7600), fetchFeed(7500),
...trackedCallsigns.map((callsign) => fetchTrackedCallsign(callsign)),
]);
if (results.every((r) => r.status === 'rejected')) {
return { live: false, flights: DEMO_FLIGHTS.map((f) => {
const type = normalizeType(f.icaoType);
return { ...f, typeName: type.name, shape: type.shape, winglet: type.winglet, size: type.size,
registration: 'DEMO', aircraftAge: 'Demo aircraft', origin: 'DEMO', scheduledTime: 'Simulated flight',
estimatedTime: f.alt <= 50 ? 'ON GROUND' : 'DEMO', demo: true };
}) };
}
const byHex = new Map<string, RawAircraft>();
for (const result of results) {
for (const a of result.status === 'fulfilled' ? result.value : []) {
if (a.lat != null && a.lon != null && !byHex.has(a.hex)) byHex.set(a.hex, a);
}
}
const entries = Array.from(byHex.values());
if (!entries.length) return { flights: new Array(), live: true };
return {
flights: entries.map((a) => {
const t = normalizeType(a.t, a.desc);
const cs = (a.flight || a.r || a.hex).trim();
const nearest = nearestAirport(a.lat as number, a.lon as number);
const ap = AIRPORTS[nearest];
const distNm = ap ? radiansToNm(greatCircleAngle(a.lat as number, a.lon as number, ap.lat, ap.lon)) : 25;
const gs = a.gs ?? 380;
const alt = a.alt_baro === 'ground' ? 0 : Number(a.alt_baro) || 0;
const sq = Number(a.squawk);
return {
id: a.hex,
callsign: cs,
registration: (a.r || a.hex.toUpperCase()).trim(),
aircraftAge: computeAge(a.year),
origin: 'ENROUTE',
scheduledTime: 'Diverting',
estimatedTime: formatEtaUtc(distNm, gs, alt),
icaoType: (a.t || '').toUpperCase(),
typeName: t.name,
shape: t.shape,
winglet: t.winglet,
size: t.size,
squawk: Number.isFinite(sq) ? sq : 7700,
...(trackedCallsigns.includes(cs) && ![7700, 7600, 7500].includes(sq) ? { incidentNote: 'NON-7700 TRACKED INCIDENT' } : {}),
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