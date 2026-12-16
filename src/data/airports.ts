export interface Runway {
  /** e.g. "09L/27R" */
  id: string;
  /** true bearing of the primary end, degrees */
  heading: number;
  /** runway length in metres */
  lengthM: number;
  /** primary threshold lat/lon (start of the primary end) */
  lat: number;
  lon: number;
}

export interface TerminalBlock {
  lat: number;
  lon: number;
  /** footprint dimensions in metres */
  lenM: number;
  widM: number;
  /** rotation from north, degrees */
  rot: number;
}

export interface Airport {
  code: string;
  name: string;
  lat: number;
  lon: number;
  /** airport elevation in metres above sea level */
  elevM: number;
  runways: Runway[];
  terminals: TerminalBlock[];
}

interface Raw {
  code: string;
  name: string;
  lat: number;
  lon: number;
  elevM: number;
  runways: [id: string, hdg: number, lenM: number, thrLat: number, thrLon: number][];
  terminals: [lat: number, lon: number, lenM: number, widM: number, rot: number][];
}

const RAW: Raw[] = [
  {
    code: 'LHR', name: 'London Heathrow', lat: 51.47, lon: -0.45, elevM: 25,
    runways: [
      ['09L/27R', 88, 3902, 51.4682, -0.4862],
      ['09R/27L', 88, 3660, 51.4676, -0.4810],
    ],
    terminals: [
      [51.4700, -0.4490, 700, 90, 90],
      [51.4725, -0.4480, 550, 80, 90],
      [51.4680, -0.4450, 800, 100, 90],
    ],
  },
  {
    code: 'LGW', name: 'London Gatwick', lat: 51.1537, lon: -0.1821, elevM: 62,
    runways: [
      ['08R/26L', 76, 3316, 51.1481, -0.1905],
    ],
    terminals: [
      [51.1560, -0.1790, 900, 70, 100],
    ],
  },
  {
    code: 'STN', name: 'London Stansted', lat: 51.885, lon: 0.235, elevM: 106,
    runways: [
      ['04/22', 40, 3048, 51.8860, 0.2200],
    ],
    terminals: [
      [51.8840, 0.2620, 420, 70, 40],
    ],
  },
  {
    code: 'MAN', name: 'Manchester', lat: 53.3537, lon: -2.2750, elevM: 78,
    runways: [
      ['23L/05R', 232, 3049, 53.3370, -2.2790],
      ['23R/05L', 232, 3200, 53.3660, -2.3000],
    ],
    terminals: [
      [53.3620, -2.2740, 500, 70, 75],
      [53.3580, -2.2720, 450, 65, 75],
    ],
  },
  {
    code: 'JFK', name: 'New York JFK', lat: 40.6413, lon: -73.7781, elevM: 4,
    runways: [
      ['04L/22R', 42, 3460, 40.6350, -73.7620],
      ['04R/22L', 42, 2560, 40.6450, -73.7590],
      ['13L/31R', 128, 3048, 40.6520, -73.7920],
      ['13R/31L', 128, 4423, 40.6320, -73.7670],
    ],
    terminals: [
      [40.6450, -73.7840, 600, 90, 42],
      [40.6480, -73.7780, 450, 80, 42],
      [40.6510, -73.7720, 450, 80, 42],
      [40.6420, -73.7890, 500, 85, 42],
    ],
    },
  {
    code: 'LAX', name: 'Los Angeles Intl', lat: 33.9416, lon: -118.4085, elevM: 38,
    runways: [
      ['06L/24R', 66, 2720, 33.9380, -118.3900],
      ['06R/24L', 66, 3138, 33.9360, -118.3880],
      ['07L/25R', 71, 3520, 33.9420, -118.4020],
      ['07R/25L', 71, 3292, 33.9440, -118.4230],
    ],
    terminals: [
      [33.9460, -118.4020, 700, 70, 70],
      [33.9430, -118.3900, 500, 65, 70],
      [33.9490, -118.3830, 400, 60, 70],
    ],
  },
  {
    code: 'DCA', name: 'Washington National', lat: 38.8512, lon: -77.0402, elevM: 5,
    runways: [
      ['01/19', 5, 2090, 38.8418, -77.0402],
    ],
    terminals: [
      [38.8540, -77.0420, 500, 60, 60],
    ],
  },
  {
    code: 'ORD', name: "Chicago O'Hare", lat: 41.9742, lon: -87.9073, elevM: 204,
    runways: [
      ['10C/28C', 99, 3910, 41.9740, -87.9306],
      ['04L/22R', 42, 2286, 41.9660, -87.9020],
      ['09C/27C', 89, 3270, 41.9800, -87.9130],
    ],
    terminals: [
      [41.9780, -87.9040, 800, 80, 80],
      [41.9760, -87.9000, 600, 70, 80],
    ],
  },
  {
    code: 'ATL', name: 'Atlanta Hartsfield-Jackson', lat: 33.6407, lon: -84.4277, elevM: 313,
    runways: [
      ['08L/26R', 94, 2743, 33.6400, -84.4424],
      ['09R/27L', 94, 3048, 33.6370, -84.4390],
      ['10/28', 94, 3696, 33.6480, -84.4480],
    ],
    terminals: [
      [33.6440, -84.4200, 900, 70, 80],
    ],
  },
  {
    code: 'SNN', name: 'Shannon', lat: 52.7020, lon: -8.9250, elevM: 12,
    runways: [
      ['06/24', 61, 3199, 52.6980, -8.9520],
    ],
    terminals: [
      [52.7060, -8.9180, 300, 60, 60],
    ],
  },
  {
    code: 'DXB', name: 'Dubai Intl', lat: 25.2532, lon: 55.3657, elevM: 19,
    runways: [
      ['12L/30R', 121, 4000, 25.2480, 55.3450],
      ['12R/30L', 121, 4450, 25.2520, 55.3350],
    ],
    terminals: [
      [25.2540, 55.3550, 1100, 120, 30],
      [25.2460, 55.3620, 900, 110, 30],
      [25.2560, 55.3740, 700, 100, 30],
    ],
  },
];

export const AIRPORTS: Record<string, Airport> = Object.fromEntries(
  RAW.map((a) => [
    a.code,
    {
      code: a.code,
      name: a.name,
      lat: a.lat,
      lon: a.lon,
      elevM: a.elevM,
      runways: a.runways.map(([id, heading, lengthM, lat, lon]) => ({
        id, heading, lengthM, lat, lon,
      })),
      terminals: a.terminals.map(([lat, lon, lenM, widM, rot]) => ({
        lat, lon, lenM, widM, rot,
      })),
    } satisfies Airport,
  ]),
);

