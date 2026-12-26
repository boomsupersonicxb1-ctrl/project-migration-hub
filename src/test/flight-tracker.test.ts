import { describe, expect, it, afterEach, vi } from 'vitest';
import { loadFlights, nearestAirport } from '@/lib/flights';
import { clampZoom, focusZoom, isFlightVisible, flightPadding } from '@/lib/map-controls';
import { aircraftScale, headingBasis, sphereToMercator, EARTH_RADIUS } from '@/three/mapProjection';
import { llToVec } from '@/lib/geo';
import { Vector3 } from 'three';
import { normalizeType } from '@/data/aircraftTypes';

afterEach(() => vi.unstubAllGlobals());

describe('Preserved flight tracker rules', () => {
  it('keeps the focus camera above high-altitude aircraft', () => {
    expect(focusZoom(33000)).toBe(7);
    expect(focusZoom(0)).toBe(16);
    expect(focusZoom(10000)).toBe(10);
  });
  it('reserves the bottom card and keeps focus in the upper half on phone and desktop', () => {
    for (const [height, card] of [[844, 574], [1800, 550]]) {
      if (!height || !card) throw new Error('Missing fixture');
      const p = flightPadding(height, card);
      const centerY = (p.top + height - p.bottom) / 2;
      expect(centerY).toBeLessThan(height / 2);
      expect(centerY).toBeLessThan(height - card - 12);
      expect(height - p.top - p.bottom).toBeGreaterThanOrEqual(80);
    }
  });
  it('converts JFK GPS and altitude into MapLibre Mercator units', () => {
    const transform = sphereToMercator(40.6413, -73.7781);
    const point = llToVec(40.6413, -73.7781).applyMatrix4(transform);
    expect(point.x).toBeCloseTo((-73.7781 + 180) / 360, 10);
    expect(point.y).toBeCloseTo((1 - Math.log(Math.tan(Math.PI / 4 + 40.6413 * Math.PI / 360)) / Math.PI) / 2, 10);
    expect(point.z).toBeCloseTo(0, 6);
    const airborne = llToVec(40.6413, -73.7781, 1 + 1000 / EARTH_RADIUS).applyMatrix4(transform);
    expect(airborne.z).toBeCloseTo(1000 / (2 * Math.PI * EARTH_RADIUS * Math.cos(40.6413 * Math.PI / 180)), 10);
  });
  it('keeps model noses pointing north/east along the GPS heading with a right-handed basis', () => {
    const north = headingBasis(0, 0, 0);
    expect(new Vector3(0, 0, 1).transformDirection(north).y).toBeCloseTo(1);
    expect(new Vector3(0, 0, 1).transformDirection(headingBasis(0, 0, 90)).x).toBeCloseTo(1);
    expect(north.determinant()).toBeCloseTo(1);
  });
  it('scales models smoothly down as the map zooms toward runway level', () => {
    expect(aircraftScale(4)).toBeLessThan(1);
    expect(aircraftScale(4)).toBeGreaterThan(aircraftScale(7));
    expect(aircraftScale(12)).toBeLessThan(aircraftScale(7));
    expect(aircraftScale(18)).toBeGreaterThan(0);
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
    expect(result.flights[0]).toMatchObject({callsign: 'DAL30', icaoType: 'A359', alt: 0, squawk: 7700, demo: true});
  });
  it('normalizes real feed records without marking them as demo', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => Promise.resolve({ok: true, json: async () => ({ac: url === '/api/squawk' || url.endsWith('/7700') ? [{hex:'abc123',flight:'BAW93 ',t:'B77W',squawk:'7700',lat:51.47,lon:-0.45,alt_baro:33000,gs:480}] : []})})));
    const result = await loadFlights();
    expect(result.live).toBe(true);
    expect(result.flights).toHaveLength(1);
    expect(result.flights[0]).toMatchObject({callsign:'BAW93',demo:false,dest:'LHR',squawk:7700,alt:33000});
  });
  it('loads 7700, 7600, and 7500 as separate live emergency feeds', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
    const requested: number[] = [];
    const result = await loadFlights(async (squawk) => {
      requested.push(squawk);
      return [{ hex: `hex${squawk}`, flight: `TEST${squawk}`, t: 'B738', squawk: String(squawk), lat: 40.6413, lon: -73.7781, alt_baro: 12000, gs: 300 }];
    });
    expect(requested).toEqual([7700, 7600, 7500]);
    expect(result.live).toBe(true);
    expect(result.flights.map((flight) => flight.squawk)).toEqual([7700, 7600, 7500]);
    expect(result.flights.every((flight) => !flight.demo)).toBe(true);
  });
  it('tracks a non-7700 callsign with registration, age, and ETA intact', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
    const result = await loadFlights(
      async () => [],
      ['ELY002'],
      async (callsign) => callsign === 'ELY002'
        ? [{ hex: 'custom1', flight: 'ELY002 ', r: '4X-ELY', year: 2015, t: 'B772', squawk: '1200', lat: 40.6413, lon: -73.7781, alt_baro: 10000, gs: 280 }]
        : [],
    );
    expect(result.live).toBe(true);
    expect(result.flights).toHaveLength(1);
    expect(result.flights[0]).toMatchObject({
      callsign: 'ELY002',
      registration: '4X-ELY',
      squawk: 1200,
      incidentNote: 'NON-7700 TRACKED INCIDENT',
      demo: false,
    });
    expect(result.flights[0]?.aircraftAge).toContain('2015');
    expect(result.flights[0]?.estimatedTime).toMatch(/Z \(~\d+m\)/);
  });
});