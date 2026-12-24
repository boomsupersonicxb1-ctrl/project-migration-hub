export interface TrailPoint {
    t: number;
    lat: number;
    lon: number;
    alt: number;
    hdg: number;
    gs: number;
    }
    const trails = new Map<string, Array>();
    const landedAt = new Map<string, { t: number; lat: number; lon: number }>();
    export function recordFlightPoint(id: string, pt: TrailPoint): string | undefined {
    const now = pt.t || Date.now();
    const list = trails.get(id) || new Array();
    const last = list.length ? list[list.length - 1] : null;
    if (!last || now - last.t >= 3000) {
    list.push({ ...pt, t: now });
    const cutoff = now - 15 * 60 * 1000;
    while (list.length > 0 && list.t < cutoff) list.shift();
    trails.set(id, list);
    }
    if (pt.alt <= 50 && pt.gs >= 85) {
    landedAt.set(id, { t: now, lat: pt.lat, lon: pt.lon });
    }
    const touch = landedAt.get(id);
    if (touch && pt.alt <= 50 && pt.gs <= 2 && now - touch.t >= 90_000) {
    const movedMeters = Math.hypot((pt.lat - touch.lat) * 111320, (pt.lon - touch.lon) * 75000);
    if (movedMeters > 400 && movedMeters < 3200) {
    return 'POSSIBLE RUNWAY EXCURSION / DISABLED ON RWY';
    }
    }
    return undefined;
    }
    export function getFlightTrail(id: string): Array {
    return trails.get(id) || new Array();
    }
    export function getTodaysFeaturedStory() {
    const expiresAt = Date.UTC(2026, 11, 25, 23, 59, 0);
    if (Date.now() > expiresAt) return null;
    const base = Date.now() - 12 * 60 * 1000;
    const points: Array = [
    { t: base, lat: 47.5350, lon: -122.3088, alt: 2800, hdg: 180, gs: 155 },
    { t: base + 120_000, lat: 47.5080, lon: -122.3088, alt: 1600, hdg: 180, gs: 145 },
    { t: base + 240_000, lat: 47.4820, lon: -122.3088, alt: 650, hdg: 180, gs: 138 },
    { t: base + 330_000, lat: 47.4620, lon: -122.3088, alt: 40, hdg: 180, gs: 132 },
    { t: base + 360_000, lat: 47.4520, lon: -122.3091, alt: 0, hdg: 192, gs: 78 },
    { t: base + 390_000, lat: 47.4465, lon: -122.3106, alt: 0, hdg: 215, gs: 24 },
    { t: base + 420_000, lat: 47.4452, lon: -122.3114, alt: 0, hdg: 228, gs: 0 },
    { t: base + 720_000, lat: 47.4452, lon: -122.3114, alt: 0, hdg: 228, gs: 0 },
    ];
    return {
    id: 'featured-sea-delta',
    bannerText: 'Delta flight slid off runway at Seattle · Replay here',
    callsign: 'DAL1842',
    airline: 'Delta Air Lines',
    type: 'B738 · Boeing 737-800',
    note: 'RUNWAY EXCURSION · VEERED OFF RWY 16L AT SEA-TAC (KSEA)',
    points,
    };
    }