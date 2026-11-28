// Mutation testing of src/engine/ (R16, design 13). Not part of `npm test` and not part of the deploy workflow.
//
// Run: npm run mutate
// Steps: (1) one Vitest run that records which tests call `fc.assert` (the property tests); (2) three Stryker runs over the
// same mutants, with all tests, with examples only (`fc.assert` does nothing) and with properties only; (3) the report.
// Reports go to reports/mutation/ (not committed). docs/mutation-report.md is written by scripts/mutation-report.ts.
// Exit codes: 0 done, 1 a step failed.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './is-main.ts';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'reports', 'mutation');
export const RUNS = [
  { name: 'all', env: {} },
  { name: 'examples', env: { SEXTON_NO_PROPERTIES: '1' } },
  { name: 'properties', env: { SEXTON_ONLY_PROPERTIES: '1', SEXTON_PROPERTY_LIST: join(OUT, 'property-tests.txt') } },
] as const;
function run(command: string, args: string[], env: Record<string, string>): boolean {
  const r = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, SEXTON_MUTATING: '1', ...env } });
  return r.status === 0;
}
export function main(): number {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const list = join(OUT, 'property-tests.txt');
  writeFileSync(list, '');
  console.log('Step 1: recording the property tests (the tests that call fc.assert).');
  if (!run('npx', ['vitest', 'run'], { SEXTON_RECORD_PROPERTIES: list })) {
    console.error('The test run that records the property tests failed. Fix the tests first.');
    return 1;
  }
  const base = JSON.parse(readFileSync(join(ROOT, 'stryker.config.json'), 'utf8')) as Record<string, unknown>;
  for (const r of RUNS) {
    console.log(`Step 2: Stryker, ${r.name} run.`);
    const config = join(OUT, `stryker.${r.name}.json`);
    writeFileSync(config, JSON.stringify({ ...base, $schema: undefined, jsonReporter: { fileName: `reports/mutation/${r.name}.json` } }, null, 2));
    if (!run('npx', ['stryker', 'run', config], r.env)) {
      console.error(`Stryker failed on the ${r.name} run.`);
      return 1;
    }
  }
  console.log('Step 3: the report.');
  return run('node', ['scripts/mutation-report.ts'], {}) ? 0 : 1;
}
if (isMain(import.meta.url)) process.exit(main());
