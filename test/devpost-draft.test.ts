// The Devpost draft and the blog outline (round 3, task 6): short, sourced, and with numbers that match the register.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MARK, staticCounts } from '../scripts/counts.ts';
import { OUT_DIR, OUT_FILE, main as writePlain, plainDevpost } from '../scripts/devpost-plain.ts';
import { findHits } from '../scripts/check-language.ts';
import { postRuleSummary } from '../src/engine/headline.ts';
import type { Register } from '../src/engine/types.ts';
import { formatCount } from '../src/ui/format.ts';
import { PAGE_HEADINGS, SITE, TOUR } from '../src/ui/copy.ts';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const register = JSON.parse(read('data/register.json')) as Register;
// The draft and the outline are kept local (not in git). In a clone without them these tests are skipped, not removed, so the test count stays the same.
const local = (p: string): string => (existsSync(join(ROOT, p)) ? read(p) : '');
const draft = local('docs/devpost-draft.md');
const outline = local('docs/blog-outline.md');
const noDraft = draft === '';
const noOutline = outline === '';
const methodology = read('docs/methodology.md');
describe.skipIf(noDraft)('docs/devpost-draft.md', () => {
  it('is under 700 words and names the category', () => {
    expect(draft.split(/\s+/).filter(Boolean).length).toBeLessThan(700);
    expect(draft).toContain('Costume Contest');
  });
  it('states the headline numbers the register gives', () => {
    const s = postRuleSummary(register.records);
    expect(draft).toContain(`${s.inOrNearZone} of ${s.postRule}`);
    expect(draft).toContain(`the ${s.inOrNearZone} launched since the 2002 FCC rule`);
    expect(draft).toContain('27 of 45');
    expect(methodology).toContain('27 of 45 retired payloads launched after 2007 are buried (60.0%)');
    expect(draft).toContain('53.3% to 64.4%');
    expect(draft).toContain('CelesTrak snapshot, 22 Nov 2026');
    expect(register.snapshot.set).toBe('2026-11-22');
  });
  it('quotes FCC DA 23-888 paragraph 1 exactly as the methodology does', () => {
    const quote = /"(DISH disposed of the EchoStar-7[^"]*)"/.exec(draft)?.[1] ?? '';
    expect(quote.length).toBeGreaterThan(100);
    expect(methodology).toContain(quote);
    expect(draft).toContain('DA 23-888, ¶1');
  });
  it('carries the limits, the spot-check wording and the three links', () => {
    for (const part of ['only sees objects still near GEO', 'no retirement dates', 'voluntary', 'spot check, not a calibration', 'https://4kinc.github.io/sexton/', 'https://github.com/4KInc/sexton', 'https://4kinc.github.io/sexton/method']) expect(draft, part).toContain(part);
  });
  it('names no judging word and gives no retirement date', () => {
    expect(findHits(draft, 'devpost-draft')).toEqual([]);
    expect(findHits(outline, 'blog-outline')).toEqual([]);
  });
});
describe.skipIf(noDraft)('the draft follows the Devpost form', () => {
  it('has the form headings in order', () => {
    const headings = [...draft.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    expect(headings.slice(0, 7)).toEqual(['Inspiration', 'What it does', 'How we built it (with Kiro)', 'Challenges we ran into', 'Accomplishments', 'What we learned', "What's next"]);
  });
  it('leaves What\'s next to the owner and promises nothing', () => {
    const next = /## What's next\n([\s\S]*?)\n## /.exec(draft)?.[1] ?? '';
    expect(next).toContain('TODO(owner)');
    expect(next).not.toMatch(/\b(will|we plan|soon|coming|going to|roadmap)\b/i);
  });
  it('draws its challenges from the journal: hook output, the ESA range, the bundle budget', () => {
    const c = /## Challenges we ran into\n([\s\S]*?)\n## /.exec(draft)?.[1] ?? '';
    expect(c).toMatch(/output is not returned to the agent/);
    expect(c).toContain('70% to 95% in 2025, 70% to 90% in 2026');
    expect(c).toMatch(/budget/);
    expect(methodology).toContain('70% to 90%');
  });
  it('cites the FCC news release with its exact words, and the release is a row in the methodology Sources table', () => {
    expect(draft).toContain('"This marks a first in space debris enforcement by the Commission"');
    expect(draft).toContain('https://docs.fcc.gov/public/attachments/DOC-397412A1.txt');
    expect(methodology).toMatch(/\| FCC news release, 2 October 2023[^\n]*DOC-397412A1\.txt[^\n]*Opened 2026-12-01/);
  });
  it('quotes the in-character messages as src/ui/copy.ts has them', () => {
    expect(PAGE_HEADINGS.notfound).toBe('An empty plot');
    expect(draft).toContain(`The 404 reads "${PAGE_HEADINGS.notfound}"`);
    const rise = SITE.loadError.split('.')[0]!;
    expect(rise).toBe('The register would not rise');
    expect(draft).toContain(`"${rise}."`);
    expect(TOUR.steps.zone(200)).toContain('Mind the road.');
    expect(TOUR.steps.story(36, 131)).toContain('These I keep lit.');
    expect(draft).toContain('"Mind the road." and "These I keep lit."');
  });
});
describe.skipIf(noDraft)('the draft after the final review', () => {
  const section = (name: string): string => new RegExp(`## ${name}\\n([\\s\\S]*?)(?=\\n## |$)`).exec(draft)?.[1] ?? '';
  it('puts the TODO for the author\'s own words at the top of Inspiration, above the facts', () => {
    const inspiration = section('Inspiration');
    expect(inspiration.startsWith('TODO(owner): two or three sentences in your own words on why you built it')).toBe(true);
    expect(inspiration.indexOf('TODO(owner)')).toBeLessThan(inspiration.indexOf('GEO is'));
  });
  it('leads Accomplishments with what was built, with counts from the register and the stamped marks', () => {
    const a = section('Accomplishments');
    const c = register.census;
    expect(a.split('\n').find((l) => l.startsWith('- '))).toContain(`${formatCount(c.population.total)} objects near GEO`);
    expect(a).toContain(`${formatCount(c.retired.total)} retired payloads`);
    expect(a).toMatch(/<!-- count:tests -->\d+<!-- \/count --> tests in <!-- count:files -->\d+<!-- \/count --> files/);
    expect(a).toContain('docs/mutation-report.md');
    expect(read('docs/mutation-report.md')).toContain('src/engine/');
    expect(a).toContain('opened sources only');
    expect(a).toMatch(/MCP server and a Kiro power/);
    expect(a).not.toMatch(/27 of 45|ESA/);
  });
  it('holds the validation in Challenges with the Issue 10 range and why the populations differ', () => {
    const ch = section('Challenges we ran into');
    expect(ch).toContain('27 of 45');
    expect(ch).toContain('53.3% to 64.4%');
    expect(ch).toContain("ESA's range is 70% to 90%");
    expect(ch).toContain('Sexton counts payloads launched after 2007 that are still visible near GEO; ESA counts payloads that reached end of life in the decade');
    expect(ch).toContain('A spot check, not a calibration');
    expect(draft).not.toMatch(/below ESA's 70% to 95%/);
  });
  it('leaves the Roberts sentence out of the draft only', () => {
    expect(draft).not.toMatch(/Roberts/);
    expect(read('README.md')).toContain('Roberts');
    expect(methodology).toContain('Roberts');
  });
});
describe.skipIf(noDraft)('npm run devpost:plain', () => {
  it('resolves every count mark to its plain number and keeps the Markdown', () => {
    const plain = plainDevpost(draft);
    expect(plain).not.toMatch(/<!--|-->/);
    expect(plain).toContain('## What it does');
    expect(plain).toContain('[report](https://github.com/4KInc/sexton/blob/main/docs/mutation-report.md)');
    const m = staticCounts();
    expect(plain).toContain(`A spec of ${m.tasks} tasks, five steering files and four hooks;`);
    expect([...draft.matchAll(MARK)].length).toBeGreaterThan(0);
  });
  it('writes dist-docs/devpost.txt', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'sexton-plain-'));
    try {
      mkdirSync(join(tmp, 'docs'), { recursive: true });
      writeFileSync(join(tmp, 'docs/devpost-draft.md'), draft);
      const file = writePlain(tmp);
      expect(file).toBe(join(tmp, OUT_DIR, OUT_FILE));
      expect(readFileSync(file, 'utf8')).toBe(plainDevpost(draft));
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
  it('is an npm script, and dist-docs/ is ignored by git', () => {
    expect((JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts['devpost:plain']).toBe('node scripts/devpost-plain.ts');
    expect(read('.gitignore').split('\n')).toContain('dist-docs/');
  });
});
describe.skipIf(noOutline)('docs/blog-outline.md', () => {
  it('mentions the Kiroween 2026 hackathon', () => {
    expect(outline).toContain('Kiroween 2026 hackathon');
  });
  it('is headings and bullets only', () => {
    for (const line of outline.split('\n')) expect(line === '' || /^(#{1,3} |- )/.test(line) || line === 'Headings and bullets only. Not published.', line).toBe(true);
  });
});
