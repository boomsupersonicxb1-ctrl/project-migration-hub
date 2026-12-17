import { useEffect, useRef, useState } from 'react';
interface TopBarProps {
loading: boolean;
count: number;
alertsEnabled: boolean;
onToggleAlerts: () => void;
}
export function TopBar({ loading, count, alertsEnabled, onToggleAlerts }: TopBarProps) {
return (
);
}
interface ChipBarProps {
flights: { id: string; callsign: string; typeName: string; squawk: number; incidentNote?: string };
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
return (
);
}
export function ZoomControls({ onZoom }: { onZoom: (d: number) => void }) {
return (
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
    /* clipboard unavailable */
    }
    ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    };
    return (
    );
    }
}