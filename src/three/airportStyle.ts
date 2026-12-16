import type { AddLayerObject, Map } from 'maplibre-gl';

/** Styling uses real OpenMapTiles aeroway geometry, not generated airport imagery. */
export function styleAirports(map: Map): void {
  const style = map.getStyle();
  if (!style.sources['openmaptiles']) return;
  // Above all base aeroways: the style contains earlier symbol layers and later
  // opaque runway fills, which would otherwise cover our lights and markings.
  const add = (layer: AddLayerObject) => { if (!map.getLayer(layer.id)) map.addLayer(layer); };
  const lines = (kind: string) => ['all', ['==', ['get', 'class'], kind], ['==', ['geometry-type'], 'LineString']];
  const line = (id: string, kind: string, paint: Record<string, unknown>, minzoom = 12) => add({
    id, type: 'line', source: 'openmaptiles', 'source-layer': 'aeroway', minzoom,
    filter: lines(kind), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint,
  } as AddLayerObject);
  for (const kind of ['apron', 'runway', 'taxiway', 'helipad']) add({
    id: `sq-${kind}-fill`, type: 'fill', source: 'openmaptiles', 'source-layer': 'aeroway', minzoom: 11,
    filter: ['all', ['==', ['get', 'class'], kind], ['==', ['geometry-type'], 'Polygon']],
    paint: { 'fill-color': kind === 'apron' ? '#152330' : '#0a111a', 'fill-opacity': 0.96 },
  });
  const width = (a: number, b: number) => ['interpolate', ['exponential', 1.5], ['zoom'], 12, a, 18, b];
  line('sq-runway-asphalt', 'runway', { 'line-color': '#090f17', 'line-width': width(3, 70) }, 11);
  line('sq-runway-markings', 'runway', { 'line-color': '#eef6ff', 'line-width': width(0.5, 2), 'line-dasharray': [4, 4], 'line-opacity': 0.9 });
  line('sq-taxiway-asphalt', 'taxiway', { 'line-color': '#0a111a', 'line-width': width(2, 18) });
  line('sq-taxiway-blue-glow', 'taxiway', { 'line-color': '#238aff', 'line-width': width(3, 24), 'line-blur': 4, 'line-opacity': 0.65 });
  for (const side of [-1, 1]) line(`sq-taxiway-edge-${side}`, 'taxiway', {
    'line-color': '#43baff', 'line-width': width(0.7, 2), 'line-offset': width(side * 1, side * 8),
    'line-dasharray': [0.4, 4], 'line-opacity': 0.95,
  }, 14);
  line('sq-taxiway-yellow-glow', 'taxiway', { 'line-color': '#ffcf32', 'line-width': width(2, 8), 'line-blur': 3, 'line-opacity': 0.7 });
  line('sq-taxiway-centerline', 'taxiway', { 'line-color': '#ffe36a', 'line-width': width(0.6, 1.5), 'line-opacity': 1 });
  // Decorative stop-bar treatment, not an authoritative chart of operational hold-short positions.
  line('sq-holdshort', 'taxiway', { 'line-color': '#ff3b42', 'line-width': width(1, 9), 'line-dasharray': [0.12, 30], 'line-opacity': 0.85 }, 16);
  add({
    id: 'sq-airport-buildings', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14,
    paint: {
      'fill-extrusion-color': '#293e50', 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.85,
    },
  });
}
