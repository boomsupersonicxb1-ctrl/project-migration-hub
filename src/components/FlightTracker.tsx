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

const ATC: Record<string, { label: string; url: string }> = {
  KJFK: { label: 'JFK Tower', url: 'https://liveatc.net' },
  JFK: { label: 'JFK Tower', url: 'https://liveatc.net' },
  KLAX: { label: 'LAX Tower', url: 'https://liveatc.net' },
  LAX: { label: 'LAX Tower', url: 'https://liveatc.net' },
  KORD: { label: 'ORD Tower', url: 'https://liveatc.net' },
  ORD: { label: 'ORD Tower', url: 'https://liveatc.net' },
  KATL: { label: 'ATL Tower', url: 'https://liveatc.net' },
  ATL: { label: 'ATL Tower', url: 'https://liveatc.net' },
  KDCA: { label: 'DCA Tower', url: 'https://liveatc.net' },
  DCA: { label: 'DCA Tower', url: 'https://liveatc.net' },
  KSFO: { label: 'SFO Tower', url: 'https://liveatc.net' },
  SFO: { label: 'SFO Tower', url: 'https://liveatc.net' },
};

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
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<MapScene | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const [flights, setFlights] = useState<Array<Flight>>(() => new Array<Flight>());
  const [tracked, setTracked] = useState<Array<string>>(() => new Array<string>());
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [follow, setFollow] = useState(false);
  const [isolate, setIsolate] = useState(false);
  const [view3d, setView3d] = useState(true);
  const [arff, setArff] = useState('');

  useEffect(() => {
    if (!containerRef.current) return;
    const scene = new MapScene(containerRef.current, (id) => setSelected(id));
    sceneRef.current = scene;
    let dead = false;
    const load = async () => {
      const { flights: f } = await loadFlights(fetchSquawk, tracked);
      if (dead) return;
      for (const fl of f) {
        if (!seenRef.current.has(fl.id)) {
          seenRef.current.add(fl.id);
          if (alerts) {
            chime();
            setBanner('🚨 ' + fl.callsign + ' (' + fl.typeName + ') · ' + Math.round(fl.alt).toLocaleString() + ' ft');
          }
        }
      }
      setFlights(f);
      setLoading(false);
      await scene.setFlights(f);
    };
    load();
    const iv = setInterval(load, 15_000);
    return () => { dead = true; clearInterval(iv); scene.dispose(); sceneRef.current = null; };
  }, [alerts, tracked]);

  useEffect(() => { setArff(''); sceneRef.current?.setFocus(selected); }, [selected]);
  useEffect(() => { sceneRef.current?.setFollow(follow); }, [follow]);
  useEffect(() => { sceneRef.current?.setIsolate(isolate); }, [isolate, selected]);

  const sel = useMemo(() => flights.find((f) => f.id === selected), [selected, flights]);
  const hud = useMemo(() => {
    if (!sel) return null;
    const ap = AIRPORTS[sel.dest];
    if (!ap) return null;
    const liv = liveryFor(sel.callsign);
    const d = radiansToNm(greatCircleAngle(sel.lat, sel.lon, ap.lat, ap.lon));
    const atc = ATC[sel.dest.toUpperCase()];
    return {
      callsign: sel.callsign,
      airline: liv.name,
      routeLabel: sel.origin + ' → ' + sel.dest,
      typeLabel: sel.typeName + ' · ' + SHAPE_LABEL[sel.shape],
      registration: sel.registration,
      aircraftAge: sel.aircraftAge,
      scheduledTime: sel.scheduledTime,
      estimatedTime: sel.estimatedTime,
      incidentNote: sel.incidentNote,
      alt: Math.round(sel.alt).toLocaleString(),
      vs: (sel.vs > 0 ? '▲ +' : sel.vs < 0 ? '▼ ' : '') + Math.round(sel.vs),
      diversion: ap.name + ' (' + sel.dest + ') · ' + d + ' nm',
      squawk: sel.squawk,
      atcLabel: atc ? atc.label : 'No U.S. feed',
      atcStreamUrl: atc ? atc.url : null,
      groundSpeed: String(Math.round(sel.gs)),
      airborne: sel.alt > 100,
      alertText: '🚨 BREAKING: ' + sel.callsign + ' (' + liv.name + ' ' + sel.typeName + ') at ' + Math.round(sel.alt).toLocaleString() + ' ft near ' + sel.dest + ' via @Runway_ReportUK',
    };
  }, [sel]);

  return h('div', { className: 'fixed inset-0 bg-night text-ink' },
    h('div', { ref: containerRef, style: { position: 'absolute', inset: 0, width: '100%', height: '100%' } }),
    h(TopBar, { loading, count: flights.length, alertsEnabled: alerts, onToggleAlerts: () => { setAlerts((v) => !v); chime(); } }),
    h(ChipBar, { flights, selected, onSelect: setSelected, loading, onAddCallsign: (cs: string) => setTracked((p) => (p.includes(cs) ? p : [...p, cs])) }),
    banner && h('div', { className: 'fixed inset-x-4 top-36 z-30 mx-auto flex max-w-[460px] justify-between rounded-xl bg-emergency px-3.5 py-2 text-xs font-bold text-white' }, h('span', null, banner), h('button', { onClick: () => setBanner(null) }, '✕')),
    h(ZoomControls, { onZoom: (d: number) => sceneRef.current?.zoomBy(d) }),
    hud && sel && h(HudCard, {
      data: hud, canDispatch: canDispatchArff(sel), arffStatus: arff,
      onDispatch: () => setArff(sceneRef.current?.dispatchArff(sel.id) || ''),
      onClose: () => setSelected(null),
      onReplay: () => sceneRef.current?.setFocus(sel.id),
      onToggle3d: () => setView3d((v) => { sceneRef.current?.setTilt(!v); return !v; }),
      onToggleFollow: () => setFollow((v) => !v),
      onToggleIsolate: () => setIsolate((v) => !v),
      follow, isolate, view3d,
    })
  );
}
