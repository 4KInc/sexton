// The churchyard's headline (design 3, step 1): "131" is said once, in the headline. Every figure must equal the census page's own figure.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { disposalRate, postRuleSummary } from '../src/engine/headline.ts';
import { findHits } from '../scripts/check-language.ts';
import { HERO } from '../src/ui/copy.ts';
import type { UiRegister } from '../src/ui/register.ts';
import { heroHtml } from '../src/ui/views/churchyard.ts';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const real = JSON.parse(readFileSync(join(ROOT, 'data/register.json'), 'utf8')) as UiRegister;
describe('the churchyard headline', () => {
  const s = postRuleSummary(real.records);
  it('says the zone count and the post-rule count once, as one sentence, linked to the census', () => {
    const html = heroHtml(real);
    expect(html).toContain(`<a class="headline-link" href="/sexton/census">`);
    expect(html).toContain(`<span class="headline-figure">${s.inOrNearZone} of ${s.postRule}</span>`);
    expect(html).toContain('in or near the protected zone');
    expect(html).toContain('Below the IADC disposal threshold, under the stated assumptions.');
    expect(html).toContain('GEO is the 35,786 km belt; perigee is an orbit&#39;s lowest point.');
    expect(html.split('35,786').length - 1, 'GEO is explained once on the churchyard').toBe(1);
  });
  it('says on the first screen what a stone is and which stones the headline counts', () => {
    const html = heroHtml(real);
    expect(html).toContain('Each stone is one retired satellite; the amber ones are the ones counted above.');
    expect(HERO.headlineSub).toContain('Each stone is one retired satellite');
    expect(findHits(HERO.headlineSub, 'headlineSub')).toEqual([]);
  });
  it('sets the figure on one line and the sentence on the next, in three phrases that join to the sentence', () => {
    const html = heroHtml(real);
    expect(HERO.headlineLabelPhrases.join(' ')).toBe(HERO.headlineLabel);
    expect(HERO.headlineLabelPhrases).toHaveLength(3);
    for (const p of HERO.headlineLabelPhrases) expect(html).toContain(`<span class="headline-phrase">${p}</span>`);
    expect(html.indexOf('headline-figure')).toBeLessThan(html.indexOf('headline-label'));
    const css = readFileSync(join(ROOT, 'src/ui/styles/churchyard.css'), 'utf8');
    expect(/\.headline-figure\s*\{[^}]*display:\s*block/.test(css)).toBe(true);
    expect(/\.headline-label\s*\{[^}]*display:\s*block/.test(css)).toBe(true);
    expect(/\.headline-phrase\s*\{[^}]*display:\s*inline-block/.test(css)).toBe(true);
  });
  it('the readings strip is the snapshot alone, with the data age, the assumptions, the blind spot and the voluntary note one click away in Limits', () => {
    const html = heroHtml(real);
    // The one visible line: the strip's first <li>, before the (closed) Limits panel's own markup, which
    // physically sits inside the same <ul> but is not shown until opened.
    const visible = html.slice(html.indexOf('<ul class="fine-list'), html.indexOf('<li class="fine-limits"'));
    expect(visible).toContain('CelesTrak snapshot, 22 Nov 2026');
    expect(visible).not.toContain('C_R·A/m');
    expect(visible).not.toContain('±25 km');
    const limits = html.slice(html.indexOf('<details class="limits">'));
    expect(limits).toContain('C_R·A/m from 0.012 to 0.045');
    expect(limits).toContain('±25 km');
    expect(limits).toContain('only sees objects still near GEO');
    expect(limits).toContain('The IADC guidelines are voluntary');
  });
});
