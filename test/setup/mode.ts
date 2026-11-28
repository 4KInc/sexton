// Which of the three mutation-testing runs this is (R16.6, design 13). Set by `scripts/mutate.ts` through environment variables.
// Normal test runs have none of them set.
/** `fc.assert` does nothing: only the example tests can kill a mutant. */
export const PROPERTIES_OFF = process.env['SEXTON_NO_PROPERTIES'] === '1';
/** Only the tests that call `fc.assert` run: the others are skipped. */
export const PROPERTIES_ONLY = process.env['SEXTON_ONLY_PROPERTIES'] === '1';
/** `fc.assert` records the test that called it, one line per call, in the file named here. */
export const RECORD_FILE = process.env['SEXTON_RECORD_PROPERTIES'] ?? '';
