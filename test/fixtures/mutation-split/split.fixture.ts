// Run by test/mutation-split.test.ts, not by `npm test`. One property that is always false and one example that is always true.
import { expect, it } from 'vitest';
import * as fc from 'fast-check';
it('a property that is always false', () => {
  fc.assert(fc.property(fc.integer(), () => false));
});
it('an example that is always true', () => {
  expect(1).toBe(1);
});
