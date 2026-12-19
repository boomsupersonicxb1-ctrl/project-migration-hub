import { createFileRoute } from '@tanstack/react-router';
const FEEDS = [
'https://api.adsb.lol/v2/sqk/',
'https://api.airplanes.live/v2/sqk/',
'https://opendata.adsb.fi/api/v2/sqk/',
];
const HUBS = [
{ code: 'LHR', lat: 51.4700, lon: -0.4543 },
{ code: 'LGW', lat: 51.1537, lon: -0.1821 },
{ code: 'STN', lat: 51.8860, lon: 0.2389 },
{ code: 'MAN', lat: 53.3537, lon: -2.2750 },
{ code: 'JFK', lat: 40.6413, lon: -73.7781 },
{ code: 'LAX', lat: 33.9416, lon: -118.4085 },
{ code: 'ORD', lat: 41.9742, lon: -87.9073 },
{ code: 'ATL', lat: 33.6407, lon: -84.4277 },
];
const LIVE_ATC: Record<string, { label: string; url: string }> = {
KJFK: { label: 'JFK Tower', url: 'https://s1-bos.liveatc.net/kjfk_twr' },
KLAX: { label: 'LAX Tower', url: 'https://s1-fmt2.liveatc.net/klax_twr' },
KORD: { label: 'ORD Tower', url: 'https://s1-bos.liveatc.net/kord_twr' },
KATL: { label: 'ATL Tower', url: 'https://s1-bos.liveatc.net/katl_twr' },
KDCA: { label: 'DCA Tower', url: 'https://s1-bos.liveatc.net/kdca1_twr' },
KSFO: { label: 'SFO Tower', url: 'https://s1-fmt2.liveatc.net/ksfo_twr' },
KEWR: { label: 'EWR Tower', url: 'https://s1-bos.liveatc.net/kewr_twr' },
KLGA: { label: 'LGA Tower', url: 'https://s1-bos.liveatc.net/klga_twr' },
KBOS: { label: 'BOS Tower', url: 'https://s1-bos.liveatc.net/kbos_twr' },
KMIA: { label: 'MIA Tower', url: 'https://s1-bos.liveatc.net/kmia_twr' },
KDEN: { label: 'DEN Tower', url: 'https://s1-fmt2.liveatc.net/kden_twr' },
KSEA: { label: 'SEA Tower', url: 'https://s1-fmt2.liveatc.net/ksea_twr' },
KDFW: { label: 'DFW Tower', url: 'https://s1-bos.liveatc.net/kdfw_twr' },
};
interface HistoryItem {
hex: string; callsign: string; type: string; squawk: string;
alt: number; vs: number; lat: number; lon: number; note: string;
firstSeen: number; lastSeen: number;
}
const alerted = new Set();
const faaAlerted = new Set();
const blackBox = new Map<string, HistoryItem>();
function metersBetween(lat1: number, lon1: number, lat2: number, lon2: number): number {
const R = 6371000;
const p1 = (lat1 * Math.PI) / 180;
const p2 = (lat2 * Math.PI) / 180;
const dp = ((lat2 - lat1) * Math.PI) / 180;
const dl = ((lon2 - lon1) * Math.PI) / 180;
const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function toIcao(rawCode: string): string {
const c = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
if (c.length === 4) return c;
const uk = new Set(['LHR', 'LGW', 'STN', 'LTN', 'MAN', 'BHX', 'EDI', 'GLA', 'BRS', 'NCL', 'BFS', 'LCY']);
if (uk.has(c)) return 'EG' + c;
return 'K' + c;
}
function plainEnglishWeather(raw: string): string {
if (!raw) return 'Weather report currently unavailable for this airport.';
const s = new Array();
if (raw.includes('SN')) s.push("❄️ It's snowing at this airport right now.");
else if (raw.includes('FZRA') || raw.includes('FZDZ')) s.push('🧊 Freezing rain / icing reported right now.');
else if (raw.includes('TS')) s.push('⛈️ Thunderstorms active near this airport right now.');
else if (raw.includes('+RA')) s.push('🌧️ Heavy rain at this airport right now.');
else if (raw.includes('RA') || raw.includes('DZ')) s.push("🌧️ It's raining at this airport right now.");
else if (raw.includes('FG') || raw.includes('BR')) s.push('🌫️ Heavy fog and low visibility on the runways.');
else s.push('☀️ Clear weather with no active storms or rain.');
const wm = raw.match(/\b(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT\b/);
if (wm) {
const dir = wm;
const spd = Number(wm || 0);
const gust = Number(wm || 0);
if (gust >= 30) s.push('⚠️ Strong gusts up to ' + gust + ' kt from ' + dir + '°.');
else if (spd >= 20) s.push('💨 Breezy winds at ' + spd + ' kt from ' + dir + '°.');
else s.push('Light winds at ' + spd + ' kt from ' + dir + '°.');
}
return s.join(' ');
}
function humanizeFaaReason(raw: string): string {
const r = raw.toLowerCase();
if (r.includes('thunderstorm') || r.includes('tstorm')) return 'thunderstorms';
if (r.includes('snow') || r.includes('ice')) return 'snow and ice';
if (r.includes('rain')) return 'heavy rain';
if (r.includes('wind')) return 'strong winds';
if (r.includes('fog') || r.includes('low ceilings') || r.includes('visibility')) return 'low visibility / fog';
if (r.includes('volume')) return 'heavy air traffic volume';
if (r.includes('staffing')) return 'ATC staffing shortages';
return r;
}
async function fetchAllFaaAlerts() {
const alerts = new Array<{ key: string; arpt: string; title: string; body: string }>();
try {
const r = await fetch('https://nasstatus.faa.gov/api/airport-status-information', { headers: { 'User-Agent': 'Squawk3D/1.0' } });
if (!r.ok) return alerts;
const xml = await r.text();
for (const m of Array.from(xml.matchAll(/<Ground_Stop>([\s\(\S \)]?)</Ground_Stop>/g))) {
const block = m || '';
const arpt = block.match(/([^<]+)</ARPT>/)?. || '';
const reason = humanizeFaaReason(block.match(/([^<]+)</Reason>/)?. || 'weather');
if (arpt) alerts.push({ key: 'GS-' + arpt + '-' + reason, arpt, title: '🚨 Ground stop at ' + arpt + ' right now due to ' + reason, body: 'FAA Ground Stop active at ' + arpt + ' due to ' + reason + '.' });
}
for (const m of Array.from(xml.matchAll(/<Ground_Delay>([\s\(\S \)]?)</Ground_Delay>/g))) {
const block = m || '';
const arpt = block.match(/([^<]+)</ARPT>/)?. || '';
const avg = block.match(/([^<]+)</Avg>/)?. || '';
const reason = humanizeFaaReason(block.match(/([^<]+)</Reason>/)?. || 'weather');
if (arpt) alerts.push({ key: 'GD-' + arpt + '-' + reason, arpt, title: '🛑 Ground delay at ' + arpt + ' (' + avg + ' avg) due to ' + reason, body: 'FAA Ground Delay at ' + arpt + ' averaging ' + avg + ' due to ' + reason + '.' });
}
} catch { /* ignore */ }
return alerts;
}
async function pullSquawk(sq: number) {
    const results = await Promise.all(
    FEEDS.map(async (base) => {
    try {
    const r = await fetch(base + sq, { headers: { 'User-Agent': 'Squawk3D/1.0' } });
    if (!r.ok) return new Array<Record<string, unknown>>();
    const j = await r.json();
    return Array.isArray(j.ac) ? j.ac : Array.isArray(j.aircraft) ? j.aircraft : new Array<Record<string, unknown>>();
    } catch { return new Array<Record<string, unknown>>(); }
    }),
    );
    const map = new Map<string, Record<string, unknown>>();
    for (const list of results) {
    for (const a of list) {
    if (a && a.hex && a.lat != null && a.lon != null) map.set(String(a.hex), { ...(map.get(String(a.hex)) || {}), ...a });
    }
    }
    return Array.from(map.values());
    }
    async function detectRunwayIncidents() {
    const incidents = new Array<Record<string, unknown>>();
    await Promise.all(
    HUBS.map(async (hub) => {
    try {
    const r = await fetch('https://api.adsb.lol/v2/lat/' + hub.lat + '/lon/' + hub.lon + '/dist/3');
    if (!r.ok) return;
    const j = await r.json();
    const ac: Array<Record<string, unknown>> = Array.isArray(j.ac) ? j.ac : new Array<Record<string, unknown>>();
    const moving = ac.filter((a) => a.alt_baro === 'ground' && a.lat != null && a.lon != null && Number(a.gs || 0) >= 8);
    for (let i = 0; i < moving.length; i++) {
    for (let k = i + 1; k < moving.length; k++) {
    const dist = metersBetween(Number(moving[i].lat), Number(moving[i].lon), Number(moving[k].lat), Number(moving[k].lon));
    if (dist < 45 && Math.max(Number(moving[i].gs || 0), Number(moving[k].gs || 0)) >= 20) {
    const note = 'RUNWAY PROXIMITY (' + Math.round(dist) + 'm) AT ' + hub.code;
    incidents.push({ ...moving[i], squawk: '7700', incidentNote: note }, { ...moving[k], squawk: '7700', incidentNote: note });
    }
    }
    }
    } catch { /* ignore */ }
    }),
    );
    return incidents;
    }
    export const Route = createFileRoute('/api/squawk')({
    server: {
    handlers: {
    GET: async ({ request }: { request: Request }) => {
    const url = new URL(request.url);
    const airport = url.searchParams.get('airport');
    const feed = url.searchParams.get('feed');
    const topic = url.searchParams.get('topic');
    if (airport) {
      const icao = toIcao(airport);
        const shortCode = icao.replace(/^K/, '');
          const isUs = icao.startsWith('K') && icao.length === 4;
            const [metarRes, faaAlerts] = await Promise.all([
                fetch('https://aviationweather.gov/api/data/metar?ids=' + icao + '&format=json', { headers: { 'User-Agent': 'Squawk3D/1.0' } })
                      .then((r) => r.json()).catch(() => new Array<Record<string, unknown>>()),
                          isUs ? fetchAllFaaAlerts() : Promise.resolve(new Array<{ key: string; arpt: string; title: string; body: string }>()),
                            ]);
                              const item = Array.isArray(metarRes) && metarRes ? metarRes : {};
                                const raw = item.rawOb ? String(item.rawOb) : '';
                                  const atc = LIVE_ATC[icao] || null;
                                    const matched = faaAlerts.filter((a) => a.arpt === shortCode);
                                      const faaSummary = isUs
                                          ? matched.length ? matched.map((m) => m.title.replace(/^[^\w]+/, '')).join(' · ') : '✅ FAA Ops Normal: No Ground Stops or Ground Delays at ' + shortCode + '.'
                                              : 'Non-U.S. airport · Live weather & airfield flow active.';
                                                return Response.json({
                                                    icao, name: item.name ? String(item.name) : icao,
                                                        lat: item.lat != null ? Number(item.lat) : null, lon: item.lon != null ? Number(item.lon) : null,
                                                            weatherSummary: plainEnglishWeather(raw), faaSummary,
                                                                atcLabel: atc ? atc.label : 'No LiveATC feed (UK/restricted)', atcStreamUrl: atc ? atc.url : null,
                                                                  });
                                                                  }

                                                                  if (feed === 'history') {
                                                                    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
                                                                      for (const [k, item] of blackBox.entries()) if (item.lastSeen < cutoff) blackBox.delete(k);
                                                                        return Response.json({ history: Array.from(blackBox.values()).sort((a, b) => b.lastSeen - a.lastSeen) });
                                                                        }

                                                                        if (feed === 'x') {
                                                                          try {
                                                                              const r = await fetch('https://syndication.twitter.com/srv/timeline-profile/screen-name/Runway_ReportUK', { headers: { 'User-Agent': 'Mozilla/5.0' } });
                                                                                  const html = await r.text();
                                                                                      const posts = Array.from(html.matchAll(/"full_text":"([^"]+)"/g)).slice(0, 8).map((m) => (m || '').replace(/\\n/g, ' ').replace(/https:\/\/t\.co\/\w+/g, '').trim());
                                                                                          return Response.json({ posts });
                                                                                            } catch { return Response.json({ posts: new Array<string>() }); }
                                                                                            }

                                                                                            const [s77, s76, s75, rwy, faaAlerts] = await Promise.all([pullSquawk(7700), pullSquawk(7600), pullSquawk(7500), detectRunwayIncidents(), fetchAllFaaAlerts()]);
                                                                                            const merged = new Map<string, Record<string, unknown>>();
                                                                                            for (const a of [...s77, ...s76, ...s75, ...rwy]) if (a && a.hex) merged.set(String(a.hex), { ...(merged.get(String(a.hex)) || {}), ...a });
                                                                                            const all = Array.from(merged.values());
                                                                                            const now = Date.now();

                                                                                            for (const a of all) {
                                                                                              const hex = String(a.hex);
                                                                                                const alt = a.alt_baro === 'ground' ? 0 : Number(a.alt_baro) || 0;
                                                                                                  const vs = Number(a.baro_rate || a.geom_rate || 0);
                                                                                                    const prev = blackBox.get(hex);
                                                                                                      blackBox.set(hex, {
                                                                                                          hex, callsign: String(a.flight || a.r || hex).trim(), type: String(a.t || 'AIRCRAFT'), squawk: String(a.squawk || '7700'),
                                                                                                              alt, vs: prev && Math.abs(prev.vs) > Math.abs(vs) ? prev.vs : vs, lat: Number(a.lat || 0), lon: Number(a.lon || 0),
                                                                                                                  note: a.incidentNote ? String(a.incidentNote) : 'SQK ' + String(a.squawk || '7700'), firstSeen: prev ? prev.firstSeen : now, lastSeen: now,
                                                                                                                    });
                                                                                                                    }

                                                                                                                    if (topic) {
                                                                                                                      for (const a of all) {
                                                                                                                          const hex = String(a.hex);
                                                                                                                              if (!alerted.has(hex)) {
                                                                                                                                    alerted.add(hex);
                                                                                                                                          const cs = String(a.flight || a.r || hex).trim();
                                                                                                                                                const note = a.incidentNote ? String(a.incidentNote) : 'SQK ' + String(a.squawk || '7700');
                                                                                                                                                      await fetch('https://ntfy.sh/' + encodeURIComponent(topic), {
                                                                                                                                                              method: 'POST',
                                                                                                                                                                      headers: {
                                                                                                                                                                                Title: '🚨 ' + note + ': ' + cs,
                                                                                                                                                                                          Priority: 'urgent',
                                                                                                                                                                                                    Tags: 'airplane,rotating_light',
                                                                                                                                                                                                              Click: 'https://squawk3d.vercel.app/?focus=' + hex,
                                                                                                                                                                                                                      },
                                                                                                                                                                                                                              body: 'Live alert on Squawk3D (@Runway_ReportUK). Tap to open 3D view & live ATC.',
                                                                                                                                                                                                                                    }).catch(() => {});
                                                                                                                                                                                                                                        }
                                                                                                                                                                                                                                          }
                                                                                                                                                                                                                                            for (const fa of faaAlerts) {
                                                                                                                                                                                                                                                if (!faaAlerted.has(fa.key)) {
                                                                                                                                                                                                                                                      faaAlerted.add(fa.key);
                                                                                                                                                                                                                                                            await fetch('https://ntfy.sh/' + encodeURIComponent(topic), {
                                                                                                                                                                                                                                                                    method: 'POST',
                                                                                                                                                                                                                                                                            headers: {
                                                                                                                                                                                                                                                                                      Title: fa.title,
                                                                                                                                                                                                                                                                                                Priority: 'high',
                                                                                                                                                                                                                                                                                                          Tags: 'warning,airplane',
                                                                                                                                                                                                                                                                                                                    Click: 'https://squawk3d.vercel.app/?airport=' + fa.arpt,
                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                    body: fa.body,
                                                                                                                                                                                                                                                                                                                                          }).catch(() => {});
                                                                                                                                                                                                                                                                                                                                              }
                                                                                                                                                                                                                                                                                                                                                }
                                                                                                                                                                                                                                                                                                                                                }

                                                                                                                                                                                                                                                                                                                                                return Response.json({ ac: all, faa: faaAlerts });
                                                                                                                                                                                                                                                                                                                                                },
                                                                                                                                                                                                                                                                                                                                                },
                                                                                                                                                                                                                                                                                                                                                },
                                                                                                                                                                                                                                                                                                                                                });