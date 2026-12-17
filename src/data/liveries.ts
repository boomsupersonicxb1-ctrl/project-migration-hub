export interface Livery {
  /** ICAO airline code */
  code: string;
  name: string;
  top: number;
  belly: number;
  engine: number;
  tail: number;
  accent: number;
  /** tail / fuselage decoration pattern */
  pattern: 'ribbon' | 'band' | 'stripes' | 'dot' | 'none';
}

const L = (
  code: string,
  name: string,
  top: number,
  belly: number,
  engine: number,
  tail: number,
  accent: number,
  pattern: Livery['pattern'],
): Livery => ({ code, name, top, belly, engine, tail, accent, pattern });

export const LIVERY_DB: Record<string, Livery> = {
  GTI: L('GTI', 'Atlas Air', 0xf4f6fa, 0x182c56, 0xf4f6fa, 0x182c56, 0xf5bd42, 'band'),
  BAW: L('BAW', 'British Airways', 0xf2f4f8, 0x14284f, 0x14284f, 0x14284f, 0xd0213a, 'ribbon'),
  VIR: L('VIR', 'Virgin Atlantic', 0xdde1e8, 0xc3c8d2, 0xc4002f, 0xc4002f, 0xffffff, 'none'),
  RYR: L('RYR', 'Ryanair', 0xf5f7fa, 0x1649a8, 0x1649a8, 0x1649a8, 0xffd100, 'band'),
  EZY: L('EZY', 'easyJet', 0xf6f6f6, 0xff6600, 0xff6600, 0xff6600, 0xf6f6f6, 'none'),
  EXS: L('EXS', 'Jet2', 0xf2f2f2, 0xd7141a, 0xd7141a, 0xd7141a, 0xf2f2f2, 'band'),
  TOM: L('TOM', 'TUI Airways', 0xf4f4f4, 0xe6ecf5, 0x0a4a9c, 0xf4f4f4, 0xd2002a, 'band'),
  EIN: L('EIN', 'Aer Lingus', 0xf2f6f2, 0xd9e6dc, 0x0a8f5a, 0x0a8f5a, 0xf2f6f2, 'dot'),
  DLH: L('DLH', 'Lufthansa', 0xf4f6fa, 0xc2c8d2, 0xc2c8d2, 0x05164d, 0xffad00, 'dot'),
  AFR: L('AFR', 'Air France', 0xf4f6fa, 0xb8c0cf, 0xf4f6fa, 0x0a2a66, 0xe3001b, 'band'),
  KLM: L('KLM', 'KLM', 0x3aa9e4, 0xf4f6fa, 0xf4f6fa, 0x3aa9e4, 0xf4f6fa, 'none'),
  UAE: L('UAE', 'Emirates', 0xf4f4f4, 0xe6e6e6, 0xc9a24b, 0xd71921, 0xc9a24b, 'band'),
  QTR: L('QTR', 'Qatar Airways', 0xdfe2e8, 0xc9ccd3, 0x5c0632, 0x5c0632, 0xdfe2e8, 'none'),
  ETD: L('ETD', 'Etihad Airways', 0xf1ede4, 0xd9cfbd, 0xb08d57, 0x9b7b3f, 0x2a2a2a, 'band'),
  THY: L('THY', 'Turkish Airlines', 0xf7f7f7, 0xe4e4e4, 0xc8102e, 0xc8102e, 0xf7f7f7, 'dot'),
  SWR: L('SWR', 'Swiss', 0xf6f6f6, 0xdcdcdc, 0xe9e9e9, 0xe30613, 0xf6f6f6, 'dot'),
  SAS: L('SAS', 'SAS Scandinavian', 0xe8ebf0, 0xb9c0cb, 0x0d2a5a, 0x0d2a5a, 0xd9dde4, 'band'),
  AAL: L('AAL', 'American Airlines', 0xaeb4be, 0x9ba2ad, 0x8f96a1, 0xf3f3f3, 0xc8102e, 'stripes'),
  DAL: L('DAL', 'Delta Air Lines', 0xf2f4f8, 0xc6ccd6, 0x0b2a6b, 0xc01933, 0x003366, 'band'),
  UAL: L('UAL', 'United Airlines', 0xf2f4f8, 0x0b2a6b, 0x0b2a6b, 0x0b3a8f, 0xe9eef7, 'dot'),
  SWA: L('SWA', 'Southwest Airlines', 0x304cb2, 0x304cb2, 0x304cb2, 0x304cb2, 0xffbf27, 'band'),
  ACA: L('ACA', 'Air Canada', 0xf4f4f4, 0x555a60, 0x1c1c1c, 0xd9001b, 0xf4f4f4, 'dot'),
  QFA: L('QFA', 'Qantas', 0xf6f6f6, 0xe4e4e4, 0xe0001a, 0xe0001a, 0xf6f6f6, 'dot'),
  SIA: L('SIA', 'Singapore Airlines', 0xf2f2f2, 0xaeb6c4, 0xaeb6c4, 0x0a2a5e, 0xf5a623, 'dot'),
  CPA: L('CPA', 'Cathay Pacific', 0xe8f0ee, 0xd8e0de, 0xe8f0ee, 0x006564, 0xdfe9e7, 'band'),
  JAL: L('JAL', 'Japan Airlines', 0xf6f6f6, 0xc9ccd2, 0xf6f6f6, 0xcc0000, 0xf6f6f6, 'dot'),
};

export const FALLBACK_LIVERY: Livery = L(
  'XXX',
  'Unknown operator',
  0xf2f2f2,
  0xd8d8d8,
  0x888888,
  0xe0182d,
  0xffffff,
  'none',
);

export const liveryFor = (callsign: string): Livery =>
  LIVERY_DB[(callsign || '').slice(0, 3).toUpperCase()] ?? FALLBACK_LIVERY;
