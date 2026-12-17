export const WHITE_MODEL = '/wht_a322.glb';
export function aircraftModelPath(callsign: string, type: string): string {
  const airline = callsign.slice(0, 3).toUpperCase();
  if (airline === 'DAL') return '/dal_a359.glb';
  if (airline === 'AAL') return '/aal_b737.glb';
  if (airline === 'AFR') return '/af_a319.glb';
  if (airline === 'GTI') return '/gti_747.glb';
  if (airline === 'UAL') {
    if (/^B77|B777/.test(type)) return '/ual_7772.glb';
    if (/^B78|B787/.test(type)) return '/ual_7878.glb';
    if (/^B73|^B38|B737/.test(type)) return '/ual_7378.glb';
    if (/^A321|^A21N/.test(type)) return '/ual_a321nx.glb';
  }
  return WHITE_MODEL;
}
export const MODEL_LENGTHS: Record<string, number> = {
  '/dal_a359.glb': 66.8, '/ual_7772.glb': 63.7, '/ual_7878.glb': 56.7,
  '/ual_7378.glb': 39.5, '/ual_a321nx.glb': 44.5, '/aal_b737.glb': 39.5,
  '/af_a319.glb': 33.8, '/gti_747.glb': 70.7, '/wht_a322.glb': 37.6,
};
