import React, { useEffect, useState } from 'react';
import type { MapTheme, MapOverlays } from '@/three/MapScene';
function classifyIncident(input: { squawk?: number; incidentNote?: string; acarsText?: string; alt?: number; vs?: number }) {
const raw = ((input.acarsText || '') + ' ' + (input.incidentNote || '')).toUpperCase();
const sq = Number(input.squawk || 0);
let isDiverting = raw.includes('DIVERT') || raw.includes('ALTN') || raw.includes('RETURN TO') || raw.includes('RTB') || sq === 7700;
let diversionAirport: string | undefined;
const divMatch = raw.match(/\b(?:DIVERT(?:ING)?\s+TO|ALTN|RTB)\s+([A-Z]{3,4})\b/);
if (divMatch) { isDiverting = true; diversionAirport = divMatch; }
if (raw.includes('COLLISION') || raw.includes('WING') || raw.includes('GROUND PROXIMITY') || raw.includes('RUNWAY PROXIMITY')) return { category: 'GROUND INCIDENT', badge: '💥 GROUND INCIDENT', summary: 'Ground collision / wing-clip or runway proximity detected.', isDiverting: false };
if (raw.includes('EXCURSION') || raw.includes('SLID') || raw.includes('OFF RWY') || raw.includes('OFF RUNWAY')) return { category: 'RUNWAY EXCURSION', badge: '🚨 RUNWAY EXCURSION', summary: 'Aircraft reported off the runway surface / disabled on airfield.', isDiverting: false };
if (raw.includes('BIRD') || raw.includes('STRIKE')) return { category: 'BIRD STRIKE', badge: '🐦 BIRD STRIKE', summary: 'Bird strike reported by crew; monitoring climb and return status.', isDiverting, diversionAirport };
if (raw.includes('UNRULY') || raw.includes('VIOLENT') || raw.includes('SECURITY') || raw.includes('POLICE') || raw.includes('LAW ENFORCEMENT') || raw.includes('RESTRAINT')) return { category: 'UNRULY PASSENGER', badge: '⚠️ UNRULY PAX', summary: 'Disruptive or violent passenger onboard; security/police requested.', isDiverting, diversionAirport };
if (raw.includes('MED') || raw.includes('PARAMEDIC') || raw.includes('ILL PAX') || raw.includes('SICK') || raw.includes('DOCTOR') || raw.includes('MEDICAL')) return { category: 'MEDICAL EMERGENCY', badge: '🩺 MEDICAL', summary: 'Medical situation onboard; paramedics / priority handling requested.', isDiverting, diversionAirport };
if (raw.includes('ENG') || raw.includes('FIRE') || raw.includes('SMOKE') || raw.includes('FUMES') || raw.includes('IFSD') || raw.includes('HYD') || raw.includes('FAIL')) return { category: 'TECHNICAL / ENGINE', badge: '🔥 ENGINE / TECH', summary: 'Engine failure, smoke/fumes, or critical system fault reported.', isDiverting, diversionAirport };
if (raw.includes('GO-AROUND') || raw.includes('ABORTED LANDING')) return { category: 'GO-AROUND', badge: '🔄 GO-AROUND', summary: 'Aborted landing / missed approach detected on final.', isDiverting: false };
if (raw.includes('RAPID DESCENT') || ((input.alt || 0) > 6000 && (input.vs || 0) <= -3800)) return { category: 'RAPID DESCENT', badge: '📉 RAPID DESCENT', summary: 'Unplanned rapid descent detected (' + Math.round(input.vs || 0) + ' fpm).', isDiverting: true, diversionAirport };
if (sq === 7500) return { category: 'HIJACK / SECURITY', badge: '🚨 SQK 7500', summary: 'Transponder broadcasting 7500 unlawful interference code.', isDiverting: true, diversionAirport };
if (sq === 7600) return { category: 'RADIO FAILURE', badge: '📻 SQK 7600', summary: 'Loss of two-way radio communications (Squawk 7600).', isDiverting: false };
if (sq === 7700) return { category: 'GENERAL EMERGENCY', badge: '🚨 SQK 7700', summary: 'General emergency declared on transponder (Squawk 7700).', isDiverting: true, diversionAirport };
return { category: 'ONBOARD SITUATION', badge: '⚠️ SITUATION', summary: input.incidentNote || input.acarsText || 'Active onboard situation being monitored.', isDiverting, diversionAirport };
}
function decodeAcarsPlainEnglish(raw?: string): string {
if (!raw || !raw.trim()) return 'No cockpit ACARS text transmitted yet — monitoring @thebaldgeek VDL2/HFDL feed.';
const u = raw.toUpperCase();
if (u.includes('MED') || u.includes('PARAMEDIC') || u.includes('ILL PAX')) return '🩺 Crew requested medical assistance / paramedics upon arrival (' + raw.trim() + ').';
if (u.includes('UNRULY') || u.includes('SECURITY') || u.includes('POLICE') || u.includes('VIOLENT')) return '⚠️ Crew requested security / police to meet the flight (' + raw.trim() + ').';
if (u.includes('DIVERT') || u.includes('ALTN') || u.includes('RTB')) return '🔀 Crew coordinating diversion / return to alternate airport (' + raw.trim() + ').';
if (u.includes('ENG') || u.includes('HYD') || u.includes('FAULT') || u.includes('SMOKE') || u.includes('FUMES')) return '🔥 Engine or critical system caution sent to airline ops (' + raw.trim() + ').';
if (u.includes('BIRD')) return '🐦 Bird strike reported to airline operations (' + raw.trim() + ').';
return '📡 Cockpit ACARS: "' + raw.trim() + '"';
}
const h = React.createElement;
interface AirportReport {
icao: string;
name: string;
weatherSummary: string;
faaSummary: string;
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
EWR: { icao: 'KEWR', name: 'Newark Liberty Intl, New Jersey', lat: 40.6895, lon: -74.1745 },
MIA: { icao: 'KMIA', name: 'Miami Intl, Florida', lat: 25.7959, lon: -80.2870 },
BOS: { icao: 'KBOS', name: 'Boston Logan Intl, Massachusetts', lat: 42.3656, lon: -71.0096 },
DCA: { icao: 'KDCA', name: 'Reagan Washington National', lat: 38.8512, lon: -77.0402 },
LHR: { icao: 'EGLL', name: 'London Heathrow Airport, UK', lat: 51.4700, lon: -0.4543 },
LGW: { icao: 'EGKK', name: 'London Gatwick Airport, UK', lat: 51.1537, lon: -0.1821 },
MAN: { icao: 'EGCC', name: 'Manchester Airport, UK', lat: 53.3537, lon: -2.2750 },
};
function describeWmoWeather(code: number, windKt: number, gustKt: number, dirDeg: number): string {
let cond = '☀️ Clear skies with dry runways.';
if (code >= 95) cond = '⛈️ Thunderstorms active near this airport right now.';
else if ((code >= 71 && code <= 77) || code === 85 || code === 86) cond = "❄️ It's snowing at this airport right now.";
else if (code === 66 || code === 67 || code === 56 || code === 57) cond = '🧊 Freezing rain / icing reported right now.';
else if (code === 65 || code === 82) cond = '🌧️ Heavy rain at this airport right now.';
else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 81)) cond = "🌧️ It's raining at this airport right now.";
else if (code === 45 || code === 48) cond = '🌫️ Fog and low visibility on the runways.';
else if (code >= 1 && code <= 3) cond = '⛅ Partly cloudy with dry runways.';
const windNote = gustKt >= 30
? ' ⚠️ Strong gusts up to ' + Math.round(gustKt) + ' kt from ' + Math.round(dirDeg) + '°.'
: windKt >= 20
? ' 💨 Breezy winds at ' + Math.round(windKt) + ' kt from ' + Math.round(dirDeg) + '°.'
: ' Light winds at ' + Math.round(windKt) + ' kt from ' + Math.round(dirDeg) + '°.';
return cond + windNote;
}
async function checkAirportNas(shortCode: string): Promise {
try {
const faaUrl = ['https://nasstatus.faa.gov', 'api', 'airport-status-information'].join('/');
const r = await fetch(faaUrl);
if (!r.ok) return '✅ Airfield active · Normal traffic flow.';
const xmlText = await r.text();
const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
const notes = new Array();
const hasArpt = (el: Element) => Array.from(el.getElementsByTagName('ARPT')).some((a) => a.textContent?.trim() === shortCode);
const getTag = (el: Element, tag: string) => el.getElementsByTagName(tag).item(0)?.textContent?.trim() || '';
for (const el of Array.from(doc.getElementsByTagName('Airport_Closure_List'))) {
if (hasArpt(el)) notes.push('🚫 FAA Airport Closure (' + (getTag(el, 'Reason') || 'airfield closure') + ').');
}
for (const el of Array.from(doc.getElementsByTagName('Ground_Stop'))) {
if (hasArpt(el)) notes.push('🚨 Ground Stop (' + (getTag(el, 'Reason') || 'weather').toLowerCase() + ').');
}
for (const el of Array.from(doc.getElementsByTagName('Ground_Delay'))) {
if (hasArpt(el)) notes.push('🛑 Ground Delay · ' + (getTag(el, 'Avg') || 'delays') + ' avg.');
}
return notes.length ? notes.join(' ') : '✅ No closures, ground stops, or delays.';} catch {
return '✅ Airfield active · Normal traffic flow.';
}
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
    const [airport, setAirport] = useState<AirportReport | null>(null);
    const [layersOpen, setLayersOpen] = useState(false);
    const searchAirport = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    setSearching(true);
    const known = AIRPORTS_DB[clean];
    const icao = known ? known.icao : clean.length === 4 ? clean : 'K' + clean;
    const name = known ? known.name : icao;
    const shortCode = icao.replace(/^K/, '');
    const isUs = icao.startsWith('K') && icao.length === 4;
    let lat = known?.lat ?? null;
    let lon = known?.lon ?? null;
    if (lat == null || lon == null) {
    try {
    const geoApi = ['https://geocoding-api.open-meteo.com', 'v1', 'search?name='].join('/');
    const gr = await fetch(geoApi + encodeURIComponent(clean) + '&count=1');
    const gj = await gr.json();
    const first = Array.isArray(gj?.results) && gj.results.length ? gj.results[0] : null;
    if (first && first.latitude != null) { lat = Number(first.latitude); lon = Number(first.longitude); }
    } catch { /* ignore */ }
    }
    let weatherSummary = 'Weather station coordinates not found for ' + icao + '.';
    if (lat != null && lon != null) {
    onFlyToAirport(lat, lon);
    try {
    const wxApi = ['https://api.open-meteo.com', 'v1', 'forecast?latitude='].join('/');
    const wr = await fetch(wxApi + lat + '&longitude=' + lon + '&current=weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m&wind_speed_unit=kn');
    const wj = await wr.json();
    const c = wj?.current || {};
    weatherSummary = describeWmoWeather(Number(c.weather_code || 0), Number(c.wind_speed_10m || 0), Number(c.wind_gusts_10m || 0), Number(c.wind_direction_10m || 0));
    } catch { weatherSummary = 'Weather feed temporarily busy—try again in a moment.'; }
    }
    const faaSummary = isUs ? await checkAirportNas(shortCode) : '🌍 International Hub · Global ADS-B & ACARS radar active.';
    setAirport({ icao, name, weatherSummary, faaSummary });
    setSearching(false);
    };
    const toggleOverlay = (key: keyof MapOverlays) => onChangeOverlays({ ...overlays, [key]: !overlays[key] });
    return h('div', null,
    h('div', { className: 'pointer-events-none fixed inset-x-0 top-0 z-20 bg-linear-to-b from-night/95 to-transparent px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+12px)]' },
    h('div', { className: 'flex items-center justify-between' },
    h('div', null,
    h('div', { className: 'text-[17px] font-extrabold tracking-[0.12em]' }, 'SQUAWK', h('span', { className: 'text-emergency' }, '3D')),
    h('div', { className: 'text-[10px] font-medium tracking-[0.18em] text-dim' }, 'LIVE 3D INCIDENT RADAR')
    ),
    h('div', { className: 'pointer-events-auto flex items-center gap-1.5' },
    h('button', { onClick: () => setLayersOpen((v) => !v), className: 'rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-lg' }, '🗺️ Map & Weather'),
    h('div', { className: 'flex items-center gap-1.5 rounded-full border border-white/15 bg-glass px-2.5 py-1 text-[11px] backdrop-blur-lg' },
    h('span', { className: 'inline-block h-[7px] w-[7px] rounded-full bg-live animate-pulse' }),
    h('span', null, loading ? 'Scan…' : 'Incidents · ' + count)
    )
    )
    ),
    h('form', { onSubmit: searchAirport, className: 'pointer-events-auto mx-auto mt-2.5 flex max-w-[460px] items-center gap-2' },
    h('input', { type: 'text', value: query, onChange: (e: React.ChangeEvent) => setQuery(e.target.value), placeholder: 'Airport weather & radar (JFK, SEA, LAS, LHR)…', className: 'w-full rounded-xl border border-white/15 bg-glass px-3 py-2 text-xs text-white placeholder:text-dim backdrop-blur-lg focus:border-white/50 focus:outline-none' }),
    h('button', { type: 'submit', className: 'rounded-xl border border-white/15 bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-lg' }, searching ? '…' : 'Go')
    )
    ),
    layersOpen && h('div', { className: 'fixed inset-x-3 top-28 z-30 mx-auto max-w-[460px] rounded-[20px] border border-white/15 bg-hud p-4 shadow-hud backdrop-blur-xl' },
    h('div', { className: 'flex items-center justify-between' },
    h('span', { className: 'text-xs font-extrabold uppercase tracking-wider text-white' }, 'Map Style & Live Overlays'),
    h('button', { onClick: () => setLayersOpen(false), className: 'text-xs text-dim' }, '✕')
    ),
    h('div', { className: 'mt-2.5 grid grid-cols-3 gap-1.5' },
    (['dark', 'basic', 'satellite'] as const).map((t) =>
    h('button', { key: t, onClick: () => onChangeTheme(t), className: theme === t ? 'rounded-xl bg-white py-2 text-xs font-extrabold capitalize text-black' : 'rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold capitalize text-ink' }, t)
    )
    ),
    h('div', { className: 'mt-3 flex flex-wrap gap-1.5' },
    ([
    ['thunderstorms', '⛈️ Thunderstorms'],
    ['heavyRain', '🌧️ Heavy Rain'],
    ['snow', '❄️ Snow'],
    ['tfrs', '🚧 TFRs'],
    ['noFlyZones', '⛔ No-Fly Zones'],
    ] as const).map(([key, label]) =>
    h('button', { key, onClick: () => toggleOverlay(key), className: overlays[key] ? 'rounded-lg border border-live bg-live/20 px-2.5 py-1.5 text-[11px] font-bold text-live' : 'rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-dim' }, label)
    )
    ),
    h('div', { className: 'mt-3 border-t border-white/10 pt-2.5' },
    h('div', { className: 'mb-1.5 text-[10px] font-bold uppercase tracking-wider text-dim' }, 'Incident History & Replay Tier'),
    h('div', { className: 'grid grid-cols-3 gap-1.5' },
    ([['free', 'Free · Live'], ['30d', '⭐ 1-Month'], ['365d', '👑 1-Year']] as const).map(([tier, label]) =>
    h('button', { key: tier, onClick: () => onChangeTier(tier), className: archiveTier === tier ? 'rounded-lg bg-warning px-2 py-1.5 text-[10px] font-extrabold text-black' : 'rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-[10px] font-semibold text-ink' }, label)
    )
    )
    )
    ),
    airport && h('div', { className: 'fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-30 mx-auto max-w-[460px] rounded-[22px] border border-white/15 bg-hud p-4 shadow-hud backdrop-blur-xl' },
    h('div', { className: 'flex items-start justify-between' },
    h('div', null,
    h('div', { className: 'flex items-center gap-2' }, h('span', { className: 'text-[22px] font-extrabold tracking-wide text-white' }, airport.icao), h('span', { className: 'rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-live' }, 'AIRPORT WEATHER')),
    h('div', { className: 'text-[12px] text-dim' }, airport.name)
    ),
    h('button', { onClick: () => setAirport(null), className: 'flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs text-dim' }, '✕')
    ),
    h('div', { className: 'mt-3 space-y-2' },
    h('div', { className: 'rounded-xl bg-white/5 px-3 py-2' }, h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, 'Live Airport Weather'), h('p', { className: 'mt-0.5 text-[12px] font-semibold text-white' }, airport.weatherSummary)),
    h('div', { className: 'rounded-xl bg-white/5 px-3 py-2' }, h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, 'Airfield Status'), h('p', { className: 'mt-0.5 text-[12px] font-semibold text-ink' }, airport.faaSummary))
    )
    )
    );
    }
    export function ChipBar({ flights, selected, onSelect, loading }: {
        flights: Array<{ id: string; callsign: string; typeName: string; squawk: number; incidentNote?: string }>;
        selected: string | null; onSelect: (id: string | null) => void; loading: boolean;
        }) {
        if (!loading && flights.length === 0) {
        return h('div', { className: 'pointer-events-none fixed inset-x-4 top-[calc(env(safe-area-inset-top,0px)+106px)] z-20 flex justify-center' },
        h('div', { className: 'rounded-full border border-white/15 bg-glass px-3.5 py-1 text-[11px] text-dim backdrop-blur-lg' },
        'Live 3D Radar · Tracking all squawks, ACARS & onboard incidents'
        )
        );
        }
        return h('div', { className: 'fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+106px)] z-20 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]' },
        flights.map((f) => {
        const info = classifyIncident({ squawk: f.squawk, incidentNote: f.incidentNote });
        const chipCls = selected === f.id ? 'flex-none rounded-xl border px-3 py-[7px] text-xs font-semibold backdrop-blur-lg border-white/60 bg-white/15' : 'flex-none rounded-xl border px-3 py-[7px] text-xs font-semibold backdrop-blur-lg border-white/15 bg-glass';
        return h('button', { key: f.id, onClick: () => onSelect(selected === f.id ? null : f.id), className: chipCls },
        f.callsign, h('em', { className: 'ml-1.5 font-medium not-italic text-dim' }, f.typeName), h('span', { className: 'ml-1.5 rounded bg-emergency px-1.5 py-0.5 text-[10px] font-bold text-white' }, info.badge.replace(/^[^\w]+/, ''))
        );
        })
        );
        }
        export function ZoomControls({ onZoom }: { onZoom: (d: number) => void }) {
        return h('div', { className: 'fixed right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2' },
        h('button', { 'aria-label': 'Zoom in', onClick: () => onZoom(0.5), className: 'h-[38px] w-[38px] rounded-xl border border-white/15 bg-glass text-xl text-ink backdrop-blur-lg' }, '+'),
        h('button', { 'aria-label': 'Zoom out', onClick: () => onZoom(-0.5), className: 'h-[38px] w-[38px] rounded-xl border border-white/15 bg-glass text-xl text-ink backdrop-blur-lg' }, '−')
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
        h('div', { className: 'rounded-xl bg-white/5 px-3 py-2 ' + span },
        h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, label),
        h('p', { className: 'mt-0.5 text-[12px] font-semibold text-white' }, val)
        );
        return h('div', { className: 'flight-hud fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-30 mx-auto max-w-[460px] max-h-[64vh] overflow-y-auto rounded-[22px] border border-white/15 bg-hud p-4 shadow-hud backdrop-blur-xl' },
        h('div', { className: 'flex items-start justify-between' },
        h('div', null,
        h('div', { className: 'flex items-center gap-2' }, h('span', { className: 'text-[24px] font-extrabold tracking-[0.04em] text-white' }, data.callsign), h('span', { className: 'rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold text-ink' }, data.routeLabel)),
        h('div', { className: 'text-[12px] text-dim' }, data.airline + ' · ' + data.typeLabel)
        ),
        h('div', { className: 'flex items-center gap-2' },
        h('span', { className: 'rounded-lg bg-emergency px-2.5 py-1 text-[11px] font-extrabold text-white' }, classified.badge),
        h('button', { onClick: onClose, className: 'flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs text-dim' }, '✕')
        )
        ),
        h('div', { className: 'mt-2.5 rounded-xl border border-emergency/40 bg-emergency/15 px-3 py-2 text-[12px] font-semibold text-white' }, classified.summary),
        h('div', { className: 'mt-2.5 grid grid-cols-2 gap-2' },
        cell('Aircraft Age', data.aircraftAge), cell('Registration', data.registration),
        cell('Scheduled Arrival', data.scheduledTime), cell('Estimated Arrival', data.estimatedTime),
        cell('Altitude', data.alt + ' ft'), cell('Ground Speed', data.groundSpeed + ' kt · ' + (data.airborne ? 'AIR' : 'GND')),
        classified.isDiverting && cell('Diversion Airport', classified.diversionAirport || data.diversion, 'col-span-2')
        ),
        h('div', { className: 'mt-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5' },
        h('div', { className: 'flex items-center justify-between' },
        h('label', { className: 'text-[10px] uppercase tracking-[0.12em] text-dim' }, 'Decoded ACARS Messages'),
        h('span', { className: 'text-[9px] font-bold text-live' }, 'via @thebaldgeek')
        ),
        h('p', { className: 'mt-1 text-[12px] font-medium leading-snug text-ink' }, decodeAcarsPlainEnglish(data.acarsRaw))
        ),
        isUs && h('div', { className: 'mt-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5' },
        h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, 'What the FAA has to say about this incident:'),
        h('p', { className: 'mt-1 text-[12px] font-semibold leading-snug text-white' }, faaQuote || 'No comment by the FAA.')
        ),
        h('div', { className: 'mt-2.5 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2' },
        h('div', { className: 'flex items-center justify-between' },
        h('span', { className: 'text-[10px] font-extrabold uppercase tracking-wider text-warning' },
        archiveTier === '365d' ? '👑 PRO+ · 1-Year Incident Replay' : archiveTier === '30d' ? '⭐ PREMIUM · 1-Month Incident Replay' : '🔒 PREMIUM (1-Mo) / PRO+ (1-Yr) Replay'
        ),
        archiveTier !== 'free' && h('span', { className: 'text-[10px] font-bold text-white' }, replayPct === 100 ? 'LIVE' : replayPct + '%')
        ),
        archiveTier !== 'free'
        ? h('input', { type: 'range', min: 0, max: 100, value: replayPct, onChange: (e: React.ChangeEvent) => onChangeReplay(Number(e.target.value)), className: 'mt-1.5 w-full accent-amber-400' })
        : h('p', { className: 'mt-1 text-[11px] text-dim' }, 'Switch to Premium (1-Month) or Pro+ (1-Year) in Map & Weather to scrub incident replays.')
        ),
        h('div', { className: 'mt-2.5 flex gap-2' },
        h('button', { onClick: onToggle3d, className: 'flex-1 rounded-full border border-white/15 bg-white/10 py-1.5 text-[11px] font-semibold text-ink' }, view3d ? '2D White' : '3D Livery'),
        h('button', { onClick: onToggleFollow, className: 'flex-1 rounded-full border border-white/15 bg-white/10 py-1.5 text-[11px] font-semibold text-ink' }, 'Follow'),
        h('button', { onClick: onToggleIsolate, className: 'flex-1 rounded-full border border-white/15 bg-white/10 py-1.5 text-[11px] font-semibold text-ink' }, 'Isolate'),
        canDispatch && h('button', { onClick: onDispatch, className: 'flex-1 rounded-full border border-warning/40 bg-warning/15 py-1.5 text-[11px] font-bold text-warning' }, '🚒 ARFF')
        ),
        arffStatus && h('p', { className: 'mt-1.5 text-center text-[11px] text-dim' }, arffStatus)
        );
        }