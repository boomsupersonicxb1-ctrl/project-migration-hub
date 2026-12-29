import { createClient } from '@supabase/supabase-js';
import { SQUAWK_SUPABASE_URL, SQUAWK_SUPABASE_PUBLISHABLE_KEY } from './communications';

export function communicationsDatabase(privileged = false) {
  const key = privileged ? process.env['SQUAWK_SUPABASE_SERVICE_KEY'] : SQUAWK_SUPABASE_PUBLISHABLE_KEY;
  if (!key) throw new Error('The protected Supabase connection is not configured.');
  return createClient(SQUAWK_SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } },
  });
}
