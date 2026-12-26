export interface ClassifiedIncident {
    category: string;
    badge: string;
    summary: string;
    isDiverting: boolean;
    diversionAirport?: string | undefined;
    }
    export function classifyIncident(input: {
    squawk?: number;
    incidentNote?: string;
    acarsText?: string;
    alt?: number;
    vs?: number;
    }): ClassifiedIncident {
    const raw = ((input.acarsText || '') + ' ' + (input.incidentNote || '')).toUpperCase();
    const sq = Number(input.squawk || 0);
    let isDiverting = raw.includes('DIVERT') || raw.includes('ALTN') || raw.includes('RETURN TO') || raw.includes('RTB') || sq === 7700;
    let diversionAirport: string | undefined;
    const divMatch = raw.match(/\b(?:DIVERT(?:ING)?\s+TO|ALTN|RTB)\s+([A-Z]{3,4})\b/);
    if (divMatch) {
    isDiverting = true;
    diversionAirport = divMatch[1];
    }
    if (raw.includes('COLLISION') || raw.includes('WING') || raw.includes('GROUND PROXIMITY') || raw.includes('RUNWAY PROXIMITY')) {
    return { category: 'GROUND INCIDENT', badge: '💥 GROUND INCIDENT', summary: 'Ground collision / wing-clip or runway proximity detected.', isDiverting: false };
    }
    if (raw.includes('EXCURSION') || raw.includes('SLID') || raw.includes('OFF RWY') || raw.includes('OFF RUNWAY')) {
    return { category: 'RUNWAY EXCURSION', badge: '🚨 RUNWAY EXCURSION', summary: 'Aircraft reported off the runway surface / disabled on airfield.', isDiverting: false };
    }
    if (raw.includes('BIRD') || raw.includes('STRIKE')) {
    return { category: 'BIRD STRIKE', badge: '🐦 BIRD STRIKE', summary: 'Bird strike reported by crew; monitoring climb and return status.', isDiverting, diversionAirport };
    }
    if (raw.includes('UNRULY') || raw.includes('VIOLENT') || raw.includes('SECURITY') || raw.includes('POLICE') || raw.includes('LAW ENFORCEMENT') || raw.includes('RESTRAINT')) {
    return { category: 'UNRULY PASSENGER', badge: '⚠️ UNRULY PAX', summary: 'Disruptive or violent passenger onboard; security/police requested.', isDiverting, diversionAirport };
    }
    if (raw.includes('MED') || raw.includes('PARAMEDIC') || raw.includes('ILL PAX') || raw.includes('SICK') || raw.includes('DOCTOR') || raw.includes('MEDICAL')) {
    return { category: 'MEDICAL EMERGENCY', badge: '🩺 MEDICAL', summary: 'Medical situation onboard; paramedics / priority handling requested.', isDiverting, diversionAirport };
    }
    if (raw.includes('ENG') || raw.includes('FIRE') || raw.includes('SMOKE') || raw.includes('FUMES') || raw.includes('IFSD') || raw.includes('HYD') || raw.includes('FAIL')) {
    return { category: 'TECHNICAL / ENGINE', badge: '🔥 ENGINE / TECH', summary: 'Engine failure, smoke/fumes, or critical system fault reported.', isDiverting, diversionAirport };
    }
    if (raw.includes('GO-AROUND') || raw.includes('ABORTED LANDING')) {
    return { category: 'GO-AROUND', badge: '🔄 GO-AROUND', summary: 'Aborted landing / missed approach detected on final.', isDiverting: false };
    }
    if (raw.includes('RAPID DESCENT') || ((input.alt || 0) > 6000 && (input.vs || 0) <= -3800)) {
    return { category: 'RAPID DESCENT', badge: '📉 RAPID DESCENT', summary: 'Unplanned rapid descent detected (' + Math.round(input.vs || 0) + ' fpm).', isDiverting: true, diversionAirport };
    }
    if (sq === 7500) {
    return { category: 'HIJACK / SECURITY', badge: '🚨 SQK 7500', summary: 'Transponder broadcasting 7500 unlawful interference code.', isDiverting: true, diversionAirport };
    }
    if (sq === 7600) {
    return { category: 'RADIO FAILURE', badge: '📻 SQK 7600', summary: 'Loss of two-way radio communications (Squawk 7600).', isDiverting: false };
    }
    if (sq === 7700) {
    return { category: 'GENERAL EMERGENCY', badge: '🚨 SQK 7700', summary: 'General emergency declared on transponder (Squawk 7700).', isDiverting: true, diversionAirport };
    }
    return {
    category: 'ONBOARD SITUATION',
    badge: '⚠️ SITUATION',
    summary: input.incidentNote || input.acarsText || 'Active onboard situation being monitored.',
    isDiverting,
    diversionAirport,
    };
    }
    export function decodeAcarsPlainEnglish(raw?: string): string {
    if (!raw || !raw.trim()) return 'No cockpit ACARS text transmitted yet — monitoring @thebaldgeek VDL2/HFDL feed.';
    const u = raw.toUpperCase();
    if (u.includes('MED') || u.includes('PARAMEDIC') || u.includes('ILL PAX')) return '🩺 Crew requested medical assistance / paramedics upon arrival (' + raw.trim() + ').';
    if (u.includes('UNRULY') || u.includes('SECURITY') || u.includes('POLICE') || u.includes('VIOLENT')) return '⚠️ Crew requested security / police to meet the flight (' + raw.trim() + ').';
    if (u.includes('DIVERT') || u.includes('ALTN') || u.includes('RTB')) return '🔀 Crew coordinating diversion / return to alternate airport (' + raw.trim() + ').';
    if (u.includes('ENG') || u.includes('HYD') || u.includes('FAULT') || u.includes('SMOKE') || u.includes('FUMES')) return '🔥 Engine or critical system caution sent to airline ops (' + raw.trim() + ').';
    if (u.includes('BIRD')) return '🐦 Bird strike reported to airline operations (' + raw.trim() + ').';
    return '📡 Cockpit ACARS: "' + raw.trim() + '"';
    }