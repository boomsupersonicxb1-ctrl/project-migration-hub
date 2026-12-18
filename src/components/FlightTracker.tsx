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
export async function fetchSquawk(sq: number): Promise<Array> {
const ac = new AbortController();
const to = setTimeout(() => ac.abort(), 6000);
try {
const r = await fetch(https://api.adsb.lol/v2/sqk/${sq}, { signal: ac.signal });
if (!r.ok) throw new Error(HTTP ${r.status});
const json = await r.json();
return Array.isArray(json.ac) ? json.ac : new Array();
} finally {
clearTimeout(to);
}
}
export async function fetchCallsign(callsign: string): Promise<Array> {
const clean = callsign.trim().toUpperCase();
if (!clean) return new Array();
const ac = new AbortController();
const to = setTimeout(() => ac.abort(), 6000);
try {
const r = await fetch(https://api.adsb.lol/v2/callsign/${encodeURIComponent(clean)}, { signal: ac.signal });
if (!r.ok) return new Array();
const json = await r.json();
return Array.isArray(json.ac) ? json.ac : new Array();
} catch {
return new Array();
} finally {
clearTimeout(to);
}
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
const orig = first?.icao || first?.iata || '';
const dst = last?.icao || last?.iata || '';
out[item.callsign.trim()] = { origin: orig, dest: dst };
}
}
}
} catch {
/* route enrichment optional */
}
return out;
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
    function formatEtaUtc(distNm: number, gsKts: number, alt: number): string {
    if (alt <= 50) return 'ON GROUND';
    const speed = Math.max(140, gsKts || 350);
    const mins = Math.max(1, Math.round((distNm / speed) * 60));
    const eta = new Date(Date.now() + mins * 60_000);
    const hh = String(eta.getUTCHours()).padStart(2, '0');
    const mm = String(eta.getUTCMinutes()).padStart(2, '0');
    return ${hh}:${mm}Z (~${mins}m);
    }
    function computeAge(year?: string | number): string {
    const y = Number(year);
    if (!y || y < 1950 || y > new Date().getUTCFullYear()) return 'N/A (ADS-B)';
    const age = Math.max(0.1, Number((new Date().getUTCFullYear() - y + 0.4).toFixed(1)));
    return ${age} yrs (${y});
    }
    export async function loadFlights(
    fetchFeed: (sq: number) => Promise<Array> = fetchSquawk,
    trackedCallsigns: Array = new Array(),
    ): Promise<{ flights: Array; live: boolean }> {
    try {
    const [sq7700, sq7600, sq7500, ...customGroups] = await Promise.all([
    fetchFeed(7700).catch(() => new Array()),
    fetchFeed(7600).catch(() => new Array()),
    fetchFeed(7500).catch(() => new Array()),
    ...trackedCallsigns.map((cs) => fetchCallsign(cs)),
    ]);
    const byHex = new Map<string, { raw: RawAircraft; forcedIncident: boolean }>();
    for (const a of [...sq7700, ...sq7600, ...sq7500]) {
    if (a.lat != null && a.lon != null) {
    byHex.set(a.hex, { raw: a, forcedIncident: false });
    }
    }
    for (const a of customGroups.flat()) {
    if (a.lat != null && a.lon != null && !byHex.has(a.hex)) {
    byHex.set(a.hex, { raw: a, forcedIncident: true });
    }
    }
    const entries = Array.from(byHex.values());
    if (!entries.length) {
    return { flights: new Array<Flight>(), live: true };
    }
    const routeInput = entries
    .filter((e) => e.raw.flight && e.raw.lat != null && e.raw.lon != null)
    .map((e) => ({
    callsign: e.raw.flight!.trim(),
    lat: e.raw.lat as number,
    lon: e.raw.lon as number,
    }));
    const routes = await fetchRouteset(routeInput);
    return {
    flights: entries.map(({ raw: a, forcedIncident }) => {
    const t = normalizeType(a.t, a.desc);
    const cs = (a.flight || a.r || a.hex).trim();
    const nearest = nearestAirport(a.lat as number, a.lon as number);
    const ap = AIRPORTS[nearest];
    const distNm = ap
    ? radiansToNm(greatCircleAngle(a.lat as number, a.lon as number, ap.lat, ap.lon))
    : 25;
    const gs = a.gs ?? 380;
    const alt = a.alt_baro === 'ground' ? 0 : Number(a.alt_baro) || 0;
    const route = routes[cs];
    const sq = Number(a.squawk);
    const validSq = sq === 7700 || sq === 7600 || sq === 7500 ? sq : 7700;
    return {
      id: a.hex,
        callsign: cs,
          registration: (a.r || a.hex.toUpperCase()).trim(),
            aircraftAge: computeAge(a.year),
              origin: route?.origin || 'ENROUTE',
                scheduledTime: route?.dest ? `Dest ${route.dest}` : 'Unscheduled / Diverting',
                  estimatedTime: formatEtaUtc(distNm, gs, alt),
                    incidentNote: forcedIncident ? 'NON-7700 TRACKED INCIDENT' : undefined,
                      icaoType: (a.t || '').toUpperCase(),
                        typeName: t.name,
                          shape: t.shape,
                            winglet: t.winglet,
                              size: t.size,
                                squawk: validSq,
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
}