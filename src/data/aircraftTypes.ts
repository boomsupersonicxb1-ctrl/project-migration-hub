export type PlaneShape = 'narrow' | 'wide' | 'quad' | 'regional' | 'turboprop';
export type WingletStyle = 'winglet' | 'raked' | 'split' | 'curved' | 'none';

export interface AircraftTypeInfo {
  icao: string;
  name: string;
  shape: PlaneShape;
  winglet: WingletStyle;
  /** scale multiplier */
  size: number;
}

const AC = (
  icao: string,
  name: string,
  shape: PlaneShape,
  winglet: WingletStyle,
  size = 1,
): AircraftTypeInfo => ({ icao, name, shape, winglet, size });

export const AIRCRAFT_DB: Record<string, AircraftTypeInfo> = {
  B737: AC('B737', 'Boeing 737-700', 'narrow', 'winglet', 0.97),
  B738: AC('B738', 'Boeing 737-800', 'narrow', 'winglet'),
  B739: AC('B739', 'Boeing 737-900', 'narrow', 'winglet', 1.04),
  B38M: AC('B38M', 'Boeing 737 MAX 8', 'narrow', 'split'),
  B39M: AC('B39M', 'Boeing 737 MAX 9', 'narrow', 'split', 1.04),
  A319: AC('A319', 'Airbus A319', 'narrow', 'winglet', 0.96),
  A320: AC('A320', 'Airbus A320', 'narrow', 'winglet'),
  A20N: AC('A20N', 'Airbus A320neo', 'narrow', 'winglet'),
  A321: AC('A321', 'Airbus A321', 'narrow', 'winglet', 1.08),
  A21N: AC('A21N', 'Airbus A321neo', 'narrow', 'winglet', 1.08),
  B772: AC('B772', 'Boeing 777-200', 'wide', 'raked'),
  B77L: AC('B77L', 'Boeing 777-200LR', 'wide', 'raked'),
  B77W: AC('B77W', 'Boeing 777-300ER', 'wide', 'raked', 1.1),
  B788: AC('B788', 'Boeing 787-8 Dreamliner', 'wide', 'raked', 0.95),
  B789: AC('B789', 'Boeing 787-9 Dreamliner', 'wide', 'raked'),
  B78X: AC('B78X', 'Boeing 787-10 Dreamliner', 'wide', 'raked', 1.05),
  A359: AC('A359', 'Airbus A350-900', 'wide', 'curved'),
  A35K: AC('A35K', 'Airbus A350-1000', 'wide', 'curved', 1.07),
  A332: AC('A332', 'Airbus A330-200', 'wide', 'winglet'),
  A333: AC('A333', 'Airbus A330-300', 'wide', 'winglet', 1.03),
  B763: AC('B763', 'Boeing 767-300', 'wide', 'none'),
  A388: AC('A388', 'Airbus A380-800', 'quad', 'none', 1.2),
  B744: AC('B744', 'Boeing 747-400', 'quad', 'winglet', 1.1),
  B748: AC('B748', 'Boeing 747-8', 'quad', 'raked', 1.15),
  BCS1: AC('BCS1', 'Airbus A220-100', 'regional', 'winglet', 1.1),
  BCS3: AC('BCS3', 'Airbus A220-300', 'regional', 'winglet', 1.15),
  E170: AC('E170', 'Embraer E170', 'regional', 'winglet'),
  E190: AC('E190', 'Embraer E190', 'regional', 'winglet', 1.1),
  E195: AC('E195', 'Embraer E195', 'regional', 'winglet', 1.15),
  CRJ9: AC('CRJ9', 'Bombardier CRJ900', 'regional', 'none', 1.1),
  AT72: AC('AT72', 'ATR 72-600', 'turboprop', 'none'),
  AT76: AC('AT76', 'ATR 72-600', 'turboprop', 'none'),
  DH8D: AC('DH8D', 'De Havilland Dash 8 Q400', 'turboprop', 'none', 1.1),
};

export const SHAPE_LABEL: Record<PlaneShape, string> = {
  wide: 'Widebody twin-jet',
  narrow: 'Narrowbody twin-jet',
  quad: 'Quad-jet',
  regional: 'Regional jet',
  turboprop: 'Turboprop',
};

const guessShape = (text: string): PlaneShape => {
  const t = text || '';
  if (/A38|74\d|A34/i.test(t)) return 'quad';
  if (/AT7|DH8|ATR|Q400/i.test(t)) return 'turboprop';
  if (/E1[79]|E75|CRJ|BCS|A22/i.test(t)) return 'regional';
  if (/77|78|A35|A33|76|A30/i.test(t)) return 'wide';
  return 'narrow';
};

export function normalizeType(icao?: string, desc?: string): AircraftTypeInfo {
  const db = AIRCRAFT_DB[(icao || '').toUpperCase()];
  if (db) return db;
  const src = desc || icao || '';
  return {
    icao: (icao || '').toUpperCase(),
    name: desc || icao || 'Unknown type',
    shape: guessShape(src),
    winglet: 'winglet',
    size: 1,
  };
}
