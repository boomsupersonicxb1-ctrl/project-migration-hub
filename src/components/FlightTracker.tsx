import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapScene } from '@/three/MapScene';
import { fetchSquawk, loadFlights, type Flight } from '@/lib/flights';
import { liveryFor } from '@/data/liveries';
import { SHAPE_LABEL } from '@/data/aircraftTypes';
import { AIRPORTS } from '@/data/airports';
import { greatCircleAngle, radiansToNm } from '@/lib/geo';
import { TopBar, ChipBar, ZoomControls, HudCard } from '@/components/Ui';
import { canDispatchArff } from '@/lib/arff';
import { recordFlightPoint, getFlightTrail, getTodaysFeaturedStory } from '@/lib/replay';
const h = React.createElement;
function chime() {
try {
const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
const ctx = new Ctx();
const osc = ctx.createOscillator();
osc.frequency.setValueAtTime(980, ctx.currentTime);
osc.connect(ctx.destination);
osc.start();
osc.stop(ctx.currentTime + 0.18);
} catch { /* ignore */ }
}
export default function FlightTracker() {
const containerRef = useRef(null);
const sceneRef = useRef<MapScene | null>(null);
const seenRef = useRef<Set>(new Set());
const [flights, setFlights] = useState<Array>(() => new Array());
const [loading, setLoading] = useState(true);
const [alerts, setAlerts] = useState(false);
const [banner, setBanner] = useState<string | null>(null);
const [selected, setSelected] = useState<string | null>(null);
const [follow, setFollow] = useState(false);
const [isolate, setIsolate] = useState(false);
const [view3d, setView3d] = useState(true);
const [arff, setArff] = useState('');
const [replayPct, setReplayPct] = useState(100);
const [storyActive, setStoryActive] = useState(false);
const featured = useMemo(() => getTodaysFeaturedStory(), []);
useEffect(() => {
    if (!containerRef.current) return;
    const scene = new MapScene(containerRef.current, (id) => { setStoryActive(false); setSelected(id); });
    sceneRef.current = scene;
    let dead = false;
    const load = async () => {
    const { flights: f } = await loadFlights(fetchSquawk);
    if (dead) return;
    const enriched = f.map((fl) => {
    const exc = recordFlightPoint(fl.id, { t: Date.now(), lat: fl.lat, lon: fl.lon, alt: fl.alt, hdg: fl.hdg, gs: fl.gs });
    return exc && !fl.incidentNote ? { ...fl, incidentNote: exc } : fl;
    });
    for (const fl of enriched) {
    if (!seenRef.current.has(fl.id)) {
    seenRef.current.add(fl.id);
    if (alerts) {
    chime();
    setBanner('🚨 ' + fl.callsign + ' (' + fl.typeName + ') · ' + Math.round(fl.alt).toLocaleString() + ' ft');
    }
    }
    }
    setFlights(enriched);
    setLoading(false);
    if (!storyActive) await scene.setFlights(enriched);
    };
    load();
    const iv = setInterval(load, 15_000);
    return () => { dead = true; clearInterval(iv); scene.dispose(); sceneRef.current = null; };
    }, [alerts, storyActive]);
    useEffect(() => { setReplayPct(100); setArff(''); sceneRef.current?.setFocus(selected); }, [selected]);
    useEffect(() => { sceneRef.current?.setFollow(follow); }, [follow]);
    useEffect(() => { sceneRef.current?.setIsolate(isolate); }, [isolate, selected]);
    useEffect(() => {
    if (!storyActive || !featured || !sceneRef.current) return;
    const idx = Math.min(featured.points.length - 1, Math.floor((replayPct / 100) * (featured.points.length - 1)));
    const pt = featured.points[idx];
    const storyFlight: Flight = {
    id: featured.id, callsign: featured.callsign, typeName: featured.type, shape: 'airliner',
    origin: 'SLC', dest: 'SEA', registration: 'N3754A', aircraftAge: '11 yrs',
    scheduledTime: '18:10', estimatedTime: '18:14', incidentNote: featured.note,
    lat: pt.lat, lon: pt.lon, alt: pt.alt, hdg: pt.hdg, gs: pt.gs, vs: pt.alt > 0 ? -700 : 0, squawk: 7700,
    };
    sceneRef.current.setFlights([storyFlight]).then(() => sceneRef.current?.setFocus(featured.id));
    }, [storyActive, featured, replayPct]);
    const openFeaturedStory = () => {
    if (!featured) return;
    setSelected(null);
    setReplayPct(0);
    setStoryActive(true);
    };
    const activeFlights = useMemo(() => {
    if (storyActive && featured) {
    const idx = Math.min(featured.points.length - 1, Math.floor((replayPct / 100) * (featured.points.length - 1)));
    const pt = featured.points[idx];
    return [{
    id: featured.id, callsign: featured.callsign, typeName: featured.type, shape: 'airliner' as const,
    origin: 'SLC', dest: 'SEA', registration: 'N3754A', aircraftAge: '11 yrs',
    scheduledTime: '18:10', estimatedTime: '18:14', incidentNote: featured.note,
    lat: pt.lat, lon: pt.lon, alt: pt.alt, hdg: pt.hdg, gs: pt.gs, vs: pt.alt > 0 ? -700 : 0, squawk: 7700,
    }];
    }
    return flights;
    }, [storyActive, featured, replayPct, flights]);
    const sel = useMemo(() => activeFlights.find((f) => f.id === (storyActive && featured ? featured.id : selected)), [activeFlights, storyActive, featured, selected]);
    const hud = useMemo(() => {
    if (!sel) return null;
    const ap = AIRPORTS[sel.dest] || { name: 'Seattle-Tacoma Intl', lat: 47.4502, lon: -122.3088 };
    const liv = liveryFor(sel.callsign);
    const d = radiansToNm(greatCircleAngle(sel.lat, sel.lon, ap.lat, ap.lon));
    return {
    callsign: sel.callsign, airline: liv.name, routeLabel: sel.origin + ' → ' + sel.dest,
    typeLabel: sel.typeName + ' · ' + SHAPE_LABEL[sel.shape], registration: sel.registration,
    aircraftAge: sel.aircraftAge, scheduledTime: sel.scheduledTime, estimatedTime: sel.estimatedTime,
    incidentNote: sel.incidentNote, alt: Math.round(sel.alt).toLocaleString(),
    vs: (sel.vs > 0 ? '▲ +' : sel.vs < 0 ? '▼ ' : '') + Math.round(sel.vs),
    diversion: ap.name + ' (' + sel.dest + ') · ' + d + ' nm', squawk: sel.squawk,
    atcLabel: 'Use Airport Desk for authorized audio', atcStreamUrl: null,
    groundSpeed: String(Math.round(sel.gs)), airborne: sel.alt > 50, alertText: '',
    };
    }, [sel]);
    const trailCount = sel ? (storyActive && featured ? featured.points.length : getFlightTrail(sel.id).length) : 0;
    return h('div', { className: 'fixed inset-0 bg-night text-ink' },
    h('div', { ref: containerRef, style: { position: 'absolute', inset: 0, width: '100%', height: '100%' } }),
    h(TopBar, { loading, count: flights.length, alertsEnabled: alerts, onToggleAlerts: () => { setAlerts((v) => !v); chime(); } }),
    featured && !storyActive && h('div', { className: 'fixed inset-x-4 top-[calc(env(safe-area-inset-top,0px)+136px)] z-20 mx-auto max-w-[460px]' },
    h('button', { onClick: openFeaturedStory, className: 'flex w-full items-center justify-between rounded-xl border border-warning/40 bg-warning/15 px-3.5 py-2 text-left text-[11px] font-bold text-white backdrop-blur-lg' },
    h('span', null, '🎬 ' + featured.bannerText),
    h('span', { className: 'text-warning' }, '→')
    )
    ),
    h(ChipBar, { flights, selected, onSelect: (id) => { setStoryActive(false); setSelected(id); }, loading }),
    banner && h('div', { className: 'fixed inset-x-4 top-28 z-30 mx-auto flex max-w-[460px] justify-between rounded-xl bg-emergency px-3.5 py-2 text-xs font-bold text-white' }, h('span', null, banner), h('button', { onClick: () => setBanner(null) }, '✕')),
    h(ZoomControls, { onZoom: (d: number) => sceneRef.current?.zoomBy(d) }),
    hud && sel && h(HudCard, {
    data: hud, canDispatch: canDispatchArff(sel), arffStatus: arff,
    onDispatch: () => setArff(sceneRef.current?.dispatchArff(sel.id) || ''),
    onClose: () => { setStoryActive(false); setSelected(null); },
    onReplay: () => setReplayPct((p) => (p >= 100 ? 0 : Math.min(100, p + 15))),
    onToggle3d: () => setView3d((v) => { sceneRef.current?.setTilt(!v); return !v; }),
    onToggleFollow: () => setFollow((v) => !v),
    onToggleIsolate: () => setIsolate((v) => !v),
    follow, isolate, view3d,
    replayPct: trailCount > 1 ? replayPct : undefined,
    onChangeReplay: trailCount > 1 ? setReplayPct : undefined,
    })
    );
    }