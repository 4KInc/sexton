// The parish register (R13, design 10): one operator or one SATCAT owner code, its retired payloads by verdict.
// Pure string builders plus mountParish. Every number comes from `parishOf` and the register; the words are in parish-copy.ts.
// The two kinds of group are never merged, and nothing here ranks, scores or compares groups.
import { hrefOf } from '../base.ts';
import type { EraPart, Group, ParishPage, ParishPart } from '../../engine/parish.ts';
import { CAUSE_CATEGORIES } from '../../engine/causes.ts';
import { operatorOfOwner, ownerCodeOf } from '../../engine/operator-owners.ts';
import { OWNER_NOT_GIVEN, parishGroups, parishOf } from '../../engine/parish.ts';
import type { SatRecord, VerdictName } from '../../engine/types.ts';
import { assumptionsLine, CHURCHYARD_INTRO, dataAge, inclinedNote, PAGE_TITLES, SITE, snapshotLabel, VERDICT_ORDER, verdictCopy } from '../copy.ts';
import { csvLine, safeText } from '../csv.ts';
import { formatCount, formatSigned } from '../format.ts';
import { esc } from '../html.ts';
import { PARISH } from '../parish-copy.ts';
import type { ParishScope } from '../router.ts';
import type { UiRegister } from '../register.ts';
import { DEFAULT_PAGING, DEFAULT_SORT, hrefFor, NO_FILTERS, OWNER_NONE, PAGE_SIZES, pageSlice, parsePaging } from '../state.ts';
import type { Paging } from '../state.ts';
import { replaceQuery } from '../router.ts';
import { pagerHtml } from './table.ts';
import type { EraFilter, Filters } from '../state.ts';

/** The address of a parish page. The name or code goes through encodeURIComponent, so any character is safe. */
export const parishHash = (scope: ParishScope, key = ''): string =>
  scope === 'index' ? hrefOf('parish') : hrefOf(`parish/${scope === 'operator' ? 'op' : 'owner'}/${encodeURIComponent(key)}`);
const groupOf = (scope: Exclude<ParishScope, 'index'>, key: string): Group => ({ kind: scope, key });
/** What the page calls a group: the operator's name, the owner code as given, or "Owner not given". */
const titleOf = (g: Group): string => (g.kind === 'owner' && g.key === OWNER_NOT_GIVEN ? PARISH.notGiven : g.key);
/** The table filters that select exactly this group. */
const groupFilters = (g: Group): Partial<Filters> => (g.kind === 'operator' ? { operator: g.key } : { owner: g.key === OWNER_NOT_GIVEN ? OWNER_NONE : g.key });
const tableLink = (g: Group, extra: Partial<Filters>): string => hrefFor('table', { filters: { ...NO_FILTERS, ...groupFilters(g), ...extra }, sort: DEFAULT_SORT });
const orbitDecimals = (r: SatRecord): number => (r.orbitSource.kind === 'GP' ? 1 : 0);

/** The list of groups: operators first, then SATCAT owner codes, each alphabetical, with counts only. */
export function parishIndexHtml(reg: UiRegister): string {
  const { operators, owners } = parishGroups(reg.records);
  // One line each: the name and the count as a bare number, right-aligned, both inside one link whose label is "ISRO, 10 retired
  // payloads". A name too long for its cell is cut with an ellipsis (its full text is in `title`).
  const item = (scope: 'operator' | 'owner', key: string, count: number): string => {
    const name = scope === 'owner' && key === OWNER_NOT_GIVEN ? PARISH.notGiven : key;
    return `<li><a class="parish-row" href="${esc(parishHash(scope, key))}" title="${esc(name)}" aria-label="${esc(`${name}, ${PARISH.groupCount(count)}`)}"><span class="parish-name">${esc(name)}</span> <span class="mono parish-count">${esc(formatCount(count))}</span></a></li>`;
  };
  const unit = `<p class="parish-unit" aria-hidden="true">${esc(PARISH.countLabel)}</p>`;
  const ops =
    operators.length === 0 ? `<p>${esc(PARISH.operators.none)}</p>` : `<ul class="parish-list" data-parish="operators">${operators.map((o) => item('operator', o.key, o.count)).join('')}</ul>`;
  return (
    `<div class="parish">` +
    `<p class="lead">${esc(PARISH.indexLead)}</p>` +
    `<section class="parish-block" aria-labelledby="parish-operators"><h2 id="parish-operators">${esc(PARISH.operators.heading)}</h2><p>${esc(PARISH.operators.note)}</p>${operators.length === 0 ? '' : unit}${ops}</section>` +
    `<section class="parish-block" aria-labelledby="parish-owners"><h2 id="parish-owners">${esc(PARISH.owners.heading)}</h2><p>${esc(PARISH.owners.note)}</p>${unit}` +
    `<ul class="parish-list parish-list--owners" data-parish="owners">${owners.map((o) => item('owner', o.key, o.count)).join('')}</ul></section>` +
    `<p class="parish-caveats">${esc(CHURCHYARD_INTRO.blindSpot)} ${esc(CHURCHYARD_INTRO.voluntary)}</p>` +
    `</div>`
  );
}

/** One verdict row: the word with its plain meaning (its first appearance on the page), and a count that links to the filtered table. */
function countsHtml(g: Group, part: ParishPart, reg: UiRegister, era: EraFilter | null, label: string, paired = true): string {
  const C = PARISH.counts;
  const caption = label === '' ? C.caption : `${C.caption} ${label}.`;
  const rows = VERDICT_ORDER.map((v: VerdictName) => {
    const n = part.byVerdict[v];
    const extra: Partial<Filters> = era === null ? { verdicts: [v] } : { verdicts: [v], era };
    return `<tr><th scope="row">${esc(paired ? verdictCopy(v, reg.config).pair : verdictCopy(v, reg.config).word)}</th><td class="num-cell" data-parish-count="${esc(v)}"><a href="${esc(tableLink(g, extra))}">${esc(C.of(n, part.total))}</a></td></tr>`;
  }).join('');
  return `<div class="table-wrap" role="region" aria-label="${esc(caption)}" tabindex="0"><table class="register-table parish-table"><caption>${esc(caption)}</caption><thead><tr><th scope="col">${esc(C.verdict)}</th><th scope="col" class="num-head">${esc(C.count)}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
/** Cause counts beside the verdict counts: five categories and the not-researched row. Adds up to the part's size. */
function causesHtml(part: ParishPart, label: string): string {
  const C = PARISH.causes;
  const caption = label === '' ? C.caption : `${C.caption} ${label}.`;
  const row = (name: string, n: number, key: string): string => `<tr><th scope="row">${esc(name)}</th><td class="num-cell" data-parish-cause="${esc(key)}">${esc(PARISH.counts.of(n, part.total))}</td></tr>`;
  const rows = CAUSE_CATEGORIES.map((c) => row(c.charAt(0).toUpperCase() + c.slice(1), part.byCause[c], c)).join('') + row(C.noCase.charAt(0).toUpperCase() + C.noCase.slice(1), part.noCase, 'cause not researched');
  return `<div class="table-wrap" role="region" aria-label="${esc(caption)}" tabindex="0"><table class="register-table parish-table parish-causes"><caption>${esc(caption)}</caption><thead><tr><th scope="col">${esc(C.cause)}</th><th scope="col" class="num-head">${esc(PARISH.counts.count)}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
const wholePart = (page: ParishPage): ParishPart => ({ total: page.total, byVerdict: page.byVerdict, byCause: page.byCause, noCase: page.noCase });
/** The verdict and cause counts. An operator group is one part. A SATCAT owner group is split at the FCC rule date, each part with its own counts. */
function countsBlockHtml(page: ParishPage, reg: UiRegister): string {
  if (page.group.kind === 'operator') return countsHtml(page.group, wholePart(page), reg, null, '') + causesHtml(wholePart(page), '');
  const P = PARISH.parts;
  const parts: [EraPart, EraFilter, string][] = [['onOrAfter', 'after', P.onOrAfter], ['before', 'before', P.before], ['unknown', 'unknown', P.unknown]];
  return (
    `<p data-parish="parts-note">${esc(P.note)}</p>` +
    parts
      .filter(([k]) => page.parts[k].total > 0 || k !== 'unknown')
      // Each verdict word is paired with its meaning once on the page, in the first part; the later parts show the word alone.
      .map(([k, era, label], i) => `<section class="parish-part" data-parish-part="${k}"><h2>${esc(label)}: ${esc(PARISH.groupCount(page.parts[k].total))}</h2>${countsHtml(page.group, page.parts[k], reg, era, label, i === 0)}${causesHtml(page.parts[k], label)}</section>`)
      .join('')
  );
}
/** A link between an operator group and the owner group the mapping table pairs with it. */
function mappedHtml(g: Group, reg: UiRegister): string {
  const other = g.kind === 'operator' ? ownerCodeOf(g.key) : operatorOfOwner(g.key);
  if (other === null) return '';
  const target = g.kind === 'operator' ? parishHash('owner', other) : parishHash('operator', other);
  if (parishOf(reg.records, { kind: g.kind === 'operator' ? 'owner' : 'operator', key: other }).total === 0) return '';
  const text = g.kind === 'operator' ? PARISH.mapped.ownerOfOperator(other) : PARISH.mapped.operatorOfOwner(other);
  return `<p class="parish-mapped" data-parish="mapped">${esc(text)} <a href="${esc(target)}">${esc(other)}</a></p>`;
}
function detailsHtml(page: ParishPage, reg: UiRegister): string {
  const D = PARISH.details;
  const era = (key: EraFilter, label: string, n: number): string =>
    `<li>${esc(label)}: <a href="${esc(tableLink(page.group, { era: key }))}" data-parish-era="${key}">${esc(PARISH.counts.of(n, page.total))}</a></li>`;
  return (
    `<div class="parish-details"><p data-parish="borderline">${esc(D.borderline(page.borderline, page.total, reg.config.uncertaintyKm))}</p>` +
    `<div><h3>${esc(D.era)}</h3><ul>${era('before', D.before, page.era.beforeRule)}${era('after', D.after, page.era.onOrAfterRule)}${era('unknown', D.unknown, page.era.unknown)}</ul></div>` +
    `<div><h3>${esc(D.source)}</h3><ul><li>${esc(D.gp)}: ${esc(PARISH.counts.of(page.orbitSource.GP, page.total))}</li><li>${esc(D.satcat)}: ${esc(PARISH.counts.of(page.orbitSource.SATCAT, page.total))}</li></ul></div></div>`
  );
}

/** The assumptions, the snapshot and the data age, beside every count (R13.6). */
function assumptionsHtml(page: ParishPage, reg: UiRegister): string {
  const gp = page.gpEpochs === null ? null : { ...page.gpEpochs, n: page.orbitSource.GP };
  return `<p class="parish-assumptions" data-parish="assumptions">${esc(PARISH.snapshot(snapshotLabel(reg.snapshot.set).replace('CelesTrak snapshot, ', '')))} ${esc(assumptionsLine(reg.config))} ${esc(PARISH.dataAge(gp, page.orbitSource.SATCAT))}</p>`;
}

/** The operator's source, when a source names the operator: a small link after the name, with the relation in its title. */
function operatorSourceLink(r: SatRecord): string {
  if (typeof r.operator !== 'string' || r.operatorSource === null || r.operatorSource === undefined) return '';
  return ` <a class="row-source" href="${esc(r.operatorSource)}" rel="noopener noreferrer" title="${esc(PARISH.relation(r.operator, r.operatorRelation ?? 'operator'))}">${esc(PARISH.rows.source)}</a>`;
}
/** The flag under a name in a list, or nothing. */
function inclinedCell(r: SatRecord): string {
  const note = inclinedNote(r);
  return note === null ? '' : `<span class="incl-note" data-inclined="${r.norad}">${esc(note)}</span>`;
}
/** The compact table: one row per payload, with its name (a link to its ledger), NORAD id, verdict and perigee. `rows` is one page of them. */
function rowsTableHtml(page: ParishPage, rows: readonly (typeof page.rows)[number][]): string {
  const R = PARISH.rows;
  const body = rows
    .map(
      (r) =>
        `<tr><th scope="row"><a href="${hrefOf(`sat/${r.norad}`)}">${esc(r.name)}</a>${operatorSourceLink(r)}${inclinedCell(r)}</th><td class="mono">${r.norad}</td>` +
        `<td>${esc(verdictShort(r.verdict.verdict))}</td><td class="num-cell">${esc(formatSigned(r.pKm, orbitDecimals(r)))}</td></tr>`,
    )
    .join('');
  const head = [[R.name, ''], [R.norad, ''], [R.verdict, ''], [R.p, ' class="num-head"']].map(([h, c]) => `<th scope="col"${c}>${esc(h!)}</th>`).join('');
  return `<div class="table-wrap" role="region" aria-label="${esc(R.caption)}" tabindex="0"><table class="register-table parish-table parish-rows"><caption>${esc(R.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}
/** The roster: the table of one page of payloads, and the pager under it (the table page's, with the same sizes). Without `paging`, every row and no pager. */
function rosterHtml(page: ParishPage, paging?: Paging): string {
  if (paging === undefined) return rowsTableHtml(page, page.rows);
  const slice = pageSlice(page.rows, paging.page, paging.size);
  return rowsTableHtml(page, slice.rows) + pagerHtml(slice, paging.size);
}
/** The verdict word alone: its meaning was given once, in the counts table. */
const verdictShort = (v: VerdictName): string => v.charAt(0).toUpperCase() + v.slice(1);

/** The page for one operator or one owner code. A group with no retired payload gets one sentence and a link to the list. */
export function parishPageHtml(reg: UiRegister, scope: Exclude<ParishScope, 'index'>, key: string, paging?: Paging): string {
  const g = groupOf(scope, key);
  const page = parishOf(reg.records, g);
  const back = `<p><a href="${esc(parishHash('index'))}">${esc(PARISH.allGroups)}</a></p>`;
  if (page.total === 0) return `<div class="parish"><p>${esc(PARISH.empty(`${PARISH.kind[scope]}: ${titleOf(g)}`))}</p>${back}</div>`;
  const note = scope === 'owner' ? PARISH.ownerNote(key, page.withOperator, page.total) : PARISH.operatorNote(page.total);
  // The verdict summary is the left column and the roster of payloads the right, so the first screen has both, and the page is about as tall as the table.
  return (
    `<div class="parish parish--group">` +
    `<p class="print-title">${esc(PARISH.printTitle)}: ${esc(titleOf(g))}</p>` +
    `<p class="kicker">${esc(PARISH.kind[scope])}</p>` +
    `<div class="parish-layout"><div class="parish-summary">` +
    `<p class="parish-note" data-parish="note">${esc(note)}</p>` +
    countsBlockHtml(page, reg) +
    mappedHtml(g, reg) +
    assumptionsHtml(page, reg) +
    detailsHtml(page, reg) +
    `<p class="parish-caveats" data-parish="caveats">${esc(PARISH.caveats.counts)} ${esc(CHURCHYARD_INTRO.blindSpot)} ${esc(CHURCHYARD_INTRO.voluntary)} ${esc(CHURCHYARD_INTRO.noRetirementDate)}</p>` +
    `<p class="parish-actions"><button type="button" class="button" data-print>${esc(PARISH.print)}</button> <button type="button" class="button" data-parish-csv>${esc(PARISH.csv)}</button> <button type="button" class="button" data-parish-json>${esc(PARISH.json)}</button></p>` +
    back +
    `</div><div class="parish-side"><div class="parish-roster" data-parish-roster>${rosterHtml(page, paging)}</div>`+
    `</div></div>` +
    `</div>`
  );
}
/** The page's rows as one line per payload, each with the group, the operator and its source, the assumptions and the data age. */
export function parishCsv(reg: UiRegister, scope: Exclude<ParishScope, 'index'>, key: string): string {
  const g = groupOf(scope, key);
  const page = parishOf(reg.records, g);
  const c = reg.config;
  const range = `${c.iadc.crAmMin} to ${c.iadc.crAmMax}`;
  const note = `Sexton parish register, ${PARISH.kind[scope]}: ${titleOf(g)}. CelesTrak snapshot ${reg.snapshot.set}. ${assumptionsLine(c)} ${CHURCHYARD_INTRO.voluntary} ${CHURCHYARD_INTRO.blindSpot} ${CHURCHYARD_INTRO.noRetirementDate}`;
  const lines = [
    csvLine([note]),
    csvLine(PARISH.csvColumns),
    ...page.rows.map((r, i) =>
      csvLine([
        String(i + 1),
        PARISH.kind[scope],
        safeText(titleOf(g)),
        safeText(r.name),
        String(r.norad),
        safeText(r.owner ?? ''),
        safeText(typeof r.operator === 'string' ? r.operator : ''),
        safeText(typeof r.operator === 'string' ? (r.operatorRelation ?? '') : ''),
        typeof r.operator === 'string' ? (r.operatorSource ?? '') : '',
        r.launchDate ?? '',
        verdictCopy(r.verdict.verdict, c).word,
        r.cause ?? PARISH.causes.noCase,
        r.verdict.borderline ? 'yes' : 'no',
        safeText(inclinedNote(r) ?? ''),
        r.pKm.toFixed(orbitDecimals(r)),
        r.qKm.toFixed(orbitDecimals(r)),
        r.e.toFixed(5),
        r.orbitSource.kind,
        dataAge(r),
        reg.snapshot.set,
        range,
        String(c.uncertaintyKm),
      ]),
    ),
  ];
  return `${lines.join('\r\n')}\r\n`;
}

/** The same rows as JSON, with the snapshot, the assumptions and the caveats in the header. */
export function parishJson(reg: UiRegister, scope: Exclude<ParishScope, 'index'>, key: string): string {
  const g = groupOf(scope, key);
  const page = parishOf(reg.records, g);
  const c = reg.config;
  return `${JSON.stringify(
    {
      snapshot: reg.snapshot.set,
      group: { kind: PARISH.kind[scope], name: titleOf(g), key },
      assumptions: { crAmRangeM2PerKg: [c.iadc.crAmMin, c.iadc.crAmMax], meanElementUncertaintyKm: c.uncertaintyKm },
      notes: [CHURCHYARD_INTRO.voluntary, CHURCHYARD_INTRO.blindSpot, CHURCHYARD_INTRO.noRetirementDate],
      counts: { total: page.total, byVerdict: page.byVerdict, byCause: page.byCause, noCase: page.noCase, parts: page.parts, borderline: page.borderline, era: page.era, orbitSource: page.orbitSource },
      rows: page.rows.map((r) => ({
        norad: r.norad,
        name: r.name,
        owner: r.owner,
        operator: typeof r.operator === 'string' ? { name: r.operator, relation: r.operatorRelation ?? null, source: r.operatorSource ?? null } : null,
        launchDate: r.launchDate,
        verdict: r.verdict.verdict,
        cause: r.cause ?? null,
        borderline: r.verdict.borderline,
        inclinationDeg: r.inclinationDeg,
        inclinedOrbit: inclinedNote(r),
        pKm: r.pKm,
        qKm: r.qKm,
        e: r.e,
        orbitSource: r.orbitSource.kind,
        dataAge: dataAge(r),
      })),
    },
    null,
    2,
  )}\n`;
}

/** "sexton-parish-operator-JAXA-2026-11-22.csv": letters, digits and dashes only. */
export const parishFileName = (scope: Exclude<ParishScope, 'index'>, key: string, snapshot: string, ext: 'csv' | 'json'): string =>
  `sexton-parish-${scope}-${key.replace(/[^0-9A-Za-z]+/g, '-').replace(/^-|-$/g, '') || 'group'}-${snapshot.replace(/[^0-9A-Za-z-]/g, '')}.${ext}`;

function save(name: string, text: string, type: string, bom: boolean): void {
  const url = URL.createObjectURL(new Blob(bom ? ['\uFEFF', text] : [text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Draws the list or one group into `root`. `query` is the address's query: page= and size= for a group's table, kept in the URL as on the table page. Returns a function that removes the listeners. */
export function mountParish(root: HTMLElement, reg: UiRegister, scope: ParishScope, key: string, query: URLSearchParams = new URLSearchParams()): () => void {
  if (scope === 'index') {
    root.innerHTML = parishIndexHtml(reg);
    return () => undefined;
  }
  let paging: Paging = parsePaging(query);
  root.innerHTML = parishPageHtml(reg, scope, key, paging);
  const roster = root.querySelector<HTMLElement>('[data-parish-roster]');
  const rows = parishOf(reg.records, groupOf(scope, key)).rows;
  /** Redraws the table and its pager for `paging` (every row, for print), and writes page= and size= to the address. */
  const draw = (next: Paging | undefined): void => {
    if (roster === null) return;
    const had = roster.contains(document.activeElement) ? (document.activeElement as HTMLElement).id || (document.activeElement as HTMLElement).dataset['page'] : undefined;
    const slice = next === undefined ? undefined : pageSlice(rows, next.page, next.size);
    roster.innerHTML = rosterHtml(parishOf(reg.records, groupOf(scope, key)), next === undefined ? undefined : { page: slice!.page, size: next.size });
    if (had !== undefined) roster.querySelector<HTMLElement>(had === 'page-size' ? '#page-size' : `[data-page="${had}"]`)?.focus();
  };
  // The unknown owner is titled "Owner not given" (R13.11). The heading in the page chrome says the code, so the view corrects it.
  if (scope === 'owner' && key === OWNER_NOT_GIVEN) {
    const title = `${PAGE_TITLES.parish}: ${PARISH.notGiven}`;
    const h1 = document.getElementById('page-title');
    if (h1 !== null) h1.textContent = title;
    document.title = `${title} · ${SITE.title}`;
  }
  const go = (next: Paging): void => {
    paging = next;
    const q = new URLSearchParams();
    if (next.page !== DEFAULT_PAGING.page) q.set('page', String(next.page));
    if (next.size !== DEFAULT_PAGING.size) q.set('size', String(next.size));
    replaceQuery(q);
    draw(next);
    root.querySelector<HTMLElement>('.parish-rows')?.closest('.table-wrap')?.scrollTo({ top: 0 });
  };
  const onClick = (event: Event): void => {
    const target = event.target as Element;
    const pageButton = target.closest<HTMLButtonElement>('button[data-page]');
    if (pageButton !== null) {
      if (!pageButton.disabled) go({ ...paging, page: paging.page + (pageButton.dataset['page'] === 'next' ? 1 : -1) });
      return;
    }
    if (target.closest('[data-print]') !== null) window.print();
    else if (target.closest('[data-parish-csv]') !== null) save(parishFileName(scope, key, reg.snapshot.set, 'csv'), parishCsv(reg, scope, key), 'text/csv;charset=utf-8', true);
    else if (target.closest('[data-parish-json]') !== null) save(parishFileName(scope, key, reg.snapshot.set, 'json'), parishJson(reg, scope, key), 'application/json', false);
  };
  const onChange = (event: Event): void => {
    const select = (event.target as Element).closest<HTMLSelectElement>('[data-page-size]');
    if (select === null) return;
    go({ page: 1, size: PAGE_SIZES.find((s) => String(s) === select.value) ?? DEFAULT_PAGING.size });
  };
  // On paper every payload is listed: the table is drawn whole while the page prints, and as it was after.
  const onBeforePrint = (): void => draw(undefined);
  const onAfterPrint = (): void => draw(paging);
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  window.addEventListener('beforeprint', onBeforePrint);
  window.addEventListener('afterprint', onAfterPrint);
  return () => {
    root.removeEventListener('click', onClick);
    root.removeEventListener('change', onChange);
    window.removeEventListener('beforeprint', onBeforePrint);
    window.removeEventListener('afterprint', onAfterPrint);
  };
}
