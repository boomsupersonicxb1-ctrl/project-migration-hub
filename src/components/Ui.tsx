import { useEffect, useRef, useState } from 'react';

interface TopBarProps {
  loading: boolean;
  live: boolean;
  count: number;
  alertsEnabled: boolean;
  onToggleAlerts: () => void;
}

export function TopBar({ loading, live, count, alertsEnabled, onToggleAlerts }: TopBarProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between bg-linear-to-b from-night/85 to-transparent px-4 pb-2 pt-[calc(env(safe-area-inset-top,0px)+12px)]">
      <div>
        <div className="text-[17px] font-extrabold tracking-[0.12em]">
          SQUAWK<span className="text-emergency">3D</span>
        </div>
        <div className="text-[10px] font-medium tracking-[0.2em] text-dim">BY RUNWAY REPORT</div>
      </div>
      <div className="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleAlerts}
          aria-pressed={alertsEnabled}
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-lg transition-colors ${
            alertsEnabled
              ? 'border-emergency/60 bg-emergency/20 text-white'
              : 'border-white/[0.13] bg-glass text-dim hover:text-ink'
          }`}
        >
          <span aria-hidden="true">{alertsEnabled ? '🔔' : '🔕'}</span>
          <span>{alertsEnabled ? 'Alerts ON' : 'Alerts'}</span>
        </button>
        <div className="flex items-center gap-2 rounded-full border border-white/[0.13] bg-glass px-2.5 py-1 text-[11px] backdrop-blur-lg">
          <span
            className={`inline-block h-[7px] w-[7px] rounded-full animate-pulse ${
              live ? 'bg-live' : 'bg-warning'
            }`}
          />
          <span>{loading ? 'Scanning…' : live ? `Live · ${count}` : 'Live Demo Mode'}</span>
        </div>
      </div>
    </div>
  );
}

interface ChipBarProps {
  flights: {
    id: string;
    callsign: string;
    typeName: string;
    squawk: number;
    incidentNote?: string;
  }[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  loading: boolean;
  onAddCallsign: (callsign: string) => void;
}

export function ChipBar({ flights, selected, onSelect, loading, onAddCallsign }: ChipBarProps) {
  const [input, setInput] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = input.trim().toUpperCase();
    if (!clean) return;
    onAddCallsign(clean);
    setInput('');
  };

  return (
    <div className="fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+64px)] z-20 flex flex-col gap-2 px-4">
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-[460px] items-center gap-2 rounded-xl border border-white/[0.13] bg-glass px-3 py-1.5 backdrop-blur-lg"
      >
        <input
          type="text"
          aria-label="Incident callsign"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Track non-7700 incident callsign (e.g. ELY002)…"
          className="w-full min-w-0 bg-transparent text-xs text-ink placeholder:text-dim focus:outline-hidden"
        />
        <button
          type="submit"
          className="flex-none rounded-lg bg-emergency px-2.5 py-1 text-[11px] font-bold text-white active:scale-95"
        >
          Track
        </button>
      </form>
      {!loading && flights.length === 0 ? (
        <div className="mx-auto rounded-full border border-white/[0.13] bg-glass px-3.5 py-1 text-center text-[11px] font-medium text-dim backdrop-blur-lg">
          Scanning global ADS-B · 0 active 7700 / 7600 / 7500 squawks right now
        </div>
      ) : (
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {flights.map((flight) => (
            <button
              type="button"
              key={flight.id}
              onClick={() => onSelect(selected === flight.id ? null : flight.id)}
              className={`flex-none rounded-xl border px-3 py-[7px] text-xs font-semibold backdrop-blur-lg transition-colors ${
                selected === flight.id
                  ? 'border-white/60 bg-white/[0.12]'
                  : 'border-white/[0.13] bg-glass hover:border-white/30'
              }`}
            >
              {flight.callsign}
              <em className="ml-1.5 font-medium not-italic text-dim">{flight.typeName}</em>
              <span
                className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  flight.incidentNote || flight.squawk === 7700 || flight.squawk === 7500
                    ? 'bg-emergency text-white'
                    : 'bg-warning text-black'
                }`}
              >
                {flight.incidentNote ? 'INCIDENT' : flight.squawk}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ZoomControls({ onZoom }: { onZoom: (delta: number) => void }) {
  return (
    <div className="fixed right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2">
      <button
        type="button"
        aria-label="Zoom in"
        onClick={() => onZoom(0.5)}
        className="h-[38px] w-[38px] rounded-xl border border-white/[0.13] bg-glass text-xl text-ink backdrop-blur-lg active:scale-95"
      >
        +
      </button>
      <button
        type="button"
        aria-label="Zoom out"
        onClick={() => onZoom(-0.5)}
        className="h-[38px] w-[38px] rounded-xl border border-white/[0.13] bg-glass text-xl text-ink backdrop-blur-lg active:scale-95"
      >
        −
      </button>
    </div>
  );
}

interface HudCardProps {
  data: {
    callsign: string;
    airline: string;
    routeLabel: string;
    typeLabel: string;
    registration: string;
    aircraftAge: string;
    scheduledTime: string;
    estimatedTime: string;
    incidentNote?: string;
    alt: string;
    vs: string;
    diversion: string;
    squawk: number;
    acars: string;
    atcLabel: string;
    atcStreamUrl: string | null;
    groundSpeed: string;
    airborne: boolean;
    alertText: string;
  };
  canDispatch: boolean;
  arffStatus: string;
  onDispatch: () => void;
  onClose: () => void;
  onReplay: () => void;
  onToggle3d: () => void;
  onToggleFollow: () => void;
  onToggleIsolate: () => void;
  follow: boolean;
  isolate: boolean;
  view3d: boolean;
}

export function HudCard({
  data,
  canDispatch,
  arffStatus,
  onDispatch,
  onClose,
  onReplay,
  onToggle3d,
  onToggleFollow,
  onToggleIsolate,
  follow,
  isolate,
  view3d,
}: HudCardProps) {
  const [copied, setCopied] = useState(false);
  const [playingAtc, setPlayingAtc] = useState(false);
  const [atcError, setAtcError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isUrgent = Boolean(data.incidentNote) || data.squawk === 7700 || data.squawk === 7500;

  useEffect(() => {
    setPlayingAtc(false);
    setAtcError(false);
    audioRef.current?.pause();
    audioRef.current = null;
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, [data.callsign, data.atcStreamUrl]);

  const toggleAtc = async () => {
    if (!data.atcStreamUrl) return;
    if (playingAtc && audioRef.current) {
      audioRef.current.pause();
      setPlayingAtc(false);
      return;
    }

    try {
      setAtcError(false);
      const audio = new Audio(data.atcStreamUrl);
      audio.onerror = () => {
        setAtcError(true);
        setPlayingAtc(false);
      };
      audio.onended = () => setPlayingAtc(false);
      audioRef.current = audio;
      await audio.play();
      setPlayingAtc(true);
    } catch {
      setAtcError(true);
      setPlayingAtc(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.alertText);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = data.alertText;
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {
        // Clipboard access is unavailable in this browser.
      }
      textarea.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const box = (label: string, value: string, extraClass = '') => (
    <div className={`rounded-xl bg-white/[0.05] px-3 py-2 ${extraClass}`}>
      <label className="block text-[10px] uppercase tracking-[0.12em] text-dim">{label}</label>
      <p className="mt-0.5 text-[13px] font-semibold">{value}</p>
    </div>
  );

  return (
    <div className="flight-hud fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-30 mx-auto max-w-[460px] rounded-[22px] border border-white/[0.16] bg-hud p-4 shadow-hud backdrop-blur-xl backdrop-saturate-150">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-[26px] font-extrabold tracking-[0.04em]">
              {data.callsign}
            </span>
            <span className="truncate rounded-md bg-white/[0.08] px-2 py-0.5 text-[11px] font-bold tracking-wider text-ink">
              {data.routeLabel}
            </span>
          </div>
          <div className="text-[12px] text-dim">
            {data.airline} · {data.typeLabel}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`rounded-lg px-2.5 py-1 text-xs font-extrabold tracking-wider ${
              isUrgent ? 'bg-emergency text-white' : 'bg-warning text-black'
            }`}
          >
            {data.incidentNote ? 'INCIDENT' : `SQK ${data.squawk}`}
          </span>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.13] bg-white/[0.06] text-xs text-dim hover:text-ink"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {box('Registration', data.registration)}
        {box('Aircraft Age', data.aircraftAge)}
        {box('Scheduled', data.scheduledTime)}
        {box('Estimated Arrival', data.estimatedTime)}
        {box('Altitude', `${data.alt} ft`)}
        {box('Ground Speed', `${data.groundSpeed} kt · ${data.airborne ? 'AIR' : 'GND'}`)}
        {box('Nearest Diversion & Distance', data.diversion, 'col-span-2')}
        {box('Vertical Rate', `${data.vs} fpm`)}
        {box('ACARS', data.acars)}
        <div className="col-span-2 rounded-xl bg-white/[0.05] px-3 py-2">
          <label className="block text-[10px] uppercase tracking-[0.12em] text-dim">
            Live U.S. ATC
          </label>
          {data.atcStreamUrl ? (
            <button
              type="button"
              onClick={toggleAtc}
              className="mt-0.5 flex w-full items-center gap-1.5 text-left text-[13px] font-semibold text-live hover:underline"
            >
              <span className="shrink-0">{playingAtc ? '⏸ Pause' : '▶ Listen'}</span>
              <span className="truncate text-[11px] text-dim">
                {atcError ? 'Stream offline' : data.atcLabel}
              </span>
            </button>
          ) : (
            <p className="mt-0.5 text-[13px] font-semibold text-dim">{data.atcLabel}</p>
          )}
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        {(['Replay', '3D', 'Follow', 'Isolate'] as const).map((label) => (
          <button
            type="button"
            key={label}
            aria-pressed={
              label === 'Follow'
                ? follow
                : label === 'Isolate'
                  ? isolate
                  : label === '3D'
                    ? view3d
                    : undefined
            }
            onClick={
              { Replay: onReplay, '3D': onToggle3d, Follow: onToggleFollow, Isolate: onToggleIsolate }[
                label
              ]
            }
            className="flex-1 rounded-full border border-white/[0.16] bg-white/[0.06] py-2 text-[11px] font-semibold text-ink hover:bg-white/[0.12] aria-pressed:border-white/60 aria-pressed:bg-white/[0.15]"
          >
            {label}
          </button>
        ))}
      </div>

      {canDispatch && (
        <div className="mt-3">
          <button
            type="button"
            onClick={onDispatch}
            disabled={arffStatus.startsWith('3 ARFF')}
            className="w-full rounded-xl border border-warning/40 bg-warning/15 py-2 text-xs font-bold text-warning hover:bg-warning/25 disabled:opacity-60"
          >
            🚒 Dispatch ARFF Firetrucks
          </button>
          <p role="status" className="mt-1.5 text-center text-[11px] text-dim">
            {arffStatus || 'Simulated response · 3 crash tenders · not a real dispatch'}
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={copy}
        className="mt-3 w-full cursor-pointer rounded-xl border-0 bg-linear-to-br from-share to-emergency py-2.5 text-[13px] font-bold text-white shadow-share active:scale-[0.99]"
      >
        {copied ? '✓ Copied to clipboard' : 'Copy X Breaking Alert'}
      </button>
    </div>
  );
}
