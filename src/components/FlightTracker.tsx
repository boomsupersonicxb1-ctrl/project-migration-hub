import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapScene, type MapTheme, type MapOverlays } from '@/three/MapScene';
import { fetchSquawk, loadFlights, type Flight } from '@/lib/flights';
import { liveryFor } from '@/data/liveries';
import { SHAPE_LABEL } from '@/data/aircraftTypes';
import { AIRPORTS } from '@/data/airports';
import { greatCircleAngle, radiansToNm } from '@/lib/geo';
import { TopBar, ChipBar, ZoomControls, HudCard } from '@/components/Ui';
import { canDispatchArff } from '@/lib/arff';
import { recordFlightPoint, getFlightTrail } from '@/lib/replay';
const h = React.createElement;
interface ExtendedFlight extends Flight {
acarsRaw?: string;
}
export default function FlightTracker() {
const containerRef = useRef<HTMLDivElement | null>(null);
const sceneRef = useRef<MapScene | null>(null);
const [flights, setFlights] = useState<ExtendedFlight[]>(() => new Array());
const [archiveFlights, setArchiveFlights] = useState<ExtendedFlight[]>(() => new Array());
const [loading, setLoading] = useState(true);
const [selected, setSelected] = useState<string | null>(null);
const [follow, setFollow] = useState(false);
const [isolate, setIsolate] = useState(false);
const [view3d, setView3d] = useState(true);
const [arff, setArff] = useState('');
const [theme, setTheme] = useState<MapTheme>('dark');
const [overlays, setOverlays] = useState({
thunderstorms: false,
heavyRain: false,
snow: false,
tfrs: false,
noFlyZones: false,
});
const [archiveTier, setArchiveTier] = useState<'free' | '30d' | '365d'>('free');
const [replayPct, setReplayPct] = useState(100);
useEffect(() => {
    if (!containerRef.current) return;
    const scene = new MapScene(containerRef.current, (id) => setSelected(id));
    sceneRef.current = scene;
    let dead = false;
    const load = async () => {
    const { flights: f } = await loadFlights(fetchSquawk);
    if (dead) return;
    const enriched = f.map((fl) => {
    const exc = recordFlightPoint(fl.id, { t: Date.now(), lat: fl.lat, lon: fl.lon, alt: fl.alt, hdg: fl.heading, gs: fl.gs });
    return exc && !fl.incidentNote ? { ...fl, incidentNote: exc } : fl;
    });
    setFlights(enriched);
    setLoading(false);
    await scene.setFlights(enriched);
    };
    load();
    const iv = setInterval(load, 15_000);
    return () => { dead = true; clearInterval(iv); scene.dispose(); sceneRef.current = null; };
    }, []);
    useEffect(() => {
    if (archiveTier === 'free') { setArchiveFlights(new Array()); return; }
    fetch('/api/squawk?history=' + archiveTier)
    .then((r) => r.json())
    .then((j) => {
    const list = Array.isArray(j.history) ? j.history : new Array<Record<string, unknown>>();
    const mapped: ExtendedFlight[] = list.map((item: Record<string, unknown>) => ({
    id: String(item['id'] || ''),
    callsign: String(item['callsign'] || 'UNKNOWN'),
    typeName: String(item['type'] || 'AIRCRAFT'),
    shape: 'jet',
    origin: String(item['origin'] || '---'),
    dest: String(item['dest'] || '---'),
    registration: String(item['registration'] || 'N/A'),
    aircraftAge: 'N/A',
    scheduledTime: '---',
    estimatedTime: '---',
    incidentNote: String(item['incidentNote'] || ''),
    ...(item['acarsRaw'] ? { acarsRaw: String(item['acarsRaw']) } : {}),
    lat: Number(item['lat'] || 0),
    lon: Number(item['lon'] || 0),
    alt: Number(item['alt'] || 0),
    heading: 0,
    icaoType: String(item['type'] || ''),
    winglet: 'none',
    size: 1,
    demo: false,
    gs: Number(item['gs'] || 0),
    vs: Number(item['vs'] || 0),
    squawk: Number(item['squawk'] || 7700),
    }));
    setArchiveFlights(mapped);
    })
    .catch(() => setArchiveFlights(new Array()));
    }, [archiveTier]);
    useEffect(() => { setReplayPct(100); setArff(''); sceneRef.current?.setFocus(selected); }, [selected]);
    useEffect(() => { sceneRef.current?.setFollow(follow); }, [follow]);
    useEffect(() => { sceneRef.current?.setIsolate(isolate); }, [isolate, selected]);
    const displayedFlights = useMemo(() => {
    if (archiveTier === 'free') return flights;
    const seen = new Set(flights.map((f) => f.id));
    return [...flights, ...archiveFlights.filter((a) => !seen.has(a.id))];
    }, [flights, archiveFlights, archiveTier]);
    useEffect(() => {
    if (!selected || replayPct === 100 || !sceneRef.current) return;
    const trail = getFlightTrail(selected);
    if (trail.length < 2) return;
    const idx = Math.min(trail.length - 1, Math.floor((replayPct / 100) * (trail.length - 1)));
    const pt = trail[idx];
    if (!pt) return;
    const updated = displayedFlights.map((f) => (f.id === selected ? { ...f, lat: pt.lat, lon: pt.lon, alt: pt.alt, heading: pt.hdg, gs: pt.gs } : f));
    sceneRef.current.setFlights(updated);
    }, [selected, replayPct, displayedFlights]);
    const sel = useMemo(() => displayedFlights.find((f) => f.id === selected), [selected, displayedFlights]);
    const hud = useMemo(() => {
    if (!sel) return null;
    const ap = AIRPORTS[sel.dest] || { name: sel.dest || 'Nearest Airfield', lat: sel.lat, lon: sel.lon };
    const liv = liveryFor(sel.callsign);
    const d = radiansToNm(greatCircleAngle(sel.lat, sel.lon, ap.lat, ap.lon));
    return {
    callsign: sel.callsign,
    airline: liv.name,
    routeLabel: sel.origin + ' → ' + sel.dest,
    typeLabel: sel.typeName + ' · ' + (SHAPE_LABEL[sel.shape] || 'Aircraft'),
    registration: sel.registration,
    aircraftAge: sel.aircraftAge,
    scheduledTime: sel.scheduledTime,
    estimatedTime: sel.estimatedTime,
    ...(sel.incidentNote ? { incidentNote: sel.incidentNote } : {}),
    alt: Math.round(sel.alt).toLocaleString(),
    vs: (sel.vs > 0 ? '▲ +' : sel.vs < 0 ? '▼ ' : '') + Math.round(sel.vs),
    diversion: ap.name + ' (' + sel.dest + ') · ' + d + ' nm',
    squawk: sel.squawk,
    groundSpeed: String(Math.round(sel.gs)),
    airborne: sel.alt > 50,
    ...(sel.acarsRaw ? { acarsRaw: sel.acarsRaw } : {}),
    };
    }, [sel]);
    return h('div', { className: 'fixed inset-0 bg-night text-ink' },
    h('div', { ref: containerRef, style: { position: 'absolute', inset: 0, width: '100%', height: '100%' } }),
    h(TopBar, {
    loading,
    count: displayedFlights.length,
    theme,
    onChangeTheme: (t) => { setTheme(t); sceneRef.current?.setTheme(t); },
    overlays,
    onChangeOverlays: (o) => { setOverlays(o); sceneRef.current?.setOverlays(o); },
    onFlyToAirport: (lat, lon) => sceneRef.current?.flyToAirport(lat, lon),
    archiveTier,
    onChangeTier: setArchiveTier,
    }),
    h(ChipBar, { flights: displayedFlights, selected, onSelect: setSelected, loading }),
    h(ZoomControls, {
    onZoom: (d: number) => sceneRef.current?.zoomBy(d),
    view3d,
    onToggle3d: () => setView3d((v) => { sceneRef.current?.setTilt(!v); return !v; }),
    }),
    hud && sel && h(HudCard, {
    data: hud,
    canDispatch: canDispatchArff(sel),
    arffStatus: arff,
    onDispatch: () => setArff(sceneRef.current?.dispatchArff(sel.id) || ''),
    onClose: () => setSelected(null),
    onToggle3d: () => setView3d((v) => { sceneRef.current?.setTilt(!v); return !v; }),
    onToggleFollow: () => setFollow((v) => !v),
    onToggleIsolate: () => setIsolate((v) => !v),
    follow,
    isolate,
    view3d,
    archiveTier,
    replayPct,
    onChangeReplay: setReplayPct,
    })
    );
    }