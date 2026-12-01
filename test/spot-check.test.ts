// A consistency check on one satellite, not a calibration. EchoStar-7 (NORAD 27378) is the one satellite for which a published
// disposal figure was found: FCC order DA 23-888 records 122 km above GEO. The register's perigee and apogee come from GP mean
// elements (snapshot 2026-11-22). Nothing in the engine was set from this figure.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Register } from '../src/engine/types.ts';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const register = JSON.parse(readFileSync(join(ROOT, 'data/register.json'), 'utf8')) as Register;
const echostar7 = register.records.find((r) => r.norad === 27378)!;
const FCC_ORDER_KM = 122;
describe('EchoStar-7 spot check (consistency check, not a calibration)', () => {
  it('pins the perigee and apogee above GEO from the committed snapshot', () => {
    expect(register.snapshot.set).toBe('2026-11-22');
    expect(echostar7.orbitSource.kind).toBe('GP');
    expect(echostar7.pKm).toBeCloseTo(110.1, 1);
    expect(echostar7.qKm).toBeCloseTo(137.1, 1);
  });
  it('has a mean altitude within ±25 km of the 122 km in FCC DA 23-888', () => {
    const mean = (echostar7.pKm + echostar7.qKm) / 2;
    expect(Math.abs(mean - FCC_ORDER_KM)).toBeLessThanOrEqual((register.config as { uncertaintyKm: number }).uncertaintyKm);
  });
  it('was launched before the rule date, so it is not one of the 36', () => {
    expect(echostar7.launchDate).toBe('2002-02-21');
    expect(echostar7.launchDate! < '2002-03-18').toBe(true);
  });
});
