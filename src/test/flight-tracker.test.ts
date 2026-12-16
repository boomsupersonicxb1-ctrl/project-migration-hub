import { describe, expect, it, afterEach, vi } from 'vitest';
import { loadFlights, nearestAirport } from '@/lib/flights';
import { clampZoom, focusZoom, isFlightVisible } from '@/lib/map-controls';
import { normalizeType } from '@/data/aircraftTypes';

afterEach(() => vi.unstubAllGlobals());

describe('Preserved flight tracker rules', () => {
  it('keeps the focus camera above high-altitude aircraft', () => {
    expect(focusZoom(33000)).toBe(7);
    expect(focusZoom(0)).toBe(10);
    expect(focusZoom(10000)).toBe(10);
  });
  it('keeps zoom inside the source map limits', () => {
    expect(clampZoom(0)).toBe(1);
    expect(clampZoom(20)).toBe(18);
    expect(clampZoom(2.2 + 0.5)).toBe(2.7);
  });
  it('isolates only the selected aircraft and restores all when closed', () => {
    expect(isFlightVisible('d1', 'd1', true)).toBe(true);
    expect(isFlightVisible('d2', 'd1', true)).toBe(false);
    expect(isFlightVisible('d2', null, true)).toBe(true);
    expect(isFlightVisible('d2', 'd1', false)).toBe(true);
  });
  it('uses the source airport dictionary for the nearest diversion', () => {
    expect(nearestAirport(51.47, -0.45)).toBe('LHR');
    expect(nearestAirport(25.2532, 55.3657)).toBe('DXB');
  });
  it('preserves aircraft shape and winglet normalization', () => {
    expect(normalizeType('B77W').shape).toBe('wide');
    expect(normalizeType('B38M').winglet).toBe('split');
    expect(normalizeType('AT72').shape).toBe('turboprop');
  });
  it('uses all nine demo flights when the feed fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const result = await loadFlights();
    expect(result.live).toBe(false);
    expect(result.flights).toHaveLength(9);
    expect(result.flights[0]).toMatchObject({callsign: 'BAW93', alt: 33000, squawk: 7700, demo: true});
  });
  it('normalizes real feed records without marking them as demo', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => Promise.resolve({ok: true, json: async () => ({ac: url.endsWith('/7700') ? [{hex:'abc123',flight:'BAW93 ',t:'B77W',squawk:'7700',lat:51.47,lon:-0.45,alt_baro:33000,gs:480}] : []})})));
    const result = await loadFlights();
    expect(result.live).toBe(true);
    expect(result.flights).toHaveLength(1);
    expect(result.flights[0]).toMatchObject({callsign:'BAW93',demo:false,dest:'LHR',squawk:7700,alt:33000});
  });
});