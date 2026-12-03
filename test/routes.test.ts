// @vitest-environment happy-dom
// Path routes under /sexton/ (the History API): every address form, the old #/ forms turned into paths, clicks without a reload, Back and Forward.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fc from 'fast-check';
import { BASE, hrefOf } from '../src/ui/base.ts';
import { internalHref, legacyHref, navigate, parseHash, parseHref, parsePath, startRouter, withoutSlash } from '../src/ui/router.ts';
import type { Route } from '../src/ui/router.ts';
const FORMS: [string, string, Partial<Route>][] = [
  ['', '/sexton/', { name: 'churchyard' }],
  ['table', '/sexton/table', { name: 'table' }],
  ['census', '/sexton/census', { name: 'census' }],
  ['method', '/sexton/method', { name: 'method' }],
  ['parish', '/sexton/parish', { name: 'parish', scope: 'index' } as Partial<Route>],
  ['parish/op/Intelsat', '/sexton/parish/op/Intelsat', { name: 'parish', scope: 'operator', key: 'Intelsat' } as Partial<Route>],
  ['parish/owner/JPN', '/sexton/parish/owner/JPN', { name: 'parish', scope: 'owner', key: 'JPN' } as Partial<Route>],
  ['sat/27378', '/sexton/sat/27378', { name: 'sat', norad: 27378 } as Partial<Route>],
];
describe('the base and the address writer', () => {
  it('is /sexton/, and hrefOf joins path and query', () => {
    expect(BASE).toBe('/sexton/');
    expect(hrefOf('')).toBe('/sexton/');
    expect(hrefOf('table', 'owner=US&verdict=buried')).toBe('/sexton/table?owner=US&verdict=buried');
    expect(hrefOf('sat/27378')).toBe('/sexton/sat/27378');
  });
});
describe('path routes', () => {
  it.each(FORMS)('reads %j as %s', (_p, href, want) => {
    expect(parseHref(href)).toMatchObject(want);
    expect(parsePath(href)).toMatchObject(want);
    expect(parsePath(`${href}${href.endsWith('/') ? '' : '/'}`)).toMatchObject(want);
  });
  it('reads /sexton without its slash as the home page', () => {
    expect(parsePath('/sexton').name).toBe('churchyard');
  });
  it('keeps the query: verdict, owner, era, bones, q, sort, dir, page, size, demo', () => {
    const r = parseHref('/sexton/table?verdict=buried&owner=US&era=before&bones=1&q=intel%20sat&sort=p&dir=desc&page=3&size=25&demo=1');
    expect(r.name).toBe('table');
    expect(Object.fromEntries(r.query)).toEqual({ verdict: 'buried', owner: 'US', era: 'before', bones: '1', q: 'intel sat', sort: 'p', dir: 'desc', page: '3', size: '25', demo: '1' });
    expect(parseHref('/sexton/?demo=1').query.get('demo')).toBe('1');
  });
  it('rejects bad paths and never throws', () => {
    for (const bad of ['/sexton/nope', '/sexton/sat', '/sexton/sat/abc', '/sexton/sat/0', '/sexton/sat/12/3', '/sexton/table/x', '/sexton/parish/op', '/sexton/parish/owner/%E0%A4%A', '/sexton/parish/other/x', '/sexton/sat/99999999999999999999']) {
      expect(parseHref(bad).name, bad).toBe('notfound');
    }
    fc.assert(fc.property(fc.string(), fc.string(), (p, q) => typeof parsePath(`/sexton/${p}`, `?${q}`).name === 'string'));
  });
  it('round-trips any operator name through the path', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1 }), (key) => {
        const r = parseHref(hrefOf(`parish/op/${encodeURIComponent(key)}`));
        return r.name === 'parish' && r.scope === 'operator' && r.key === key;
      }),
    );
  });
  it('drops the trailing slash GitHub Pages adds to a folder, but not the home page', () => {
    expect(withoutSlash('/sexton/table/')).toBe('/sexton/table');
    expect(withoutSlash('/sexton/')).toBe('/sexton/');
    expect(withoutSlash('/sexton/parish/op/A/')).toBe('/sexton/parish/op/A');
  });
});
describe('old #/ addresses', () => {
  it.each(FORMS)('turns #/%s into %s', (p, href) => {
    expect(legacyHref(`#/${p}`)).toBe(href);
    expect(parseHash(`#/${p}`)).toMatchObject(parseHref(href));
  });
  it('keeps the query', () => {
    expect(legacyHref('#/?verdict=buried&owner=US&q=intelsat')).toBe('/sexton/?verdict=buried&owner=US&q=intelsat');
    expect(legacyHref('#/table?era=before&page=2')).toBe('/sexton/table?era=before&page=2');
    expect(legacyHref('#/method?s=m-the-iadc-threshold')).toBe('/sexton/method?s=m-the-iadc-threshold');
    expect(legacyHref('#/?demo=1')).toBe('/sexton/?demo=1');
    expect(legacyHref('#/table?')).toBe('/sexton/table');
  });
  it('leaves any other hash alone', () => {
    for (const h of ['', '#', '#main', '#census-notes', '#/'.slice(0, 1)]) expect(legacyHref(h), h).toBeNull();
  });
});
describe('the router in a page', () => {
  const seen: Route[] = [];
  let stop: () => void = () => undefined;
  const at = (url: string): void => {
    (window as unknown as { happyDOM: { setURL: (u: string) => void } }).happyDOM.setURL(`https://example.test${url}`);
  };
  beforeEach(() => {
    // A click the router leaves alone would make happy-dom fetch the page; there is no network here.
    (window as unknown as { happyDOM: { settings: { navigation: Record<string, boolean> } } }).happyDOM.settings.navigation = { disableMainFrameNavigation: true, disableChildFrameNavigation: true, disableChildPageNavigation: true, disableFallbackToSetURL: true };
    seen.length = 0;
    document.body.innerHTML = '';
  });
  afterEach(() => {
    stop();
    vi.restoreAllMocks();
  });
  const start = (): void => {
    stop = startRouter((route) => void seen.push(route));
  };
  it.each(FORMS)('turns an old #/%s address into its path with replaceState, once, on load', (p, href) => {
    at(`/sexton/#/${p}`);
    const replace = vi.spyOn(window.history, 'replaceState');
    start();
    expect(window.location.pathname + window.location.search).toBe(href);
    expect(window.location.hash).toBe('');
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject(parseHref(href));
    expect(replace).toHaveBeenCalled();
  });
  it('keeps the query of an old address', () => {
    at('/sexton/#/table?owner=US&verdict=buried');
    start();
    expect(window.location.pathname).toBe('/sexton/table');
    expect(window.location.search).toBe('?owner=US&verdict=buried');
    expect(seen[0]!.name).toBe('table');
  });
  it('draws a folder address (GitHub Pages) without its trailing slash', () => {
    at('/sexton/census/');
    start();
    expect(window.location.pathname).toBe('/sexton/census');
    expect(seen[0]!.name).toBe('census');
  });
  it('follows a click on a link of the site without a reload, and Back and Forward', () => {
    at('/sexton/');
    start();
    document.body.innerHTML = '<a id="c" href="/sexton/census">Census</a><a id="s" href="/sexton/sat/27378">Ledger</a>';
    const push = vi.spyOn(window.history, 'pushState');
    const click = (id: string): boolean => document.getElementById(id)!.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    expect(click('c')).toBe(false);
    expect(push).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe('/sexton/census');
    expect(seen.at(-1)!.name).toBe('census');
    click('s');
    expect(seen.at(-1)).toMatchObject({ name: 'sat', norad: 27378 });
    // Back: the browser changes the address, then fires popstate.
    at('/sexton/census');
    window.dispatchEvent(new window.PopStateEvent('popstate'));
    expect(seen.at(-1)!.name).toBe('census');
    at('/sexton/');
    window.dispatchEvent(new window.PopStateEvent('popstate'));
    expect(seen.at(-1)!.name).toBe('churchyard');
  });
  it('leaves modified clicks, new-tab links, downloads, other sites and files to the browser', () => {
    at('/sexton/');
    start();
    document.body.innerHTML = '<a id="a" href="/sexton/census">x</a><a id="b" href="/sexton/census" target="_blank">x</a><a id="c" href="/sexton/register.json" download>x</a><a id="d" href="https://other.test/sexton/census">x</a><a id="e" href="/sexton/register.json">x</a>';
    const click = (id: string, init: MouseEventInit = {}): boolean => document.getElementById(id)!.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init }));
    const before = seen.length;
    for (const [id, init] of [['a', { ctrlKey: true }], ['a', { metaKey: true }], ['a', { shiftKey: true }], ['a', { button: 1 }], ['b', {}], ['c', {}], ['d', {}], ['e', {}]] as const) {
      expect(click(id, init), `${id} ${JSON.stringify(init)}`).toBe(true);
    }
    // The router drew nothing and cancelled nothing: each click was left to the browser.
    expect(seen).toHaveLength(before);
  });
  it('lets an in-page #fragment link scroll by itself, and still converts an old #/ link clicked later', () => {
    at('/sexton/census');
    start();
    document.body.innerHTML = '<a id="n" href="#census-notes">Notes</a>';
    const before = seen.length;
    expect(document.getElementById('n')!.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))).toBe(true);
    expect(seen).toHaveLength(before);
    at('/sexton/census#/table?owner=US');
    window.dispatchEvent(new window.Event('hashchange'));
    expect(window.location.pathname).toBe('/sexton/table');
    expect(window.location.search).toBe('?owner=US');
    expect(seen.at(-1)!.name).toBe('table');
  });
  it('navigate() to the page already shown replaces the entry instead of adding one', () => {
    at('/sexton/table?owner=US');
    start();
    const push = vi.spyOn(window.history, 'pushState');
    navigate('/sexton/table?owner=US');
    expect(push).not.toHaveBeenCalled();
    navigate('/sexton/census');
    expect(push).toHaveBeenCalledTimes(1);
  });
  it('internalHref only takes plain left clicks on pages of this site', () => {
    const here = { href: 'https://example.test/sexton/', origin: 'https://example.test', pathname: '/sexton/', search: '' } as Location;
    const a = (href: string, extra: Partial<HTMLAnchorElement> = {}): HTMLAnchorElement => ({ href: new URL(href, here.href).href, target: '', hasAttribute: () => false, ...extra }) as HTMLAnchorElement;
    const ev = (init: Partial<MouseEvent> = {}): MouseEvent => ({ defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...init }) as MouseEvent;
    expect(internalHref(ev(), a('/sexton/census?x=1#top'), here)).toBe('/sexton/census?x=1#top');
    expect(internalHref(ev({ defaultPrevented: true }), a('/sexton/census'), here)).toBeNull();
    expect(internalHref(ev(), a('/sexton/nope'), here)).toBeNull();
    expect(internalHref(ev(), a('/other/census'), here)).toBeNull();
    expect(internalHref(ev(), null, here)).toBeNull();
  });
});
