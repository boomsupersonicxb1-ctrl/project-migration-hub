import React, { useEffect, useRef, useState } from 'react';
const h = React.createElement;
interface TopBarProps {
loading: boolean;
count: number;
alertsEnabled: boolean;
onToggleAlerts: () => void;
}
export function TopBar({ loading, count, alertsEnabled, onToggleAlerts }: TopBarProps) {
return h(
'div',
{ className: 'pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between bg-linear-to-b from-night/85 to-transparent px-4 pb-2 pt-[calc(env(safe-area-inset-top,0px)+12px)]' },
h(
'div',
null,
h('div', { className: 'text-[17px] font-extrabold tracking-[0.12em]' }, 'SQUAWK', h('span', { className: 'text-emergency' }, '3D')),
h('div', { className: 'text-[10px] font-medium tracking-[0.2em] text-dim' }, 'BY RUNWAY REPORT')
),
h(
'div',
{ className: 'pointer-events-auto flex items-center gap-2' },
h(
'button',
{
onClick: onToggleAlerts,
className: flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-lg transition-colors ${ alertsEnabled ? 'border-emergency/60 bg-emergency/20 text-white' : 'border-white/[0.13] bg-glass text-dim hover:text-ink' },
},
h('span', null, alertsEnabled ? '🔔' : '🔕'),
h('span', null, alertsEnabled ? 'Alerts ON' : 'Alerts')
),
h(
'div',
{ className: 'flex items-center gap-2 rounded-full border border-white/ bg-glass px-2.5 py-1 text-[11px] backdrop-blur-lg' },
h('span', { className: 'inline-block h-[7px] w-[7px] rounded-full bg-live animate-pulse' }),
h('span', null, loading ? 'Scanning…' : Live · ${count})
)
)
);
}
interface ChipBarProps {
flights: { id: string; callsign: string; typeName: string; squawk: number; incidentNote?: string }[];
selected: string | null;
onSelect: (id: string | null) => void;
loading: boolean;
onAddCallsign: (cs: string) => void;
}
export function ChipBar({ flights, selected, onSelect, loading, onAddCallsign }: ChipBarProps) {
const [input, setInput] = useState('');
const handleSubmit = (e: React.FormEvent) => {
e.preventDefault();
const clean = input.trim().toUpperCase();
if (!clean) return;
onAddCallsign(clean);
setInput('');
};
return h(
'div',
{ className: 'fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+64px)] z-20 flex flex-col gap-2 px-4' },
h(
'form',
{
onSubmit: handleSubmit,
className: 'mx-auto flex w-full max-w-[460px] items-center gap-2 rounded-xl border border-white/ bg-glass px-3 py-1.5 backdrop-blur-lg',
},
h('input', {
type: 'text',
value: input,
onChange: (e: React.ChangeEvent) => setInput(e.target.value),
placeholder: 'Track non-7700 incident callsign (e.g. ELY002)…',
className: 'w-full bg-transparent text-xs text-ink placeholder:text-dim focus:outline-none',
}),
h(
'button',
{ type: 'submit', className: 'flex-none rounded-lg bg-emergency px-2.5 py-1 text-[11px] font-bold text-white active:scale-95' },
'Track'
)
),
!loading && flights.length === 0
? h(
'div',
{ className: 'mx-auto rounded-full border border-white/ bg-glass px-3.5 py-1 text-[11px] font-medium text-dim backdrop-blur-lg' },
'Scanning global ADS-B · 0 active 7700 / 7600 / 7500 squawks right now'
)
: h(
'div',
{ className: 'flex gap-2 overflow-x-auto [scrollbar-width:none]' },
flights.map((f) =>
h(
'button',
{
key: f.id,
onClick: () => onSelect(selected === f.id ? null : f.id),
className: flex-none rounded-xl border px-3 py-[7px] text-xs font-semibold backdrop-blur-lg transition-colors ${ selected === f.id ? 'border-white/60 bg-white/[0.12]' : 'border-white/[0.13] bg-glass hover:border-white/30' },
},
f.callsign,
h('em', { className: 'ml-1.5 font-medium not-italic text-dim' }, f.typeName),
h(
'span',
{
className: ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${ f.incidentNote || f.squawk === 7700 || f.squawk === 7500 ? 'bg-emergency text-white' : 'bg-warning text-black' },
},
f.incidentNote ? 'INCIDENT' : f.squawk
)
)
)
)
);
}
export function ZoomControls({ onZoom }: { onZoom: (d: number) => void }) {
return h(
'div',
{ className: 'fixed right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2' },
h('button', { 'aria-label': 'Zoom in', onClick: () => onZoom(0.5), className: 'h-[38px] w-[38px] rounded-xl border border-white/ bg-glass text-xl text-ink backdrop-blur-lg active:scale-95' }, '+'),
h('button', { 'aria-label': 'Zoom out', onClick: () => onZoom(-0.5), className: 'h-[38px] w-[38px] rounded-xl border border-white/ bg-glass text-xl text-ink backdrop-blur-lg active:scale-95' }, '−')
);
}interface HudCardProps {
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
    export function HudCard(props: HudCardProps) {
    const { data, canDispatch, arffStatus, onDispatch, onClose, onReplay, onToggle3d, onToggleFollow, onToggleIsolate, follow, isolate, view3d } = props;
    const [copied, setCopied] = useState(false);
    const [playingAtc, setPlayingAtc] = useState(false);
    const [atcError, setAtcError] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const isUrgent = Boolean(data.incidentNote) || data.squawk === 7700 || data.squawk === 7500;
    useEffect(() => {
    setPlayingAtc(false);
    setAtcError(false);
    if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current = null;
    }
    return () => {
    if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current = null;
    }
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
    audio.crossOrigin = 'anonymous';
    audio.onerror = () => {
    setAtcError(true);
    setPlayingAtc(false);
    };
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
    const ta = document.createElement('textarea');
    ta.value = data.alertText;
    document.body.appendChild(ta);
    ta.select();
    try {
    document.execCommand('copy');
    } catch {
    /* ignore */
    }
    ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    };
    const box = (label: string, value: string, extraClass = '') =>
    h(
    'div',
    { className: rounded-xl bg-white/[0.05] px-3 py-2 ${extraClass} },
    h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, label),
    h('p', { className: 'mt-0.5 text-[13px] font-semibold' }, value)
    );
    return h(
    'div',
    { className: 'flight-hud fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-30 mx-auto max-w-[460px] rounded-[22px] border border-white/ bg-hud p-4 shadow-hud backdrop-blur-xl backdrop-saturate-150' },
    h(
    'div',
    { className: 'flex items-start justify-between' },
    h(
    'div',
    null,
    h(
    'div',
    { className: 'flex items-center gap-2' },
    h('span', { className: 'text-[26px] font-extrabold tracking-[0.04em]' }, data.callsign),
    h('span', { className: 'rounded-md bg-white/ px-2 py-0.5 text-[11px] font-bold tracking-wider text-ink' }, data.routeLabel)
    ),
    h('div', { className: 'text-[12px] text-dim' }, ${data.airline} · ${data.typeLabel})
    ),
    h(
    'div',
    { className: 'flex items-center gap-2' },
    h(
    'span',
    { className: rounded-lg px-2.5 py-1 text-xs font-extrabold tracking-wider ${isUrgent ? 'bg-emergency text-white' : 'bg-warning text-black'} },
    data.incidentNote ? 'INCIDENT' : SQK ${data.squawk}
    ),
    h('button', { 'aria-label': 'Close', onClick: onClose, className: 'flex h-7 w-7 items-center justify-center rounded-full border border-white/ bg-white/ text-xs text-dim hover:text-ink' }, '✕')
    )
    ),
    h(
    'div',
    { className: 'mt-3 grid grid-cols-2 gap-2' },
    box('Registration', data.registration),
    box('Aircraft Age', data.aircraftAge),
    box('Scheduled', data.scheduledTime),
    box('Estimated Arrival', data.estimatedTime),
    box('Altitude', ${data.alt} ft),
    box('Ground Speed', ${data.groundSpeed} kt · ${data.airborne ? 'AIR' : 'GND'}),
    box('Nearest Diversion & Distance', data.diversion, 'col-span-2'),
    box('Vertical Rate', ${data.vs} fpm),
    h(
    'div',
    { className: 'rounded-xl bg-white/ px-3 py-2' },
    h('label', { className: 'block text-[10px] uppercase tracking-[0.12em] text-dim' }, 'Live U.S. ATC'),
    data.atcStreamUrl
    ? h(
    'button',
    { onClick: toggleAtc, className: 'mt-0.5 flex items-center gap-1.5 text-[13px] font-semibold text-live hover:underline' },
    h('span', null, playingAtc ? '⏸ Pause' : '▶ Listen'),
    h('span', { className: 'truncate text-[11px] text-dim' }, atcError ? 'Stream offline' : data.atcLabel)
    )
    : h('p', { className: 'mt-0.5 text-[13px] font-semibold text-dim' }, data.atcLabel)
    )
    ),
    h(
    'div',
    { className: 'mt-3 flex gap-2' },
    (['Replay', '3D', 'Follow', 'Isolate'] as const).map((label) =>
    h(
    'button',
    {
    key: label,
    'aria-pressed': label === 'Follow' ? follow : label === 'Isolate' ? isolate : label === '3D' ? view3d : false,
    onClick: { Replay: onReplay, '3D': onToggle3d, Follow: onToggleFollow, Isolate: onToggleIsolate }[label],
    className: 'flex-1 rounded-full border border-white/ bg-white/ py-2 text-[11px] font-semibold text-ink hover:bg-white/',
    },
    label
    )
    )
    ),
    canDispatch &&
    h(
    'div',
    { className: 'mt-3' },
    h(
    'button',
    {
    onClick: onDispatch,
    disabled: arffStatus.startsWith('3 ARFF'),
    className: 'w-full rounded-xl border border-warning/40 bg-warning/15 py-2 text-xs font-bold text-warning hover:bg-warning/25 disabled:opacity-60',
    },
    '🚒 Dispatch ARFF Firetrucks'
    ),
    arffStatus && h('p', { role: 'status', className: 'mt-1.5 text-center text-[11px] text-dim' }, arffStatus)
    ),
    h(
    'button',
    {
    onClick: copy,
    className: 'mt-3 w-full cursor-pointer rounded-xl border-0 bg-linear-to-br from-share to-emergency py-2.5 text-[13px] font-bold text-white shadow-share active:scale-',
    },
    copied ? '✓ Copied to clipboard' : 'Copy X Breaking Alert'
    )
    );
    }
}