import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

// The provider does not consistently allow browser-origin requests. Expose only
// its three public emergency feeds and its callsign lookup, never arbitrary URLs.
export const getSquawkFeed = createServerFn({ method: 'GET' })
  .inputValidator(
    z.object({ squawk: z.union([z.literal(7700), z.literal(7600), z.literal(7500)]) }),
  )
  .handler(async ({ data }) => {
    const { fetchSquawk } = await import('./flights');
    return fetchSquawk(data.squawk);
  });

export const getCallsignFeed = createServerFn({ method: 'GET' })
  .inputValidator(
    z.object({
      callsign: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,10}$/),
    }),
  )
  .handler(async ({ data }) => {
    const { fetchCallsign } = await import('./flights');
    return fetchCallsign(data.callsign);
  });
