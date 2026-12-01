// The page without JavaScript: dist/index.html is written at build time from data/register.json, and its numbers match the register.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import type { Rolldown } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import { VERDICT_NAMES } from '../src/engine/census.ts';
import { postRuleSummary } from '../src/engine/headline.ts';
import type { Register } from '../src/engine/types.ts';
import { formatCount } from '../src/ui/format.ts';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const register = JSON.parse(readFileSync(`${ROOT}data/register.json`, 'utf8')) as Register;
type Output = Rolldown.RolldownOutput | Rolldown.RolldownOutput[];
const decode = (s: string): string => s.replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
describe('the built index.html', () => {
  let html = '';
  beforeAll(async () => {
    const result = (await build({ root: ROOT, logLevel: 'silent', build: { write: false } })) as Output;
    const asset = (Array.isArray(result) ? result : [result]).flatMap((o) => o.output).find((o) => o.fileName === 'index.html');
    if (asset === undefined || asset.type !== 'asset') throw new Error('no index.html in the build');
    html = String(asset.source);
  }, 60_000);
  const meta = (attr: string, name: string): string => decode(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`).exec(html)?.[1] ?? '');
  it('holds the headline numbers from register.json, with the assumptions and the snapshot date', () => {
    const s = postRuleSummary(register.records);
    expect(html).toContain(`${formatCount(s.inOrNearZone)} of ${formatCount(s.postRule)}`);
    expect(html).toContain(`datetime="${register.snapshot.set}"`);
    const cfg = register.config as { iadc: { crAmMin: number; crAmMax: number }; uncertaintyKm: number };
    expect(html).toContain(`from ${cfg.iadc.crAmMin} to ${cfg.iadc.crAmMax}`);
    expect(html).toContain(`&plusmn;${cfg.uncertaintyKm} km`);
  });
  it('holds the census counts and the six verdicts, each with both counts', () => {
    const c = register.census;
    for (const n of [c.population.total, c.retired.total, c.retired.borderline.yes]) expect(html).toContain(`>${formatCount(n)}</span>`);
    const s = postRuleSummary(register.records);
    for (const v of VERDICT_NAMES) {
      const row = new RegExp(`<tr><th scope="row"><span class="static-word">${v}</span>.*?</tr>`, 'i').exec(html)?.[0] ?? '';
      expect(row, v).toContain(`>${formatCount(s.byVerdict[v])}</td><td class="mono">${formatCount(c.retired.byVerdict[v])}</td>`);
    }
  });
  it('links to the method page, the register and the repository', () => {
    expect(html).toContain('href="/sexton/#/method"');
    expect(html).toContain('href="/sexton/register.json"');
    expect(html).toContain('github.com/4KInc/sexton/blob/main/data/register.json');
    expect(html).toContain('href="https://github.com/4KInc/sexton"');
  });
  it('gives the final list of links a heading', () => {
    expect(html).toMatch(/<nav class="static-links" aria-labelledby="static-links-h">\s*<h2 id="static-links-h">Sources and data<\/h2>/);
  });
  it('carries the same numbers in the og and twitter tags', () => {
    const s = postRuleSummary(register.records);
    const og = meta('property', 'og:description');
    const tw = meta('name', 'twitter:description');
    expect(og).toContain(`${formatCount(s.inOrNearZone)} of the ${formatCount(s.postRule)}`);
    expect(tw).toContain(`${formatCount(s.inOrNearZone)} of ${formatCount(s.postRule)}`);
    expect(meta('property', 'og:image:alt')).toContain(`the ${formatCount(s.inOrNearZone)} lit`);
  });
  it('has no placeholder left and names no judging word', () => {
    expect(html).not.toMatch(/@@|<!-- static-/);
    expect(html).not.toMatch(/violat|illegal|non-?compliant|broke the law|breach|unlawful/i);
  });
});
