// Mutation testing (R16.6, design 13). Three runs see the same mutants and different tests:
// - examples only (SEXTON_NO_PROPERTIES=1): `fc.assert` does nothing, so each property test passes without checking and kills no mutant.
// - properties only (SEXTON_ONLY_PROPERTIES=1 and SEXTON_PROPERTY_LIST=<file>): a test that is not on the list of tests that call
//   `fc.assert` is skipped.
// - all: no variable set.
// SEXTON_RECORD_PROPERTIES=<file> makes `fc.assert` append the name of the test that called it to the file; that file is the list.
// `test/mutation-split.test.ts` checks the rule: every property test reaches fast-check through `fc.assert`, and nothing else does.
import { appendFileSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { beforeEach, expect, vi } from 'vitest';
import { PROPERTIES_OFF, PROPERTIES_ONLY, RECORD_FILE } from './mode.ts';
/** A test's identity: its file and its full name, as `describe > it`. */
/** The file is relative to the working directory, because Stryker runs the tests in a copy of the project. */
export const testKey = (file: string, names: readonly string[]): string => `${relative(process.cwd(), file)}\u0000${names.join(' > ')}`;
vi.mock('fast-check', async (importOriginal) => {
  const actual = await importOriginal<typeof import('fast-check')>();
  if (!PROPERTIES_OFF && RECORD_FILE === '') return actual;
  return {
    ...actual,
    assert: (...args: Parameters<typeof actual.assert>) => {
      if (RECORD_FILE !== '') {
        const s = expect.getState();
        appendFileSync(RECORD_FILE, `${testKey(s.testPath ?? '', (s.currentTestName ?? '').split(' > '))}\n`);
      }
      if (!PROPERTIES_OFF) actual.assert(...args);
    },
  };
});
if (PROPERTIES_ONLY) {
  const listFile = process.env['SEXTON_PROPERTY_LIST'] ?? '';
  const list = new Set(readFileSync(listFile, 'utf8').split('\n').filter((l) => l !== ''));
  beforeEach((ctx) => {
    const names: string[] = [];
    for (let s = ctx.task.suite; s !== undefined && s.name !== ''; s = s.suite) names.unshift(s.name);
    if (!list.has(testKey(ctx.task.file.filepath, [...names, ctx.task.name]))) ctx.skip();
  });
}
