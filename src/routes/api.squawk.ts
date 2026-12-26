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
interface ArchiveRecord {
id: string;
callsign: string;
type: string;
registration: string;
origin: string;
dest: string;
incidentNote: string;
acarsRaw?: string | undefined;
faaStatement?: string;
lat: number;
lon: number;
alt: number;
gs: number;
vs: number;
squawk: number;
timestamp: number;
trail: Array<{ t: number; lat: number; lon: number; alt: number; hdg: number; gs: number }>;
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
const fltNum = numMatch?.[0] ?? '';
for (const url of mirrors) {
try {
const r = await fetch(url, { headers: { 'User-Agent': 'Squawk3D/1.0' } });
if (!r.ok) continue;
const xml = await r.text();
const items = xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/g) || [];
for (const it of items.slice(0, 15)) {
const desc = (it.match(/<description\b[^>]*>([\s\S]*?)<\/description>/)?.[1] || '')
.replace(/<!\[CDATA\[|\]\]>/g, '')
.replace(/<[^>]+>/g, ' ')
.replace(/\s+/g, ' ')
.trim();
const upper = desc.toUpperCase();
if ((fltNum && upper.includes('FLIGHT ' + fltNum)) || (airportCode && upper.includes(airportCode))) {
return desc.slice(0, 320);
}
}
} catch { /* try next mirror */ }
}
return 'No comment by the FAA.';
}
async function pullSquawk(sq: number) {
  const results = await Promise.all(
  FEEDS.map(async (base) => {
  try {
  const r = await fetch(base + sq, { headers: { 'User-Agent': 'Squawk3D/1.0' } });
  if (!r.ok) return new Array<Record<string, unknown>>();
  const j = await r.json();
  return Array.isArray(j['ac']) ? j['ac'] : Array.isArray(j['aircraft']) ? j['aircraft'] : new Array<Record<string, unknown>>();
  } catch { return new Array<Record<string, unknown>>(); }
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
  const found = new Array<Record<string, unknown>>();
  const now = Date.now();
  await Promise.all(
  SCAN_HUBS.map(async (hub) => {
  try {
  const r = await fetch('https://api.adsb.lol/v2/lat/' + hub.lat + '/lon/' + hub.lon + '/dist/12');
  if (!r.ok) return;
  const j = await r.json();
  const ac: Array<Record<string, unknown>> = Array.isArray(j['ac']) ? j['ac'] : new Array<Record<string, unknown>>();
  for (const a of ac) {
  if (!a['hex'] || a['lat'] == null || a['lon'] == null) continue;
  const hex = String(a['hex']);
  const isGnd = a['alt_baro'] === 'ground';
  const alt = isGnd ? 0 : Number(a['alt_baro'] || 0);
  const vs = Number(a['baro_rate'] || a['geom_rate'] || 0);
  const gs = Number(a['gs'] || 0);
  if (!isGnd && alt > 6000 && vs <= -3800) {
  found.push({ ...a, squawk: '7700', incidentNote: 'RAPID DESCENT (' + Math.round(vs) + ' fpm) NEAR ' + hub.code });
  }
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
  if (moved > 400 && moved < 3200) {
  found.push({ ...a, squawk: '7700', incidentNote: 'RUNWAY EXCURSION / DISABLED ON RWY AT ' + hub.code });
  }
  }
  }
  const ground = ac.filter((a) => a['alt_baro'] === 'ground' && a['lat'] != null && a['lon'] != null && Number(a['gs'] || 0) >= 6);
  for (let i = 0; i < ground.length; i++) {
  for (let k = i + 1; k < ground.length; k++) {
  const dist = metersBetween(Number(ground[i]!['lat']), Number(ground[i]!['lon']), Number(ground[k]!['lat']), Number(ground[k]!['lon']));
  if (dist < 42 && Math.max(Number(ground[i]!['gs'] || 0), Number(ground[k]!['gs'] || 0)) >= 15) {
  const note = 'GROUND COLLISION / PROXIMITY (' + Math.round(dist) + 'm) AT ' + hub.code;
  found.push({ ...ground[i], squawk: '7700', incidentNote: note }, { ...ground[k], squawk: '7700', incidentNote: note });
  }
  }
  }
  } catch { /* ignore hub timeout */ }
  }),
  );
  return found;
  }
  export const Route = createFileRoute('/api/squawk')({
  server: {
  handlers: {
  GET: async ({ request }: { request: Request }) => {
  const url = new URL(request.url);
  const topic = url.searchParams.get('topic');
  const faaCs = url.searchParams.get('faa');
  const faaAp = url.searchParams.get('ap') || '';
  const acarsMsg = url.searchParams.get('acars');
  const acarsCs = (url.searchParams.get('cs') || '').toUpperCase().trim();
  const historyTier = url.searchParams.get('history');
  const now = Date.now();
  if (faaCs) {
    const quote = await fetchFaaNewsQuote(faaCs.toUpperCase(), faaAp.toUpperCase());
      return Response.json({ statement: quote });
      }

      if (acarsMsg && acarsCs) {
        acarsByCallsign.set(acarsCs, acarsMsg);
        }

        if (historyTier) {
          const maxAge = historyTier === '365d' ? 365 * 86400_000 : 30 * 86400_000;
            const list = Array.from(archive.values()).filter((r) => now - r.timestamp <= maxAge).sort((a, b) => b.timestamp - a['timestamp']);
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
                                const trail = prev ? [...prev.trail] : new Array<{ t: number; lat: number; lon: number; alt: number; hdg: number; gs: number }>();
                                  trail.push({ t: now, lat: Number(a['lat'] || 0), lon: Number(a['lon'] || 0), alt: a['alt_baro'] === 'ground' ? 0 : Number(a['alt_baro']) || 0, hdg: Number(a['track'] || 0), gs: Number(a['gs'] || 0) });
                                    archive.set(hex, {
                                        id: hex, callsign: cs, type: String(a['t'] || 'AIRCRAFT'), registration: String(a['r'] || 'N/A'),
                                            origin: prev?.origin || '---', dest: prev?.dest || '---', incidentNote: note,
                                                acarsRaw: a['acarsRaw'] ? String(a['acarsRaw']) : prev?.acarsRaw,
                                                    lat: Number(a['lat'] || 0), lon: Number(a['lon'] || 0), alt: a['alt_baro'] === 'ground' ? 0 : Number(a['alt_baro']) || 0,
                                                        gs: Number(a['gs'] || 0), vs: Number(a['baro_rate'] || a['geom_rate'] || 0), squawk: Number(a['squawk'] || 7700),
                                                            timestamp: now, trail: trail.slice(-240),
                                                              });

                                                                if (topic && !alertedIds.has(hex)) {
                                                                    alertedIds.add(hex);
                                                                        await fetch('https://ntfy.sh/' + encodeURIComponent(topic), {
                                                                              method: 'POST',
                                                                                    headers: { Title: '🚨 ' + note + ': ' + cs, Priority: 'urgent', Tags: 'airplane,rotating_light', Click: 'https://squawk3d.vercel.app/?focus=' + hex },
                                                                                          body: 'Live onboard incident detected on Squawk3D. Tap to view 3D plane & details.',
                                                                                              }).catch(() => {});
                                                                                                }
                                                                                                }

                                                                                                return Response.json({ ac: all });
                                                                                                },
                                                                                                },
                                                                                                },
                                                                                                });