// The counts the docs state (tests, test files, property tests, MCP tools, hooks, steering files, spec tasks), measured from the repository.
// Docs hold each count as <!-- count:KEY -->VALUE<!-- /count -->. KEY may end in :word ("five") or :Word ("Five") for a count written as a word.
// scripts/stamp-counts.ts writes the values. test/counts.test.ts fails when a stated value differs from the measured one.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Files that carry stamped counts, relative to the root. */
export const STAMPED_FILES = ['README.md', 'docs/kiro-usage.md', 'docs/devpost-draft.md', 'docs/video-shot-list.md'];
/** The stamped files present under root. The Devpost draft and the video shot list are kept local (not in git), so a fresh clone has only the first two. */
export function stampedFiles(root: string = ROOT): string[] {
  return STAMPED_FILES.filter((file) => existsSync(join(root, file)));
}
export type CountKey = 'tests' | 'files' | 'props' | 'propFiles' | 'tools' | 'hooks' | 'hookFiles' | 'steering' | 'specFiles' | 'tasks' | 'tasksDone';
export type Counts = Record<CountKey, number>;
export type StaticCounts = Omit<Counts, 'tests'>;
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** The count as written: digits, or a word for :word and :Word. */
export function format(value: number, style: string | undefined): string {
  if (style === undefined) return String(value);
  const w = WORDS[value];
  if (w === undefined) return String(value);
  return style === 'Word' ? w[0]!.toUpperCase() + w.slice(1) : w;
}
const testFiles = (root: string): string[] => readdirSync(join(root, 'test')).filter((f) => f.endsWith('.test.ts')).sort();
/** Everything except the test total, read from files. No test run. */
export function staticCounts(root: string = ROOT): StaticCounts {
  const files = testFiles(root);
  let props = 0;
  let propFiles = 0;
  for (const f of files) {
    const n = (readFileSync(join(root, 'test', f), 'utf8').match(/\bfc\.assert\(/g) ?? []).length;
    props += n;
    if (n > 0) propFiles += 1;
  }
  const server = readFileSync(join(root, 'scripts/mcp/server.ts'), 'utf8');
  const tools = (server.match(/server\.registerTool\(/g) ?? []).length;
  const hookDir = join(root, '.kiro/hooks');
  const hookJson = readdirSync(hookDir).filter((f) => f.endsWith('.json'));
  const hooks = hookJson.reduce((n, f) => n + (JSON.parse(readFileSync(join(hookDir, f), 'utf8')) as { hooks: unknown[] }).hooks.length, 0);
  const steering = readdirSync(join(root, '.kiro/steering')).filter((f) => f.endsWith('.md')).length;
  const specDir = join(root, '.kiro/specs/sexton-core');
  const taskLines = readFileSync(join(specDir, 'tasks.md'), 'utf8').split('\n').filter((l) => /^- \[[ x]\] \d+[a-z]?\./.test(l));
  return {
    files: files.length,
    props,
    propFiles,
    tools,
    hooks,
    hookFiles: hookJson.length,
    steering,
    specFiles: readdirSync(specDir).filter((f) => f.endsWith('.md')).length,
    tasks: taskLines.length,
    tasksDone: taskLines.filter((l) => l.startsWith('- [x]')).length,
  };
}
/** Runs the whole suite in a child Vitest and reads its totals. SEXTON_COUNTING=1 tells test/counts.test.ts to skip itself. */
export function measureTests(root: string = ROOT): { tests: number; files: number } {
  const dir = mkdtempSync(join(tmpdir(), 'sexton-count-'));
  const out = join(dir, 'report.json');
  try {
    const run = spawnSync('npx', ['vitest', 'run', '--reporter=json', `--outputFile=${out}`], {
      cwd: root,
      env: { ...process.env, SEXTON_COUNTING: '1' },
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    const report = JSON.parse(readFileSync(out, 'utf8')) as { numTotalTests: number; testResults: unknown[] };
    if (run.error !== undefined) throw run.error;
    return { tests: report.numTotalTests, files: report.testResults.length };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
export const MARK = /<!-- count:(\w+)(?::(word|Word))? -->([^<]*)<!-- \/count -->/g;
export interface Stated {
  file: string;
  key: string;
  style: string | undefined;
  text: string;
}
/** Every marked count in the stamped files. */
export function statedCounts(root: string = ROOT): Stated[] {
  const found: Stated[] = [];
  for (const file of stampedFiles(root)) {
    for (const m of readFileSync(join(root, file), 'utf8').matchAll(MARK)) found.push({ file, key: m[1]!, style: m[2], text: m[3]! });
  }
  return found;
}
/** The text with every marked count set to its measured value. */
export function stamp(text: string, counts: Counts): string {
  return text.replace(MARK, (_all, key: string, style: string | undefined) => {
    const value = counts[key as CountKey];
    if (value === undefined) throw new Error(`unknown count key "${key}"`);
    return `<!-- count:${key}${style === undefined ? '' : `:${style}`} -->${format(value, style)}<!-- /count -->`;
  });
}

export const PROPS_FILE = 'docs/kiro-usage.md';
const PROPS_START = '<!-- props:start -->';
const PROPS_END = '<!-- props:end -->';
const TITLE = /^\s*(?:it|test)(?:\.\w+(?:\([^)]*\))?)?\(\s*(['"`])(.*?)\1/;
/** For each test file with fc.assert calls: the calls grouped by the title of the test that holds them. */
export function propertyCalls(root: string = ROOT): { file: string; total: number; byTitle: [string, number][] }[] {
  const out: { file: string; total: number; byTitle: [string, number][] }[] = [];
  for (const f of testFiles(root)) {
    const titles = new Map<string, number>();
    let title = '(no test title found)';
    let total = 0;
    for (const line of readFileSync(join(root, 'test', f), 'utf8').split('\n')) {
      const t = TITLE.exec(line);
      if (t !== null) title = t[2]!;
      if (/\bfc\.assert\(/.test(line)) {
        titles.set(title, (titles.get(title) ?? 0) + 1);
        total += 1;
      }
    }
    if (total > 0) out.push({ file: `test/${f}`, total, byTitle: [...titles] });
  }
  return out;
}
/** The generated table of every property test, by file, from the test code itself. */
export function propertyTable(root: string = ROOT): string {
  const rows = propertyCalls(root).map((r) => {
    const names = r.byTitle.map(([t, n]) => `${t.replace(/\|/g, '\\|')}${n > 1 ? ` (${n} calls)` : ''}`).join('; ');
    return `| \`${r.file}\` (${r.total}) | ${names} |`;
  });
  return ['| Test file (calls) | Test names that hold the calls |', '| --- | --- |', ...rows].join('\n');
}
/** The text with the block between the props markers replaced by the generated table. */
export function stampProps(text: string, table: string): string {
  const a = text.indexOf(PROPS_START);
  const b = text.indexOf(PROPS_END);
  if (a < 0 || b < a) throw new Error(`${PROPS_FILE} lacks the ${PROPS_START} and ${PROPS_END} markers`);
  return `${text.slice(0, a + PROPS_START.length)}\n${table}\n${text.slice(b)}`;
}
