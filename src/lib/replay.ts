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
    return null;
    }