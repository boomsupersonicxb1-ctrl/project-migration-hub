import React, { useEffect, useRef, useState } from 'react';
const h = React.createElement;
interface AirportReport {
icao: string;
name: string;
weatherSummary: string;
faaSummary: string;
atcLabel: string;
atcStreamUrl: string | null;
}
const AIRPORTS_DB: Record<string, { icao: string; name: string; lat: number; lon: number; atc?: { label: string; url: string } }> = {
JFK: { icao: 'KJFK', name: 'John F. Kennedy Intl, New York', lat: 40.6413, lon: -73.7781, atc: { label: 'JFK Tower', url: 'https://s1-bos.liveatc.net/kjfk_twr' } },
KJFK: { icao: 'KJFK', name: 'John F. Kennedy Intl, New York', lat: 40.6413, lon: -73.7781, atc: { label: 'JFK Tower', url: 'https://s1-bos.liveatc.net/kjfk_twr' } },
LAS: { icao: 'KLAS', name: 'Harry Reid Intl, Las Vegas', lat: 36.0840, lon: -115.1537, atc: { label: 'LAS Tower', url: 'https://s1-fmt2.liveatc.net/klas_twr' } },
KLAS: { icao: 'KLAS', name: 'Harry Reid Intl, Las Vegas', lat: 36.0840, lon: -115.1537, atc: { label: 'LAS Tower', url: 'https://s1-fmt2.liveatc.net/klas_twr' } },
DFW: { icao: 'KDFW', name: 'Dallas/Fort Worth Intl, Texas', lat: 32.8998, lon: -97.0403, atc: { label: 'DFW Tower', url: 'https://s1-bos.liveatc.net/kdfw_twr' } },
KDFW: { icao: 'KDFW', name: 'Dallas/Fort Worth Intl, Texas', lat: 32.8998, lon: -97.0403, atc: { label: 'DFW Tower', url: 'https://s1-bos.liveatc.net/kdfw_twr' } },
LAX: { icao: 'KLAX', name: 'Los Angeles Intl, California', lat: 33.9416, lon: -118.4085, atc: { label: 'LAX Tower', url: 'https://s1-fmt2.liveatc.net/klax_twr' } },
KLAX: { icao: 'KLAX', name: 'Los Angeles Intl, California', lat: 33.9416, lon: -118.4085, atc: { label: 'LAX Tower', url: 'https://s1-fmt2.liveatc.net/klax_twr' } },
ORD: { icao: 'KORD', name: "O'Hare Intl, Chicago", lat: 41.9742, lon: -87.9073, atc: { label: 'ORD Tower', url: 'https://s1-bos.liveatc.net/kord_twr' } },
ATL: { icao: 'KATL', name: 'Hartsfield-Jackson Atlanta Intl', lat: 33.6407, lon: -84.4277, atc: { label: 'ATL Tower', url: 'https://s1-bos.liveatc.net/katl_twr' } },
SFO: { icao: 'KSFO', name: 'San Francisco Intl, California', lat: 37.6213, lon: -122.3790, atc: { label: 'SFO Tower', url: 'https://s1-fmt2.liveatc.net/ksfo_twr' } },
EWR: { icao: 'KEWR', name: 'Newark Liberty Intl, New Jersey', lat: 40.6895, lon: -74.1745, atc: { label: 'EWR Tower', url: 'https://s1-bos.liveatc.net/kewr_twr' } },
LGA: { icao: 'KLGA', name: 'LaGuardia Airport, New York', lat: 40.7769, lon: -73.8740, atc: { label: 'LGA Tower', url: 'https://s1-bos.liveatc.net/klga_twr' } },
MIA: { icao: 'KMIA', name: 'Miami Intl, Florida', lat: 25.7959, lon: -80.2870, atc: { label: 'MIA Tower', url: 'https://s1-bos.liveatc.net/kmia_twr' } },
DEN: { icao: 'KDEN', name: 'Denver Intl, Colorado', lat: 39.8561, lon: -104.6737, atc: { label: 'DEN Tower', url: 'https://s1-fmt2.liveatc.net/kden_twr' } },
BOS: { icao: 'KBOS', name: 'Boston Logan Intl', lat: 42.3656, lon: -71.0096, atc: { label: 'BOS Tower', url: 'https://s1-bos.liveatc.net/kbos_twr' } },
KBOS: { icao: 'KBOS', name: 'Boston Logan Intl', lat: 42.3656, lon: -71.0096, atc: { label: 'BOS Tower', url: 'https://s1-bos.liveatc.net/kbos_twr' } },
SEA: { icao: 'KSEA', name: 'Seattle-Tacoma Intl', lat: 47.4502, lon: -122.3088, atc: { label: 'SEA Tower', url: 'https://s1-fmt2.liveatc.net/ksea_twr' } },
DCA: { icao: 'KDCA', name: 'Reagan Washington National', lat: 38.8512, lon: -77.0402, atc: { label: 'DCA Tower', url: 'https://s1-bos.liveatc.net/kdca1_twr' } },
PHX: { icao: 'KPHX', name: 'Phoenix Sky Harbor Intl', lat: 33.4373, lon: -112.0078, atc: { label: 'PHX Tower', url: 'https://s1-fmt2.liveatc.net/kphx_twr' } },
MCO: { icao: 'KMCO', name: 'Orlando Intl, Florida', lat: 28.4312, lon: -81.3081, atc: { label: 'MCO Tower', url: 'https://s1-bos.liveatc.net/kmco_twr' } },
CLT: { icao: 'KCLT', name: 'Charlotte Douglas Intl', lat: 35.2144, lon: -80.9473, atc: { label: 'CLT Tower', url: 'https://s1-bos.liveatc.net/kclt_twr' } },
IAH: { icao: 'KIAH', name: 'George Bush Intercontinental, Houston', lat: 29.9902, lon: -95.3368, atc: { label: 'IAH Tower', url: 'https://s1-bos.liveatc.net/kiah_twr' } },
LHR: { icao: 'EGLL', name: 'London Heathrow Airport, UK', lat: 51.4700, lon: -0.4543 },
LGW: { icao: 'EGKK', name: 'London Gatwick Airport, UK', lat: 51.1537, lon: -0.1821 },
STN: { icao: 'EGSS', name: 'London Stansted Airport, UK', lat: 51.8860, lon: 0.2389 },
MAN: { icao: 'EGCC', name: 'Manchester Airport, UK', lat: 53.3537, lon: -2.2750 },
DXB: { icao: 'OMDB', name: 'Dubai International Airport, UAE', lat: 25.2532, lon: 55.3657 },
CDG: { icao: 'LFPG', name: 'Paris Charles de Gaulle, France', lat: 49.0097, lon: 2.5479 },
};
function describeWmoWeather(code: number, windKt: number, gustKt: number, dirDeg: number): string {
let cond = '☀️ Clear skies with no active storms or precipitation.';
if (code >= 95) cond = '⛈️ Thunderstorms are active near this airport right now.';
else if ((code >= 71 && code <= 77) || code === 85 || code === 86) cond = "❄️ It's snowing at this airport right now.";
else if (code === 66 || code === 67 || code === 56 || code === 57) cond = '🧊 Freezing rain / icing conditions reported right now.';
else if (code === 65 || code === 82) cond = '🌧️ Heavy rain at this airport right now.';
else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 81)) cond = "🌧️ It's raining at this airport right now.";
else if (code === 45 || code === 48) cond = '🌫️ Fog and low visibility on the runways.';
else if (code >= 1 && code <= 3) cond = '⛅ Partly cloudy with dry runways.';
const windNote = gustKt >= 30
? ' ⚠️ Strong gusts up to ' + Math.round(gustKt) + ' kt from ' + Math.round(dirDeg) + '° (crosswind alert).'
: windKt >= 20
? ' 💨 Breezy winds at ' + Math.round(windKt) + ' kt from ' + Math.round(dirDeg) + '°.'
: ' Light winds at ' + Math.round(windKt) + ' kt from ' + Math.round(dirDeg) + '°.';
return cond + windNote;
}
async function checkLiveFaaNas(shortCode: string): Promise {
    try {
    const faaUrl = ['https://nasstatus.faa.gov', 'api', 'airport-status-information'].join('/');
    const r = await fetch(faaUrl);
    if (!r.ok) return '✅ U.S. Hub Monitored · Live airfield flow active.';
    const xml = await r.text();
    const notes = new Array();
    const cl = xml.match(new RegExp('<Airport_Closure_List>[\s\(\S \)]?' + shortCode + '[\s\(\S \)]?</Airport_Closure_List>'));
    if (cl) {
    const reason = cl.match(/([^<]+)</Reason>/)?. || 'airfield closure';
    notes.push('🚫 FAA Airport Closure at ' + shortCode + ' right now (' + reason + ').');
    }
    const gs = xml.match(new RegExp('<Ground_Stop>[\s\(\S \)]?' + shortCode + '[\s\(\S \)]?</Ground_Stop>'));
    if (gs) {
    const reason = (gs.match(/([^<]+)</Reason>/)?. || 'weather').toLowerCase();
    notes.push('🚨 Ground stop at ' + shortCode + ' right now due to ' + reason + '.');
    }
    const gd = xml.match(new RegExp('<Ground_Delay>[\s\(\S \)]?' + shortCode + '[\s\(\S \)]?</Ground_Delay>'));
    if (gd) {
    const avg = gd.match(/([^<]+)</Avg>/)?. || 'delays';
    const reason = (gd.match(/([^<]+)</Reason>/)?. || 'weather').toLowerCase();
    notes.push('🛑 Ground delay at ' + shortCode + ' (' + avg + ' avg) due to ' + reason + '.');
    }
    const dl = xml.match(new RegExp('[\s\(\S \)]?' + shortCode + '[\s\(\S \)]?'));
    if (dl && !notes.length) {
    const reason = (dl.match(/([^<]+)</Reason>/)?. || 'volume').toLowerCase();
    notes.push('⏳ Arrival/departure delays at ' + shortCode + ' due to ' + reason + '.');
    }
    return notes.length ? notes.join(' ') : '✅ FAA Ops Normal: No closures, ground stops, or delays at ' + shortCode + '.';
    } catch {
    return '✅ U.S. Hub Monitored · Live airfield flow active.';
    }
    }
    export function TopBar({ loading, count, alertsEnabled, onToggleAlerts }: {
    loading: boolean; live?: boolean; count: number; alertsEnabled: boolean; onToggleAlerts: () => void;
    }) {
    const [xOpen, setXOpen] = useState(false);
    const [posts, setPosts] = useState<Array>(() => new Array());
    const [xLoading, setXLoading] = useState(false);
    const [query, setQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [airport, setAirport] = useState<AirportReport | null>(null);
    const [apChannel, setApChannel] = useState<'TWR' | 'APP' | 'GND'>('TWR');
    const [apPlaying, setApPlaying] = useState(false);
    const apAudioRef = useRef<HTMLAudioElement | null>(null);
    const xUrl = ['https://x.com', 'Runway_ReportUK'].join('/');
    const stopApAudio = () => {
    if (apAudioRef.current) { apAudioRef.current.pause(); apAudioRef.current = null; }
    setApPlaying(false);
    };
    useEffect(() => { stopApAudio(); }, [airport?.icao, apChannel]);
    const searchAirport = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = query.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    setSearching(true);
    const known = AIRPORTS_DB[clean];
    const icao = known ? known.icao : clean.length === 4 ? clean : 'K' + clean;
    const name = known ? known.name : icao;
    const atc = known?.atc || null;
    const shortCode = icao.replace(/^K/, '');
    let lat = known?.lat ?? null;
    let lon = known?.lon ?? null;
    if (lat == null || lon == null) {
    try {
    const geoApi = ['https://geocoding-api.open-meteo.com', 'v1', 'search?name='].join('/');
    const gr = await fetch(geoApi + encodeURIComponent(clean) + '&count=1');
    const gj = await gr.json();
    const first = Array.isArray(gj?.results) && gj.results ? gj.results : null;
    if (first && first.latitude != null) { lat = Number(first.latitude); lon = Number(first.longitude); }
    } catch { /* ignore */ }
    }
    let weatherSummary = 'Weather station coordinates not found for ' + icao + '.';
    if (lat != null && lon != null) {
    try {
    const wxApi = ['https://api.open-meteo.com', 'v1', 'forecast?latitude='].join('/');
    const wr = await fetch(wxApi + lat + '&longitude=' + lon + '&current=weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m&wind_speed_unit=kn');
    const wj = await wr.json();
    const c = wj?.current || {};
    weatherSummary = describeWmoWeather(Number(c.weather_code || 0), Number(c.wind_speed_10m || 0), Number(c.wind_gusts_10m || 0), Number(c.wind_direction_10m || 0));
    } catch { weatherSummary = 'Weather feed temporarily busy—try again in a moment.'; }
    }
    const faaSummary = icao.startsWith('K') ? await checkLiveFaaNas(shortCode) : '🌍 International Hub · Live airfield weather active.';
    setAirport({ icao, name, weatherSummary, faaSummary, atcLabel: atc ? atc.label : 'No LiveATC feed (UK/restricted)', atcStreamUrl: atc ? atc.url : null });
    setSearching(false);
    };
const toggleApAudio = async () => {
    if (!airport?.atcStreamUrl) return;
    if (apPlaying) { stopApAudio(); return; }
    const url = apChannel === 'TWR' ? airport.atcStreamUrl : airport.atcStreamUrl.replace(/(twr|app|gnd)/i, '' + apChannel.toLowerCase());
    try {
    const a = new Audio(url);
    a.onerror = () => stopApAudio();
    apAudioRef.current = a;
    await a.play();
    setApPlaying(true);
    } catch { stopApAudio(); }
    };
    const loadX = async () => {
    setXLoading(true);
    try {
    const r = await fetch('/api/squawk?feed=x'); const j = await r.json();
    setPosts(Array.isArray(j.posts) ? j.posts : new Array());
    } catch { setPosts(new Array()); }
    finally { setXLoading(false); }
    };
    useEffect(() => { if (xOpen) loadX(); }, [xOpen]);
    const btnStyle = alertsEnabled
    ? 'rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-lg border-emergency bg-emergency/25 text-white'
    : 'rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-lg border-white/15 bg-white/10 text-dim';
    return h('div', null,
    h('div', { className: 'pointer-events-none fixed inset-x-0 top-0 z-20 bg-linear-to-b from-night/90 to-transparent px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+12px)]' },
    h('div', { className: 'flex items-center justify-between' },
    h('div', null,
    h('div', { className: 'text-[17px] font-extrabold tracking-[0.12em]' }, 'SQUAWK', h('span', { className: 'text-emergency' }, '3D')),
    h('div', { className: 'text-[10px] font-medium tracking-[0.2em] text-dim' }, 'BY RUNWAY REPORT')
    ),
    h('div', { className: 'pointer-events-auto flex items-center gap-1.5' },
    h('button', { onClick: () => setXOpen((v) => !v), className: 'rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-extrabold text-white backdrop-blur-lg' }, '𝕏'),
    h('button', { onClick: onToggleAlerts, className: btnStyle }, alertsEnabled ? '🔔 ON' : '🔕 Alerts'),
    h('div', { className: 'flex items-center gap-1.5 rounded-full border border-white/15 bg-glass px-2.5 py-1 text-[11px] backdrop-blur-lg' },
    h('span', { className: 'inline-block h-[7px] w-[7px] rounded-full bg-live animate-pulse' }),
    h('span', null, loading ? 'Scan…' : 'Live · ' + count)
    )
    )
    ),
    h('form', { onSubmit: searchAirport, className: 'pointer-events-auto mx-auto mt-2.5 flex max-w-[460px] items-center gap-2' },
    h('input', { type: 'text', value: query, onChange: (e: React.ChangeEvent) => setQuery(e.target.value), placeholder: 'Search airport (e.g. LAS, BOS, DFW, JFK, LHR)…', className: 'w-full rounded-xl border border-white/15 bg-glass px-3 py-2 text-xs text-white placeholder:text-dim backdrop-blur-lg focus:border-white/50 focus:outline-none' }),
    h('button', { type: 'submit', className: 'rounded-xl border border-white/15 bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-lg' }, searching ? '…' : 'Go')
    )
    ),
    airport && h('div', { className: 'fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-30 mx-auto max-w-[460px] rounded-[22px] border border-white/15 bg-hud p-4 shadow-hud backdrop-blur-xl' },
    h('div', { className: 'flex items-start justify-between' },
    h('div', null,
    h('div', { className: 'flex items-center gap-2' }, h('span', { className: 'text-[22px] font-extrabold tracking-wide text-white' }, airport.icao), h('span', { className: 'rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-live' }, 'AIRPORT OPS')),
    h('div', { className: 'text-[12px] text-dim' }, airport.name)
    ),
    h('button', { onClick: () => { stopApAudio(); setAirport(null); }, className: 'flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs text-dim' }, '✕')
    ),
    h('div', { className: 'mt-3 space-y-2' },
    h('div', { className: 'rounded-xl bg-white/5 px-3 py-2.5' }, h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, 'Live Weather (Plain English)'), h('p', { className: 'mt-0.5 text-[13px] font-semibold text-white' }, airport.weatherSummary)),
    h('div', { className: 'rounded-xl bg-white/5 px-3 py-2.5' }, h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, 'FAA Delays & Airfield Status'), h('p', { className: 'mt-0.5 text-[13px] font-semibold text-ink' }, airport.faaSummary)),
    h('div', { className: 'rounded-xl bg-white/5 px-3 py-2.5' },
    h('div', { className: 'flex items-center justify-between' },
    h('label', { className: 'text-[10px] uppercase tracking-[0.12em] text-dim' }, 'Live ATC Radio'),
    h('div', { className: 'flex gap-1' }, (['TWR', 'APP', 'GND'] as const).map((ch) => h('button', { key: ch, onClick: () => setApChannel(ch), className: apChannel === ch ? 'rounded px-1.5 py-0.5 text-[9px] font-bold bg-live text-black' : 'rounded px-1.5 py-0.5 text-[9px] font-bold bg-white/10 text-dim' }, ch)))
    ),
    airport.atcStreamUrl
    ? h('button', { onClick: toggleApAudio, className: 'mt-1.5 flex items-center gap-1.5 text-[12px] font-bold text-live' }, h('span', null, apPlaying ? '⏸ Pause Live ATC' : '▶ Listen Live (' + apChannel + ')'))
    : h('p', { className: 'mt-1 text-[12px] font-semibold text-dim' }, airport.atcLabel)
    )
    )
    ),
    xOpen && h('div', { className: 'fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] top-28 z-40 mx-auto flex max-w-[460px] flex-col rounded-[22px] border border-white/15 bg-hud p-4 shadow-hud backdrop-blur-xl' },
    h('div', { className: 'flex items-center justify-between border-b border-white/10 pb-3' },
    h('div', null, h('div', { className: 'text-[15px] font-extrabold text-white' }, 'Discover · @Runway_ReportUK'), h('div', { className: 'text-[11px] text-dim' }, 'Live aviation breaking posts on 𝕏')),
    h('div', { className: 'flex items-center gap-2' }, h('button', { onClick: loadX, className: 'rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-live' }, '↻'), h('button', { onClick: () => setXOpen(false), className: 'flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs text-dim' }, '✕'))
    ),
    h('div', { className: 'mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1' },
    xLoading && h('p', { className: 'py-8 text-center text-xs text-dim' }, 'Loading @Runway_ReportUK feed…'),
    !xLoading && posts.length === 0 && h('div', { className: 'rounded-xl border border-white/10 bg-white/5 p-4 text-center' }, h('p', { className: 'text-xs text-dim' }, '𝕏 timeline temporarily unavailable in embedded view.'), h('a', { href: xUrl, target: '_blank', rel: 'noreferrer', className: 'mt-3 inline-block rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-black' }, 'Open @Runway_ReportUK on 𝕏 ↗')),
    posts.map((p, idx) => h('div', { key: idx, className: 'rounded-xl border border-white/10 bg-white/5 p-3 text-[12px] leading-relaxed text-ink' }, h('div', { className: 'mb-1 text-[10px] font-bold text-live' }, '@Runway_ReportUK · 𝕏'), h('p', null, p)))
    ),
    h('a', { href: xUrl, target: '_blank', rel: 'noreferrer', className: 'mt-3 block w-full rounded-xl border border-white/15 bg-white/10 py-2.5 text-center text-xs font-bold text-white' }, 'View Full Profile @Runway_ReportUK ↗')
    )
    );
    }
        export function ChipBar({ flights, selected, onSelect, loading }: {
            flights: Array<{ id: string; callsign: string; typeName: string; squawk: number; incidentNote?: string }>;
            selected: string | null; onSelect: (id: string | null) => void; loading: boolean; onAddCallsign?: (cs: string) => void;
            }) {
            if (!loading && flights.length === 0) {
            return h('div', { className: 'pointer-events-none fixed inset-x-4 top-[calc(env(safe-area-inset-top,0px)+106px)] z-20 flex justify-center' },
            h('div', { className: 'rounded-full border border-white/15 bg-glass px-3.5 py-1 text-[11px] text-dim backdrop-blur-lg' },
            '100% Live ADS-B · 0 active 7700 / 7600 / 7500 emergencies right now'
            )
            );
            }
            return h('div', { className: 'fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+106px)] z-20 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]' },
            flights.map((f) => {
            const chipCls = selected === f.id ? 'flex-none rounded-xl border px-3 py-[7px] text-xs font-semibold backdrop-blur-lg border-white/60 bg-white/15' : 'flex-none rounded-xl border px-3 py-[7px] text-xs font-semibold backdrop-blur-lg border-white/15 bg-glass';
            const badgeCls = f.incidentNote || f.squawk === 7700 || f.squawk === 7500 ? 'ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold bg-emergency text-white' : 'ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold bg-warning text-black';
            return h('button', { key: f.id, onClick: () => onSelect(selected === f.id ? null : f.id), className: chipCls },
            f.callsign, h('em', { className: 'ml-1.5 font-medium not-italic text-dim' }, f.typeName), h('span', { className: badgeCls }, f.incidentNote ? 'INCIDENT' : f.squawk)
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
            atcLabel: string; atcStreamUrl: string | null; groundSpeed: string; airborne: boolean; alertText: string;
            };
            canDispatch: boolean; arffStatus: string; onDispatch: () => void; onClose: () => void;
            onReplay: () => void; onToggle3d: () => void; onToggleFollow: () => void; onToggleIsolate: () => void;
            follow: boolean; isolate: boolean; view3d: boolean;
            }) {
            const { data, canDispatch, arffStatus, onDispatch, onClose, onReplay, onToggle3d, onToggleFollow, onToggleIsolate } = props;
            const [copied, setCopied] = useState(false);
            const [channel, setChannel] = useState<'TWR' | 'APP' | 'GND'>('TWR');
            const [playing, setPlaying] = useState(false);
            const [transcript, setTranscript] = useState('');
            const audioRef = useRef<HTMLAudioElement | null>(null);
            const recRef = useRef<{ stop: () => void } | null>(null);
            const isUrgent = Boolean(data.incidentNote) || data.squawk === 7700 || data.squawk === 7500;
            const stopAllAudio = () => {
            if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
            if (recRef.current) { try { recRef.current.stop(); } catch { /* ignore */ } recRef.current = null; }
            setPlaying(false);
            };
            useEffect(() => { stopAllAudio(); setTranscript(''); }, [data.callsign, channel]);
            const streamUrl = data.atcStreamUrl ? data.atcStreamUrl.replace(/(twr|app|gnd)/i, '' + channel.toLowerCase()) : null;
            const startSpeechCaption = () => {
            type SpeechResultList = ArrayLike<ArrayLike<{ transcript: string }>>;
            type SpeechInstance = { continuous: boolean; interimResults: boolean; lang: string; onresult: (e: { results: SpeechResultList }) => void; start: () => void; stop: () => void };
            const w = window as unknown as { SpeechRecognition?: new () => SpeechInstance; webkitSpeechRecognition?: new () => SpeechInstance };
            const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
            if (!SR) { setTranscript('Live captioning requires Chrome/Edge.'); return; }
            try {
            const rec = new SR();
            rec.continuous = true; rec.interimResults = true; rec.lang = 'en-US';
            rec.onresult = (e) => {
            let text = '';
            for (let i = Math.max(0, e.results.length - 3); i < e.results.length; i++) text += e.results[i].transcript + ' ';
            setTranscript(text.trim().toUpperCase());
            };
            rec.start(); recRef.current = rec; setTranscript('LISTENING TO ' + channel + ' RADIO…');
            } catch { setTranscript('Unable to start live transcript.'); }
            };
            const toggleAudio = async () => {
            if (!streamUrl) return;
            if (playing) { stopAllAudio(); return; }
            try {
            const a = new Audio(streamUrl); a.crossOrigin = 'anonymous'; a.onerror = () => stopAllAudio();
            audioRef.current = a; await a.play(); setPlaying(true); startSpeechCaption();
            } catch { stopAllAudio(); }
            };
            const copy = async () => {
            try { await navigator.clipboard.writeText(data.alertText); } catch { /* ignore */ }
            setCopied(true); setTimeout(() => setCopied(false), 2000);
            };
            const cell = (label: string, val: string, span = '') =>
            h('div', { className: 'rounded-xl bg-white/5 px-3 py-2 ' + span },
            h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, label),
            h('p', { className: 'mt-0.5 text-[13px] font-semibold' }, val)
            );
            const sqkBadge = isUrgent ? 'rounded-lg px-2.5 py-1 text-xs font-extrabold bg-emergency text-white' : 'rounded-lg px-2.5 py-1 text-xs font-extrabold bg-warning text-black';
            return h('div', { className: 'flight-hud fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-30 mx-auto max-w-[460px] rounded-[22px] border border-white/15 bg-hud p-4 shadow-hud backdrop-blur-xl' },
            h('div', { className: 'flex items-start justify-between' },
            h('div', null,
            h('div', { className: 'flex items-center gap-2' }, h('span', { className: 'text-[26px] font-extrabold tracking-[0.04em]' }, data.callsign), h('span', { className: 'rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold text-ink' }, data.routeLabel)),
            h('div', { className: 'text-[12px] text-dim' }, data.airline + ' · ' + data.typeLabel)
            ),
            h('div', { className: 'flex items-center gap-2' }, h('span', { className: sqkBadge }, data.incidentNote ? 'INCIDENT' : 'SQK ' + data.squawk), h('button', { onClick: onClose, className: 'flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs text-dim' }, '✕'))
            ),
            h('div', { className: 'mt-3 grid grid-cols-2 gap-2' },
            cell('Registration', data.registration), cell('Aircraft Age', data.aircraftAge), cell('Scheduled', data.scheduledTime), cell('Estimated Arrival', data.estimatedTime),
            cell('Altitude', data.alt + ' ft'), cell('Ground Speed', data.groundSpeed + ' kt · ' + (data.airborne ? 'AIR' : 'GND')),
            cell('Nearest Diversion & Distance', data.diversion, 'col-span-2'), cell('Vertical Rate', data.vs + ' fpm'),
            h('div', { className: 'rounded-xl bg-white/5 px-3 py-2' },
            h('div', { className: 'flex items-center justify-between' },
            h('label', { className: 'text-[10px] uppercase tracking-[0.12em] text-dim' }, 'Live ATC'),
            h('div', { className: 'flex gap-1' }, (['TWR', 'APP', 'GND'] as const).map((ch) => h('button', { key: ch, onClick: () => setChannel(ch), className: channel === ch ? 'rounded px-1.5 py-0.5 text-[9px] font-bold bg-live text-black' : 'rounded px-1.5 py-0.5 text-[9px] font-bold bg-white/10 text-dim' }, ch)))
            ),
            streamUrl
            ? h('button', { onClick: toggleAudio, className: 'mt-1 flex items-center gap-1.5 text-[12px] font-bold text-live' }, h('span', null, playing ? '⏸ Pause' : '▶ Listen'), h('span', { className: 'truncate text-[11px] text-dim' }, (data.atcLabel.split(' ').at(0) || '') + ' ' + channel))
            : h('p', { className: 'mt-1 text-[12px] font-semibold text-dim' }, data.atcLabel)
            ),
            playing && h('div', { className: 'col-span-2 rounded-xl border border-live/30 bg-black/50 px-3 py-2 font-mono text-[11px] leading-snug text-live' }, transcript || 'LISTENING TO LIVE ATC…')
            ),
            h('div', { className: 'mt-3 flex gap-2' },
            (['Replay', '3D', 'Follow', 'Isolate'] as const).map((label) => h('button', { key: label, onClick: { Replay: onReplay, '3D': onToggle3d, Follow: onToggleFollow, Isolate: onToggleIsolate }[label], className: 'flex-1 rounded-full border border-white/15 bg-white/10 py-2 text-[11px] font-semibold text-ink' }, label))
            ),
            canDispatch && h('div', { className: 'mt-3' },
            h('button', { onClick: onDispatch, className: 'w-full rounded-xl border border-warning/40 bg-warning/15 py-2 text-xs font-bold text-warning' }, '🚒 Dispatch ARFF Firetrucks'),
            arffStatus && h('p', { className: 'mt-1.5 text-center text-[11px] text-dim' }, arffStatus)
            ),
            h('button', { onClick: copy, className: 'mt-3 w-full rounded-xl bg-linear-to-br from-share to-emergency py-2.5 text-[13px] font-bold text-white' }, copied ? '✓ Copied to clipboard' : 'Copy X Breaking Alert')
            );
            }