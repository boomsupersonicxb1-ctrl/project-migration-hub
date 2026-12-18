import { useEffect, useMemo, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { MapScene } from '@/three/MapScene';
import { loadFlights, type Flight } from '@/lib/flights';
import { getCallsignFeed, getSquawkFeed } from '@/lib/flights.functions';
import { liveryFor } from '@/data/liveries';
import { SHAPE_LABEL } from '@/data/aircraftTypes';
import { AIRPORTS } from '@/data/airports';
import { greatCircleAngle, radiansToNm } from '@/lib/geo';
import { TopBar, ChipBar, ZoomControls, HudCard } from '@/components/Ui';
import { canDispatchArff } from '@/lib/arff';

const ATC: Record<string, { label: string; url: string }> = {
  KJFK: { label: 'JFK Tower', url: 'https://s1-bos.liveatc.net/kjfk_twr' },
  JFK: { label: 'JFK Tower', url: 'https://s1-bos.liveatc.net/kjfk_twr' },
  KLAX: { label: 'LAX Tower', url: 'https://s1-fmt2.liveatc.net/klax_twr' },
  LAX: { label: 'LAX Tower', url: 'https://s1-fmt2.liveatc.net/klax_twr' },
  KORD: { label: 'ORD Tower', url: 'https://s1-bos.liveatc.net/kord_twr' },
  ORD: { label: 'ORD Tower', url: 'https://s1-bos.liveatc.net/kord_twr' },
  KATL: { label: 'ATL Tower', url: 'https://s1-bos.liveatc.net/katl_twr' },
  ATL: { label: 'ATL Tower', url: 'https://s1-bos.liveatc.net/katl_twr' },
  KDCA: { label: 'DCA Tower', url: 'https://s1-bos.liveatc.net/kdca1_twr' },
  DCA: { label: 'DCA Tower', url: 'https://s1-bos.liveatc.net/kdca1_twr' },
  KSFO: { label: 'SFO Tower', url: 'https://s1-fmt2.liveatc.net/ksfo_twr' },
  SFO: { label: 'SFO Tower', url: 'https://s1-fmt2.liveatc.net/ksfo_twr' },
};

function chime() {
  try {
    const AudioContextConstructor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const context = new AudioContextConstructor();
    const oscillator = context.createOscillator();
    oscillator.frequency.setValueAtTime(980, context.currentTime);
    oscillator.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.18);
  } catch {
    // Audio alerts are optional when the browser blocks audio.
  }
}

export default function FlightTracker() {
  const fetchFeed = useServerFn(getSquawkFeed);
  const fetchCallsign = useServerFn(getCallsignFeed);
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<MapScene | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const [flights, setFlights] = useState<Flight[]>([]);
  const [tracked, setTracked] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(true);
  const [alerts, setAlerts] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [follow, setFollow] = useState(false);
  const [isolate, setIsolate] = useState(false);
  const [view3d, setView3d] = useState(true);
  const [arffStatus, setArffStatus] = useState('');

  useEffect(() => {
    if (!containerRef.current) return;
    const scene = new MapScene(containerRef.current, (id) => setSelected(id));
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    let disposed = false;

    const requestFeed = (squawk: number) => {
      if (squawk !== 7700 && squawk !== 7600 && squawk !== 7500) {
        return Promise.resolve([]);
      }
      return fetchFeed({ data: { squawk } });
    };
    const requestCallsign = (callsign: string) => fetchCallsign({ data: { callsign } });

    const load = async () => {
      const { flights: nextFlights, live: isLive } = await loadFlights(
        requestFeed,
        tracked,
        requestCallsign,
      );
      if (disposed) return;

      for (const flight of nextFlights) {
        if (seenRef.current.has(flight.id)) continue;
        seenRef.current.add(flight.id);
        if (alerts) {
          chime();
          setBanner(
            `🚨 ${flight.callsign} (${flight.typeName}) · ${Math.round(flight.alt).toLocaleString()} ft`,
          );
        }
      }

      setFlights(nextFlights);
      setLive(isLive);
      setLoading(false);
      await sceneRef.current?.setFlights(nextFlights);
    };

    void load();
    const interval = setInterval(() => void load(), 15_000);
    return () => {
      disposed = true;
      clearInterval(interval);
    };
  }, [alerts, tracked, fetchFeed, fetchCallsign]);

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
    () => flights.find((flight) => flight.id === selected),
    [selected, flights],
  );

  const hudData = useMemo(() => {
    if (!selectedFlight) return null;
    const airport = AIRPORTS[selectedFlight.dest];
    if (!airport) return null;
    const livery = liveryFor(selectedFlight.callsign);
    const distance = radiansToNm(
      greatCircleAngle(
        selectedFlight.lat,
        selectedFlight.lon,
        airport.lat,
        airport.lon,
      ),
    );
    const atc = ATC[selectedFlight.dest.toUpperCase()];

    return {
      callsign: selectedFlight.callsign,
      airline: livery.name,
      routeLabel: `${selectedFlight.origin} → ${selectedFlight.dest}`,
      typeLabel: `${selectedFlight.typeName} · ${SHAPE_LABEL[selectedFlight.shape]}`,
      registration: selectedFlight.registration,
      aircraftAge: selectedFlight.aircraftAge,
      scheduledTime: selectedFlight.scheduledTime,
      estimatedTime: selectedFlight.estimatedTime,
      ...(selectedFlight.incidentNote ? { incidentNote: selectedFlight.incidentNote } : {}),
      alt: Math.round(selectedFlight.alt).toLocaleString(),
      vs: `${selectedFlight.vs > 0 ? '▲ +' : selectedFlight.vs < 0 ? '▼ ' : ''}${Math.round(selectedFlight.vs)}`,
      diversion: `${airport.name} (${selectedFlight.dest}) · ${distance} nm`,
      squawk: selectedFlight.squawk,
      acars: 'No messages',
      atcLabel: atc ? atc.label : 'No U.S. feed',
      atcStreamUrl: atc ? atc.url : null,
      groundSpeed: String(Math.round(selectedFlight.gs)),
      airborne: selectedFlight.alt > 100,
      alertText: `🚨 BREAKING: ${selectedFlight.callsign} (${livery.name} ${selectedFlight.typeName}) at ${Math.round(selectedFlight.alt).toLocaleString()} ft near ${selectedFlight.dest} via @Runway_ReportUK`,
    };
  }, [selectedFlight]);

  return (
    <div className="fixed inset-0 bg-night text-ink [font-family:-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,sans-serif]">
      <div
        ref={containerRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
      <TopBar
        loading={loading}
        live={live}
        count={flights.length}
        alertsEnabled={alerts}
        onToggleAlerts={() => {
          setAlerts((value) => !value);
          chime();
        }}
      />
      <ChipBar
        flights={flights}
        selected={selected}
        onSelect={setSelected}
        loading={loading}
        onAddCallsign={(callsign) =>
          setTracked((current) => (current.includes(callsign) ? current : [...current, callsign]))
        }
      />
      {banner && (
        <div className="fixed inset-x-4 top-36 z-30 mx-auto flex max-w-[460px] justify-between rounded-xl bg-emergency px-3.5 py-2 text-xs font-bold text-white">
          <span>{banner}</span>
          <button type="button" aria-label="Dismiss alert" onClick={() => setBanner(null)}>
            ✕
          </button>
        </div>
      )}
      <ZoomControls onZoom={(delta) => sceneRef.current?.zoomBy(delta)} />
      {hudData && selectedFlight && (
        <HudCard
          data={hudData}
          canDispatch={canDispatchArff(selectedFlight)}
          arffStatus={arffStatus}
          onDispatch={() => setArffStatus(sceneRef.current?.dispatchArff() ?? 'Map is loading')}
          onClose={() => setSelected(null)}
          onReplay={() => sceneRef.current?.replay()}
          onToggle3d={() => {
            const next = !view3d;
            setView3d(next);
            sceneRef.current?.setView3d(next);
          }}
          onToggleFollow={() => setFollow((value) => !value)}
          onToggleIsolate={() => setIsolate((value) => !value)}
          follow={follow}
          isolate={isolate}
          view3d={view3d}
        />
      )}
    </div>
  );
}
