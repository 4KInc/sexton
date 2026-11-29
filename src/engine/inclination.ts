// The inclination flag. Pure: no DOM, network or clock. It never changes a verdict.
// The IADC protected region is GEO ±200 km and latitude ±15°. The classifier looks at altitude only (docs/methodology.md, "Inclination"),
// so an orbit tilted past the limit is flagged for the reader and left to the altitude rules.
import { CONFIG } from './config.ts';
import type { SatRecord } from './types.ts';
/** The inclination in degrees when it is above the flag limit, else null. */
export function inclinedDeg(r: Pick<SatRecord, 'inclinationDeg'>): number | null {
  const i = r.inclinationDeg;
  return typeof i === 'number' && Number.isFinite(i) && i > CONFIG.inclination.flagAboveDeg ? i : null;
}
