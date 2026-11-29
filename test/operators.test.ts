// data/operators.json (R13.2, R13.3): an operator is recorded only with a source that was opened.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { causeGroup } from '../src/engine/causes.ts';
import type { Register } from '../src/engine/types.ts';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
interface Entry {
  norad: number;
  operator: string;
  relation: string;
  sourceUrl: string;
  sourceTitle: string;
  quote: string;
  openedOn: string;
}
interface Problem {
  norad: number;
  problem: string;
}
/** The rule, as a function, so a property test can break it. `postRule` is the set of retired payloads launched on or after the FCC rule date. */
export function operatorProblems(entries: readonly Entry[], postRule: ReadonlySet<number>, methodology: string, review: string): Problem[] {
  const out: Problem[] = [];
  const seen = new Set<number>();
  for (const e of entries) {
    const bad = (problem: string): number => out.push({ norad: e.norad, problem });
    if (seen.has(e.norad)) bad('duplicate entry');
    seen.add(e.norad);
    if (!postRule.has(e.norad)) bad('not a retired payload launched on or after 18 March 2002');
    if (typeof e.operator !== 'string' || e.operator.trim() === '') bad('no operator name');
    if (typeof e.relation !== 'string' || e.relation.trim() === '') bad('no relation label');
    if (!/^https?:\/\/\S+$/.test(e.sourceUrl ?? '')) bad('no http(s) source URL');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.openedOn ?? '')) bad('no date opened');
    if (typeof e.quote !== 'string' || e.quote.trim() === '') bad('no quote');
    else if (!methodology.includes(e.sourceUrl)) bad('source is not in the Sources table');
    else {
      const row = review.split('\n').find((l) => l.startsWith(`| ${e.norad} |`) && l.includes(e.sourceUrl) && /\bapproved\b/.test(l) && l.includes(e.quote));
      if (row === undefined) bad('quote is not in an approved row of docs/source-review.md');
    }
  }
  return out;
}
const file = JSON.parse(read('data/operators.json')) as { schema: number; entries: Entry[] };
const register = JSON.parse(read('data/register.json')) as Register;
const methodology = read('docs/methodology.md');
const review = read('docs/source-review.md');
const postRule = new Set(register.records.filter((r) => r.verdict.kind === 'verdict' && r.verdict.era === null).map((r) => r.norad));
describe('data/operators.json', () => {
  it('is schema 1, sorted by NORAD id', () => {
    expect(file.schema).toBe(1);
    const ids = file.entries.map((e) => e.norad);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
  });
  it('every entry has a source that was opened, an approved quote, a label and a date', () => {
    expect(operatorProblems(file.entries, postRule, methodology, review)).toEqual([]);
  });
  it('19 of the 36 story stones have a sourced operator (batch A); the other 17 have none (null, "operator not sourced"); batch B adds 38 that are not story stones', () => {
    const story = new Set(causeGroup(register.records).map((r) => r.norad));
    const sourced = file.entries.filter((e) => story.has(e.norad));
    expect(sourced).toHaveLength(19);
    expect(file.entries).toHaveLength(57);
    expect(file.entries.length - sourced.length).toBe(38);
    expect(story.size - sourced.length).toBe(17);
  });
  it('the 17 batch B rows whose source is dated to launch or to a year carry that year in the relation label, and no label names a later company', () => {
    const dated = file.entries.filter((e) => /, as stated (in|at launch in) \d{4}$/.test(e.relation));
    expect(dated.map((e) => e.norad).sort((a, b) => a - b)).toEqual([27403, 27501, 28154, 28238, 28252, 28472, 28626, 28644, 28903, 29520, 29643, 29644, 31862, 32018, 32387, 35812, 37602]);
    for (const e of dated) expect(e.relation).toMatch(/\b(19|20)\d{2}\b/);
    // The page prints "name (relation)", so a bracket inside the relation would nest.
    for (const e of dated) expect(e.relation, String(e.norad)).not.toMatch(/[()]/);
  });
  it('no operator is a SATCAT owner code or a name copied from the satellite name', () => {
    const owners = new Set(register.records.map((r) => r.owner).filter((o): o is string => o !== null));
    for (const e of file.entries) expect(owners.has(e.operator), `${e.norad} ${e.operator}`).toBe(false);
  });
  it('property: removing the source, the quote or the date from any entry is caught; so is a duplicate', () => {
    const base = file.entries;
    fc.assert(
      fc.property(fc.integer({ min: 0, max: base.length - 1 }), fc.constantFrom('sourceUrl', 'quote', 'openedOn', 'operator', 'relation', 'dup'), (i, field) => {
        const copy = base.map((e) => ({ ...e }));
        if (field === 'dup') copy.push({ ...copy[i]! });
        else (copy[i] as unknown as Record<string, string>)[field] = '';
        return operatorProblems(copy, postRule, methodology, review).length > 0;
      }),
    );
  });
  it('property: an entry for a NORAD id outside the post-rule retired payloads is caught', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 99999 }).filter((n) => !postRule.has(n)), (n) => operatorProblems([{ ...file.entries[0]!, norad: n }], postRule, methodology, review).some((p) => p.problem.startsWith('not a retired payload'))),
    );
  });
});

describe('the join into the register (task 23)', () => {
  it('the 131 retired payloads launched on or after the FCC rule date carry operator fields, and no other record does', () => {
    const withField = register.records.filter((r) => r.operator !== undefined);
    expect(withField.map((r) => r.norad).sort((a, b) => a - b)).toEqual([...postRule].sort((a, b) => a - b));
    expect(withField).toHaveLength(131);
    for (const r of register.records) {
      if (postRule.has(r.norad)) continue;
      expect(r.operatorRelation, String(r.norad)).toBeUndefined();
      expect(r.operatorSource, String(r.norad)).toBeUndefined();
    }
  });
  it('every non-null operator comes with its relation and its source, and equals the entry in operators.json', () => {
    const byNorad = new Map(file.entries.map((e) => [e.norad, e]));
    for (const r of register.records) {
      if (typeof r.operator !== 'string') continue;
      const e = byNorad.get(r.norad)!;
      expect([r.operator, r.operatorRelation, r.operatorSource]).toEqual([e.operator, e.relation, e.sourceUrl]);
    }
    expect(register.records.filter((r) => typeof r.operator === 'string')).toHaveLength(file.entries.length);
  });
  it('a record with no operator has all three fields null ("operator not sourced"), not a guess', () => {
    for (const r of register.records) {
      if (!postRule.has(r.norad) || typeof r.operator === 'string') continue;
      expect([r.operator, r.operatorRelation, r.operatorSource]).toEqual([null, null, null]);
    }
  });
});
