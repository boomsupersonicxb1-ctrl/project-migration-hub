import { z } from 'zod';

export const SQUAWK_SUPABASE_URL = 'https://gmbnhoghzvmdsiuxwsnt.supabase.co';
export const SQUAWK_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_qLz68wnNGOdqiJ5qMgOEag_rekWYhzA';
export interface AtcFeed {
  id: string; icao: string; airport_name: string; channel_name: string; frequency: string;
  stream_url: string; is_online: boolean; latitude: number | null; longitude: number | null;
}
export interface AtcTranscript {
  id: string; icao: string; channel_name: string | null; callsign: string | null;
  transcript_text: string; created_at: string;
}
export interface AcarsMessage {
  id: string; flight_number: string | null; airport_icao: string | null; label: string | null;
  message_text: string; created_at: string;
}
export const feedInputSchema = z.object({
  id: z.string().uuid().optional(),
  icao: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4}$/, 'Use a four-character ICAO code.'),
  airport_name: z.string().trim().min(1).max(160),
  channel_name: z.string().trim().min(1).max(120),
  frequency: z.string().trim().min(1).max(80),
  stream_url: z.string().trim().max(2048),
  is_online: z.boolean(),
}).superRefine((feed, ctx) => {
  if (feed.is_online && !playableStreamUrl(feed.stream_url)) {
    ctx.addIssue({ code: 'custom', path: ['stream_url'], message: 'Online channels need a valid HTTPS stream URL.' });
  }
});
export type FeedInput = z.infer<typeof feedInputSchema>;
export function playableStreamUrl(value: string): boolean {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; }
  catch { return false; }
}
export function canPlayFeed(feed: Pick<AtcFeed, 'is_online' | 'stream_url'>): boolean {
  return feed.is_online && playableStreamUrl(feed.stream_url);
}
export function airportFeeds(feeds: AtcFeed[], icao: string): AtcFeed[] {
  return icao ? feeds.filter((feed) => feed.icao === icao.toUpperCase()) : feeds;
}
