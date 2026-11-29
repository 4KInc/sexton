// The inclination flag. Pure: no DOM, network or clock. It never changes a verdict.
// The IADC protected region is GEO ±200 km and latitude ±15°. The classifier looks at altitude only (docs/methodology.md, "Inclination"),
// so an orbit tilted past the limit is flagged for the reader, with the share of each orbit spent beyond the latitude band.
import { CONFIG } from './config.ts';
import type { SatRecord } from './types.ts';
const RAD = Math.PI / 180;
/** The inclination in degrees when it is above the flag limit, else null. */
export function inclinedDeg(r: Pick<SatRecord, 'inclinationDeg'>): number | null {
  const i = r.inclinationDeg;
  return typeof i === 'number' && Number.isFinite(i) && i > CONFIG.inclination.flagAboveDeg ? i : null;
}
/**
 * For a circular orbit of inclination i, the share of each orbit spent beyond the protected latitude band (±15°):
 * 1 − (2/π)·asin(sin 15° / sin i). It is 0 at or below 15°. The latitude is sin φ = sin i · sin u, with u growing evenly in time.
 */
export function outsideBandFraction(iDeg: number): number {
  const band = CONFIG.inclination.protectedLatitudeDeg;
  if (!(iDeg > band)) return 0;
  const ratio = Math.min(1, Math.sin(band * RAD) / Math.abs(Math.sin(iDeg * RAD)));
  return 1 - (2 / Math.PI) * Math.asin(ratio);
}
