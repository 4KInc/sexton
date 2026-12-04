// Measures the counts the docs state and writes them into the <!-- count:KEY --> marks.
// Run: node scripts/stamp-counts.ts   (or: npm run stamp-counts). It runs the whole suite once in a child Vitest to count tests.
// It changes only the text between each <!-- count:KEY --> and <!-- /count -->, and the property table between the props markers in docs/kiro-usage.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './is-main.ts';
import { PROPS_FILE, ROOT, measureTests, propertyTable, stamp, stampProps, stampedFiles, staticCounts } from './counts.ts';
import type { Counts } from './counts.ts';
export function main(root: string = ROOT): number {
  const measured = measureTests(root);
  const counts: Counts = { ...staticCounts(root), tests: measured.tests };
  if (measured.files !== counts.files) {
    console.error(`stamp-counts: Vitest ran ${measured.files} test files but test/ holds ${counts.files}. Nothing was changed.`);
    return 1;
  }
  for (const file of stampedFiles(root)) {
    const path = join(root, file);
    const before = readFileSync(path, 'utf8');
    let after = stamp(before, counts);
    if (file === PROPS_FILE) after = stampProps(after, propertyTable(root));
    if (after !== before) {
      writeFileSync(path, after);
      console.log(`Stamped ${file}.`);
    }
  }
  console.log(`Counts: ${JSON.stringify(counts)}`);
  return 0;
}
if (isMain(import.meta.url)) process.exitCode = main();
