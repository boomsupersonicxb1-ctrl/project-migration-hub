export function clampZoom(zoom: number): number {
  return Math.min(18, Math.max(1, zoom));
}

export function focusZoom(altitude: number): number {
  return altitude > 10000 ? 7 : altitude > 100 ? 10 : 16;
}

export function flightPadding(height: number, cardHeight: number) {
  const top = Math.min(110, height * 0.15);
  const bottom = Math.min(height - top - 80, Math.max(height * 0.25, cardHeight + 24));
  return { top, bottom: Math.max(0, bottom), left: 12, right: 12 };
}

export function isFlightVisible(id: string, selectedId: string | null, isolate: boolean): boolean {
  return !isolate || selectedId === null || id === selectedId;
}