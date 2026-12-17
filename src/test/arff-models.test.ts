import { describe, expect, it } from 'vitest';
import { aircraftModelPath, WHITE_MODEL } from '@/data/aircraftModels';
import { canDispatchArff, arffTaxiwayRoute } from '@/lib/arff';
import { activeAirportTargets, runwayLights } from '@/lib/airport-overlays';
import aeroways from '@/data/airport-aeroways.json';
import type { FeatureCollection, LineString } from 'geojson';
import { loadFlights } from '@/lib/flights';

describe('Real aircraft and ground-only ARFF', () => {
  it.each([
    ['DAL30', 'A359', '/dal_a359.glb'], ['UAL901', 'B772', '/ual_7772.glb'],
    ['UAL878', 'B788', '/ual_7878.glb'], ['UAL737', 'B738', '/ual_7378.glb'],
    ['UAL321', 'A21N', '/ual_a321nx.glb'], ['AAL100', 'B738', '/aal_b737.glb'],
    ['AFR066', 'A319', '/af_a319.glb'], ['GTI8052', 'B744', '/gti_747.glb'],
    ['EIN3', 'A320', WHITE_MODEL], ['UAL20', 'CRJ9', WHITE_MODEL],
  ])('maps %s %s to its requested model', (callsign, type, path) => expect(aircraftModelPath(callsign, type)).toBe(path));
  it('allows ground incidents and rejects airborne or fast-moving flights', () => {
    expect(canDispatchArff({ alt: 0, gs: 0 })).toBe(true);
    expect(canDispatchArff({ alt: 100, gs: 80 })).toBe(true);
    expect(canDispatchArff({ alt: 101, gs: 0 })).toBe(false);
    expect(canDispatchArff({ alt: 0, gs: 81 })).toBe(false);
    expect(canDispatchArff({ alt: NaN, gs: 0 })).toBe(false);
  });
  it('routes the demo incident along connected real JFK taxiways', () => {
    const route = arffTaxiwayRoute(aeroways as FeatureCollection<LineString>, [-73.77171278, 40.6444543861]);
    expect(route.length).toBeGreaterThan(2);
    expect(route.every((p) => p[0] < -73.7 && p[0] > -73.85 && p[1] > 40.6 && p[1] < 40.7)).toBe(true);
    expect(arffTaxiwayRoute(aeroways as FeatureCollection<LineString>, [0, 0])).toEqual([]);
  });
  it('preserves zero ground speed in live feeds for dispatch eligibility', async () => {
    const data = await loadFlights(async (sq) => sq === 7700 ? [{ hex: 'ground', flight: 'DAL30', t: 'A359', squawk: '7700', lat: 40.6444543861, lon: -73.77171278, alt_baro: 'ground', gs: 0 }] : []);
    expect(data.flights[0]).toMatchObject({ gs: 0, alt: 0, demo: false });
    expect(canDispatchArff(data.flights[0]!)).toBe(true);
  });
  it('highlights only active supported diversion airports and derives runway lights', () => {
    const targets = activeAirportTargets([{ dest: 'JFK', squawk: 7700 }, { dest: 'JFK', squawk: 7600 }, { dest: 'DXB', squawk: 7700 }]);
    expect(targets.features).toHaveLength(1);
    expect(targets.features[0]?.properties).toMatchObject({ code: 'JFK', color: '#ff445e' });
    const lights = runwayLights(aeroways as FeatureCollection<LineString>);
    expect(lights.markers.features.some((f) => f.properties?.['kind'] === 'threshold')).toBe(true);
    expect(lights.markers.features.some((f) => f.properties?.['kind'] === 'end')).toBe(true);
  });
});
