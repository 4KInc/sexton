// R16.6: the rule that splits the tests for mutation testing, and a check on it.
// The rule: a property test is a test that calls `fc.assert`. Nothing else may reach fast-check's runners.
// With SEXTON_NO_PROPERTIES=1, `fc.assert` does nothing, so only the examples can kill a mutant.
// With SEXTON_ONLY_PROPERTIES=1, only the tests that call `fc.assert` run.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const testFiles = readdirSync(join(ROOT, 'test'), { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.test.ts') && f !== 'mutation-split.test.ts')
  .map((f) => join('test', f));
const count = (text: string, re: RegExp): number => (text.match(re) ?? []).length;
describe('the rule that splits property tests from examples', () => {
  it('every fc.property sits inside an fc.assert, and no test reaches fast-check by another runner', () => {
    let properties = 0;
    let asserts = 0;
    for (const f of testFiles) {
      const text = readFileSync(join(ROOT, f), 'utf8');
      properties += count(text, /\bfc\.property\(/g);
      asserts += count(text, /\bfc\.assert\(/g);
      expect(text, `${f} runs a property without fc.assert`).not.toMatch(/\bfc\.(sample|check|statistics|asyncProperty|asyncModelRun|assertParamsInstance)\(|\.generate\(|\bit\.prop\b|\btest\.prop\b|from '@fast-check\/vitest'/);
    }
    expect(properties).toBeGreaterThan(0);
    expect(asserts, 'one fc.assert for each fc.property').toBe(properties);
  });
  it('the setup file is listed in vitest.config.ts', () => {
    expect(readFileSync(join(ROOT, 'vitest.config.ts'), 'utf8')).toContain("'test/setup/properties.ts'");
  });
  it('under the switch the property passes and the example runs; in the properties run only the property runs', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sexton-split-'));
    const list = join(dir, 'list.txt');
    writeFileSync(list, '');
    const vitest = (env: Record<string, string>): { status: number | null; out: string } => {
      const r = spawnSync('npx', ['vitest', 'run', '--config', 'test/fixtures/mutation-split/vitest.config.ts'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, SEXTON_NO_PROPERTIES: '', SEXTON_ONLY_PROPERTIES: '', SEXTON_RECORD_PROPERTIES: '', ...env } });
      return { status: r.status, out: `${r.stdout}${r.stderr}` };
    };
    const normal = vitest({});
    expect(normal.status, 'an always-false property fails with no switch').not.toBe(0);
    const off = vitest({ SEXTON_NO_PROPERTIES: '1' });
    expect(off.status, off.out).toBe(0);
    expect(off.out).toContain('2 passed');
    const recorded = vitest({ SEXTON_NO_PROPERTIES: '1', SEXTON_RECORD_PROPERTIES: list });
    expect(recorded.status, recorded.out).toBe(0);
    expect(readFileSync(list, 'utf8').trim().split('\n').map((l) => l.split('\u0000')[1])).toEqual(['a property that is always false']);
    expect(readFileSync(list, 'utf8')).toContain(relative(ROOT, join(ROOT, 'test/fixtures/mutation-split/split.fixture.ts')));
    // Properties only: the property runs (and fails, as it is always false), the example is skipped.
    const only = vitest({ SEXTON_ONLY_PROPERTIES: '1', SEXTON_PROPERTY_LIST: list });
    expect(only.out).toMatch(/1 skipped/);
    expect(only.status).not.toBe(0);
  }, 60_000);
});
