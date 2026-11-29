// The inclination flag: a note, never a verdict. The IADC protected region is GEO ±200 km and latitude ±15°; the engine reads altitude only.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { findHits } from '../scripts/check-language.ts';
import { explain, isBuried, list, pathsFor, parish } from '../scripts/mcp/tools.ts';
import { CONFIG } from '../src/engine/config.ts';
import { inclinedDeg } from '../src/engine/inclination.ts';
import { inclinedNote, inclinedTip, INCLINED } from '../src/ui/copy.ts';
import { isRetired, ledgerText } from '../src/ui/ledger-text.ts';
import type { UiRegister } from '../src/ui/register.ts';
import { cardHtml, tipHtml } from '../src/ui/views/churchyard.ts';
import { ledgerPageHtml } from '../src/ui/views/ledger.ts';
import { parishCsv, parishJson, parishPageHtml } from '../src/ui/views/parish.ts';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const real = JSON.parse(readFileSync(join(ROOT, 'data/register.json'), 'utf8')) as UiRegister;
const paths = pathsFor(ROOT);
const retired = real.records.filter(isRetired);
const flagged = retired.filter((r) => inclinedDeg(r) !== null);
const FLAGGED_22_NOV = [634, 8746, 8747, 18877, 18952, 20402, 20771, 21989, 22563, 22988, 23567, 23680, 24834, 25642, 40547];
const text = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
describe('the inclination flag', () => {
  it('is set above 15° and not at 15°, from one config number', () => {
    expect(CONFIG.inclination).toEqual({ flagAboveDeg: 15, protectedLatitudeDeg: 15 });
    expect(inclinedDeg({ inclinationDeg: 15 })).toBeNull();
    expect(inclinedDeg({ inclinationDeg: 15.0001 })).toBe(15.0001);
    expect(inclinedDeg({ inclinationDeg: null })).toBeNull();
    fc.assert(
      fc.property(fc.double({ min: 0, max: 180, noNaN: true }), (i) => (inclinedDeg({ inclinationDeg: i }) !== null) === (i > 15)),
    );
  });
  it('words: the sentence says the region spans latitudes ±15° and the orbit passes through it only near the equator', () => {
    expect(INCLINED.long(47)).toBe('Inclined orbit (i = 47.0\u00B0): the IADC protected region spans latitudes \u00B115\u00B0, so this orbit passes through it only near the equator.');
    expect(INCLINED.short(47).length).toBeLessThan(INCLINED.long(47).length);
    expect(findHits(INCLINED.long(47), 'x')).toEqual([]);
  });
  it('flags exactly these 15 retired payloads in the 22 Nov snapshot, including 634, 8746, 8747, 22563 and 40547', () => {
    expect(real.snapshot.set).toBe('2026-11-22');
    expect(flagged.map((r) => r.norad).sort((a, b) => a - b)).toEqual(FLAGGED_22_NOV);
    for (const n of [634, 8746, 8747, 22563, 40547]) expect(FLAGGED_22_NOV).toContain(n);
  });
  it('changes no verdict and no headline: the classifier never reads inclination, the group launched since the rule has one flagged (IRNSS-1D, buried), no story stone is flagged', () => {
    expect(readFileSync(join(ROOT, 'src/engine/classify.ts'), 'utf8').toLowerCase()).not.toContain('inclination');
    const post = retired.filter((r) => r.verdict.era === null);
    const story = post.filter((r) => r.verdict.verdict === 'unquiet' || r.verdict.verdict === 'shallow grave');
    expect([post.length, story.length]).toEqual([131, 36]);
    expect(post.filter((r) => inclinedDeg(r) !== null).map((r) => [r.norad, r.verdict.verdict])).toEqual([[40547, 'buried']]);
    expect(story.filter((r) => inclinedDeg(r) !== null)).toEqual([]);
  });
  it('shows on the card, the tooltip, the ledger page and the ledger text of every flagged payload, and on none of the others', () => {
    // The MCP tools read the register file on every call, so they are checked for the flagged payloads and every 25th other one.
    for (const [k, r] of retired.entries()) {
      const i = inclinedDeg(r);
      const long = i === null ? null : INCLINED.long(i);
      const short = i === null ? null : INCLINED.short(i);
      expect(inclinedNote(r)).toBe(long);
      expect(inclinedTip(r)).toBe(short);
      const surfaces = [
        ['card', text(cardHtml(r, real.config)), long],
        ['tooltip', text(tipHtml(r, real.config)), short],
        ['ledger', text(ledgerPageHtml(real, r.norad, new Map())), long],
        ['ledger text', ledgerText(r, real), long],
        ...(long !== null || k % 25 === 0 ? ([['explain', explain(paths, r.norad).text, long], ['is_buried', isBuried(paths, r.norad).text, long]] as const) : []),
      ] as const;
      for (const [name, body, want] of surfaces) {
        if (want === null) expect(body, `${r.norad} ${name}`).not.toContain('Inclined orbit');
        else expect(body, `${r.norad} ${name}`).toContain(want);
      }
    }
  });
  it('shows on the parish lists, the CSV and the JSON, and in the MCP parish and list replies', () => {
    const owners = new Set(flagged.map((r) => r.owner).filter((o): o is string => o !== null));
    for (const owner of owners) {
      const html = parishPageHtml(real, 'owner', owner);
      const mine = flagged.filter((r) => r.owner === owner);
      const rows = [...html.matchAll(/data-inclined="(\d+)"/g)].map((m) => Number(m[1]));
      expect(rows.sort((a, b) => a - b), owner).toEqual(mine.map((r) => r.norad).sort((a, b) => a - b));
      const csv = parishCsv(real, 'owner', owner);
      const json = JSON.parse(parishJson(real, 'owner', owner)) as { rows: { norad: number; inclinedOrbit: string | null }[] };
      for (const r of mine) {
        expect(json.rows.find((x) => x.norad === r.norad)!.inclinedOrbit, `${r.norad} json`).toBe(inclinedNote(r));
        expect(csv, `${r.norad} csv`).toContain(inclinedNote(r)!);
        const tool = parish(paths, owner, 'owner').text;
        expect(tool, `${r.norad} parish tool`).toContain(`${r.name} (NORAD ${r.norad})`);
        expect(tool).toContain(inclinedNote(r)!);
      }
      expect(json.rows.filter((x) => x.inclinedOrbit !== null).length, owner).toBe(mine.length);
    }
    const op = text(parishPageHtml(real, 'operator', 'ISRO'));
    expect(op).toContain(INCLINED.long(real.records.find((r) => r.norad === 40547)!.inclinationDeg!));
    expect(parish(paths, 'ISRO', 'operator').text).toContain('Inclined orbit (i = 19.3\u00B0)');
    expect(list(paths, 'unquiet', 100).text).toContain('634  SYNCOM 2 (A 26)');
    expect(list(paths, 'unquiet', 100).text).toMatch(/8746 {2}LES-8 {2}p [^\n]*Inclined orbit \(i = 22\.7\u00B0\)/);
    expect(list(paths, 'restless', 100).text).toContain('Inclined orbit (i = 15.7\u00B0)');
  });
});
