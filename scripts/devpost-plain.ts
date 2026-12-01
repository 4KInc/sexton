// Writes dist-docs/devpost.txt: docs/devpost-draft.md with every <!-- count:KEY --> mark replaced by its plain number, Markdown kept,
// so the owner can paste it into the Devpost form. Run: npm run devpost:plain. dist-docs/ is not committed.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './is-main.ts';
import { MARK, ROOT } from './counts.ts';
export const DRAFT = 'docs/devpost-draft.md';
export const OUT_DIR = 'dist-docs';
export const OUT_FILE = 'devpost.txt';
/** The text with each count mark replaced by the value it holds (test/counts.test.ts keeps those values true). */
export function plainDevpost(text: string): string {
  return text.replace(MARK, (_all, _key: string, _style: string | undefined, value: string) => value);
}
export function main(root: string = ROOT): string {
  const out = join(root, OUT_DIR);
  mkdirSync(out, { recursive: true });
  const file = join(out, OUT_FILE);
  writeFileSync(file, plainDevpost(readFileSync(join(root, DRAFT), 'utf8')));
  return file;
}
if (isMain(import.meta.url)) console.log(`Wrote ${main()}`);
