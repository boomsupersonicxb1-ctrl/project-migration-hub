import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapScene } from '@/three/MapScene';
import { fetchSquawk, loadFlights, type Flight } from '@/lib/flights';
import { liveryFor } from '@/data/liveries';
import { SHAPE_LABEL } from '@/data/aircraftTypes';
import { AIRPORTS } from '@/data/airports';
import { greatCircleAngle, radiansToNm } from '@/lib/geo';
import { TopBar, ChipBar, ZoomControls, HudCard } from '@/components/Ui';
import { canDispatchArff } from '@/lib/arff';
const h = React.createElement;
const US_LIVEATC_STREAMS: Record<string, { label: string; url: string }> = {
KJFK: { label: 'JFK Tower', url: 'https://liveatc.net' },
JFK: { label: 'JFK Tower', url: 'https://liveatc.net' },
KLGA: { label: 'LGA Tower', url: 'https://liveatc.net' },
LGA: { label: 'LGA Tower', url: 'https://liveatc.net' },
KEWR: { label: 'EWR Tower', url: 'https://liveatc.net' },
EWR: { label: 'EWR Tower', url: 'https://liveatc.net' },
KLAX: { label: 'LAX Tower', url: 'https://liveatc.net' },
LAX: { label: 'LAX Tower', url: 'https://liveatc.net' },
KSFO: { label: 'SFO Tower', url: 'https://liveatc.net' },
SFO: { label: 'SFO Tower', url: 'https://liveatc.net' },
KORD: { label: 'ORD Tower', url: 'https://liveatc.net' },
ORD: { label: 'ORD Tower', url: 'https://liveatc.net' },
KATL: { label: 'ATL Tower', url: 'https://liveatc.net' },
ATL: { label: 'ATL Tower', url: 'https://liveatc.net' },
KDCA: { label: 'DCA Tower', url: 'https://liveatc.net' },
DCA: { label: 'DCA Tower', url: 'https://liveatc.net' },
KBOS: { label: 'BOS Tower', url: 'https://liveatc.net' },
BOS: { label: 'BOS Tower', url: 'https://liveatc.net' },
KMIA: { label: 'MIA Tower', url: 'https://liveatc.net' },
MIA: { label: 'MIA Tower', url: 'https://liveatc.net' },
KDFW: { label: 'DFW Tower', url: 'https://liveatc.net' },
DFW: { label: 'DFW Tower', url: 'https://liveatc.net' },
KDEN: { label: 'DEN Tower', url: 'https://liveatc.net' },
DEN: { label: 'DEN Tower', url: 'https://liveatc.net' },
};
function playAlertChime() {
try {
const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
const ctx = new AudioCtx();
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = 'sine';
osc.frequency.setValueAtTime(880, ctx.currentTime);
osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.14);
gain.gain.setValueAtTime(0.15, ctx.currentTime);
gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start();
osc.stop(ctx.currentTime + 0.46);
} catch {
/* audio blocked */
}
}
export default function FlightTracker() {
const containerRef = useRef(null);
const sceneRef = useRef<MapScene | null>(null);
const seenIdsRef = useRef<Set>(new Set());
const [flights, setFlights] = useState<Array>(() => new Array());
const [trackedCallsigns, setTrackedCallsigns] = useState<Array>(() => new Array());
const [loading, setLoading] = useState(true);
const [alertsEnabled, setAlertsEnabled] = useState(false);
const [breakingBanner, setBreakingBanner] = useState<string | null>(null);
const [selected, setSelected] = useState<string | null>(null);
const [follow, setFollow] = useState(false);
const [isolate, setIsolate] = useState(false);
const [view3d, setView3d] = useState(true);
const [arffStatus, setArffStatus] = useState('');const handleToggleAlerts = async () => {
    const next = !alertsEnabled;
    setAlertsEnabled(next);
    if (next) {
    playAlertChime();
    if ('Notification' in window && Notification.permission === 'default') {
    try {
    await Notification.requestPermission();
    } catch {
    /* ignore */
    }
    }
    }
    };
    useEffect(() => {
    if (!containerRef.current) return;
    const scene = new MapScene(containerRef.current, (id) => setSelected(id));
    sceneRef.current = scene;
    let dead = false;
    const load = async () => {
    const { flights: f } = await loadFlights(fetchSquawk, trackedCallsigns);
    if (dead) return;
    for (const fl of f) {
    if (!seenIdsRef.current.has(fl.id)) {
    seenIdsRef.current.add(fl.id);
    if (alertsEnabled) {
    playAlertChime();
    const sqLabel = fl.incidentNote ? 'INCIDENT' : 'SQK ' + fl.squawk;
    const msg = '🚨 ' + sqLabel + ': ' + fl.callsign + ' (' + fl.typeName + ') at ' + Math.round(fl.alt).toLocaleString() + ' ft';
    setBreakingBanner(msg);
    if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('Squawk3D Alert · ' + fl.callsign, { body: msg });
    }
    }
    }
    }
    setFlights(f);
    setLoading(false);
    await scene.setFlights(f);
    };
    load();
    const iv = setInterval(load, 15_000);
    return () => {
    dead = true;
    clearInterval(iv);
    scene.dispose();
    sceneRef.current = null;
    };
    }, [alertsEnabled, trackedCallsigns]);
    useEffect(() => {
    setArffStatus('');
    sceneRef.current?.setFocus(selected);
    if (!selected) return;
    const card = document.querySelector('.flight-hud');
    if (!card) return;
    let lastWidth = card.getBoundingClientRect().width;
    let lastHeight = card.getBoundingClientRect().height;
    const observer = new ResizeObserver(() => {
    const { width, height } = card.getBoundingClientRect();
    if (width === lastWidth && height === lastHeight) return;
    lastWidth = width;
    lastHeight = height;
    sceneRef.current?.refreshFraming();
    });
    observer.observe(card);
    return () => observer.disconnect();
    }, [selected]);
    useEffect(() => {
    sceneRef.current?.setFollow(follow);
    }, [follow]);
    useEffect(() => {
    sceneRef.current?.setIsolate(isolate);
    }, [isolate, selected]);
    const selectedFlight = useMemo(
    () => (selected ? flights.find((f) => f.id === selected) : undefined),
    [selected, flights],
    );
    const hudData = useMemo(() => {
    if (!selectedFlight) return null;
    const f = selectedFlight;
    const ap = AIRPORTS[f.dest];
    if (!ap) return null;
    const livery = liveryFor(f.callsign);
    const d = radiansToNm(greatCircleAngle(f.lat, f.lon, ap.lat, ap.lon));
    const kind = f.incidentNote
    ? 'INCIDENT'
    : f.squawk === 7500
    ? 'HIJACK / SECURITY'
    : f.squawk === 7700
    ? 'GENERAL EMERGENCY'
    : 'RADIO FAILURE';
    const airborne = f.alt > 100;
    const atc = US_LIVEATC_STREAMS[f.dest.toUpperCase()];
    return {
    callsign: f.callsign,
    airline: livery.name,
    routeLabel: f.origin + ' → ' + f.dest,
    typeLabel: f.typeName + (f.icaoType ? ' (' + f.icaoType + ')' : '') + ' · ' + SHAPE_LABEL[f.shape],
    registration: f.registration,
    aircraftAge: f.aircraftAge,
    scheduledTime: f.scheduledTime,
    estimatedTime: f.estimatedTime,
    incidentNote: f.incidentNote,
    alt: Math.round(f.alt).toLocaleString(),
    vs: (f.vs > 0 ? '▲ +' : f.vs < 0 ? '▼ ' : '') + Math.round(f.vs),
    diversion: ap.name + ' (' + f.dest + ') · ' + d + ' nm',
    squawk: f.squawk,
    atcLabel: atc ? atc.label : 'No U.S. feed',
    atcStreamUrl: atc ? atc.url : null,
    groundSpeed: String(Math.round(f.gs)),
    airborne,
    alertText: '🚨 BREAKING: ' + f.callsign + ' (' + livery.name + ' ' + f.typeName + ', Reg ' + f.registration + ') — ' + kind + ' at ' + Math.round(f.alt).toLocaleString() + ' ft. Nearest airport: ' + ap.name + ' (' + f.dest + '), ~' + d + ' nm away. Tracked live on Squawk3D by @Runway_ReportUK #AvGeek',
    };}, [selectedFlight]);
    return h(
    'div',
    { className: "fixed inset-0 bg-night text-ink [font-family:-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,sans-serif]" },
    h('div', { ref: containerRef, style: { position: 'absolute', inset: 0, width: '100%', height: '100%' } }),
    h(TopBar, { loading, count: flights.length, alertsEnabled, onToggleAlerts: handleToggleAlerts }),
    h(ChipBar, {
    flights,
    selected,
    onSelect: setSelected,
    loading,
    onAddCallsign: (cs: string) => setTrackedCallsigns((prev) => (prev.includes(cs) ? prev : [...prev, cs])),
    }),
    breakingBanner &&
    h(
    'div',
    { className: 'fixed inset-x-4 top-[calc(env(safe-area-inset-top,0px)+142px)] z-30 mx-auto flex max-w-[460px] items-center justify-between rounded-xl border border-emergency/60 bg-emergency/90 px-3.5 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-lg' },
    h('span', null, breakingBanner),
    h('button', { onClick: () => setBreakingBanner(null), className: 'ml-2 text-white/80 hover:text-white' }, '✕')
    ),
    h(ZoomControls, { onZoom: (d: number) => sceneRef.current?.zoomBy(d) }),
    hudData &&
    selectedFlight &&
    h(HudCard, {
    data: hudData,
    canDispatch: canDispatchArff(selectedFlight),
    arffStatus,
    onDispatch: () => {
    const msg = sceneRef.current?.dispatchArff(selectedFlight.id) || '';
    setArffStatus(msg);
    },
    onClose: () => setSelected(null),
    onReplay: () => sceneRef.current?.setFocus(selectedFlight.id),
    onToggle3d: () => {
    setView3d((v) => {
    sceneRef.current?.setTilt(!v);
    return !v;
    });
    },
    onToggleFollow: () => setFollow((v) => !v),
    onToggleIsolate: () => setIsolate((v) => !v),
    follow,
    isolate,
    view3d,
    })
    );
    }
}