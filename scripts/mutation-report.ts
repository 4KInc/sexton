// Writes docs/mutation-report.md from Stryker's JSON reports in reports/mutation/ (R16.4), so no number is typed by hand.
//
// Run: node scripts/mutation-report.ts              (written by `npm run mutate`)
//      node scripts/mutation-report.ts --baseline   (also saves the scores as docs/mutation-baseline.json, the "before" column)
// Reads: reports/mutation/{all,examples,properties}.json, docs/mutation-baseline.json (optional), docs/mutation-triage.json (optional).
// The triage file is written by a person: one entry per survivor, keyed "file:line:mutator:replacement".
// Exit codes: 0 written, 1 a report is missing.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './is-main.ts';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export type RunName = 'all' | 'examples' | 'properties';
export const RUN_NAMES: readonly RunName[] = ['all', 'examples', 'properties'];
interface Mutant {
  id: string;
  mutatorName: string;
  replacement?: string;
  status: string;
  statusReason?: string;
  location: { start: { line: number; column: number } };
  killedBy?: string[];
}
export interface StrykerReport {
  files: Record<string, { mutants: Mutant[] }>;
  testFiles?: Record<string, { tests: { id: string; name: string }[] }>;
}
export interface Triage {
  kind: 'gap' | 'equivalent' | 'open';
  note: string;
  /** For a gap that got a test: the test's file and name. */
  test?: string;
}
export interface Baseline {
  commit: string;
  scores: Record<string, Record<RunName, number | null>>;
  total: Record<RunName, number | null>;
  /** The survivors of the all run, as `mutantKey`s, with the number of mutants per file. */
  survivors: string[];
}
const DETECTED = new Set(['Killed', 'Timeout']);
const UNDETECTED = new Set(['Survived', 'NoCoverage']);
/** Stryker's score: detected over detected plus undetected. Compile and runtime errors and ignored mutants are left out. Null with no valid mutant. */
export function score(mutants: readonly { status: string }[]): number | null {
  const d = mutants.filter((m) => DETECTED.has(m.status)).length;
  const u = mutants.filter((m) => UNDETECTED.has(m.status)).length;
  return d + u === 0 ? null : (100 * d) / (d + u);
}
/** A triage entry for a survivor: the exact key first, then "file:line:mutator", then "file:line". */
export function triageOf(triage: Record<string, Triage>, file: string, m: Mutant): Triage | undefined {
  const line = `${file}:${m.location.start.line}`;
  return triage[mutantKey(file, m)] ?? triage[`${line}:${m.mutatorName}`] ?? triage[line];
}
export const mutantKey = (file: string, m: Mutant): string => `${file}:${m.location.start.line}:${m.mutatorName}:${m.replacement ?? ''}`;
const pct = (n: number | null): string => (n === null ? 'n/a' : `${n.toFixed(2)}%`);
const cell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const code = (s: string): string => `\`${cell(s).replace(/`/g, "'")}\``;
let reportsDir = join(ROOT, 'reports', 'mutation');
function load(name: RunName): StrykerReport | null {
  const p = join(reportsDir, `${name}.json`);
  return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as StrykerReport) : null;
}
/** The scores of every file in every run. */
export function scoresOf(reports: Record<RunName, StrykerReport>): Record<string, Record<RunName, number | null>> {
  const out: Record<string, Record<RunName, number | null>> = {};
  for (const file of Object.keys(reports.all.files).sort()) {
    out[file] = Object.fromEntries(RUN_NAMES.map((r) => [r, score(reports[r].files[file]?.mutants ?? [])])) as Record<RunName, number | null>;
  }
  return out;
}
const sum = (reports: Record<RunName, StrykerReport>, r: RunName): number | null => score(Object.values(reports[r].files).flatMap((f) => f.mutants));
/** A mutant's identity across runs of the same source: its file and the id Stryker gave it. */
const idKey = (file: string, m: Mutant): string => `${file}#${m.id}`;
/** The keys of the survivors of one report. */
export function survivorKeys(report: StrykerReport): string[] {
  return Object.entries(report.files).flatMap(([f, v]) => v.mutants.filter((m) => UNDETECTED.has(m.status)).map((m) => idKey(f, m)));
}
/** The baseline's survivors that the all run now kills, with the name of each test that killed them (`file > test`), counted by test. */
export function killedSince(baseline: Baseline, report: StrykerReport): { killed: number; byTest: [string, number][] } {
  const before = new Set(baseline.survivors);
  const counts = new Map<string, number>();
  let killed = 0;
  for (const [f, v] of Object.entries(report.files)) {
    const names = new Map<string, string>();
    for (const [tf, t] of Object.entries(report.testFiles ?? {})) for (const test of t.tests) names.set(test.id, `${tf.split('/').pop()} > ${test.name}`);
    for (const m of v.mutants) {
      if (!DETECTED.has(m.status) || !before.has(idKey(f, m))) continue;
      killed++;
      for (const id of m.killedBy ?? []) counts.set(names.get(id) ?? id, (counts.get(names.get(id) ?? id) ?? 0) + 1);
    }
  }
  return { killed, byTest: [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)) };
}
/** The report text. Pure: everything comes in as arguments. */
export function reportText(reports: Record<RunName, StrykerReport>, baseline: Baseline | null, triage: Record<string, Triage>, commit: string, today: string): string {
  const files = Object.keys(reports.all.files).sort();
  const now = scoresOf(reports);
  const status = (r: RunName, file: string): Map<string, string> => new Map((reports[r].files[file]?.mutants ?? []).map((m) => [m.id, m.status]));
  const lines: string[] = [];
  lines.push('# Mutation report', '');
  lines.push(`Written by \`scripts/mutation-report.ts\` from Stryker's JSON reports on ${today}, with the working tree at commit ${commit}. Do not edit by hand: the survivor notes come from \`docs/mutation-triage.json\`.`, '');
  lines.push('A mutation score says how many small changes to `src/engine/` these tests notice. It is about these tests on this code. It does not say the code is right. A mutant in dead code survives and needs a person to read it. Stryker 10.1.1 with the Vitest runner, Vitest 5.1.1, TypeScript 7.0.2, Node 24.', '');
  lines.push('## Three runs', '');
  lines.push('The three runs see the same mutants. **All**: every test. **Examples**: `fc.assert` does nothing (`test/setup/properties.ts`), so the property tests kill nothing. **Properties**: only the tests that call `fc.assert` run. A test that holds both example checks and a property counts as a property test in the properties run.', '');
  lines.push('## Score per file', '');
  lines.push('Score = killed or timed out, over killed, timed out, survived and not covered. Compile errors, runtime errors and ignored mutants are left out.', '');
  const hasBase = baseline !== null;
  const head = ['File', 'Mutants', ...(hasBase ? ['Score, all (before)'] : []), 'Score, all', 'Examples only', 'Properties only'];
  lines.push(`| ${head.join(' | ')} |`, `| --- | ${head.slice(1).map(() => '---:').join(' | ')} |`);
  for (const f of files) {
    const mutants = reports.all.files[f]!.mutants;
    if (mutants.length === 0) continue;
    const cells = [code(f), String(mutants.length), ...(baseline === null ? [] : [pct(baseline.scores[f]?.all ?? null)]), pct(now[f]!.all), pct(now[f]!.examples), pct(now[f]!.properties)];
    lines.push(`| ${cells.join(' | ')} |`);
  }
  const total = Object.values(reports.all.files).reduce((n, f) => n + f.mutants.length, 0);
  const totals = ['**All of `src/engine/`**', String(total), ...(baseline === null ? [] : [pct(baseline.total.all)]), pct(sum(reports, 'all')), pct(sum(reports, 'examples')), pct(sum(reports, 'properties'))];
  lines.push(`| ${totals.join(' | ')} |`);
  if (hasBase) lines.push('', `"Before" is the run at commit ${baseline.commit}, before the tests added for the survivors below. Its total counts every mutant once.`);
  lines.push('');
  // Kill sets: examples against properties, over the mutants the "all" run killed.
  let both = 0;
  let onlyExamples = 0;
  let onlyProperties = 0;
  let neither = 0;
  let onlyAll = 0;
  for (const f of files) {
    const [a, e, p] = [status('all', f), status('examples', f), status('properties', f)];
    for (const [id, s] of a) {
      if (!DETECTED.has(s) && !UNDETECTED.has(s)) continue;
      const inE = DETECTED.has(e.get(id) ?? '');
      const inP = DETECTED.has(p.get(id) ?? '');
      if (!DETECTED.has(s)) neither++;
      else if (inE && inP) both++;
      else if (inE) onlyExamples++;
      else if (inP) onlyProperties++;
      else onlyAll++;
    }
  }
  lines.push('## Who kills what', '', 'Over the mutants the all run counts (killed, timed out, survived or not covered):', '');
  lines.push('| Killed by | Mutants |', '| --- | ---: |', `| both the examples and the properties | ${both} |`, `| the examples only | ${onlyExamples} |`, `| **the properties only** | ${onlyProperties} |`, `| only a test that is in neither run alone | ${onlyAll} |`, `| no test (survivors) | ${neither} |`, '');
  lines.push('"Killed only by the properties" is the set the properties run kills and the examples run does not. A test that is in neither run alone is one that needs both an example check and a property in the same test.', '');
  // Survivors.
  const survivors: { file: string; m: Mutant }[] = [];
  for (const f of files) for (const m of reports.all.files[f]!.mutants) if (UNDETECTED.has(m.status)) survivors.push({ file: f, m });
  lines.push('## Survivors and triage', '');
  const tally = { gap: 0, equivalent: 0, open: 0, none: 0 };
  for (const s of survivors) {
    const t = triageOf(triage, s.file, s.m);
    if (t === undefined) tally.none++;
    else tally[t.kind]++;
  }
  const newTests = baseline === null ? 0 : killedSince(baseline, reports.all).byTest.filter(([name]) => name.startsWith('mutation-gaps.test.ts')).length;
  lines.push(`${survivors.length} survivors in the all run: ${tally.equivalent} equivalent mutants, ${tally.open} open (each note says whether it is a real gap), ${tally.gap} gaps closed by a test, ${tally.none} not triaged. Tests in test/mutation-gaps.test.ts that killed a baseline survivor: ${newTests}.`, '');
  lines.push('A real gap gets a test that kills it, or is listed as open. An equivalent mutant changes the code without changing what it does; the note says why. Adding tests stopped after 10, so the real gaps still listed are open. The tests that killed baseline survivors are in the next section.', '');
  if (survivors.length > 0) {
    lines.push('| File and line | Mutator | Replacement | Status | Triage | Note |', '| --- | --- | --- | --- | --- | --- |');
    for (const s of survivors) {
      const t = triageOf(triage, s.file, s.m);
      lines.push(`| ${code(`${s.file}:${s.m.location.start.line}`)} | ${cell(s.m.mutatorName)} | ${code(s.m.replacement ?? '')} | ${s.m.status === 'NoCoverage' ? 'not covered' : 'survived'} | ${t === undefined ? 'not triaged' : t.kind === 'gap' ? 'real gap' : t.kind === 'equivalent' ? 'equivalent' : 'open'} | ${t === undefined ? '' : cell(t.note)} |`);
    }
    lines.push('');
  }
  const errors = Object.values(reports.all.files).flatMap((f) => f.mutants).filter((m) => !DETECTED.has(m.status) && !UNDETECTED.has(m.status));
  if (baseline !== null) {
    const k = killedSince(baseline, reports.all);
    lines.push('## Survivors killed since the baseline', '', `${baseline.survivors.length} mutants survived in the baseline run (commit ${baseline.commit}). ${k.killed} of them are killed now. Tests that killed them, with how many of those mutants each one killed (a mutant can be killed by more than one test):`, '');
    lines.push('| Test | Baseline survivors killed |', '| --- | ---: |');
    for (const [name, n] of k.byTest.slice(0, 25)) lines.push(`| ${cell(name)} | ${n} |`);
    lines.push('');
  }
  lines.push('## Not counted', '', `${errors.length} mutants in the all run were not counted (compile errors, runtime errors or ignored).`, '');
  return lines.join('\n');
}
export function main(argv: readonly string[] = process.argv.slice(2)): number {
  const di0 = argv.indexOf('--dir');
  if (di0 >= 0 && argv[di0 + 1] !== undefined) reportsDir = join(ROOT, argv[di0 + 1]!);
  const loaded = RUN_NAMES.map((n) => [n, load(n)] as const);
  const missing = loaded.filter(([, r]) => r === null).map(([n]) => n);
  if (missing.length > 0) {
    console.error(`Missing Stryker reports in reports/mutation/: ${missing.join(', ')}. Run: npm run mutate`);
    return 1;
  }
  const reports = Object.fromEntries(loaded.map(([n, r]) => [n, r!])) as Record<RunName, StrykerReport>;
  const di = argv.indexOf('--dir');
  if (di >= 0 && argv[di + 1] !== undefined) reportsDir = join(ROOT, argv[di + 1]!);
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  if (argv.includes('--baseline')) {
    writeFileSync(join(ROOT, 'docs', 'mutation-baseline.json'), `${JSON.stringify({ commit, scores: scoresOf(reports), total: Object.fromEntries(RUN_NAMES.map((r) => [r, sum(reports, r)])), survivors: survivorKeys(reports.all) } as Baseline, null, 2)}\n`);
  }
  const bp = join(ROOT, 'docs', 'mutation-baseline.json');
  const baseline = existsSync(bp) ? (JSON.parse(readFileSync(bp, 'utf8')) as Baseline) : null;
  const tp = join(ROOT, 'docs', 'mutation-triage.json');
  const triage = existsSync(tp) ? (JSON.parse(readFileSync(tp, 'utf8')) as Record<string, Triage>) : {};
  writeFileSync(join(ROOT, 'docs', 'mutation-report.md'), `${reportText(reports, baseline, triage, commit, new Date().toISOString().slice(0, 10))}\n`);
  console.log('Wrote docs/mutation-report.md');
  return 0;
}
if (isMain(import.meta.url)) process.exit(main());
