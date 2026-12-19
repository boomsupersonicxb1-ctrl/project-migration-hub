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
    const alerted = new Set();
    function metersBetween(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371000;
    const p1 = (lat1 * Math.PI) / 180;
    const p2 = (lat2 * Math.PI) / 180;
    const dp = ((lat2 - lat1) * Math.PI) / 180;
    const dl = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
    async function pullSquawk(sq: number) {
    const results = await Promise.all(
    FEEDS.map(async (base) => {
    try {
    const r = await fetch(base + sq, { headers: { 'User-Agent': 'Squawk3D/1.0' } });
    if (!r.ok) return new Array<Record<string, unknown>>();
    const j = await r.json();
    return Array.isArray(j.ac) ? j.ac : Array.isArray(j.aircraft) ? j.aircraft : new Array<Record<string, unknown>>();
    } catch {
    return new Array<Record<string, unknown>>();
    }
    }),
    );
    const map = new Map<string, Record<string, unknown>>();
    for (const list of results) {
    for (const a of list) {
    if (a && a.hex && a.lat != null && a.lon != null) {
    map.set(String(a.hex), { ...(map.get(String(a.hex)) || {}), ...a });
    }
    }
    }
    return Array.from(map.values());
    }
    async function detectRunwayIncidents(): Promise<Array<Record<string, unknown>>> {
    const incidents = new Array<Record<string, unknown>>();
    await Promise.all(
    HUBS.map(async (hub) => {
    try {
    const r = await fetch('https://api.adsb.lol/v2/lat/' + hub.lat + '/lon/' + hub.lon + '/dist/3');
    if (!r.ok) return;
    const j = await r.json();
    const ac: Array<Record<string, unknown>> = Array.isArray(j.ac) ? j.ac : new Array<Record<string, unknown>>();
    const movingGround = ac.filter(
    (a) => a.alt_baro === 'ground' && a.lat != null && a.lon != null && Number(a.gs || 0) >= 8,
    );
    for (let i = 0; i < movingGround.length; i++) {
    for (let k = i + 1; k < movingGround.length; k++) {
    const a = movingGround[i];
    const b = movingGround[k];
    const dist = metersBetween(Number(a.lat), Number(a.lon), Number(b.lat), Number(b.lon));
    const maxGs = Math.max(Number(a.gs || 0), Number(b.gs || 0));
    if (dist < 45 && maxGs >= 20) {
    const note = 'RUNWAY PROXIMITY (' + Math.round(dist) + 'm) AT ' + hub.code;
    incidents.push({ ...a, squawk: '7700', incidentNote: note });
    incidents.push({ ...b, squawk: '7700', incidentNote: note });
    }
    }
    }
    } catch { /* ignore hub timeout */ }
    }),
    );
    return incidents;
    }
    export default async function handler(
    req: { query?: { topic?: string; feed?: string } },
    res: { setHeader: (k: string, v: string) => void; status: (c: number) => { json: (b: unknown) => void } },
    ) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.query?.feed === 'x') {
    try {
    const r = await fetch('https://syndication.twitter.com/srv/timeline-profile/screen-name/Runway_ReportUK', {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    const html = await r.text();
    const matches = Array.from(html.matchAll(/"full_text":"([^"]+)"/g)).slice(0, 8);
    const posts = matches.map((m) =>
    m.replace(/\n/g, ' ').replace(/https://t.co/\w+/g, '').trim(),
    );
    return res.status(200).json({ posts });
    } catch {
    return res.status(200).json({ posts: new Array() });
    }
    }
    const [s77, s76, s75, rwy] = await Promise.all([
    pullSquawk(7700),
    pullSquawk(7600),
    pullSquawk(7500),
    detectRunwayIncidents(),
    ]);
    const merged = new Map<string, Record<string, unknown>>();
    for (const a of [...s77, ...s76, ...s75, ...rwy]) {
    if (a && a.hex) merged.set(String(a.hex), { ...(merged.get(String(a.hex)) || {}), ...a });
    }
    const all = Array.from(merged.values());
    const topic = req.query?.topic;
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
    }
    res.status(200).json({ ac: all });
    }