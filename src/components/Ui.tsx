import { useState } from 'react';

interface TopBarProps {
  mode: 'LIVE' | 'DEMO' | 'LOADING';
  count: number;
}

export function TopBar({ mode, count }: TopBarProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between bg-linear-to-b from-night/80 to-transparent px-4 pb-2 pt-[calc(env(safe-area-inset-top,0px)+12px)]">
      <div>
        <div className="text-[17px] font-extrabold tracking-[0.12em]">
          SQUAWK<span className="text-emergency">3D</span>
        </div>
        <div className="text-[10px] font-medium tracking-[0.2em] text-dim">
          BY RUNWAY REPORT
        </div>
      </div>
      <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/[0.13] bg-glass px-2.5 py-1 text-[11px] backdrop-blur-lg">
        <span
          className={`inline-block h-[7px] w-[7px] rounded-full ${
            mode === 'LIVE' ? 'bg-live animate-pulse' : 'bg-warning animate-pulse'
          }`}
        />
        {mode === 'LIVE' ? `Live · ${count} aircraft` : mode === 'DEMO' ? 'Live Demo Mode' : 'Connecting…'}
      </div>
    </div>
  );
}

interface ChipBarProps {
  flights: { id: string; callsign: string; typeName: string; squawk: number }[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}

export function ChipBar({ flights, selected, onSelect }: ChipBarProps) {
  return (
    <div className="fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+64px)] z-20 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
      {flights.map((f) => (
        <button
          key={f.id}
          onClick={() => onSelect(selected === f.id ? null : f.id)}
          className={`flex-none rounded-xl border px-3 py-[7px] text-xs font-semibold backdrop-blur-lg transition-colors ${
            selected === f.id
              ? 'border-white/60'
              : 'border-white/[0.13] bg-glass hover:border-white/30'
          }`}
        >
          {f.callsign}
          <em className="ml-1.5 font-medium not-italic text-dim">{f.typeName}</em>
          <span
            className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] text-black ${
              f.squawk === 7700 ? 'bg-emergency text-white' : 'bg-warning'
            }`}
          >
            {f.squawk}
          </span>
        </button>
      ))}
    </div>
  );
}

export function ZoomControls({ onZoom }: { onZoom: (d: number) => void }) {
  return (
    <div className="fixed right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2">
      <button
        aria-label="Zoom in"
        onClick={() => onZoom(0.5)}
        className="h-[38px] w-[38px] rounded-xl border border-white/[0.13] bg-glass text-xl text-ink backdrop-blur-lg active:scale-95"
      >
        +
      </button>
      <button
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
    typeLabel: string;
    liveryColors: string[];
    airlineName: string;
    alt: string;
    vs: string;
    diversion: string;
    squawk: number;
    aircraftAge: string;
    acars: string;
    atc: string;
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
  const is7700 = data.squawk === 7700;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.alertText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = data.alertText;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* clipboard unavailable */
      }
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flight-hud fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-30 mx-auto max-w-[460px] animate-[slideUp_.35s_ease] rounded-[22px] border border-white/[0.16] bg-hud p-4 shadow-hud backdrop-blur-xl backdrop-saturate-150">
      <style>{`@keyframes slideUp{from{transform:translateY(30px);opacity:0}}`}</style>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[26px] font-extrabold tracking-[0.04em]">{data.callsign}</div>
          <div className="text-[13px] text-dim">{data.airline}</div>
        </div>
        <div className="flex items-start">
          <div
            className={`rounded-[10px] px-3 py-1.5 text-[15px] font-extrabold ${
              is7700 ? 'bg-emergency text-white' : 'bg-warning text-black'
            }`}
          >
            <b>SQK</b> {data.squawk}
          </div>
          <button
            aria-label="Close"
            onClick={onClose}
            className="pl-2.5 text-[22px] leading-none text-dim hover:text-white"
          >
            ×
          </button>
        </div>
      </div>
      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        <div className="col-span-2 rounded-xl bg-white/[0.05] px-3 py-2">
          <label className="block text-[10px] uppercase tracking-[0.12em] text-dim">Aircraft type</label>
          <p className="mt-0.5 text-[15px] font-semibold">{data.typeLabel}</p>
        </div>
        <div className="col-span-2 flex items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2 text-[13px] font-semibold">
          {data.liveryColors.map((c, i) => (
            <i key={i} className="h-3.5 w-3.5 flex-none rounded-full border border-white/30" style={{ background: c }} />
          ))}
          <span>{data.airlineName} livery</span>
        </div>
        <div className="rounded-xl bg-white/[0.05] px-3 py-2">
          <label className="block text-[10px] uppercase tracking-[0.12em] text-dim">Altitude</label>
          <p className="mt-0.5 text-[15px] font-semibold">{data.alt} ft</p>
        </div>
        <div className="rounded-xl bg-white/[0.05] px-3 py-2">
          <label className="block text-[10px] uppercase tracking-[0.12em] text-dim">Vertical speed</label>
          <p className="mt-0.5 text-[15px] font-semibold">{data.vs} fpm</p>
        </div>
        <div className="col-span-2 rounded-xl bg-white/[0.05] px-3 py-2">
          <label className="block text-[10px] uppercase tracking-[0.12em] text-dim">Nearest diversion</label>
          <p className="mt-0.5 text-[15px] font-semibold">{data.diversion}</p>
        </div>
        <div className="rounded-xl bg-white/[0.05] px-3 py-2">
          <label className="block text-[10px] uppercase tracking-[0.12em] text-dim">Aircraft age</label>
          <p className="mt-0.5 text-[15px] font-semibold">{data.aircraftAge}</p>
        </div>
        <div className="rounded-xl bg-white/[0.05] px-3 py-2">
          <label className="block text-[10px] uppercase tracking-[0.12em] text-dim">Ground speed</label>
          <p className="mt-0.5 text-[15px] font-semibold">
            {data.groundSpeed} kt · {data.airborne ? 'AIR' : 'GND'}
          </p>
        </div>
        <div className="rounded-xl bg-white/[0.05] px-3 py-2">
          <label className="block text-[10px] uppercase tracking-[0.12em] text-dim">ACARS</label>
          <p className="mt-0.5 text-[13px] font-semibold">{data.acars}</p>
        </div>
        <div className="rounded-xl bg-white/[0.05] px-3 py-2">
          <label className="block text-[10px] uppercase tracking-[0.12em] text-dim">Live ATC</label>
          <p className="mt-0.5 text-[13px] font-semibold">{data.atc}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {([
          ['Replay', '↺', null],
          ['3D', '⫴', null],
          ['Follow', '◎', null],
          ['Isolate', '⦿', null],
        ] as const).map(([label, icon]) => (
          <button
            key={label}
            aria-pressed={label === 'Follow' ? follow : label === 'Isolate' ? isolate : label === '3D' ? view3d : undefined}
            onClick={{ Replay: onReplay, '3D': onToggle3d, Follow: onToggleFollow, Isolate: onToggleIsolate }[label]}
            className="flex-1 rounded-full border border-white/[0.16] bg-white/[0.06] px-2 py-1.5 text-[11px] font-bold text-soft hover:border-white/40 hover:text-white aria-pressed:border-white/60 aria-pressed:bg-white/15"
          >
            <span className="mr-1 text-dim">{icon}</span>
            {label}
          </button>
        ))}
      </div>
      {canDispatch && <div className="mt-3">
        <button onClick={onDispatch} disabled={arffStatus.startsWith('3 ARFF')} className="w-full rounded-xl border border-warning/50 bg-warning/15 py-2.5 text-sm font-bold text-warning disabled:opacity-60">Dispatch ARFF</button>
        <p role="status" className="my-2 text-center text-[11px] text-dim">{arffStatus || 'Simulated response · 3 crash tenders · not a real dispatch'}</p>
      </div>}
      <button
        onClick={copy}
        className="mt-0 w-full cursor-pointer rounded-xl border-0 bg-linear-to-br from-share to-share-deep py-3 text-sm font-bold text-white"
      >
        {copied ? '✓ Copied to clipboard' : 'Copy X Breaking Alert'}
      </button>
    </div>
  );
}
