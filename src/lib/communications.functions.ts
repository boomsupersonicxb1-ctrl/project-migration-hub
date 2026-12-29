import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { AtcFeed, AtcTranscript, AcarsMessage } from './communications';

// These are intentionally public aviation feeds. Never return other tables or private columns.
export const getAtcFeeds = createServerFn({ method: 'GET' }).handler(async (): Promise<AtcFeed[]> => {
  const { communicationsDatabase } = await import('./communications.server');
  const { data, error } = await communicationsDatabase().from('atc_feeds')
    .select('id,icao,airport_name,channel_name,frequency,stream_url,is_online,latitude,longitude')
    .order('icao').order('channel_name').limit(1000);
  if (error) throw new Error('Supabase is not allowing channel reads yet. Run the one-time Supabase setup.');
  return data as AtcFeed[];
});
export const getAtcTranscripts = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ icao: z.string().regex(/^[A-Z0-9]{4}$/) }))
  .handler(async ({ data }): Promise<AtcTranscript[]> => {
    const { communicationsDatabase } = await import('./communications.server');
    const result = await communicationsDatabase().from('atc_transcripts')
      .select('id,icao,channel_name,callsign,transcript_text,created_at').eq('icao', data.icao)
      .order('created_at', { ascending: false }).limit(100);
    if (result.error) throw new Error('Supabase is not allowing transcript reads yet.');
    return (result.data as AtcTranscript[]).reverse();
  });
export const getAcarsMessages = createServerFn({ method: 'GET' }).handler(async (): Promise<AcarsMessage[]> => {
  const { communicationsDatabase } = await import('./communications.server');
  const { data, error } = await communicationsDatabase().from('acars_messages')
    .select('id,flight_number,airport_icao,label,message_text,created_at')
    .order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error('Supabase is not allowing ACARS reads yet.');
  return (data as AcarsMessage[]).reverse();
});
