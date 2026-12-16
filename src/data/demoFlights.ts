export interface DemoFlight {
  id: string;
  callsign: string;
  icaoType: string;
  squawk: 7700 | 7600;
  lat: number;
  lon: number;
  heading: number;
  alt: number;
  vs: number;
  gs: number;
  dest: string;
}

export const DEMO_FLIGHTS: DemoFlight[] = [
  { id: 'd1', callsign: 'BAW93', icaoType: 'B77W', squawk: 7700, lat: 52.4, lon: -27, heading: 90, alt: 33000, vs: -1800, gs: 480, dest: 'SNN' },
  { id: 'd2', callsign: 'VIR9', icaoType: 'A35K', squawk: 7700, lat: 50.6, lon: -21, heading: 95, alt: 36000, vs: -900, gs: 500, dest: 'LHR' },
  { id: 'd3', callsign: 'RYR402', icaoType: 'B738', squawk: 7600, lat: 53.6, lon: -3.5, heading: 130, alt: 28000, vs: -600, gs: 420, dest: 'STN' },
  { id: 'd4', callsign: 'UAE62', icaoType: 'A388', squawk: 7600, lat: 29, lon: 48, heading: 120, alt: 38000, vs: -400, gs: 520, dest: 'DXB' },
  { id: 'd5', callsign: 'AAL100', icaoType: 'B789', squawk: 7700, lat: 41.5, lon: -60, heading: 260, alt: 31000, vs: -2200, gs: 470, dest: 'JFK' },
  { id: 'd6', callsign: 'EZY23', icaoType: 'A20N', squawk: 7600, lat: 49.6, lon: -7, heading: 85, alt: 30000, vs: -700, gs: 430, dest: 'LGW' },
  { id: 'd7', callsign: 'DLH400', icaoType: 'B748', squawk: 7700, lat: 55.5, lon: 4, heading: 265, alt: 35000, vs: -1500, gs: 490, dest: 'STN' },
  { id: 'd8', callsign: 'DAL30', icaoType: 'A333', squawk: 7700, lat: 45, lon: -42, heading: 75, alt: 37000, vs: -1200, gs: 480, dest: 'SNN' },
  { id: 'd9', callsign: 'EIN3', icaoType: 'AT72', squawk: 7600, lat: 53.4, lon: -5.3, heading: 280, alt: 18000, vs: -500, gs: 260, dest: 'SNN' },
];
