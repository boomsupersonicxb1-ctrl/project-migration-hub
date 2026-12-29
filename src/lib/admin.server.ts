import { createHash, timingSafeEqual } from 'node:crypto';
import { useSession, getRequestHeader, setResponseHeader } from '@tanstack/react-start/server';
import { communicationsDatabase } from './communications.server';

function config() {
  const password = process.env['SQUAWK_ADMIN_SESSION_SECRET'];
  if (!password || password.length < 32) throw new Error('Admin sessions are not configured.');
  return { password, name: 'squawk-admin-v1', maxAge: 60 * 60 * 8,
    cookie: { httpOnly: true, secure: true, sameSite: 'none' as const, partitioned: true, path: '/' } };
}
function passwordHash() {
  const password = process.env['ADMIN_PASSWORD'];
  return password && password.length >= 12 ? createHash('sha256').update(password).digest() : null;
}
export async function adminSession() {
  setResponseHeader('Cache-Control', 'private, no-store');
  const expected = passwordHash();
  if (!expected || !process.env['SQUAWK_ADMIN_SESSION_SECRET']) return { authenticated: false, configured: false };
  const session = await useSession<{ passwordHash?: string }>(config());
  return { authenticated: session.data.passwordHash === expected.toString('hex'), configured: true };
}
export async function requireAdmin() {
  if (!(await adminSession()).authenticated) throw new Error('Sign in to manage ATC channels.');
}
export async function signInAdmin(password: string) {
  setResponseHeader('Cache-Control', 'private, no-store');
  const expected = passwordHash();
  if (!expected) return { ok: false, message: 'Set an admin password of at least 12 characters in project secrets.' };
  const db = communicationsDatabase(true);
  const address = getRequestHeader('cf-connecting-ip') ?? 'none';
  const addressKey = 'shared:squawk-admin:' + address;
  const sharedKey = 'shared:squawk-admin';
  for (const [key, limit, window] of [[addressKey, 30, '15 minutes'], [sharedKey, 3000, '1 hour']] as const) {
    const result = await db.rpc('squawk_take_sign_in_attempt', { _key: key, _limit: limit, _window: window });
    if (result.error) return { ok: false, message: 'Run the one-time Supabase admin setup before signing in.' };
    if (result.data !== true) return { ok: false, message: 'Too many sign-in attempts. Try again later.' };
  }
  if (!timingSafeEqual(createHash('sha256').update(password).digest(), expected)) {
    return { ok: false, message: 'Incorrect admin password.' };
  }
  const session = await useSession<{ passwordHash?: string }>(config());
  await session.update({ passwordHash: expected.toString('hex') });
  await db.from('squawk_sign_in_attempts').delete().eq('key', addressKey);
  await db.rpc('squawk_return_sign_in_attempt', { _key: sharedKey });
  return { ok: true, message: '' };
}
export async function signOutAdmin() {
  setResponseHeader('Cache-Control', 'private, no-store');
  const session = await useSession(config());
  await session.clear();
  return { ok: true };
}
