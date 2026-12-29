import { createFileRoute, Link, useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { LockKeyhole, Radio, Plus, LogOut, ArrowLeft } from 'lucide-react';
import { getAdminSession, loginAdmin, logoutAdmin, getAdminFeeds, saveAdminFeed } from '@/lib/admin.functions';
import { feedInputSchema, type FeedInput, type AtcFeed } from '@/lib/communications';

const description = 'Password-protected ATC channel management for Runway Report.';
export const Route = createFileRoute('/admin')({
  beforeLoad: async () => ({ admin: await getAdminSession() }),
  head: () => ({ meta: [
    { title: 'ATC Admin · Squawk3D' }, { name: 'description', content: description },
    { property: 'og:title', content: 'ATC Admin · Squawk3D' }, { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex,nofollow' },
  ] }),
  component: AdminPage,
});
const blankFeed: FeedInput = { icao: '', airport_name: '', channel_name: '', frequency: '', stream_url: '', is_online: false };
function AdminPage() {
  const { admin } = Route.useRouteContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  const signIn = useServerFn(loginAdmin);
  const signOut = useServerFn(logoutAdmin);
  const loadFeeds = useServerFn(getAdminFeeds);
  const saveFeed = useServerFn(saveAdminFeed);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState<FeedInput>(blankFeed);
  const feeds = useQuery({ queryKey: ['admin-atc-feeds'], queryFn: () => loadFeeds(), enabled: admin.authenticated, retry: false });
  const login = useMutation({ mutationFn: signIn, onSuccess: async (result) => {
    setPassword(''); setMessage(result.message);
    if (result.ok) await router.invalidate();
  } });
  const logout = useMutation({ mutationFn: signOut, onSuccess: async () => {
    await queryClient.cancelQueries({ queryKey: ['admin-atc-feeds'] });
    queryClient.removeQueries({ queryKey: ['admin-atc-feeds'] });
    setForm(blankFeed); setMessage(''); await router.invalidate();
  } });
  const save = useMutation({ mutationFn: saveFeed, onSuccess: async () => {
    setMessage('Channel saved.'); setForm(blankFeed);
    await queryClient.invalidateQueries({ queryKey: ['admin-atc-feeds'] });
    await queryClient.invalidateQueries({ queryKey: ['atc-feeds'] });
  } });
  function edit(feed: AtcFeed) {
    setMessage(''); setForm({ id: feed.id, icao: feed.icao, airport_name: feed.airport_name,
      channel_name: feed.channel_name, frequency: feed.frequency, stream_url: feed.stream_url, is_online: feed.is_online });
  }
  return <main className="admin-page"><div className="admin-shell">
    <header className="admin-header"><Link to="/"><ArrowLeft size={16} /> Back to globe</Link><span>SQUAWK<span className="text-emergency">3D</span></span></header>
    {!admin.authenticated ? <section className="admin-login"><div className="admin-icon"><LockKeyhole size={26} /></div><p className="admin-eyebrow">RUNWAY REPORT · PRIVATE ACCESS</p><h1>ATC channel admin</h1><p>Sign in to add channels and update live audio availability.</p>
      <form onSubmit={(event) => { event.preventDefault(); setMessage(''); login.mutate({ data: { password } }); }}>
        <label htmlFor="admin-password">Admin password</label><input id="admin-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
        <button type="submit" className="admin-primary" disabled={login.isPending}>{login.isPending ? 'Signing in…' : 'Sign in'}</button>
      </form>
      {!admin.configured && <p role="alert">Set ADMIN_PASSWORD (12+ characters) and the session secret before signing in.</p>}
      {(message || login.error) && <p role="alert" className="admin-feedback">{message || login.error?.message}</p>}
      <p className="admin-footnote">One administrator password. Changing it ends all admin sessions.</p>
    </section> : <>
      <div className="admin-title"><div><p className="admin-eyebrow">RUNWAY REPORT · CHANNEL MANAGEMENT</p><h1>Live ATC feeds</h1><p>Update airport channels without touching code.</p></div><button onClick={() => logout.mutate({})} disabled={logout.isPending}><LogOut size={16} /> Sign out</button></div>
      <div className="admin-grid"><section className="admin-card"><div className="admin-card-title"><h2>Airport channels</h2><button onClick={() => { setForm(blankFeed); setMessage(''); }}><Plus size={16} /> New</button></div>
        {feeds.isPending && <p>Loading channels…</p>}{feeds.error && <p role="alert">{feeds.error.message}</p>}
        {feeds.data?.map((feed) => <button className="admin-feed" key={feed.id} onClick={() => edit(feed)}><Radio size={20} /><span><strong>{feed.icao} · {feed.channel_name}</strong><small>{feed.airport_name} · {feed.frequency}</small></span><i className={feed.is_online ? 'comms-dot online' : 'comms-dot'} /></button>)}
        {feeds.data?.length === 0 && <p>No channels yet. Add the first one.</p>}
      </section><section className="admin-card"><h2>{form.id ? 'Edit channel' : 'Add channel'}</h2><form className="admin-feed-form" onSubmit={(event) => {
        event.preventDefault(); const parsed = feedInputSchema.safeParse(form);
        if (!parsed.success) { setMessage(parsed.error.issues[0]?.message ?? 'Check the fields.'); return; }
        setMessage(''); save.mutate({ data: parsed.data });
      }}>
        <label>ICAO code<input value={form.icao} maxLength={4} required autoCapitalize="characters" onChange={(event) => setForm({ ...form, icao: event.target.value.toUpperCase() })} placeholder="KJFK" /></label>
        <label>Airport name<input value={form.airport_name} required onChange={(event) => setForm({ ...form, airport_name: event.target.value })} /></label>
        <label>Channel name<input value={form.channel_name} required onChange={(event) => setForm({ ...form, channel_name: event.target.value })} placeholder="Tower / Approach" /></label>
        <label>Frequency<input value={form.frequency} required onChange={(event) => setForm({ ...form, frequency: event.target.value })} placeholder="119.900 MHz" /></label>
        <label>Stream URL<input value={form.stream_url} onChange={(event) => setForm({ ...form, stream_url: event.target.value })} placeholder="https://…" inputMode="url" /></label>
        <label className="admin-switch"><span>Channel online<small>Only online HTTPS channels can be played.</small></span><input type="checkbox" role="switch" checked={form.is_online} onChange={(event) => setForm({ ...form, is_online: event.target.checked })} /></label>
        <button type="submit" className="admin-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save channel'}</button>
        {(message || save.error) && <p role="status" className="admin-feedback">{message || save.error?.message}</p>}
      </form></section></div>
    </>}
  </div></main>;
}
