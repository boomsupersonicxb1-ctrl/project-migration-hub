import { createFileRoute } from '@tanstack/react-router';
const FEEDS = [
'https://api.adsb.lol/v2/sqk/',
'https://api.airplanes.live/v2/sqk/',
'https://opendata.adsb.fi/api/v2/sqk/',
];
const SCAN_HUBS = [
{ code: 'LHR', lat: 51.4700, lon: -0.4543 },
{ code: 'LGW', lat: 51.1537, lon: -0.1821 },
{ code: 'MAN', lat: 53.3537, lon: -2.2750 },
{ code: 'JFK', lat: 40.6413, lon: -73.7781 },
{ code: 'LAX', lat: 33.9416, lon: -118.4085 },
{ code: 'ORD', lat: 41.9742, lon: -87.9073 },
{ code: 'ATL', lat: 33.6407, lon: -84.4277 },
{ code: 'DFW', lat: 32.8998, lon: -97.0403 },
{ code: 'SEA', lat: 47.4502, lon: -122.3088 },
{ code: 'DCA', lat: 38.8512, lon: -77.0402 },
];
const PERMANENT_NO_FLY: Array<GeoJSON.Feature> = [
{ type: 'Feature', properties: { kind: 'NO-FLY', name: 'P-56A/B Washington DC' }, geometry: { type: 'Polygon', coordinates: [[[-77.078, 38.885], [-77.005, 38.885], [-77.005, 38.918], [-77.078, 38.918], [-77.078, 38.885]]] } },
{ type: 'Feature', properties: { kind: 'NO-FLY', name: 'P-40 Camp David' }, geometry: { type: 'Polygon', coordinates: [[[-77.52, 39.61], [-77.41, 39.61], [-77.41, 39.69], [-77.52, 39.69], [-77.52, 39.61]]] } },
{ type: 'Feature', properties: { kind: 'NO-FLY', name: 'R-4808N Groom Lake / Area 51' }, geometry: { type: 'Polygon', coordinates: [[[-116.05, 37.10], [-115.55, 37.10], [-115.55, 37.45], [-116.05, 37.45], [-116.05, 37.10]]] } },
{ type: 'Feature', properties: { kind: 'NO-FLY', name: 'EGR157/158 Central London & Windsor' }, geometry: { type: 'Polygon', coordinates: [[[-0.165, 51.490], [-0.115, 51.490], [-0.115, 51.518], [-0.165, 51.518], [-0.165, 51.490]]] } },
{ type: 'Feature', properties: { kind: 'NO-FLY', name: 'LF-P23 Paris City' }, geometry: { type: 'Polygon', coordinates: [[]] } },
];
const TFR_PLACES: Array<{ key: string; lat: number; lon: number; nm: number }> = [
{ key: 'DISNEYLAND', lat: 33.8121, lon: -117.9190, nm: 3 },
{ key: 'DISNEY WORLD', lat: 28.3852, lon: -81.5639, nm: 3 },
{ key: 'WEST PALM BEACH', lat: 26.6771, lon: -80.0370, nm: 10 },
{ key: 'PALM BEACH', lat: 26.6771, lon: -80.0370, nm: 10 },
{ key: 'WASHINGTON', lat: 38.8977, lon: -77.0365, nm: 15 },
{ key: 'BROWNSVILLE', lat: 25.9972, lon: -97.1561, nm: 8 },
{ key: 'MCGREGOR', lat: 31.3983, lon: -97.4622, nm: 5 },
{ key: 'ATLANTA', lat: 33.7490, lon: -84.3880, nm: 4 },
{ key: 'SALT LAKE CITY', lat: 40.7608, lon: -111.8910, nm: 4 },
{ key: 'NASHVILLE', lat: 36.1627, lon: -86.7816, nm: 4 },
{ key: 'SANTA FE', lat: 35.6870, lon: -105.9378, nm: 4 },
{ key: 'PASADENA', lat: 34.1478, lon: -118.1445, nm: 4 },
{ key: 'AUSTIN', lat: 30.2672, lon: -97.7431, nm: 5 },
{ key: 'CINCINNATI', lat: 39.1031, lon: -84.5120, nm: 5 },
{ key: 'ARLINGTON', lat: 32.7357, lon: -97.1081, nm: 4 },
{ key: 'BELGRADE', lat: 45.7772, lon: -111.1766, nm: 5 },
{ key: 'NEW ORLEANS', lat: 29.9511, lon: -90.0715, nm: 4 },
{ key: 'DALLAS', lat: 32.7767, lon: -96.7970, nm: 4 },
{ key: 'KEY WEST', lat: 24.5551, lon: -81.7800, nm: 6 },
{ key: 'GRAND FORKS', lat: 47.9611, lon: -97.4012, nm: 6 },
{ key: 'BEALE AFB', lat: 39.1361, lon: -121.4366, nm: 6 },
{ key: 'ANDERSEN AFB', lat: 13.5840, lon: 144.9245, nm: 8 },
];
function circlePolygon(lat: number, lon: number, radiusNm: number, label = 'TFR'): GeoJSON.Feature {
const pts: Array<[number, number]> = [];
const rDegLat = radiusNm / 60;
const rDegLon = radiusNm / (60 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
for (let i = 0; i <= 24; i++) {
const a = (i / 24) * Math.PI * 2;
pts.push([lon + Math.cos(a) * rDegLon, lat + Math.sin(a) * rDegLat]);
}
return { type: 'Feature', properties: { kind: 'TFR', label }, geometry: { type: 'Polygon', coordinates: [pts] } };
}
async function fetchLiveTfrs(): Promise<Array<GeoJSON.Feature>> {
const out: Array<GeoJSON.Feature> = [];
const seen = new Set();
try {
const r = await fetch('https://tfr.faa.gov/tfrapi/exportTfrList', { headers: { 'User-Agent': 'Squawk3D/1.0' } });
if (r.ok) {
const list = await r.json();
if (Array.isArray(list)) {
for (const item of list) {
const desc = String(item.description || '').toUpperCase();
for (const p of TFR_PLACES) {
if (desc.includes(p.key) && !seen.has(p.key)) {
seen.add(p.key);
out.push(circlePolygon(p.lat, p.lon, p.nm, String(item.notam_id || p.key)));
}
}
}
}
}
} catch { /* fallback below */ }
if (out.length === 0) {
for (const p of TFR_PLACES.slice(0, 8)) out.push(circlePolygon(p.lat, p.lon, p.nm, p.key));
}
return out;
}
interface ArchiveRecord {
  id: string; callsign: string; type: string; registration: string; origin: string; dest: string;
  incidentNote: string; acarsRaw?: string; lat: number; lon: number; alt: number; gs: number; vs: number; squawk: number; timestamp: number;
  }
  const alertedIds = new Set();
  const lowApproachSeen = new Map<string, number>();
  const landedAt = new Map<string, { t: number; lat: number; lon: number }>();
  const acarsByCallsign = new Map<string, string>();
  const archive = new Map<string, ArchiveRecord>();
  function metersBetween(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  async function fetchFaaNewsQuote(callsign: string, airportCode: string): Promise<string> {
  const mirrors = ['https://nitter.net/FAANews/rss', 'https://xcancel.com/FAANews/rss'];
  const numMatch = callsign.match(/\d{2,4}/);
  const fltNum = numMatch ? numMatch[0] : '';
  for (const url of mirrors) {
  try {
  const r = await fetch(url, { headers: { 'User-Agent': 'Squawk3D/1.0' } });
  if (!r.ok) continue;
  const xml = await r.text();
  const items = xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/g) || [];
  for (const it of items.slice(0, 15)) {
  const desc = (it.match(/<description\b[^>]*>([\s\S]*?)<\/description>/)?.[1] || '')
  .replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const upper = desc.toUpperCase();
  if ((fltNum && upper.includes('FLIGHT ' + fltNum)) || (airportCode && upper.includes(airportCode))) return desc.slice(0, 320);
  }
  } catch { /* try next */ }
  }
  return 'No comment by the FAA.';
  }
  async function pullSquawk(sq: number) {
  const results = await Promise.all(
  FEEDS.map(async (base) => {
  try {
  const r = await fetch(base + sq, { headers: { 'User-Agent': 'Squawk3D/1.0' } });
  if (!r.ok) return [];
  const j = await r.json();
  return Array.isArray(j.ac) ? j.ac : Array.isArray(j.aircraft) ? j.aircraft : [];
  } catch { return []; }
  }),
  );
  const map = new Map<string, Record<string, unknown>>();
  for (const list of results) {
  for (const a of list) {
  if (a && a['hex'] && a['lat'] != null && a['lon'] != null) map.set(String(a['hex']), { ...(map.get(String(a['hex'])) || {}), ...a });
  }
  }
  return Array.from(map.values());
  }
  async function scanSilentAnomalies() {
  const found: Array<Record<string, unknown>> = [];
  const now = Date.now();
  await Promise.all(
  SCAN_HUBS.map(async (hub) => {
  try {
  const r = await fetch('https://api.adsb.lol/v2/lat/' + hub.lat + '/lon/' + hub.lon + '/dist/12');
  if (!r.ok) return;
  const j = await r.json();
  const ac: Array<Record<string, unknown>> = Array.isArray(j.ac) ? j.ac : [];
  for (const a of ac) {
  if (!a['hex'] || a['lat'] == null || a['lon'] == null) continue;
  const hex = String(a['hex']);
  const isGnd = a['alt_baro'] === 'ground';
  const alt = isGnd ? 0 : Number(a['alt_baro'] || 0);
  const vs = Number(a['baro_rate'] || a['geom_rate'] || 0);
  const gs = Number(a['gs'] || 0);
  if (!isGnd && alt > 6000 && vs <= -3800) found.push({ ...a, squawk: '7700', incidentNote: 'RAPID DESCENT (' + Math.round(vs) + ' fpm) NEAR ' + hub.code });
  if (!isGnd && alt > 100 && alt < 1600 && vs < -300) lowApproachSeen.set(hex, now);
  const seenLow = lowApproachSeen.get(hex);
  if (!isGnd && seenLow && now - seenLow < 180_000 && alt < 3500 && vs >= 1800) {
  lowApproachSeen.delete(hex);
  found.push({ ...a, squawk: '7700', incidentNote: 'GO-AROUND / ABORTED LANDING AT ' + hub.code });
  }
  if (isGnd && gs >= 85) landedAt.set(hex, { t: now, lat: Number(a['lat']), lon: Number(a['lon']) });
  const touch = landedAt.get(hex);
  if (isGnd && touch && gs <= 2 && now - touch.t >= 90_000) {
  const moved = metersBetween(touch.lat, touch.lon, Number(a['lat']), Number(a['lon']));
  if (moved > 400 && moved < 3200) found.push({ ...a, squawk: '7700', incidentNote: 'RUNWAY EXCURSION / DISABLED ON RWY AT ' + hub.code });
  }
  }
  const ground = ac.filter((a) => a['alt_baro'] === 'ground' && a['lat'] != null && a['lon'] != null && Number(a['gs'] || 0) >= 6);
  for (let i = 0; i < ground.length; i++) {
  for (let k = i + 1; k < ground.length; k++) {
  const first = ground[i];
  const second = ground[k];
  if (!first || !second) continue;
  const dist = metersBetween(Number(first['lat']), Number(first['lon']), Number(second['lat']), Number(second['lon']));
  if (dist < 42 && Math.max(Number(first['gs'] || 0), Number(second['gs'] || 0)) >= 15) {
  const note = 'GROUND COLLISION / PROXIMITY (' + Math.round(dist) + 'm) AT ' + hub.code;
  found.push({ ...ground[i], squawk: '7700', incidentNote: note }, { ...ground[k], squawk: '7700', incidentNote: note });
  }
  }
  }
  } catch { /* ignore */ }
  }),
  );
  return found;
  }
  export const Route = createFileRoute('/api/squawk')({
  server: {
  handlers: {
  GET: async ({ request }: { request: Request }) => {
  const url = new URL(request.url);
  if (url.searchParams.get('airspace') === '1') {
  const tfrs = await fetchLiveTfrs();
  return Response.json({ tfrs, noFlyZones: PERMANENT_NO_FLY });
  }
  const topic = url.searchParams.get('topic');
  const faaCs = url.searchParams.get('faa');
  const faaAp = url.searchParams.get('ap') || '';
  const acarsMsg = url.searchParams.get('acars');
  const acarsCs = (url.searchParams.get('cs') || '').toUpperCase().trim();
  const historyTier = url.searchParams.get('history');
  const now = Date.now();
  if (faaCs) return Response.json({ statement: await fetchFaaNewsQuote(faaCs.toUpperCase(), faaAp.toUpperCase()) });
  if (acarsMsg && acarsCs) acarsByCallsign.set(acarsCs, acarsMsg);
  if (historyTier) {
    const maxAge = historyTier === '365d' ? 365 * 86400_000 : 30 * 86400_000;
      const list = Array.from(archive.values()).filter((r) => now - r.timestamp <= maxAge).sort((a, b) => b.timestamp - a.timestamp);
        return Response.json({ history: list });
        }

        const [s77, s76, s75, anomalies] = await Promise.all([pullSquawk(7700), pullSquawk(7600), pullSquawk(7500), scanSilentAnomalies()]);
        const merged = new Map<string, Record<string, unknown>>();
        for (const a of [...s77, ...s76, ...s75, ...anomalies]) {
          if (a && a['hex']) merged.set(String(a['hex']), { ...(merged.get(String(a['hex'])) || {}), ...a });
          }
          const all = Array.from(merged.values()).map((a) => {
            const cs = String(a['flight'] || a['r'] || a['hex'] || '').trim().toUpperCase();
              const acarsRaw = acarsByCallsign.get(cs);
                return acarsRaw ? { ...a, acarsRaw } : a;
                });

                for (const a of all) {
                  const hex = String(a['hex']);
                    const cs = String(a['flight'] || a['r'] || hex).trim();
                      const note = a['incidentNote'] ? String(a['incidentNote']) : 'SQK ' + String(a['squawk'] || '7700');
                        const prev = archive.get(hex);
                          archive.set(hex, {
                              id: hex, callsign: cs, type: String(a['t'] || 'AIRCRAFT'), registration: String(a['r'] || 'N/A'),
                                  origin: prev?.origin || '---', dest: prev?.dest || '---', incidentNote: note,
                                      ...((a['acarsRaw'] || prev?.acarsRaw) ? { acarsRaw: a['acarsRaw'] ? String(a['acarsRaw']) : prev!.acarsRaw! } : {}),
                                          lat: Number(a['lat'] || 0), lon: Number(a['lon'] || 0), alt: a['alt_baro'] === 'ground' ? 0 : Number(a['alt_baro']) || 0,
                                              gs: Number(a['gs'] || 0), vs: Number(a['baro_rate'] || a['geom_rate'] || 0), squawk: Number(a['squawk'] || 7700), timestamp: now,
                                                });
                                                  if (topic && !alertedIds.has(hex)) {
                                                      alertedIds.add(hex);
                                                          await fetch('https://ntfy.sh/' + encodeURIComponent(topic), {
                                                                method: 'POST',
                                                                      headers: { Title: '🚨 ' + note + ': ' + cs, Priority: 'urgent', Tags: 'airplane,rotating_light', Click: 'https://squawk3d.vercel.app/?focus=' + hex },
                                                                            body: 'Live onboard incident detected on Squawk3D.',
                                                                                }).catch(() => {});
                                                                                  }
                                                                                  }
                                                                                  return Response.json({ ac: all });
                                                                                  },
                                                                                  },
                                                                                  },
                                                                                  });