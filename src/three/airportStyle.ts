import type { AddLayerObject, GeoJSONSource, Map, ExpressionSpecification, LineLayerSpecification } from 'maplibre-gl';
import type { FeatureCollection, LineString } from 'geojson';
import aeroways from '@/data/airport-aeroways.json';
import { activeAirportTargets, runwayLights } from '@/lib/airport-overlays';
import type { Flight } from '@/lib/flights';

/** High-zoom OpenFreeMap aeroways retained for regional zooms where tiles omit detail. */
export function styleAirports(map: Map): void {
  if (!map.getStyle().sources['openmaptiles']) return;
  const add = (layer: AddLayerObject) => { if (!map.getLayer(layer.id)) map.addLayer(layer); };
  const geometry = aeroways as FeatureCollection<LineString>;
  const lights = runwayLights(geometry);
  map.addSource('sq-regional-aeroways', { type: 'geojson', data: geometry, maxzoom: 18, tolerance: 0 });
  map.addSource('sq-runway-lights', { type: 'geojson', data: lights.markers });
  map.addSource('sq-approach-lights', { type: 'geojson', data: lights.approaches });
  map.addSource('sq-active-airports', { type: 'geojson', data: activeAirportTargets([]) });
  const width = (a: number, b: number): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], 8, a, 18, b];
  const line = (id: string, kind: string, paint: NonNullable<LineLayerSpecification['paint']>, regional = false) => add({
    id, type: 'line', source: regional ? 'sq-regional-aeroways' : 'openmaptiles',
    ...(regional ? { maxzoom: 12 } : { 'source-layer': 'aeroway' }), minzoom: 8,
    filter: ['all', ['==', ['get', 'class'], kind], ['==', ['geometry-type'], 'LineString']],
    layout: { 'line-cap': 'round', 'line-join': 'round' }, paint,
  });
  for (const kind of ['apron', 'runway', 'taxiway', 'helipad']) add({
    id: `sq-${kind}-fill`, type: 'fill', source: 'openmaptiles', 'source-layer': 'aeroway', minzoom: 11,
    filter: ['all', ['==', ['get', 'class'], kind], ['==', ['geometry-type'], 'Polygon']],
    paint: { 'fill-color': kind === 'apron' ? '#152330' : '#0a111a', 'fill-opacity': 0.96 },
  });
  // Outline polygon aeroways too: some airports encode pavement as areas, not lines.
  for (const kind of ['runway', 'taxiway']) {
    for (const bloom of [true, false]) add({
      id: `sq-${kind}-polygon-${bloom ? 'bloom' : 'edge'}`, type: 'line',
      source: 'openmaptiles', 'source-layer': 'aeroway', minzoom: 8,
      filter: ['all', ['==', ['get', 'class'], kind], ['==', ['geometry-type'], 'Polygon']],
      layout: { 'line-join': 'round' },
      paint: { 'line-color': kind === 'runway' ? '#42eaff' : '#ffc340',
        'line-width': width(bloom ? 7 : 1.2, bloom ? 16 : 2.4),
        'line-blur': bloom ? 5 : 0, 'line-opacity': bloom ? 0.85 : 1 },
    });
  }
  for (const regional of [false, true]) {
    const prefix = regional ? 'sq-regional' : 'sq';
    line(`${prefix}-runway-asphalt`, 'runway', { 'line-color': '#090f17', 'line-width': width(3, 70) }, regional);
    line(`${prefix}-taxiway-asphalt`, 'taxiway', { 'line-color': '#0a111a', 'line-width': width(2, 18) }, regional);
    for (const kind of ['runway', 'taxiway']) {
      const runway = kind === 'runway';
      line(`${prefix}-${kind}-bloom`, kind, { 'line-color': runway ? '#42eaff' : '#ffc340', 'line-width': width(runway ? 10 : 7, runway ? 30 : 20), 'line-blur': 7, 'line-opacity': 0.85 }, regional);
      line(`${prefix}-${kind}-halo`, kind, { 'line-color': runway ? '#98f7ff' : '#ffe49b', 'line-width': width(runway ? 5 : 3, runway ? 10 : 6), 'line-blur': 2.5, 'line-opacity': 0.95 }, regional);
      line(`${prefix}-${kind}-core`, kind, { 'line-color': runway ? '#ffffff' : '#fff2b4', 'line-width': width(runway ? 1.8 : 1.1, runway ? 2.8 : 1.7), 'line-opacity': 1, ...(runway ? { 'line-dasharray': [4, 3] } : {}) }, regional);
    }
    for (const side of [-1, 1]) line(`${prefix}-taxiway-edge-${side}`, 'taxiway', {
      'line-color': '#39d6ff', 'line-width': width(1, 2.5), 'line-offset': width(side * 1.5, side * 8),
      'line-dasharray': [0.3, 4], 'line-opacity': 1,
    }, regional);
  }
  add({ id: 'sq-approach-bloom', type: 'line', source: 'sq-approach-lights', minzoom: 8,
    paint: { 'line-color': '#7effdb', 'line-width': width(6, 10), 'line-blur': 4, 'line-opacity': 0.85 } });
  add({ id: 'sq-approach-core', type: 'line', source: 'sq-approach-lights', minzoom: 8,
    paint: { 'line-color': '#eefff7', 'line-width': width(1.5, 3), 'line-dasharray': [0.3, 3], 'line-opacity': 1 } });
  for (const bloom of [true, false]) add({
    id: bloom ? 'sq-threshold-bloom' : 'sq-threshold-markers', type: 'circle', source: 'sq-runway-lights', minzoom: 8,
    paint: { 'circle-color': ['get', 'color'], 'circle-radius': width(bloom ? 8 : 2.5, bloom ? 15 : 5),
      'circle-blur': bloom ? 0.85 : 0.1, 'circle-opacity': bloom ? 0.8 : 1, 'circle-pitch-alignment': 'map' },
  });
  add({ id: 'sq-airport-buildings', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14,
    paint: { 'fill-extrusion-color': '#293e50', 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.85 } });
  for (const bloom of [true, false]) add({
    id: bloom ? 'sq-diversion-bloom' : 'sq-diversion-rings', type: 'circle', source: 'sq-active-airports', minzoom: 8,
    paint: { 'circle-radius': bloom ? 29 : 23, 'circle-color': ['get', 'color'], 'circle-opacity': bloom ? 0.2 : 0,
      'circle-blur': bloom ? 0.8 : 0, 'circle-stroke-width': bloom ? 0 : 2.5,
      'circle-stroke-color': ['get', 'color'], 'circle-stroke-opacity': 0.95 },
  });
  add({ id: 'sq-diversion-label', type: 'symbol', source: 'sq-active-airports', minzoom: 8,
    layout: { 'text-field': ['get', 'code'], 'text-size': 12, 'text-offset': [0, 3], 'text-allow-overlap': true },
    paint: { 'text-color': '#fff0ce', 'text-halo-color': '#08131e', 'text-halo-width': 2 } });
}

export function updateAirportTargets(map: Map, flights: Pick<Flight, 'dest' | 'squawk'>[]): void {
  (map.getSource('sq-active-airports') as GeoJSONSource | undefined)?.setData(activeAirportTargets(flights));
}

export function pulseAirportTargets(map: Map, elapsed: number, animate: boolean): void {
  if (!map.getLayer('sq-diversion-rings')) return;
  const phase = animate ? (elapsed % 2.4) / 2.4 : 0.25;
  map.setPaintProperty('sq-diversion-rings', 'circle-radius', 20 + phase * 20);
  map.setPaintProperty('sq-diversion-rings', 'circle-stroke-opacity', animate ? 1 - phase * 0.75 : 0.9);
  map.setPaintProperty('sq-diversion-bloom', 'circle-radius', 26 + phase * 23);
}
