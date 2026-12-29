import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { feedInputSchema, type AtcFeed } from './communications';

export const getAdminSession = createServerFn({ method: 'GET' }).handler(async () => {
  const { adminSession } = await import('./admin.server');
  return adminSession();
});
export const loginAdmin = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ password: z.string().min(1).max(256) }))
  .handler(async ({ data }) => {
    const { signInAdmin } = await import('./admin.server');
    return signInAdmin(data.password);
  });
export const logoutAdmin = createServerFn({ method: 'POST' }).handler(async () => {
  const { signOutAdmin } = await import('./admin.server');
  return signOutAdmin();
});
export const getAdminFeeds = createServerFn({ method: 'GET' }).handler(async (): Promise<AtcFeed[]> => {
  const { requireAdmin } = await import('./admin.server');
  await requireAdmin();
  const { communicationsDatabase } = await import('./communications.server');
  const { data, error } = await communicationsDatabase(true).from('atc_feeds')
    .select('id,icao,airport_name,channel_name,frequency,stream_url,is_online,latitude,longitude')
    .order('icao').order('channel_name').limit(1000);
  if (error) throw new Error('Unable to load ATC channels.');
  return data as AtcFeed[];
});
export const saveAdminFeed = createServerFn({ method: 'POST' }).inputValidator(feedInputSchema)
  .handler(async ({ data }) => {
    const { requireAdmin } = await import('./admin.server');
    await requireAdmin();
    const { communicationsDatabase } = await import('./communications.server');
    const db = communicationsDatabase(true);
    const { id, ...values } = data;
    const result = id ? await db.from('atc_feeds').update(values).eq('id', id).select('id').single()
      : await db.from('atc_feeds').insert(values).select('id').single();
    if (result.error) throw new Error('The channel could not be saved. Check the fields and Supabase connection.');
    return { id: String(result.data['id']) };
  });
