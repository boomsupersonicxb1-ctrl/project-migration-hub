import { useEffect, useMemo, useRef, useState } from 'react';
import { MapScene } from '@/three/MapScene';
import { loadFlights, type Flight } from '@/lib/flights';
import { liveryFor } from '@/data/liveries';
import { SHAPE_LABEL } from '@/data/aircraftTypes';
import { AIRPORTS } from '@/data/airports';
import { greatCircleAngle, radiansToNm } from '@/lib/geo';
import { TopBar, ChipBar, ZoomControls, HudCard } from '@/components/Ui';
import { useServerFn } from '@tanstack/react-start';
import { canDispatchArff } from '@/lib/arff';
import { getSquawkFeed } from '@/lib/flights.functions';

const hexToCss = (c: number): string => '#' + c.toString(16).padStart(6, '0');

type Mode = 'LIVE' | 'DEMO' | 'LOADING';

export default function FlightTracker() {
  const fetchFeed = useServerFn(getSquawkFeed);
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<MapScene | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [mode, setMode] = useState<Mode>('LOADING');
  const [selected, setSelected] = useState<string | null>(null);
  const [follow, setFollow] = useState(false);
  const [isolate, setIsolate] = useState(false);
  const [view3d, setView3d] = useState(true);
  const [arffStatus, setArffStatus] = useState('');
  const [motionPaused, setMotionPaused] = useState(false);

  // boot the map and poll the live feed
  useEffect(() => {
    if (!containerRef.current) return;
    setMotionPaused(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const scene = new MapScene(containerRef.current, (id) => setSelected(id));
    sceneRef.current = scene;

    let dead = false;
    const load = async () => {
      const { flights: f, live } = await loadFlights((sq) => fetchFeed({ data: { squawk: sq === 7700 ? 7700 : 7600 } }));
      if (dead) return;
      setFlights(f);
      setMode(live ? 'LIVE' : 'DEMO');
      await scene.setFlights(f);
    };
    load();
    const iv = setInterval(load, 60_000);

    return () => {
      dead = true;
      clearInterval(iv);
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  // fly to the selected plane; recentre the camera when the card closes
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
    const kind = f.squawk === 7700 ? 'GENERAL EMERGENCY' : 'RADIO FAILURE';
    const airborne = f.alt > 100;
    return {
      callsign: f.callsign,
      airline: livery.name,
      typeLabel: `${f.typeName}${f.icaoType ? ` (${f.icaoType})` : ''} · ${SHAPE_LABEL[f.shape]}`,
      liveryColors: [hexToCss(livery.top), hexToCss(livery.belly), hexToCss(livery.tail)],
      airlineName: livery.name,
      alt: Math.round(f.alt).toLocaleString(),
      vs: `${f.vs > 0 ? '▲ +' : f.vs < 0 ? '▼ ' : ''}${Math.round(f.vs)}`,
      diversion: `${ap.name} (${f.dest}) · ${d} nm`,
      squawk: f.squawk,
      // registration-based age is not in the ADS-B squawk feed; show the
      // type's service entry as a stand-in until a tail DB is wired
      aircraftAge: '—',
      acars: 'No messages',
      atc: 'No feed',
      groundSpeed: `${Math.round(f.gs)}`,
      airborne,
      alertText: `🚨 BREAKING: ${f.callsign} (${livery.name} ${f.typeName}) is squawking ${f.squawk} (${kind}) at ${Math.round(f.alt).toLocaleString()} ft. Nearest diversion: ${ap.name} (${f.dest}), ~${d} nm away. Tracked live on Squawk3D by @RunwayReport #${f.squawk} #AvGeek`,
    };
  }, [selectedFlight]);

  return (
    <div className="fixed inset-0 bg-night text-ink [font-family:-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,sans-serif]">
      <div ref={containerRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <TopBar mode={mode} count={flights.length} />
      <ChipBar flights={flights} selected={selected} onSelect={setSelected} />
      <button className="fixed left-3 top-[116px] z-20 rounded-full border border-white/20 bg-glass px-3 py-2 text-[11px] text-soft backdrop-blur-lg" onClick={() => {
        const paused = !motionPaused; setMotionPaused(paused); sceneRef.current?.setMotionPaused(paused);
      }}>{motionPaused ? 'Resume animation' : 'Pause animation'}</button>
      <ZoomControls onZoom={(d) => sceneRef.current?.zoomBy(d)} />
      {hudData && (
        <HudCard
          data={hudData}
          canDispatch={selectedFlight ? canDispatchArff(selectedFlight) : false}
          arffStatus={arffStatus}
          onDispatch={() => setArffStatus(sceneRef.current?.dispatchArff() ?? 'Map is loading')}
          onClose={() => setSelected(null)}
          onReplay={() => sceneRef.current?.replay()}
          follow={follow}
          isolate={isolate}
          view3d={view3d}
          onToggle3d={() => {
            sceneRef.current?.setView3d(!view3d);
            setView3d(!view3d);
          }}
          onToggleFollow={() => {
            setFollow((v) => !v);
          }}
          onToggleIsolate={() => {
            setIsolate((v) => !v);
          }}
        />
      )}
    </div>
  );
}
