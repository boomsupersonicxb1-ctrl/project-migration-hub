export function clampZoom(zoom: number): number {
  return Math.min(18, Math.max(1, zoom));
}

export function focusZoom(altitude: number): number {
  return altitude > 10000 ? 7 : 10;
}

export function isFlightVisible(id: string, selectedId: string | null, isolate: boolean): boolean {
  return !isolate || selectedId === null || id === selectedId;
}