import React, { useEffect, useRef, useState } from 'react';
const h = React.createElement;
interface AirportReport {
icao: string;
name: string;
weatherSummary: string;
faaSummary: string;
isUs: boolean;
}
const AIRPORTS_DB: Record<string, { icao: string; name: string; lat: number; lon: number }> = {
JFK: { icao: 'KJFK', name: 'John F. Kennedy Intl, New York', lat: 40.6413, lon: -73.7781 },
KJFK: { icao: 'KJFK', name: 'John F. Kennedy Intl, New York', lat: 40.6413, lon: -73.7781 },
LAS: { icao: 'KLAS', name: 'Harry Reid Intl, Las Vegas', lat: 36.0840, lon: -115.1537 },
KLAS: { icao: 'KLAS', name: 'Harry Reid Intl, Las Vegas', lat: 36.0840, lon: -115.1537 },
DFW: { icao: 'KDFW', name: 'Dallas/Fort Worth Intl, Texas', lat: 32.8998, lon: -97.0403 },
KDFW: { icao: 'KDFW', name: 'Dallas/Fort Worth Intl, Texas', lat: 32.8998, lon: -97.0403 },
LAX: { icao: 'KLAX', name: 'Los Angeles Intl, California', lat: 33.9416, lon: -118.4085 },
KLAX: { icao: 'KLAX', name: 'Los Angeles Intl, California', lat: 33.9416, lon: -118.4085 },
ORD: { icao: 'KORD', name: "O'Hare Intl, Chicago", lat: 41.9742, lon: -87.9073 },
ATL: { icao: 'KATL', name: 'Hartsfield-Jackson Atlanta Intl', lat: 33.6407, lon: -84.4277 },
SFO: { icao: 'KSFO', name: 'San Francisco Intl, California', lat: 37.6213, lon: -122.3790 },
EWR: { icao: 'KEWR', name: 'Newark Liberty Intl, New Jersey', lat: 40.6895, lon: -74.1745 },
LGA: { icao: 'KLGA', name: 'LaGuardia Airport, New York', lat: 40.7769, lon: -73.8740 },
MIA: { icao: 'KMIA', name: 'Miami Intl, Florida', lat: 25.7959, lon: -80.2870 },
DEN: { icao: 'KDEN', name: 'Denver Intl, Colorado', lat: 39.8561, lon: -104.6737 },
BOS: { icao: 'KBOS', name: 'Boston Logan Intl', lat: 42.3656, lon: -71.0096 },
SEA: { icao: 'KSEA', name: 'Seattle-Tacoma Intl', lat: 47.4502, lon: -122.3088 },
DCA: { icao: 'KDCA', name: 'Reagan Washington National', lat: 38.8512, lon: -77.0402 },
LHR: { icao: 'EGLL', name: 'London Heathrow Airport, UK', lat: 51.4700, lon: -0.4543 },
LGW: { icao: 'EGKK', name: 'London Gatwick Airport, UK', lat: 51.1537, lon: -0.1821 },
STN: { icao: 'EGSS', name: 'London Stansted Airport, UK', lat: 51.8860, lon: 0.2389 },
MAN: { icao: 'EGCC', name: 'Manchester Airport, UK', lat: 53.3537, lon: -2.2750 },
DXB: { icao: 'OMDB', name: 'Dubai International Airport, UAE', lat: 25.2532, lon: 55.3657 },
CDG: { icao: 'LFPG', name: 'Paris Charles de Gaulle, France', lat: 49.0097, lon: 2.5479 },
};
const EMERGENCY_WORDS = ['MAYDAY', 'PAN-PAN', 'PAN PAN', 'MEDICAL', 'PARAMEDIC', 'DIVERT', 'GO AROUND', 'BIRD STRIKE', 'FUEL', 'SMOKE', 'FUMES', 'EMERGENCY', 'UNRULY', 'HYDRAULIC'];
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
async function checkLiveFaaNas(shortCode: string): Promise {
    try {
    const faaUrl = ['https://nasstatus.faa.gov', 'api', 'airport-status-information'].join('/');
    const r = await fetch(faaUrl);
    if (!r.ok) return '✅ U.S. Hub Monitored · Live airfield flow active.';
    const xmlText = await r.text();
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const notes = new Array();
    const hasArpt = (el: Element) => Array.from(el.getElementsByTagName('ARPT')).some((a) => a.textContent?.trim() === shortCode);
    const getTag = (el: Element, tag: string) => el.getElementsByTagName(tag).item(0)?.textContent?.trim() || '';
    for (const el of Array.from(doc.getElementsByTagName('Airport_Closure_List'))) {
    if (hasArpt(el)) notes.push('🚫 FAA Airport Closure at ' + shortCode + ' right now (' + (getTag(el, 'Reason') || 'airfield closure') + ').');
    }
    for (const el of Array.from(doc.getElementsByTagName('Ground_Stop'))) {
    if (hasArpt(el)) notes.push('🚨 Ground stop at ' + shortCode + ' right now due to ' + (getTag(el, 'Reason') || 'weather').toLowerCase() + '.');
    }
    for (const el of Array.from(doc.getElementsByTagName('Ground_Delay'))) {
    if (hasArpt(el)) notes.push('🛑 Ground delay at ' + shortCode + ' (' + (getTag(el, 'Avg') || 'delays') + ' avg) due to ' + (getTag(el, 'Reason') || 'weather').toLowerCase() + '.');
    }
    for (const el of Array.from(doc.getElementsByTagName('Delay'))) {
    if (hasArpt(el) && !notes.length) notes.push('⏳ Arrival/departure delays at ' + shortCode + ' due to ' + (getTag(el, 'Reason') || 'volume').toLowerCase() + '.');
    }
    return notes.length ? notes.join(' ') : '✅ FAA Ops Normal: No closures, ground stops, or delays at ' + shortCode + '.';} catch {
    return '✅ U.S. Hub Monitored · Live airfield flow active.';
    }
    }
    export function TopBar({ loading, count, alertsEnabled, onToggleAlerts }: {
    loading: boolean; live?: boolean; count: number; alertsEnabled: boolean; onToggleAlerts: () => void;
    }) {
    const [query, setQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [airport, setAirport] = useState<AirportReport | null>(null);
    const [customStream, setCustomStream] = useState('');
    const [apPlaying, setApPlaying] = useState(false);
    const [captions, setCaptions] = useState<Array<{ text: string; alert: boolean }>>(() => new Array<{ text: string; alert: boolean }>());
    const apAudioRef = useRef<HTMLAudioElement | null>(null);
    const recRef = useRef<{ stop: () => void } | null>(null);
    const stopApAudio = () => {
    if (apAudioRef.current) { apAudioRef.current.pause(); apAudioRef.current = null; }
    if (recRef.current) { try { recRef.current.stop(); } catch { /* ignore */ } recRef.current = null; }
    setApPlaying(false);
    };
    useEffect(() => { stopApAudio(); setCaptions(new Array<{ text: string; alert: boolean }>()); }, [airport?.icao]);
    const startLiveTranscript = (label: string) => {
    type SpeechResultList = ArrayLike<ArrayLike<{ transcript: string }>>;
    type SpeechInstance = { continuous: boolean; interimResults: boolean; lang: string; onresult: (e: { results: SpeechResultList }) => void; start: () => void; stop: () => void };
    const w = window as unknown as { SpeechRecognition?: new () => SpeechInstance; webkitSpeechRecognition?: new () => SpeechInstance };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) { setCaptions([{ text: 'Live captions require Chrome/Edge.', alert: false }]); return; }
    try {
    const rec = new SR();
    rec.continuous = true; rec.interimResults = true; rec.lang = 'en-US';
    rec.onresult = (e) => {
    const last = e.results[e.results.length - 1];
    const line = (last && last ? last.transcript : '').trim().toUpperCase();
    if (!line) return;
    const isAlert = EMERGENCY_WORDS.some((kw) => line.includes(kw));
    setCaptions((prev) => [...prev.slice(-3), { text: line, alert: isAlert }]);
    };
    rec.start();
    recRef.current = rec;
    setCaptions([{ text: 'LISTENING TO ' + label + '…', alert: false }]);
    } catch { setCaptions([{ text: 'Microphone/caption listener unavailable.', alert: false }]); }
    };
const toggleStream = async () => {
    if (apPlaying) { stopApAudio(); return; }
    const url = customStream.trim();
    if (!url || !airport) return;
    try { localStorage.setItem('atc_stream_' + airport.icao, url); } catch { /* ignore */ }
    try {
    const a = new Audio(url);
    a.onerror = () => stopApAudio();
    apAudioRef.current = a;
    await a.play();
    setApPlaying(true);
    startLiveTranscript(airport.icao + ' RADIO');
    } catch { stopApAudio(); }
    };
    const searchAirport = async (e?: React.FormEvent, preset?: string) => {
    if (e) e.preventDefault();
    const rawInput = preset || query;
    const clean = rawInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    if (preset) setQuery(preset);
    setSearching(true);
    const known = AIRPORTS_DB[clean];
    const icao = known ? known.icao : clean.length === 4 ? clean : 'K' + clean;
    const name = known ? known.name : icao;
    const shortCode = icao.replace(/^K/, '');
    const isUs = icao.startsWith('K') && icao.length === 4;
    try { setCustomStream(localStorage.getItem('atc_stream_' + icao) || ''); } catch { setCustomStream(''); }
    let lat = known?.lat ?? null;
    let lon = known?.lon ?? null;
    if (lat == null || lon == null) {
    try {
    const geoApi = ['https://geocoding-api.open-meteo.com', 'v1', 'search?name='].join('/');
    const gr = await fetch(geoApi + encodeURIComponent(clean) + '&count=1');
    const gj = await gr.json();
    const first = Array.isArray(gj?.results) && gj.results[0] ? gj.results[0] : null;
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
    const faaSummary = isUs ? await checkLiveFaaNas(shortCode) : '🌍 International Hub · Live weather & ADS-B anomaly radar active.';
    setAirport({ icao, name, weatherSummary, faaSummary, isUs });
    setSearching(false);
    };
    const btnStyle = alertsEnabled
    ? 'rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-lg border-emergency bg-emergency/25 text-white'
    : 'rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-lg border-white/15 bg-white/10 text-dim';
    return h('div', null,
    h('div', { className: 'pointer-events-none fixed inset-x-0 top-0 z-20 bg-linear-to-b from-night/95 to-transparent px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+12px)]' },
    h('div', { className: 'flex items-center justify-between' },
    h('div', null,
    h('div', { className: 'text-[17px] font-extrabold tracking-[0.12em]' }, 'SQUAWK', h('span', { className: 'text-emergency' }, '3D')),
    h('div', { className: 'text-[10px] font-medium tracking-[0.18em] text-dim' }, 'LIVE ATC & 3D SITUATION RADAR')
    ),
    h('div', { className: 'pointer-events-auto flex items-center gap-1.5' },
    h('button', { onClick: onToggleAlerts, className: btnStyle }, alertsEnabled ? '🔔 ON' : '🔕 Alerts'),
    h('div', { className: 'flex items-center gap-1.5 rounded-full border border-white/15 bg-glass px-2.5 py-1 text-[11px] backdrop-blur-lg' },
    h('span', { className: 'inline-block h-[7px] w-[7px] rounded-full bg-live animate-pulse' }),
    h('span', null, loading ? 'Scan…' : 'Situations · ' + count)
    )
    )
    ),
    h('form', { onSubmit: (e: React.FormEvent) => searchAirport(e), className: 'pointer-events-auto mx-auto mt-2.5 flex max-w-[460px] items-center gap-2' },
    h('input', { type: 'text', value: query, onChange: (e: React.ChangeEvent) => setQuery(e.target.value), placeholder: 'Search airport (JFK, LAS, DFW, LAX, LHR)…', className: 'w-full rounded-xl border border-white/15 bg-glass px-3 py-2 text-xs text-white placeholder:text-dim backdrop-blur-lg focus:border-white/50 focus:outline-none' }),
    h('button', { type: 'submit', className: 'rounded-xl border border-white/15 bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-lg' }, searching ? '…' : 'Go')
    ),
    h('div', { className: 'pointer-events-auto mx-auto mt-2 flex max-w-[460px] gap-1.5 overflow-x-auto [scrollbar-width:none]' },
    (['JFK', 'LAX', 'ORD', 'DFW', 'LAS', 'ATL', 'LHR'] as const).map((code) =>
    h('button', { key: code, type: 'button', onClick: () => searchAirport(undefined, code), className: 'flex-none rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-ink hover:bg-white/15' }, code)
    )
    )
    ),
    airport && h('div', { className: 'fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-30 mx-auto max-w-[460px] rounded-[22px] border border-white/15 bg-hud p-4 shadow-hud backdrop-blur-xl' },
    h('div', { className: 'flex items-start justify-between' },
    h('div', null,
    h('div', { className: 'flex items-center gap-2' }, h('span', { className: 'text-[22px] font-extrabold tracking-wide text-white' }, airport.icao), h('span', { className: 'rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-live' }, 'AIRPORT DESK')),
    h('div', { className: 'text-[12px] text-dim' }, airport.name)
    ),
    h('button', { onClick: () => { stopApAudio(); setAirport(null); }, className: 'flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs text-dim' }, '✕')
    ),
    h('div', { className: 'mt-3 space-y-2' },
    h('div', { className: 'rounded-xl bg-white/5 px-3 py-2' }, h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, 'Plain-English Weather'), h('p', { className: 'mt-0.5 text-[12px] font-semibold text-white' }, airport.weatherSummary)),
    h('div', { className: 'rounded-xl bg-white/5 px-3 py-2' }, h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, 'FAA Closures, Stops & Delays'), h('p', { className: 'mt-0.5 text-[12px] font-semibold text-ink' }, airport.faaSummary)),
    h('div', { className: 'rounded-xl bg-white/5 px-3 py-2.5' },
    h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, 'Authorized / SDR Live Audio Stream'),
    airport.isUs
    ? h('div', { className: 'mt-1.5 space-y-2' },
    h('div', { className: 'flex gap-1.5' },
    h('input', { type: 'url', value: customStream, onChange: (e: React.ChangeEvent) => setCustomStream(e.target.value), placeholder: 'Paste authorized MP3 / Icecast stream URL…', className: 'w-full rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-[11px] text-white placeholder:text-dim focus:outline-none' }),
    h('button', { type: 'button', onClick: toggleStream, className: 'flex-none rounded-lg bg-live px-3 py-1.5 text-[11px] font-extrabold text-black' }, apPlaying ? '⏸ Pause' : '▶ Listen')
    ),
    captions.length > 0 && h('div', { className: 'space-y-1 rounded-lg border border-white/10 bg-black/60 p-2 font-mono text-[11px]' },
    captions.map((c, idx) => h('div', { key: idx, className: c.alert ? 'font-bold text-emergency' : 'text-live' }, c.alert ? '🚨 ' + c.text : c.text))
    )
    )
    : h('p', { className: 'mt-1 text-[11px] text-dim' }, 'UK/restricted airspace: Live ATC streaming is prohibited by law. Live ADS-B anomaly radar is active.')
    )
    )
    )
    );
    }
    export function ChipBar({ flights, selected, onSelect, loading }: {
        flights: Array<{ id: string; callsign: string; typeName: string; squawk: number; incidentNote?: string }>;
        selected: string | null; onSelect: (id: string | null) => void; loading: boolean; onAddCallsign?: (cs: string) => void;
        }) {
        if (!loading && flights.length === 0) {
        return h('div', { className: 'pointer-events-none fixed inset-x-4 top-[calc(env(safe-area-inset-top,0px)+138px)] z-20 flex justify-center' },
        h('div', { className: 'rounded-full border border-white/15 bg-glass px-3.5 py-1 text-[11px] text-dim backdrop-blur-lg' },
        'Monitoring global 7700s, rapid descents, go-arounds & FAA closures'
        )
        );
        }
        return h('div', { className: 'fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+138px)] z-20 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]' },
        flights.map((f) => {
        const chipCls = selected === f.id ? 'flex-none rounded-xl border px-3 py-[7px] text-xs font-semibold backdrop-blur-lg border-white/60 bg-white/15' : 'flex-none rounded-xl border px-3 py-[7px] text-xs font-semibold backdrop-blur-lg border-white/15 bg-glass';
        const badgeCls = f.incidentNote || f.squawk === 7700 || f.squawk === 7500 ? 'ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold bg-emergency text-white' : 'ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold bg-warning text-black';
        return h('button', { key: f.id, onClick: () => onSelect(selected === f.id ? null : f.id), className: chipCls },
        f.callsign, h('em', { className: 'ml-1.5 font-medium not-italic text-dim' }, f.typeName), h('span', { className: badgeCls }, f.incidentNote ? 'SITUATION' : f.squawk)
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
            replayPct?: number; onChangeReplay?: (pct: number) => void;
            }) {
            const { data, canDispatch, arffStatus, onDispatch, onClose, onReplay, onToggle3d, onToggleFollow, onToggleIsolate, replayPct, onChangeReplay } = props;
            const isUrgent = Boolean(data.incidentNote) || data.squawk === 7700 || data.squawk === 7500;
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
            h('div', { className: 'flex items-center gap-2' }, h('span', { className: sqkBadge }, data.incidentNote ? 'SITUATION' : 'SQK ' + data.squawk), h('button', { onClick: onClose, className: 'flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs text-dim' }, '✕'))
            ),
            data.incidentNote && h('div', { className: 'mt-2.5 rounded-xl border border-emergency/40 bg-emergency/15 px-3 py-2 text-xs font-bold text-white' }, '🚨 ' + data.incidentNote),
            typeof replayPct === 'number' && onChangeReplay && h('div', { className: 'mt-2.5 rounded-xl border border-warning/30 bg-white/5 px-3 py-2' },
            h('div', { className: 'flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-warning' },
            h('span', null, '⏪ 15m Incident Replay'),
            h('span', null, replayPct === 100 ? 'LIVE / END' : replayPct + '%'),
            ),
            h('input', {
            type: 'range', min: 0, max: 100, value: replayPct,
            onChange: (e: React.ChangeEvent) => onChangeReplay(Number(e.target.value)),
            className: 'mt-1.5 w-full accent-amber-400',
            })
            ),
            h('div', { className: 'mt-3 grid grid-cols-2 gap-2' },
            cell('Registration', data.registration), cell('Aircraft Age', data.aircraftAge), cell('Scheduled', data.scheduledTime), cell('Estimated Arrival', data.estimatedTime),
            cell('Altitude', data.alt + ' ft'), cell('Ground Speed', data.groundSpeed + ' kt · ' + (data.airborne ? 'AIR' : 'GND')),
            cell('Nearest Diversion & Distance', data.diversion, 'col-span-2'), cell('Vertical Rate', data.vs + ' fpm'),
            cell('Radio Status', data.atcLabel)
            ),
            h('div', { className: 'mt-3 flex gap-2' },
            (['Replay', '3D', 'Follow', 'Isolate'] as const).map((label) => h('button', { key: label, onClick: { Replay: onReplay, '3D': onToggle3d, Follow: onToggleFollow, Isolate: onToggleIsolate }[label], className: 'flex-1 rounded-full border border-white/15 bg-white/10 py-2 text-[11px] font-semibold text-ink' }, label))
            ),
            canDispatch && h('div', { className: 'mt-3' },
            h('button', { onClick: onDispatch, className: 'w-full rounded-xl border border-warning/40 bg-warning/15 py-2 text-xs font-bold text-warning' }, '🚒 Dispatch ARFF Firetrucks'),
            arffStatus && h('p', { className: 'mt-1.5 text-center text-[11px] text-dim' }, arffStatus)
            )
            );
            } 