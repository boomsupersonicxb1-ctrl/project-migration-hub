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
  { id: 'd1', callsign: 'DAL30', icaoType: 'A359', squawk: 7700, lat: 40.6444543861, lon: -73.77171278, heading: 44, alt: 0, vs: 0, gs: 0, dest: 'JFK' },
  { id: 'd2', callsign: 'UAL901', icaoType: 'B772', squawk: 7700, lat: 52.4, lon: -27, heading: 90, alt: 33000, vs: -1800, gs: 480, dest: 'SNN' },
  { id: 'd3', callsign: 'AAL100', icaoType: 'B738', squawk: 7700, lat: 41.5, lon: -60, heading: 260, alt: 31000, vs: -2200, gs: 470, dest: 'JFK' },
  { id: 'd4', callsign: 'GTI8052', icaoType: 'B744', squawk: 7700, lat: 51, lon: -8, heading: 45, alt: 22000, vs: -900, gs: 450, dest: 'SNN' },
  { id: 'd5', callsign: 'AFR066', icaoType: 'A319', squawk: 7600, lat: 50.6, lon: -1, heading: 95, alt: 16000, vs: -700, gs: 380, dest: 'LHR' },
  { id: 'd6', callsign: 'UAL878', icaoType: 'B788', squawk: 7700, lat: 42, lon: -85, heading: 260, alt: 30000, vs: -700, gs: 470, dest: 'ORD' },
  { id: 'd7', callsign: 'UAL737', icaoType: 'B738', squawk: 7600, lat: 34.4, lon: -118, heading: 220, alt: 18000, vs: -800, gs: 390, dest: 'LAX' },
  { id: 'd8', callsign: 'UAL321', icaoType: 'A21N', squawk: 7600, lat: 38.8, lon: -76.5, heading: 270, alt: 12000, vs: -800, gs: 350, dest: 'DCA' },
  { id: 'd9', callsign: 'EIN3', icaoType: 'A320', squawk: 7600, lat: 53.4, lon: -5.3, heading: 280, alt: 18000, vs: -500, gs: 360, dest: 'SNN' },
];
