import { readdirSync, readFileSync } from 'node:fs';
import { configDefaults, defineConfig } from 'vitest/config';
// `npm run mutate` sets SEXTON_MUTATING (R16, design 13). Stryker runs only the engine tests: the test files that import src/engine/
// and no more of the UI than copy.ts and register.ts (see engineTestFiles). Why: a mutant that any test reaches while its file loads is "static"
// and must run every test, and the UI tests reach nearly all of src/engine/ that way. With all 924 tests, the first run did not
// finish in 35 minutes. Stryker's copies of the tests run in parallel and slower, so the 5 s default timeout is too short there.
const mutating = process.env['SEXTON_MUTATING'] === '1';
/**
 * The engine test files: they import src/engine/, and from the UI at most `copy.ts` and `register.ts`, and nothing from e2e/,
 * the MCP SDK or child_process.
 */
export function engineTestFiles(dir = 'test'): string[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.test.ts'))
    .map((f) => `${dir}/${f}`)
    .filter((f) => {
      const text = readFileSync(f, 'utf8');
      if (!/from '\.\.\/src\/engine\//.test(text)) return false;
      if (/from '\.\.\/e2e|@modelcontextprotocol|child_process/.test(text)) return false;
      return [...text.matchAll(/from '\.\.\/src\/ui\/([\w/-]+)(?:\.ts)?'/g)].every((m) => m[1] === 'copy' || m[1] === 'register');
    });
}
export default defineConfig({
  test: {
    include: mutating ? engineTestFiles() : ['test/**/*.test.ts'],
    setupFiles: ['test/setup/properties.ts'],
    ...(mutating ? { testTimeout: 60_000 } : {}),
    exclude: configDefaults.exclude,
  },
});
