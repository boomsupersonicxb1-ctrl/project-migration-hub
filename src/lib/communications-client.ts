import { createClient } from '@supabase/supabase-js';
import { SQUAWK_SUPABASE_URL, SQUAWK_SUPABASE_PUBLISHABLE_KEY } from './communications';

// No app accounts: only the publishable key ever reaches the browser.
let client: ReturnType<typeof createClient> | undefined;
export function getCommunicationsClient() {
  client ??= createClient(SQUAWK_SUPABASE_URL, SQUAWK_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (headers.get('Authorization') === `Bearer ${SQUAWK_SUPABASE_PUBLISHABLE_KEY}`) headers.delete('Authorization');
      headers.set('apikey', SQUAWK_SUPABASE_PUBLISHABLE_KEY);
      return fetch(input, { ...init, headers });
    } },
  });
  return client;
}
