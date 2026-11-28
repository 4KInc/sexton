// Tests added after the first mutation run (R16, task 31). Each test names the survivors it kills, as
// "file:line mutator" from docs/mutation-report.md. They are ordinary tests: they run in `npm test` like the rest.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { VERDICT_NAMES } from '../src/engine/census.ts';
import { CAUSE_CATEGORIES, causeCounts, causeGroup, causeOf } from '../src/engine/causes.ts';
import { CONFIG } from '../src/engine/config.ts';
import { findColumns, missingHeaderRejection, parseCsv, resolveDuplicates, sortRejections } from '../src/engine/csv.ts';
import { runEngine } from '../src/engine/engine.ts';
import { parseGpzTable } from '../src/engine/gpz-table.ts';
import { disposalRate } from '../src/engine/headline.ts';
import { operatorOfOwner, ownerCodeOf } from '../src/engine/operator-owners.ts';
import { orbitFromAltitudes } from '../src/engine/orbit.ts';
import { parishOf } from '../src/engine/parish.ts';
import type { Register, SatRecord } from '../src/engine/types.ts';
import { isIsoDate, isIsoDateTime, parseNumber, parsePositiveInteger } from '../src/engine/values.ts';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const real = JSON.parse(readFileSync(join(ROOT, 'data/register.json'), 'utf8')) as Register;
describe('tests added after the first mutation run', () => {
  it('orbit.ts: the semi-major axis is the mean altitude plus the Earth radius', () => {
    // Kills orbit.ts:33 ArithmeticOperator (three: "- radius", "* 2", "apogee - perigee").
    const o = orbitFromAltitudes(36000, 35900, CONFIG);
    expect(o.semiMajorAxisKm).toBeCloseTo(35950 + CONFIG.earth.radiusKm, 6);
  });
  it('values.ts: numbers, integers and dates are matched whole, with an optional exponent sign and real calendar days', () => {
    // Kills values.ts:3 Regex (exponent sign optional), :4 Regex (two, "\\d+$" and "^\\d+"), :5 Regex (two), :6 Regex (two),
    // :19 ConditionalExpression, :21 LogicalOperator and EqualityOperator, :25 (month, day bounds), :26 (leap year).
    expect(parseNumber('1e5')).toBe(100000);
    expect(parseNumber('1E+5')).toBe(100000);
    expect(parseNumber('1e-5')).toBe(0.00001);
    expect(parsePositiveInteger('0x10')).toBeNull();
    expect(parsePositiveInteger('1e3')).toBeNull();
    expect(parsePositiveInteger('0')).toBeNull();
    expect(parsePositiveInteger('9007199254740993')).toBeNull();
    expect(parsePositiveInteger(' 42 ')).toBe(42);
    expect(isIsoDate('x2026-11-27')).toBe(false);
    expect(isIsoDate('2026-11-27x')).toBe(false);
    expect(isIsoDate('2026-11-27T00:00:00')).toBe(false);
    expect(isIsoDateTime('x2026-11-27T01:02:03')).toBe(false);
    expect(isIsoDateTime('2026-11-27T01:02:03Z')).toBe(false);
    expect(isIsoDateTime('2026-11-27T01:02:03.5')).toBe(true);
    for (const bad of ['2026-00-10', '2026-13-10', '2026-11-00', '2026-11-31', '2023-02-29', '2100-02-29']) expect(isIsoDate(bad), bad).toBe(false);
    for (const good of ['2024-02-29', '2000-02-29', '2026-12-31', '2026-01-01']) expect(isIsoDate(good), good).toBe(true);
  });
  it('parish.ts: the counts of a group, its three launch-era parts, its causes, its GP epoch range and its order', () => {
    // Kills parish.ts:36 (eraPartOf, ten), :43-47 (partOf counts), :86-98 (the group's counts and epoch range),
    // :100 (the three parts) and the sort at :111 only through parishGroups order, which test/parish.test.ts covers.
    const template = real.records.find((r) => r.verdict.kind === 'verdict' && r.orbitSource.kind === 'GP')!;
    const mk = (norad: number, era: 'before FCC rule' | 'unknown' | null, verdict: 'unquiet' | 'buried', borderline: boolean, cause: SatRecord['cause'], gpEpoch: string | null): SatRecord => ({
      ...template,
      norad,
      owner: 'TST',
      operator: norad % 2 === 0 ? 'Test Operator' : undefined,
      cause,
      verdict: { ...(template.verdict as Extract<SatRecord['verdict'], { kind: 'verdict' }>), verdict, era, borderline },
      orbitSource: gpEpoch === null ? { kind: 'SATCAT' } : { kind: 'GP', epoch: gpEpoch },
    }) as SatRecord;
    const rows = [
      mk(105, null, 'unquiet', true, 'disposal reported by operator', '2026-11-21T10:00:00'),
      mk(101, null, 'buried', false, undefined, null),
      mk(104, 'before FCC rule', 'buried', false, 'no disposal reported', '2026-11-22T12:00:00'),
      mk(102, 'before FCC rule', 'buried', true, undefined, '2026-11-20T08:00:00'),
      mk(103, 'unknown', 'unquiet', false, 'failed in orbit or broke up before disposal', null),
    ];
    const page = parishOf([...rows].reverse(), { kind: 'owner', key: 'TST' });
    expect(page.rows.map((r) => r.norad)).toEqual([101, 102, 103, 104, 105]);
    expect(page.total).toBe(5);
    expect(page.byVerdict).toEqual({ fallen: 0, unquiet: 2, 'shallow grave': 0, restless: 0, uncertain: 0, buried: 3 });
    expect(page.borderline).toBe(2);
    expect(page.era).toEqual({ beforeRule: 2, onOrAfterRule: 2, unknown: 1 });
    expect(page.orbitSource).toEqual({ GP: 3, SATCAT: 2 });
    expect(page.noCase).toBe(2);
    expect(page.byCause['disposal reported by operator']).toBe(1);
    expect(page.byCause['no disposal reported']).toBe(1);
    expect(page.byCause['failed in orbit or broke up before disposal']).toBe(1);
    expect(page.gpEpochs).toEqual({ first: '2026-11-20T08:00:00', last: '2026-11-22T12:00:00' });
    expect(page.withOperator).toBe(2);
    expect(page.parts.onOrAfter.total).toBe(2);
    expect(page.parts.onOrAfter.byVerdict).toEqual({ fallen: 0, unquiet: 1, 'shallow grave': 0, restless: 0, uncertain: 0, buried: 1 });
    expect(page.parts.onOrAfter.noCase).toBe(1);
    expect(page.parts.onOrAfter.byCause['disposal reported by operator']).toBe(1);
    expect(page.parts.before.total).toBe(2);
    expect(page.parts.before.byVerdict.buried).toBe(2);
    expect(page.parts.before.byCause['no disposal reported']).toBe(1);
    expect(page.parts.unknown.total).toBe(1);
    expect(page.parts.unknown.byVerdict.unquiet).toBe(1);
    expect(page.parts.unknown.byCause['failed in orbit or broke up before disposal']).toBe(1);
    // An operator group holds only records with that exact operator name; a non-string operator is not a member.
    expect(parishOf(rows, { kind: 'operator', key: 'Test Operator' }).rows.map((r) => r.norad)).toEqual([102, 104]);
    expect(parishOf(rows, { kind: 'operator', key: 'undefined' }).total).toBe(0);
  });
  it('operator-owners.ts: Intelsat maps to ITSO and back, and nothing else maps', () => {
    // Kills operator-owners.ts:5 (two), :7, :9 (six): every survivor in the file.
    expect(ownerCodeOf('Intelsat')).toBe('ITSO');
    expect(operatorOfOwner('ITSO')).toBe('Intelsat');
    expect(ownerCodeOf('constructor')).toBeNull();
    expect(ownerCodeOf('SES')).toBeNull();
    expect(operatorOfOwner('SES')).toBeNull();
    expect(operatorOfOwner('')).toBeNull();
  });
  it('gpz-table.ts: header, body and tag handling of the status table, and its rejection texts', () => {
    // Kills gpz-table.ts:35-44 (cellText), :53-64 (cells), :75-86 (header and body search), :80-82 (missing header text), :98, :101.
    const table = (head: string, body: string): string => `<table><thead><tr>${head}</tr></thead>\n<tbody>${body}</tbody></table>`;
    const th = '<th>NORAD Catalog Number</th><th>Latest Data</th>';
    const ok = parseGpzTable(table(th, '<tr><td>100</td><td>PAY- <b>x</b>&nbsp;y</td></tr>\n<tr><td>200</td><td>R</td></tr>'));
    expect(ok.rejections).toEqual([]);
    expect(ok.rows.map((r) => [r.norad, r.status, r.line])).toEqual([[100, 'PAY-', 2], [200, 'R', 3]]);
    expect(parseGpzTable('').rejections).toEqual([{ source: 'table-gpz.csv', line: 0, reason: 'no table header found' }]);
    expect(parseGpzTable('<thead><th>a</th>').rejections[0]!.reason).toBe('no table header found');
    expect(parseGpzTable(table('<th>Latest Data</th>', '')).rejections[0]!.reason).toBe('missing required header: NORAD Catalog Number');
    expect(parseGpzTable(table('<th>NORAD Catalog Number</th>', '')).rejections[0]!.reason).toBe('missing required header: Latest Data');
    expect(parseGpzTable(table('<th>x</th>', '')).rejections[0]!.reason).toBe('missing required header: NORAD Catalog Number, Latest Data');
    expect(parseGpzTable(`<thead><tr>${th}</tr></thead>`).rejections[0]!.reason).toBe('no table body found');
    expect(parseGpzTable(`<thead><tr>${th}</tr></thead><tbody><tr><td>1</td></tr>`).rejections[0]!.reason).toBe('no table body found');
    // <thead> at the very start of the text, <tbody> directly after it, a <th> with attributes, and a tag that only starts like th.
    const bare = parseGpzTable(`<thead><tr><th class="a">NORAD Catalog Number</th><thx>no</thx><th\n>Latest Data</th></tr></thead><tbody><tr><td>7</td><td>PAY+</td></tr><tr><td>7</td><td>PAY-</td></tr><tr><td>x</td><td>R</td></tr><tr><td>8</td><td></td></tr><tr><td>9</td></tr></tbody>`);
    expect(bare.rows.map((r) => [r.norad, r.status])).toEqual([[7, 'PAY+']]);
    expect(bare.rejections.map((r) => r.reason).sort()).toEqual([
      'Latest Data is empty',
      'NORAD Catalog Number is missing or not a positive whole number',
      'duplicate NORAD id 7',
      'wrong cell count: 1, header has 2',
    ]);
  });
  it('csv.ts: CRLF, blank lines, header names, duplicate tie-breaks and the order of rejections', () => {
    // Kills csv.ts:28 (blank row test, six), :65 (CRLF, three), :75 (last row), :83 (trimmed header), :96 (message),
    // :122 (tie-break by line, four) and :136 (rejection order, ten).
    expect(parseCsv('a,b\r\n1,2\r\n').map((r) => r.fields)).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseCsv('a\n\n  \nb').map((r) => [r.line, r.fields[0]])).toEqual([[1, 'a'], [3, '  '], [4, 'b']]);
    expect(parseCsv('a,b\n1,2').map((r) => r.raw)).toEqual(['a,b', '1,2']);
    expect(parseCsv('"a\r\nb",c\r\nx,y').map((r) => r.line)).toEqual([1, 3]);
    expect(findColumns([' a ', 'b'], ['a', 'b'])).toEqual({ ok: true, index: { a: 0, b: 1 } });
    expect(missingHeaderRejection('s.csv', 3, ['a', 'b'])).toEqual({ source: 's.csv', line: 3, reason: 'missing required header: a, b' });
    const lost: { source: string; line: number; reason: string }[] = [];
    const cands = [
      { norad: 1, line: 9, raw: 'x' },
      { norad: 1, line: 4, raw: 'x' },
      { norad: 1, line: 6, raw: 'x' },
    ];
    expect(resolveDuplicates(cands, 's', () => false, lost)).toEqual([{ norad: 1, line: 4, raw: 'x' }]);
    expect(lost.map((l) => l.line).sort()).toEqual([6, 9]);
    expect(
      sortRejections([
        { source: 's', line: 2, reason: 'b' },
        { source: 's', line: 1, reason: 'z' },
        { source: 's', line: 2, reason: 'a' },
        { source: 's', line: 2, reason: 'b' },
        { source: 's', line: 1, reason: 'y' },
      ]).map((r) => `${r.line}${r.reason}`),
    ).toEqual(['1y', '1z', '2a', '2b', '2b']);
  });
  it('causes.ts: the cause line is read from the # Cause section only, whole line, and the story group is in NORAD order', () => {
    // Kills causes.ts:16-25 (the section search and the line pattern, ten), :36-38 (the group filter and its sort),
    // :61 (reportedUnquiet counts only unquiet).
    expect(causeOf('# Cause\nCause category: no disposal reported\n')).toBe('no disposal reported');
    expect(causeOf('# Cause\r\nCause category:no disposal reported\r\n')).toBe('no disposal reported');
    expect(causeOf('# Cause\nCause category:   no disposal reported   \n')).toBe('no disposal reported');
    expect(causeOf('# Cause\nxCause category: no disposal reported\n')).toBeNull();
    expect(causeOf('# Cause\nCause category: no disposal reported but more\n')).toBeNull();
    expect(causeOf('Cause category: no disposal reported\n')).toBeNull();
    expect(causeOf('# Cause\n# Next\nCause category: no disposal reported\n')).toBeNull();
    expect(causeOf('# Cause')).toBeNull();
    const story = causeGroup([...real.records].reverse());
    expect(story.map((r) => r.norad)).toEqual(story.map((r) => r.norad).sort((a, b) => a - b));
    expect(story.length).toBeGreaterThan(30);
    expect(story.every((r) => r.verdict.kind === 'verdict' && (r.verdict.verdict === 'unquiet' || r.verdict.verdict === 'shallow grave'))).toBe(true);
    const unquiet = story.find((r) => r.verdict.kind === 'verdict' && r.verdict.verdict === 'unquiet')!;
    const shallow = story.find((r) => r.verdict.kind === 'verdict' && r.verdict.verdict === 'shallow grave')!;
    const counts = causeCounts([unquiet, shallow], new Map([[unquiet.norad, 'disposal reported by operator'], [shallow.norad, 'disposal reported by operator']]));
    expect(counts.reportedUnquiet).toBe(1);
    expect(counts.byCategory['disposal reported by operator']).toBe(2);
    expect(Object.keys(counts.byCategory)).toEqual([...CAUSE_CATEGORIES]);
  });
  it('headline.ts: the disposal rate counts each verdict and each borderline payload once', () => {
    // Kills headline.ts:87 UpdateOperator, :88 UpdateOperator and two ConditionalExpression.
    const rate = disposalRate(real.records, CONFIG);
    const after = real.records.filter((r) => r.verdict.kind === 'verdict' && r.launchYear !== null && r.launchYear > CONFIG.validation.afterLaunchYear);
    expect(rate.n).toBe(after.length);
    expect(Object.values(rate.byVerdict).reduce((a, b) => a + b, 0)).toBe(after.length);
    expect(Object.values(rate.byVerdict).every((n) => n >= 0)).toBe(true);
    expect(rate.borderline).toBe(after.filter((r) => r.verdict.kind === 'verdict' && r.verdict.borderline).length);
    expect(rate.borderline).toBeGreaterThan(0);
    expect(rate.central).toBe(rate.byVerdict.buried);
  });
  it('engine.ts: rejections from SATCAT, GP and the status table are all kept, and a source that is absent adds none', () => {
    // Kills engine.ts:48 and :49 ConditionalExpression, :51 (two LogicalOperator, two OptionalChaining, two ArrayDeclaration), :54 (two OptionalChaining).
    const all = runEngine({ satcatCsv: '', gpzCsv: '', gpzTableHtml: '', snapshotDate: '2026-11-22' });
    expect(all.rejections.map((r) => r.source).sort()).toEqual(['gpz.csv', 'satcat.csv', 'table-gpz.csv']);
    const noGp = runEngine({ satcatCsv: '', gpzTableHtml: '', snapshotDate: '2026-11-22' });
    expect(noGp.rejections.map((r) => r.source).sort()).toEqual(['satcat.csv', 'table-gpz.csv']);
    const noTable = runEngine({ satcatCsv: '', gpzCsv: '', snapshotDate: '2026-11-22' });
    expect(noTable.rejections.map((r) => r.source).sort()).toEqual(['gpz.csv', 'satcat.csv']);
    expect(runEngine({ snapshotDate: '2026-11-22' }).rejections).toEqual([]);
    expect(runEngine({ snapshotDate: '2026-11-22' }).census.snapshotDate).toBe('2026-11-22');
  });
  it('census.ts: the six verdict names, in the order the register shows them', () => {
    // Kills census.ts:5 StringLiteral (six).
    expect([...VERDICT_NAMES]).toEqual(['fallen', 'unquiet', 'shallow grave', 'restless', 'uncertain', 'buried']);
  });
});
