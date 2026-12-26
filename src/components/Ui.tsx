import React, { useEffect, useState } from 'react';
import type { MapTheme, MapOverlays } from '@/three/MapScene';
const h = React.createElement;
function ico(d: string, cls = 'h-4 w-4') {
return h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', className: cls },
h('path', { d })
);
}
const I = {
search: 'M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z',
radio: 'M5 12.55a11 11 0 0114.08 0M1.42 9a16 16 0 0121.16 0M8.53 16.11a6 6 0 016.95 0M12 20h.01',
cloud: 'M17.5 19H9a7 7 0 116.71-9h1.79a4.5 4.5 0 110 9z',
map: 'M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4zM8 2v16M16 6v16',
clock: 'M12 2a10 10 0 100 20 10 10 0 000-20zM12 6v6l4 2',
shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
close: 'M18 6L6 18M6 6l12 12',
plus: 'M12 5v14M5 12h14',
};
function classifyIncident(input: { squawk?: number; incidentNote?: string | undefined; acarsText?: string | undefined; alt?: number; vs?: number }) {
const raw = ((input.acarsText || '') + ' ' + (input.incidentNote || '')).toUpperCase();
const sq = Number(input.squawk || 0);
let isDiverting = raw.includes('DIVERT') || raw.includes('ALTN') || raw.includes('RETURN TO') || raw.includes('RTB') || sq === 7700;
let diversionAirport: string | undefined;
const divMatch = raw.match(/\b(?:DIVERT(?:ING)?\s+TO|ALTN|RTB)\s+([A-Z]{3,4})\b/);
if (divMatch) { isDiverting = true; diversionAirport = divMatch[1]; }
if (raw.includes('COLLISION') || raw.includes('WING') || raw.includes('GROUND PROXIMITY') || raw.includes('RUNWAY PROXIMITY')) return { badge: 'GROUND INCIDENT', summary: 'Ground collision, wing-clip, or runway proximity event detected.', isDiverting: false };
if (raw.includes('EXCURSION') || raw.includes('SLID') || raw.includes('OFF RWY') || raw.includes('OFF RUNWAY')) return { badge: 'RUNWAY EXCURSION', summary: 'Aircraft reported off the runway surface or disabled on airfield.', isDiverting: false };
if (raw.includes('BIRD') || raw.includes('STRIKE')) return { badge: 'BIRD STRIKE', summary: 'Bird strike reported by crew; monitoring climb and return status.', isDiverting, diversionAirport };
if (raw.includes('UNRULY') || raw.includes('VIOLENT') || raw.includes('SECURITY') || raw.includes('POLICE') || raw.includes('LAW ENFORCEMENT') || raw.includes('RESTRAINT')) return { badge: 'UNRULY PAX', summary: 'Disruptive or violent passenger onboard; law enforcement requested.', isDiverting, diversionAirport };
if (raw.includes('MED') || raw.includes('PARAMEDIC') || raw.includes('ILL PAX') || raw.includes('SICK') || raw.includes('DOCTOR') || raw.includes('MEDICAL')) return { badge: 'MEDICAL', summary: 'In-flight medical emergency; paramedics requested on arrival.', isDiverting, diversionAirport };
if (raw.includes('ENG') || raw.includes('FIRE') || raw.includes('SMOKE') || raw.includes('FUMES') || raw.includes('IFSD') || raw.includes('HYD') || raw.includes('FAIL')) return { badge: 'ENGINE / TECH', summary: 'Engine failure, smoke/fumes, or critical system fault reported.', isDiverting, diversionAirport };
if (raw.includes('GO-AROUND') || raw.includes('ABORTED LANDING')) return { badge: 'GO-AROUND', summary: 'Aborted landing / missed approach detected on final.', isDiverting: false };
if (raw.includes('RAPID DESCENT') || ((input.alt || 0) > 6000 && (input.vs || 0) <= -3800)) return { badge: 'RAPID DESCENT', summary: 'Unplanned rapid descent detected (' + Math.round(input.vs || 0) + ' fpm).', isDiverting: true, diversionAirport };
if (sq === 7500) return { badge: 'SQK 7500', summary: 'Transponder broadcasting 7500 security / interference code.', isDiverting: true, diversionAirport };
if (sq === 7600) return { badge: 'SQK 7600', summary: 'Loss of two-way radio communications (Squawk 7600).', isDiverting: false };
if (sq === 7700) return { badge: 'SQK 7700', summary: 'General emergency declared on transponder (Squawk 7700).', isDiverting: true, diversionAirport };
return { badge: 'SITUATION', summary: input.incidentNote || input.acarsText || 'Active onboard situation being monitored.', isDiverting, diversionAirport };
}
function decodeAcarsPlainEnglish(raw?: string): string {
if (!raw || !raw.trim()) return 'No cockpit ACARS messages transmitted yet — monitoring @thebaldgeek VDL2/HFDL feed.';
const u = raw.toUpperCase();
if (u.includes('MED') || u.includes('PARAMEDIC') || u.includes('ILL PAX')) return 'Crew requested medical assistance / paramedics upon arrival (' + raw.trim() + ').';
if (u.includes('UNRULY') || u.includes('SECURITY') || u.includes('POLICE') || u.includes('VIOLENT')) return 'Crew requested security / police to meet the flight (' + raw.trim() + ').';
if (u.includes('DIVERT') || u.includes('ALTN') || u.includes('RTB')) return 'Crew coordinating diversion / return to alternate airport (' + raw.trim() + ').';
if (u.includes('ENG') || u.includes('HYD') || u.includes('FAULT') || u.includes('SMOKE') || u.includes('FUMES')) return 'Engine or critical system caution transmitted to airline ops (' + raw.trim() + ').';
if (u.includes('BIRD')) return 'Bird strike reported to airline operations (' + raw.trim() + ').';
return 'Cockpit ACARS: "' + raw.trim() + '"';
}
const AIRPORTS_DB: Record<string, { icao: string; name: string; lat: number; lon: number }> = {
JFK: { icao: 'KJFK', name: 'John F. Kennedy Intl, New York', lat: 40.6413, lon: -73.7781 },
LAS: { icao: 'KLAS', name: 'Harry Reid Intl, Las Vegas', lat: 36.0840, lon: -115.1537 },
DFW: { icao: 'KDFW', name: 'Dallas/Fort Worth Intl, Texas', lat: 32.8998, lon: -97.0403 },
LAX: { icao: 'KLAX', name: 'Los Angeles Intl, California', lat: 33.9416, lon: -118.4085 },
ORD: { icao: 'KORD', name: "O'Hare Intl, Chicago", lat: 41.9742, lon: -87.9073 },
ATL: { icao: 'KATL', name: 'Hartsfield-Jackson Atlanta Intl', lat: 33.6407, lon: -84.4277 },
SFO: { icao: 'KSFO', name: 'San Francisco Intl, California', lat: 37.6213, lon: -122.3790 },
SEA: { icao: 'KSEA', name: 'Seattle-Tacoma Intl, Washington', lat: 47.4502, lon: -122.3088 },
DCA: { icao: 'KDCA', name: 'Reagan Washington National', lat: 38.8512, lon: -77.0402 },
LHR: { icao: 'EGLL', name: 'London Heathrow Airport, UK', lat: 51.4700, lon: -0.4543 },
LGW: { icao: 'EGKK', name: 'London Gatwick Airport, UK', lat: 51.1537, lon: -0.1821 },
MAN: { icao: 'EGCC', name: 'Manchester Airport, UK', lat: 53.3537, lon: -2.2750 },
};
function describeWeather(code: number, windKt: number, gustKt: number, dirDeg: number): string {
let cond = 'Clear skies with dry runways.';
if (code >= 95) cond = 'Thunderstorms active near this airport right now.';
else if ((code >= 71 && code <= 77) || code === 85 || code === 86) cond = 'Snowing at this airport right now.';
else if (code === 65 || code === 82) cond = 'Heavy rain at this airport right now.';
else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 81)) cond = 'Rain reported at this airport right now.';
else if (code === 45 || code === 48) cond = 'Fog and low visibility on the runways.';
else if (code >= 1 && code <= 3) cond = 'Partly cloudy with dry runways.';
const wind = gustKt >= 30 ? ' Gusts to ' + Math.round(gustKt) + ' kt (' + Math.round(dirDeg) + '°).' : ' Winds ' + Math.round(windKt) + ' kt (' + Math.round(dirDeg) + '°).';
return cond + wind;
}
export function TopBar(props: {
    loading: boolean;
    count: number;
    theme: MapTheme;
    onChangeTheme: (t: MapTheme) => void;
    overlays: MapOverlays;
    onChangeOverlays: (o: MapOverlays) => void;
    onFlyToAirport: (lat: number, lon: number) => void;
    archiveTier: 'free' | '30d' | '365d';
    onChangeTier: (t: 'free' | '30d' | '365d') => void;
    }) {
    const { loading, count, theme, onChangeTheme, overlays, onChangeOverlays, onFlyToAirport, archiveTier, onChangeTier } = props;
    const [query, setQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [airport, setAirport] = useState<{ icao: string; name: string; wx: string } | null>(null);
    const [dockTab, setDockTab] = useState<'none' | 'weather' | 'map' | 'acars' | 'playback'>('none');
    const [proOpen, setProOpen] = useState(false);
    const [proTab, setProTab] = useState<'acars' | '30d' | '365d' | 'faa' | 'weather'>('acars');
    const searchAirport = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    setSearching(true);
    const known = AIRPORTS_DB[clean];
    const icao = known ? known.icao : clean.length === 4 ? clean : 'K' + clean;
    const name = known ? known.name : icao;
    let lat = known?.lat ?? null;
    let lon = known?.lon ?? null;
    if (lat == null || lon == null) {
    try {
    const gr = await fetch('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(clean) + '&count=1');
    const gj = await gr.json();
    const first = Array.isArray(gj?.results) && gj.results.length ? gj.results : null;
    if (first && first.latitude != null) { lat = Number(first.latitude); lon = Number(first.longitude); }
    } catch { /* ignore */ }
    }
    let wx = 'Weather station coordinates not found.';
    if (lat != null && lon != null) {
    onFlyToAirport(lat, lon);
    try {
    const wr = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&current=weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m&wind_speed_unit=kn');
    const wj = await wr.json();
    const c = wj?.current || {};
    wx = describeWeather(Number(c.weather_code || 0), Number(c.wind_speed_10m || 0), Number(c.wind_gusts_10m || 0), Number(c.wind_direction_10m || 0));
    } catch { wx = 'Weather feed busy—try again shortly.'; }
    }
    setAirport({ icao, name, wx });
    setSearching(false);
    };
    const toggleOverlay = (k: keyof MapOverlays) => onChangeOverlays({ ...overlays, [k]: !overlays[k] });
    const proDetails: Record<typeof proTab, { sub: string; sampleTitle: string; sampleBody: string }> = {
    acars: { sub: 'Real messages from the cockpit, in plain English · via @thebaldgeek', sampleTitle: 'ACARS · EIN40G · Aer Lingus', sampleBody: 'Crew requested priority vectors & medical team at gate for unwell passenger.' },
    '30d': { sub: 'Scrub 3D flight paths, rapid descents & runway slides from the past 30 days', sampleTitle: 'PREMIUM · 30-DAY ARCHIVE', sampleBody: 'Full 3D playback of every squawk and non-7700 incident over the last month.' },
    '365d': { sub: 'Complete 365-day historical 3D replay vault for aviation researchers & creators', sampleTitle: 'PRO+ · 365-DAY ARCHIVE', sampleBody: 'Unlock full 1-year incident playback, ACARS logs & FAA statement archives.' },
    faa: { sub: 'Instant @FAANews quotes matched directly to U.S. air & ground incidents', sampleTitle: 'What the FAA has to say about this incident:', sampleBody: '"American Airlines Flight 638 clipped the wing of Flight 2152 while taxiing at DCA..."' },
    weather: { sub: 'Live Doppler thunderstorms, heavy rain, snow & restricted airspace polygons', sampleTitle: 'AIRSPACE & RADAR OVERLAYS', sampleBody: 'Real-time convective cells, icing/snow bands, TFRs & prohibited airspace.' },
    };
    return h('div', null,
    h('div', { className: 'pointer-events-none fixed inset-x-0 top-0 z-20 bg-linear-to-b from-black/85 via-black/40 to-transparent px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+12px)]' },
    h('div', { className: 'mx-auto flex max-w-[540px] items-center justify-between' },
    h('div', { className: 'flex items-center gap-2.5' },
    h('span', { className: 'font-mono text-[15px] font-black tracking-[0.16em] text-white' }, 'SQUAWK', h('span', { className: 'text-emergency' }, '3D')),
    h('span', { className: 'rounded-full border border-white/15 bg-black/60 px-2 py-0.5 font-mono text-[10px] font-semibold text-white/75 backdrop-blur-xl' }, loading ? 'SCAN' : count + ' LIVE')
    ),
    h('button', {
    onClick: () => setProOpen(true),
    className: 'pointer-events-auto flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-black shadow-lg hover:bg-white/90',
    }, ico(I.plus, 'h-3 w-3'), h('span', null, archiveTier === '365d' ? 'Pro+' : archiveTier === '30d' ? 'Pro' : 'Get Pro'))
    ),
    h('form', { onSubmit: searchAirport, className: 'pointer-events-auto mx-auto mt-2.5 flex max-w-[540px] items-center gap-1.5' },
    h('div', { className: 'relative flex-1' },
    h('div', { className: 'pointer-events-none absolute inset-y-0 left-3 flex items-center text-white/40' }, ico(I.search, 'h-3.5 w-3.5')),
    h('input', {
    type: 'text', value: query, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value),
    placeholder: 'Find an airport weather or flight (JFK, SEA, LHR)…',
    className: 'w-full rounded-xl border border-white/15 bg-black/70 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/40 backdrop-blur-xl focus:border-white/40 focus:outline-none',
    })
    ),
    h('button', { type: 'submit', className: 'rounded-xl border border-white/15 bg-white/15 px-3 py-2 text-xs font-bold text-white backdrop-blur-xl' }, searching ? '…' : 'Go')
    )
    ),
    dockTab !== 'none' && h('div', { className: 'fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+68px)] z-30 mx-auto max-w-[540px] rounded-2xl border border-white/15 bg-[#0c1017]/95 p-4 shadow-2xl backdrop-blur-2xl' },
        h('div', { className: 'flex items-center justify-between border-b border-white/10 pb-2' },
        h('span', { className: 'text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/80' },
        { weather: 'Weather & Airspace Overlays', map: 'Map Style Options', acars: 'Decoded ACARS & ATC Status', playback: 'Incident Replay Archive', none: '' }[dockTab]
        ),
        h('button', { onClick: () => setDockTab('none'), className: 'p-1 text-white/50 hover:text-white' }, ico(I.close, 'h-3.5 w-3.5'))
        ),
        dockTab === 'weather' && h('div', { className: 'mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3' },
        ([['thunderstorms', 'Thunderstorms'], ['heavyRain', 'Heavy Rain'], ['snow', 'Snow'], ['tfrs', 'TFRs'], ['noFlyZones', 'No-Fly Zones']] as const).map(([k, label]) =>
        h('button', {
        key: k, onClick: () => toggleOverlay(k),
        className: overlays[k] ? 'rounded-xl border border-sky-400/50 bg-sky-500/20 px-3 py-2 text-left text-xs font-bold text-sky-300' : 'rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left text-xs font-medium text-white/70',
        }, label)
        )
        ),
        dockTab === 'map' && h('div', { className: 'mt-3 grid grid-cols-3 gap-2' },
        (['dark', 'basic', 'satellite'] as const).map((t) =>
        h('button', {
        key: t, onClick: () => onChangeTheme(t),
        className: theme === t ? 'rounded-xl bg-white py-2 text-xs font-extrabold capitalize text-black' : 'rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-semibold capitalize text-white/75',
        }, t)
        )
        ),
        dockTab === 'acars' && h('div', { className: 'mt-3 space-y-2 text-xs' },
        h('div', { className: 'flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2.5' },
        h('span', { className: 'font-semibold text-white' }, 'ACARS / VDL2 / HFDL Feed'),
        h('span', { className: 'font-mono text-[10px] font-bold text-live' }, 'ACTIVE · @thebaldgeek')
        ),
        h('div', { className: 'flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2.5' },
        h('span', { className: 'font-semibold text-white/70' }, 'Live ATC Tower Audio'),
        h('span', { className: 'font-mono text-[10px] font-semibold text-white/45' }, 'COMING SOON')
        )
        ),
        dockTab === 'playback' && h('div', { className: 'mt-3 grid grid-cols-3 gap-2' },
        ([['free', 'Free · Live'], ['30d', 'Premium · 1-Mo'], ['365d', 'Pro+ · 1-Yr']] as const).map(([tier, label]) =>
        h('button', {
        key: tier, onClick: () => onChangeTier(tier),
        className: archiveTier === tier ? 'rounded-xl bg-white py-2 text-xs font-extrabold text-black' : 'rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-semibold text-white/75',
        }, label)
        )
        )
        ),
        h('div', { className: 'fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-[#090c12]/95 px-2 pb-[calc(env(safe-area-inset-bottom,0px)+6px)] pt-1.5 backdrop-blur-2xl' },
        h('div', { className: 'mx-auto flex max-w-[540px] items-center justify-around' },
        ([['weather', 'Weather', I.cloud], ['map', 'Map Style', I.map], ['acars', 'ACARS & ATC', I.radio], ['playback', 'Playback', I.clock]] as const).map(([tab, label, path]) =>
        h('button', {
        key: tab, onClick: () => setDockTab(dockTab === tab ? 'none' : tab),
        className: dockTab === tab ? 'flex flex-col items-center gap-0.5 text-white' : 'flex flex-col items-center gap-0.5 text-white/50 hover:text-white/85',
        }, ico(path, 'h-4 w-4'), h('span', { className: 'text-[10px] font-semibold' }, label))
        )
        )
        ),
        airport && h('div', { className: 'fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+68px)] z-30 mx-auto max-w-[540px] rounded-2xl border border-white/15 bg-[#0c1017]/95 p-4 shadow-2xl backdrop-blur-2xl' },
        h('div', { className: 'flex items-start justify-between border-b border-white/10 pb-2' },
        h('div', null, h('span', { className: 'font-mono text-lg font-extrabold text-white' }, airport.icao), h('span', { className: 'ml-2 text-xs text-white/60' }, airport.name)),
        h('button', { onClick: () => setAirport(null), className: 'p-1 text-white/50' }, ico(I.close, 'h-3.5 w-3.5'))
        ),
        h('p', { className: 'mt-2.5 text-xs font-medium text-white' }, airport.wx)
        ),
        proOpen && h('div', { className: 'fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md' },
        h('div', { className: 'w-full max-w-[560px] overflow-hidden rounded-2xl border border-white/15 bg-[#0c0f15] shadow-2xl' },
        h('div', { className: 'flex items-center justify-between border-b border-white/10 px-4 py-3' },
        h('span', { className: 'text-sm font-extrabold text-white' }, 'Squawk3D Pro'),
        h('button', { onClick: () => setProOpen(false), className: 'rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white' }, ico(I.close))
        ),
        h('div', { className: 'grid grid-cols-12' },
        h('div', { className: 'col-span-5 space-y-1 border-r border-white/10 p-2.5' },
        ([['acars', 'ACARS messages'], ['30d', '1-Month history'], ['365d', '1-Year archive'], ['faa', 'FAA statements'], ['weather', 'Weather & TFRs']] as const).map(([id, label]) =>
        h('button', {
        key: id, onClick: () => setProTab(id),
        className: proTab === id ? 'w-full rounded-lg border border-white/25 bg-white/10 px-2.5 py-2 text-left text-[11px] font-bold text-white' : 'w-full rounded-lg px-2.5 py-2 text-left text-[11px] font-medium text-white/55 hover:text-white',
        }, label)
        )
        ),
        h('div', { className: 'col-span-7 flex flex-col justify-between p-4' },
        h('div', null,
        h('div', { className: 'text-[11px] text-white/55' }, proDetails[proTab].sub),
        h('div', { className: 'mt-3 rounded-xl border border-white/10 bg-white/5 p-3' },
        h('div', { className: 'font-mono text-[10px] font-bold text-sky-400' }, proDetails[proTab].sampleTitle),
        h('p', { className: 'mt-1.5 text-xs font-semibold leading-relaxed text-white' }, proDetails[proTab].sampleBody)
        )
        ),
        h('div', { className: 'mt-4 space-y-2' },
        h('div', { className: 'grid grid-cols-2 gap-1.5' },
        h('button', { onClick: () => onChangeTier('30d'), className: archiveTier === '30d' ? 'rounded-lg border border-white bg-white/15 py-1.5 text-[10px] font-extrabold text-white' : 'rounded-lg border border-white/15 py-1.5 text-[10px] font-semibold text-white/65' }, 'Premium · 1-Mo'),
        h('button', { onClick: () => onChangeTier('365d'), className: archiveTier === '365d' ? 'rounded-lg border border-white bg-white/15 py-1.5 text-[10px] font-extrabold text-white' : 'rounded-lg border border-white/15 py-1.5 text-[10px] font-semibold text-white/65' }, 'Pro+ · 1-Yr')
        ),
        h('button', { onClick: () => { if (archiveTier === 'free') onChangeTier('30d'); setProOpen(false); }, className: 'w-full rounded-full bg-white py-2 text-xs font-extrabold text-black' }, 'Continue')
        )
        )
        )
        )
        ));
        }
   export function ChipBar({ flights, selected, onSelect, loading }: {
    flights: Array<{ id: string; callsign: string; typeName: string; squawk: number; incidentNote?: string }>;
    selected: string | null; onSelect: (id: string | null) => void; loading: boolean;
    }) {
    if (!loading && flights.length === 0) return null;
    return h('div', { className: 'fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+96px)] z-20 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]' },
    flights.map((f) => {
    const info = classifyIncident({ squawk: f.squawk, incidentNote: f.incidentNote });
    const cls = selected === f.id
    ? 'flex-none rounded-lg border border-white/50 bg-white/15 px-2.5 py-1 font-mono text-[11px] font-bold text-white backdrop-blur-xl'
    : 'flex-none rounded-lg border border-white/15 bg-black/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-white/90 backdrop-blur-xl';
    return h('button', { key: f.id, onClick: () => onSelect(selected === f.id ? null : f.id), className: cls },
    f.callsign, h('span', { className: 'ml-1.5 rounded bg-emergency px-1.5 py-0.5 font-sans text-[9px] font-extrabold text-white' }, info.badge)
    );
    })
    );
    }
    export function ZoomControls({ onZoom, view3d, onToggle3d }: { onZoom: (d: number) => void; view3d?: boolean; onToggle3d?: () => void }) {
    return h('div', { className: 'fixed right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2' },
    onToggle3d && h('button', {
    onClick: onToggle3d,
    className: 'flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0c1017]/90 font-mono text-[11px] font-extrabold text-white shadow-lg backdrop-blur-xl',
    }, view3d ? '3D' : '2D'),
    h('div', { className: 'flex flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0c1017]/90 shadow-lg backdrop-blur-xl' },
    h('button', { 'aria-label': 'Zoom in', onClick: () => onZoom(0.6), className: 'h-9 w-9 border-b border-white/10 text-base font-bold text-white hover:bg-white/10' }, '+'),
    h('button', { 'aria-label': 'Zoom out', onClick: () => onZoom(-0.6), className: 'h-9 w-9 text-base font-bold text-white hover:bg-white/10' }, '−')
    )
    );
    }
    export function HudCard(props: {
    data: {
    callsign: string; airline: string; routeLabel: string; typeLabel: string;
    registration: string; aircraftAge: string; scheduledTime: string; estimatedTime: string;
    incidentNote?: string; alt: string; vs: string; diversion: string; squawk: number;
    groundSpeed: string; airborne: boolean; acarsRaw?: string; isUsFlight?: boolean;
    };
    canDispatch: boolean; arffStatus: string; onDispatch: () => void; onClose: () => void;
    onToggle3d: () => void; onToggleFollow: () => void; onToggleIsolate: () => void;
    follow: boolean; isolate: boolean; view3d: boolean;
    archiveTier: 'free' | '30d' | '365d'; replayPct: number; onChangeReplay: (pct: number) => void;
    }) {
    const { data, canDispatch, arffStatus, onDispatch, onClose, onToggle3d, onToggleFollow, onToggleIsolate, view3d, archiveTier, replayPct, onChangeReplay } = props;
    const [faaQuote, setFaaQuote] = useState('Checking FAA statement…');
    const classified = classifyIncident({ squawk: data.squawk, incidentNote: data.incidentNote, acarsText: data.acarsRaw });
    const parts = data.routeLabel.split('→').map((s) => s.trim().replace(/^K/, ''));
    const isUs = data.isUsFlight ?? parts.some((p) => p.length === 3 && /^[A-Z]{3}$/.test(p));
    useEffect(() => {
    if (!isUs) { setFaaQuote(''); return; }
    fetch('/api/squawk?faa=' + encodeURIComponent(data.callsign) + '&ap=' + encodeURIComponent(parts.at(1) || ''))
    .then((r) => r.json())
    .then((j) => setFaaQuote(j?.statement || 'No comment by the FAA.'))
    .catch(() => setFaaQuote('No comment by the FAA.'));
    }, [data.callsign, isUs]);
    const cell = (label: string, val: string, span = '') =>
    h('div', { className: 'rounded-xl border border-white/10 bg-white/ px-3 py-2 ' + span },
    h('label', { className: 'block text-[9px] font-bold uppercase tracking-[0.14em] text-white/45' }, label),
    h('p', { className: 'mt-0.5 font-mono text-xs font-bold text-white' }, val)
    );
    return h('div', { className: 'flight-hud fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+66px)] z-30 mx-auto max-w-[540px] max-h-[60vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0c1017]/95 p-4 shadow-2xl backdrop-blur-2xl' },
    h('div', { className: 'flex items-start justify-between border-b border-white/10 pb-2.5' },
    h('div', null,
    h('div', { className: 'flex items-center gap-2' },
    h('span', { className: 'font-mono text-xl font-black tracking-wider text-white' }, data.callsign),
    h('span', { className: 'rounded border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[11px] font-bold text-white/90' }, data.routeLabel)
    ),
    h('div', { className: 'mt-0.5 text-xs text-white/60' }, data.airline + ' · ' + data.typeLabel)
    ),
    h('div', { className: 'flex items-center gap-2' },
    h('span', { className: 'rounded bg-emergency px-2 py-1 text-[10px] font-extrabold text-white' }, classified.badge),
    h('button', { onClick: onClose, className: 'p-1 text-white/50 hover:text-white' }, ico(I.close, 'h-3.5 w-3.5'))
    )
    ),
    h('div', { className: 'mt-2.5 rounded-xl border border-emergency/40 bg-emergency/15 px-3 py-2 text-xs font-semibold text-white' }, classified.summary),
    h('div', { className: 'mt-2.5 grid grid-cols-2 gap-2' },
    cell('Aircraft Age', data.aircraftAge), cell('Registration', data.registration),
    cell('Scheduled Arrival', data.scheduledTime), cell('Estimated Arrival', data.estimatedTime),
    cell('Altitude', data.alt + ' ft'), cell('Ground Speed', data.groundSpeed + ' kt · ' + (data.airborne ? 'AIRBORNE' : 'GROUND')),
    classified.isDiverting && cell('Diversion Airport', classified.diversionAirport || data.diversion, 'col-span-2')
    ),
    h('div', { className: 'mt-2.5 rounded-xl border border-white/10 bg-white/ px-3 py-2.5' },
    h('div', { className: 'flex items-center justify-between' },
    h('div', { className: 'flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/45' }, ico(I.radio, 'h-3 w-3'), h('span', null, 'Decoded ACARS Messages')),
    h('span', { className: 'text-[9px] font-bold text-sky-400' }, 'via @thebaldgeek')
    ),
    h('p', { className: 'mt-1 text-xs font-medium text-white/90' }, decodeAcarsPlainEnglish(data.acarsRaw))
    ),
    isUs && h('div', { className: 'mt-2 rounded-xl border border-white/10 bg-white/ px-3 py-2.5' },
    h('div', { className: 'flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/45' }, ico(I.shield, 'h-3 w-3'), h('span', null, 'What the FAA has to say about this incident:')),
    h('p', { className: 'mt-1 text-xs font-semibold text-white' }, faaQuote || 'No comment by the FAA.')
    ),
    archiveTier !== 'free' && h('div', { className: 'mt-2.5 rounded-xl border border-white/15 bg-white/ px-3 py-2' },
    h('div', { className: 'flex items-center justify-between text-[10px] font-bold text-white/80' },
    h('span', null, archiveTier === '365d' ? 'Pro+ · 1-Year Replay' : 'Premium · 1-Month Replay'),
    h('span', { className: 'font-mono' }, replayPct === 100 ? 'LIVE' : replayPct + '%')
    ),
    h('input', { type: 'range', min: 0, max: 100, value: replayPct, onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChangeReplay(Number(e.target.value)), className: 'mt-1.5 w-full accent-white' })
    ),
    h('div', { className: 'mt-2.5 flex gap-1.5' },
    h('button', { onClick: onToggle3d, className: 'flex-1 rounded-lg border border-white/15 bg-white/10 py-1.5 text-[11px] font-bold text-white' }, view3d ? '2D White' : '3D Livery'),
    h('button', { onClick: onToggleFollow, className: 'flex-1 rounded-lg border border-white/15 bg-white/10 py-1.5 text-[11px] font-bold text-white' }, 'Follow'),
    h('button', { onClick: onToggleIsolate, className: 'flex-1 rounded-lg border border-white/15 bg-white/10 py-1.5 text-[11px] font-bold text-white' }, 'Isolate'),
    canDispatch && h('button', { onClick: onDispatch, className: 'flex-1 rounded-lg border border-amber-400/40 bg-amber-400/15 py-1.5 text-[11px] font-bold text-amber-300' }, 'ARFF')
    ),
    arffStatus && h('p', { className: 'mt-1.5 text-center text-[11px] text-white/60' }, arffStatus)
    );
    }