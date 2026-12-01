// The page a visitor sees before (or without) JavaScript, written at build time from data/register.json.
// vite.config.ts fills index.html with it. Nothing here is typed by hand: every number comes from the register,
// and the sentences come from src/ui/copy.ts, so the static page and the app say the same thing.
// The app replaces <main>'s content when it starts.
import type { Config } from '../src/engine/config.ts';
import { VERDICT_NAMES } from '../src/engine/census.ts';
import { postRuleSummary } from '../src/engine/headline.ts';
import type { Register } from '../src/engine/types.ts';
import { HERO, SITE, TERMS, verdictCopy } from '../src/ui/copy.ts';
import { formatCount } from '../src/ui/format.ts';
import { esc } from '../src/ui/html.ts';
export const REPO_URL = 'https://github.com/4KInc/sexton';
export const PLACEHOLDERS = {
  main: '<!-- static-register -->',
  noscript: '<!-- static-noscript -->',
  ogDescription: '@@og-description@@',
  twitterDescription: '@@twitter-description@@',
  ogImageAlt: '@@og-image-alt@@',
} as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-11-22" -> "22 Nov 2026". */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}
/** The numbers the static page and the meta tags state. */
export function headlineFacts(register: Register) {
  const s = postRuleSummary(register.records);
  return { zone: s.inOrNearZone, postRule: s.postRule, summary: s, census: register.census, date: register.snapshot.set };
}
/** The description in og:description. */
export function ogDescription(register: Register): string {
  const f = headlineFacts(register);
  return `${formatCount(f.zone)} of the ${formatCount(f.postRule)} retired payloads launched since the 2002 FCC rule are still in or near the protected zone around GEO, below the IADC disposal threshold under the stated assumptions. One stone per satellite. The register only sees objects still near GEO.`;
}
export function twitterDescription(register: Register): string {
  const f = headlineFacts(register);
  return `${formatCount(f.zone)} of ${formatCount(f.postRule)} retired payloads launched since the 2002 FCC rule are still in or near GEO's protected zone, under the stated assumptions. The register only sees objects still near GEO.`;
}
export function ogImageAlt(register: Register): string {
  return `The Sexton churchyard: one stone per retired geostationary satellite, the ${formatCount(headlineFacts(register).zone)} lit in lantern amber.`;
}
/** The static page. `base` is the site's base path, "/sexton/". */
export function renderStaticRegister(register: Register, base: string): string {
  const f = headlineFacts(register);
  const c = f.census;
  const config = register.config as Config;
  const s = f.summary;
  const sample = register.sample === true ? `<p class="static-sample">${esc(SITE.sampleBanner)}</p>` : '';
  const rows = VERDICT_NAMES.map((v) => {
    const t = verdictCopy(v, config);
    return `<tr><th scope="row"><span class="static-word">${esc(t.word)}</span> <span class="static-meaning">${esc(t.meaning)}</span></th><td class="mono">${formatCount(s.byVerdict[v])}</td><td class="mono">${formatCount(c.retired.byVerdict[v])}</td></tr>`;
  }).join('');
  const headline =
    s.postRule === 0
      ? `<p class="static-label">No retired payload in the register was launched on or after 18 March 2002.</p>`
      : `<p class="static-figure mono">${esc(HERO.headlineFigure(f.zone, f.postRule))}</p><p class="static-label">${esc(HERO.headlineLabel)}</p>`;
  const [, , , ...limits] = HERO.fine(f.date, config);
  const gp = c.retired.orbitSource.GP;
  const satcat = c.retired.orbitSource.SATCAT;
  return `<div id="static-register" class="static-register">
${sample}<section class="static-hero" aria-labelledby="static-title">
<h1 id="static-title">${esc(SITE.title)}: a public register of retired geostationary satellites</h1>
<p class="static-lead">For each retired satellite, Sexton shows whether it was moved up into the graveyard orbit above the geostationary belt, or is still in or near the protected zone around it.</p>
${headline}
<p class="static-sub">${esc(HERO.headlineSub)}</p>
<p class="static-assumptions">Assumes C_R&middot;A/m from ${config.iadc.crAmMin} to ${config.iadc.crAmMax} m&sup2;/kg and a mean-element uncertainty of &plusmn;${config.uncertaintyKm} km. Data: CelesTrak snapshot of <time datetime="${esc(f.date)}">${esc(longDate(f.date))}</time>. Orbits come from GP mean elements, which carry an epoch, for ${formatCount(gp)} of the ${formatCount(c.retired.total)} retired payloads, and from SATCAT, element date not given, for ${formatCount(satcat)}.</p>
</section>
<section class="static-census" aria-labelledby="static-census-h">
<h2 id="static-census-h">The census</h2>
<ul class="static-counts">
<li><span class="mono">${formatCount(c.population.total)}</span> objects near GEO in the register</li>
<li><span class="mono">${formatCount(c.retired.total)}</span> retired payloads with a verdict</li>
<li><span class="mono">${formatCount(f.postRule)}</span> of these launched on or after 18 March 2002, the date of the FCC minimum-perigee rule</li>
<li><span class="mono">${formatCount(f.zone)}</span> of those in or near the protected zone: unquiet or shallow grave</li>
<li><span class="mono">${formatCount(c.retired.borderline.yes)}</span> retired payloads close to a threshold (borderline)</li>
</ul>
</section>
<section class="static-verdicts" aria-labelledby="static-verdicts-h">
<h2 id="static-verdicts-h">The six verdicts</h2>
<table>
<caption>Retired payloads by verdict, from the snapshot of ${esc(longDate(f.date))}</caption>
<thead><tr><th scope="col">Verdict</th><th scope="col">Launched on or after 18 March 2002</th><th scope="col">All retired payloads</th></tr></thead>
<tbody>${rows}</tbody>
</table>
</section>
<section class="static-notes" aria-labelledby="static-notes-h">
<h2 id="static-notes-h">Limits</h2>
<ul>
<li>${esc(TERMS.geo)}</li>
<li>${esc(TERMS.perigee)}</li>
<li>${esc(TERMS.eccentricity)}</li>
${limits.map((l) => `<li>${esc(l)}</li>`).join('\n')}
</ul>
</section>
<nav class="static-links" aria-labelledby="static-links-h">
<h2 id="static-links-h">Sources and data</h2>
<ul>
<li><a href="${esc(base)}#/method">The method page</a></li>
<li><a href="${esc(base)}register.json">The register, data/register.json</a> (<a href="${REPO_URL}/blob/main/data/register.json" rel="noopener">on GitHub</a>)</li>
<li><a href="${REPO_URL}" rel="noopener">The code and data on GitHub</a></li>
</ul>
</nav>
</div>`;
}
/** index.html with the placeholders filled from the register. */
export function fillIndexHtml(html: string, register: Register, base: string): string {
  const swaps: [string, string][] = [
    [PLACEHOLDERS.main, renderStaticRegister(register, base)],
    [PLACEHOLDERS.noscript, 'The churchyard drawing, the table and the ledgers need JavaScript. The numbers and links on this page do not.'],
    [PLACEHOLDERS.ogDescription, esc(ogDescription(register))],
    [PLACEHOLDERS.twitterDescription, esc(twitterDescription(register))],
    [PLACEHOLDERS.ogImageAlt, esc(ogImageAlt(register))],
  ];
  let out = html;
  for (const [key, value] of swaps) {
    if (!out.includes(key)) throw new Error(`index.html lacks the placeholder ${key}`);
    out = out.split(key).join(value);
  }
  return out;
}
