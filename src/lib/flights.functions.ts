import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

// The provider does not consistently allow browser-origin requests.
// Only its two public emergency feeds are exposed; callers cannot choose URLs.
export const getSquawkFeed = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ squawk: z.union([z.literal(7700), z.literal(7600)]) }))
  .handler(async ({ data }) => {
    const { fetchSquawk } = await import('./flights');
    return fetchSquawk(data.squawk);
  });