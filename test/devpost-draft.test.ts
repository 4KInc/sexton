// The Devpost draft and the blog outline (round 3, task 6): short, sourced, and with numbers that match the register.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findHits } from '../scripts/check-language.ts';
import { postRuleSummary } from '../src/engine/headline.ts';
import type { Register } from '../src/engine/types.ts';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const register = JSON.parse(read('data/register.json')) as Register;
const draft = read('docs/devpost-draft.md');
const outline = read('docs/blog-outline.md');
const methodology = read('docs/methodology.md');
describe('docs/devpost-draft.md', () => {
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
    expect(draft).toContain(`CelesTrak snapshot of 22 Nov 2026`);
    expect(register.snapshot.set).toBe('2026-11-22');
  });
  it('quotes FCC DA 23-888 paragraph 1 exactly as the methodology does', () => {
    const quote = /"(DISH disposed of the EchoStar-7[^"]*)"/.exec(draft)?.[1] ?? '';
    expect(quote.length).toBeGreaterThan(100);
    expect(methodology).toContain(quote);
    expect(draft).toContain('DA 23-888, ¶1');
  });
  it('carries the limits, the spot-check wording and the three links', () => {
    for (const part of ['only sees objects still near GEO', 'no retirement dates', 'voluntary', 'spot check, not a calibration', 'https://4kinc.github.io/sexton/', 'https://github.com/4KInc/sexton', 'https://4kinc.github.io/sexton/#/method']) expect(draft, part).toContain(part);
  });
  it('names no judging word and gives no retirement date', () => {
    expect(findHits(draft, 'devpost-draft')).toEqual([]);
    expect(findHits(outline, 'blog-outline')).toEqual([]);
  });
});
describe('docs/blog-outline.md', () => {
  it('mentions the Kiroween 2026 hackathon', () => {
    expect(outline).toContain('Kiroween 2026 hackathon');
  });
  it('is headings and bullets only', () => {
    for (const line of outline.split('\n')) expect(line === '' || /^(#{1,3} |- )/.test(line) || line === 'Headings and bullets only. Not published.', line).toBe(true);
  });
});
