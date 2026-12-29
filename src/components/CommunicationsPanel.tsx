import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Radio, RefreshCw, Play, Pause, X, Volume2 } from 'lucide-react';
import { getAtcFeeds, getAtcTranscripts, getAcarsMessages } from '@/lib/communications.functions';
import { getCommunicationsClient } from '@/lib/communications-client';
import { airportFeeds, canPlayFeed, type AtcFeed } from '@/lib/communications';

export function CommunicationsPanel({ airportIcao, onAirportSelect, onPlay }: {
  airportIcao: string; onAirportSelect: (icao: string, feed?: AtcFeed) => void; onPlay: (feed: AtcFeed) => void;
}) {
  const [tab, setTab] = useState<'atc' | 'acars'>('atc');
  const [connection, setConnection] = useState('Connecting');
  const queryClient = useQueryClient();
  const loadFeeds = useServerFn(getAtcFeeds);
  const loadTranscripts = useServerFn(getAtcTranscripts);
  const loadAcars = useServerFn(getAcarsMessages);
  const feeds = useQuery({ queryKey: ['atc-feeds'], queryFn: () => loadFeeds(), retry: false });
  const transcripts = useQuery({ queryKey: ['atc-transcripts', airportIcao],
    queryFn: () => loadTranscripts({ data: { icao: airportIcao } }), enabled: !!airportIcao && tab === 'atc', retry: false });
  const acars = useQuery({ queryKey: ['acars-messages'], queryFn: () => loadAcars(), enabled: tab === 'acars', retry: false });
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const client = getCommunicationsClient();
    let pending: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (pending) return;
      pending = setTimeout(() => {
        pending = undefined;
        void queryClient.invalidateQueries({ queryKey: ['atc-feeds'] });
        if (tab === 'atc' && airportIcao) void queryClient.invalidateQueries({ queryKey: ['atc-transcripts', airportIcao] });
        if (tab === 'acars') void queryClient.invalidateQueries({ queryKey: ['acars-messages'] });
      }, 250);
    };
    const channel = client.channel('squawk-communications-' + crypto.randomUUID())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'atc_feeds' }, refresh)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'atc_feeds' }, refresh);
    if (tab === 'atc' && airportIcao) channel.on('postgres_changes', {
      event: 'INSERT', schema: 'public', table: 'atc_transcripts', filter: 'icao=eq.' + airportIcao,
    }, refresh);
    if (tab === 'acars') channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'acars_messages' }, refresh);
    channel.subscribe((status) => {
      setConnection(status === 'SUBSCRIBED' ? 'Connected' : status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' ? 'Offline' : 'Connecting');
      if (status === 'SUBSCRIBED') refresh();
    });
    return () => { if (pending) clearTimeout(pending); void client.removeChannel(channel); };
  }, [airportIcao, tab, queryClient]);
  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 150) el.scrollTop = el.scrollHeight;
  }, [transcripts.data, acars.data]);
  const selectedFeeds = airportFeeds(feeds.data ?? [], airportIcao);
  const airports = [...new Map((feeds.data ?? []).map((feed) => [feed.icao, feed])).values()];
  const error = feeds.error ?? (tab === 'acars' ? acars.error : transcripts.error);
  return <section className="communications-panel" aria-label="Live aviation communications">
    <div className="comms-tabs" role="tablist" aria-label="Communications feeds">
      <button role="tab" aria-selected={tab === 'atc'} onClick={() => setTab('atc')}>Live ATC</button>
      <button role="tab" aria-selected={tab === 'acars'} onClick={() => setTab('acars')}>Live ACARS</button>
      <span className="comms-connection"><i className={connection === 'Connected' ? 'comms-dot online' : 'comms-dot'} />{connection}</span>
    </div>
    {error && <div role="alert" className="comms-notice">
      {error.message}<button aria-label="Retry communications" onClick={() => { void feeds.refetch(); if (airportIcao) void transcripts.refetch(); if (tab === 'acars') void acars.refetch(); }}><RefreshCw size={14} /></button>
    </div>}
    {tab === 'atc' ? <>
      <div className="comms-airports" aria-label="ATC airports">
        <button aria-pressed={!airportIcao} onClick={() => onAirportSelect('')}>All airports</button>
        {airports.map((feed) => <button key={feed.icao} aria-pressed={airportIcao === feed.icao} onClick={() => onAirportSelect(feed.icao, feed)}>{feed.icao}</button>)}
        {airportIcao && !airports.some((feed) => feed.icao === airportIcao) && <button aria-pressed="true" onClick={() => onAirportSelect(airportIcao)}>{airportIcao}</button>}
      </div>
      <div className="comms-channels">
        {feeds.isPending && <p className="comms-empty">Loading ATC channels…</p>}
        {!feeds.isPending && !error && !selectedFeeds.length && <p className="comms-empty">No channels listed{airportIcao ? ' for ' + airportIcao : ''}.</p>}
        {selectedFeeds.map((feed) => <button className="comms-channel" key={feed.id} disabled={!canPlayFeed(feed)} onClick={() => onPlay(feed)} aria-label={`Play ${feed.icao} ${feed.channel_name}`}>
          <Radio size={18} /><span className="comms-channel-copy"><strong>{feed.icao} · {feed.channel_name}</strong><small>{feed.airport_name} · {feed.frequency}</small></span>
          <span className={feed.is_online ? 'comms-status online' : 'comms-status'}><i className={feed.is_online ? 'comms-dot online' : 'comms-dot'} />{feed.is_online ? 'ONLINE' : 'STANDBY'}</span>
        </button>)}
      </div>
      <div className="comms-section-title">Radio transcripts <span>{airportIcao || 'Select an airport'}</span></div>
      <div ref={tab === 'atc' ? scrollRef : undefined} className="comms-messages" role="log" aria-label="ATC transcripts" aria-live="polite">
        {!airportIcao && <p className="comms-empty">Select an airport to follow its radio transcripts.</p>}
        {airportIcao && transcripts.isPending && <p className="comms-empty">Loading radio transcripts…</p>}
        {airportIcao && transcripts.data?.length === 0 && <p className="comms-empty">No radio transcripts yet for {airportIcao}. New messages will appear here.</p>}
        {transcripts.data?.map((row) => <article className="comms-message" key={row.id}><header><strong>{row.callsign || row.channel_name || row.icao}</strong><time dateTime={row.created_at}>{formatTime(row.created_at)}</time></header><p>{row.transcript_text}</p></article>)}
      </div>
    </> : <>
      <div className="comms-section-title">Incoming ACARS <span>Latest 100 messages</span></div>
      <div ref={scrollRef} className="comms-messages acars" role="log" aria-label="ACARS messages" aria-live="polite">
        {acars.isPending && <p className="comms-empty">Loading ACARS messages…</p>}
        {acars.data?.length === 0 && <p className="comms-empty">No ACARS messages yet. Incoming messages will appear here.</p>}
        {acars.data?.map((row) => <article className="comms-message" key={row.id}><header><strong>{row.flight_number || 'Unknown flight'}</strong><time dateTime={row.created_at}>{formatTime(row.created_at)}</time></header><small>{row.airport_icao || 'Airport unavailable'} · Label {row.label || '—'}</small><p>{row.message_text}</p></article>)}
      </div>
    </>}
    <footer className="comms-footer"><span>Supabase aviation feeds</span><Link to="/admin">Manage channels</Link></footer>
  </section>;
}
function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' UTC';
}
export function AtcAudioPlayer({ feed, onClose }: { feed: AtcFeed; onClose: () => void }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState('Connecting to audio…');
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setStatus('Connecting to audio…');
    void audio.play().catch(() => setStatus('Tap play to start audio.'));
    return () => { audio.pause(); audio.removeAttribute('src'); audio.load(); };
  }, [feed.id, feed.stream_url]);
  return <aside className="atc-audio-player" aria-label="ATC audio player">
    <audio key={feed.stream_url} ref={audioRef} src={feed.stream_url} preload="none" onPlaying={() => { setPlaying(true); setStatus('Live audio'); }} onPause={() => setPlaying(false)} onWaiting={() => setStatus('Buffering…')} onError={() => { setPlaying(false); setStatus('Stream unavailable. Try another channel.'); }} />
    <button aria-label={playing ? 'Pause ATC audio' : 'Play ATC audio'} onClick={() => { const audio = audioRef.current; if (playing) audio?.pause(); else void audio?.play().catch(() => setStatus('Stream unavailable. Try again.')); }}>{playing ? <Pause size={20} /> : <Play size={20} />}</button>
    <div className="comms-channel-copy"><strong>{feed.icao} · {feed.channel_name}</strong><small>{feed.frequency} · {status}</small></div>
    <Volume2 size={16} /><input aria-label="ATC volume" type="range" min="0" max="1" step="0.05" defaultValue="1" onChange={(event) => { if (audioRef.current) audioRef.current.volume = Number(event.target.value); }} />
    <button aria-label="Close ATC audio" onClick={onClose}><X size={18} /></button>
  </aside>;
}
