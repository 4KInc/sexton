// Path routes under BASE (design 5.1), with the History API. An old #/... address is turned into its path form on load.
import { BASE, hrefOf } from './base.ts';

/** The parish register: the list, one sourced operator, or one SATCAT owner code (design 10). */
export type ParishScope = 'index' | 'operator' | 'owner';
export type Route =
  | { name: 'churchyard'; query: URLSearchParams }
  | { name: 'table'; query: URLSearchParams }
  | { name: 'sat'; norad: number; query: URLSearchParams }
  | { name: 'census'; query: URLSearchParams }
  | { name: 'method'; query: URLSearchParams }
  | { name: 'parish'; scope: ParishScope; key: string; query: URLSearchParams }
  | { name: 'notfound'; query: URLSearchParams };

/** The route for a list of path segments (already split, no base) and a query. Never throws. */
function routeOf(parts: string[], query: URLSearchParams): Route {
  if (parts.length === 0) return { name: 'churchyard', query };
  const [first, second] = parts;
  if (parts.length === 1) {
    if (first === 'table' || first === 'census' || first === 'method') return { name: first, query };
  }
  if (parts.length === 2 && first === 'sat' && /^\d+$/.test(second!)) {
    const norad = Number(second);
    if (Number.isSafeInteger(norad) && norad > 0) return { name: 'sat', norad, query };
  }
  if (first === 'parish') {
    if (parts.length === 1) return { name: 'parish', scope: 'index', key: '', query };
    const key = parts.length === 3 ? decode(parts[2]!) : null;
    if (key !== null && key !== '' && (second === 'op' || second === 'owner')) return { name: 'parish', scope: second === 'op' ? 'operator' : 'owner', key, query };
  }
  return { name: 'notfound', query };
}
const safeQuery = (raw: string): URLSearchParams => {
  try {
    return new URLSearchParams(raw.startsWith('?') ? raw.slice(1) : raw);
  } catch {
    return new URLSearchParams();
  }
};
/** Reads a path such as "/sexton/sat/27378" and a search such as "?verdict=buried". A trailing slash is allowed. Never throws. */
export function parsePath(pathname: string, search = ''): Route {
  const rest = pathname === BASE.slice(0, -1) ? '' : pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname.replace(/^\/+/, '');
  return routeOf(rest.split('/').filter((p) => p !== ''), safeQuery(search));
}
/** Reads an address of the site such as "/sexton/table?owner=US": the path and the query. */
export function parseHref(href: string): Route {
  const cut = href.search(/[?#]/);
  const path = cut < 0 ? href : href.slice(0, cut);
  const rest = cut < 0 ? '' : href.slice(cut);
  const q = rest.startsWith('?') ? rest.slice(0, rest.indexOf('#') < 0 ? undefined : rest.indexOf('#')) : '';
  return parsePath(path, q);
}
/** Reads an old location hash such as "#/sat/27378" or "#/?verdict=buried". Never throws. */
export function parseHash(hash: string): Route {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const q = raw.indexOf('?');
  const path = q < 0 ? raw : raw.slice(0, q);
  return routeOf(path.split('/').filter((p) => p !== ''), safeQuery(q < 0 ? '' : raw.slice(q + 1)));
}
/** The path form of an old "#/..." address, with its query kept ("#/table?owner=US" gives "/sexton/table?owner=US"); null for any other hash. */
export function legacyHref(hash: string): string | null {
  if (!hash.startsWith('#/')) return null;
  const raw = hash.slice(2);
  const q = raw.indexOf('?');
  const path = (q < 0 ? raw : raw.slice(0, q)).replace(/\/+$/, '');
  return `${BASE}${path}${q < 0 || raw.slice(q + 1) === '' ? '' : raw.slice(q)}`;
}
const decode = (part: string): string | null => {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
};
/** The nav item a route belongs to. A ledger belongs to none: it has a link back to where you came from. */
export const navRouteOf = (route: Route): string => (route.name === 'sat' ? '' : route.name);
/** The route at the address bar now. */
export const currentRoute = (): Route => parsePath(window.location.pathname, window.location.search);
/** The address of the page now, without the fragment: what a retry link must reload. */
export const currentHref = (): string => `${window.location.pathname}${window.location.search}`;
const NAVIGATE_EVENT = 'sexton:navigate';
/** Goes to an address of the site without a reload, as a link would. `replace` swaps the current history entry. */
export function navigate(href: string, replace = false): void {
  const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (replace || href === here) window.history.replaceState(null, '', href);
  else window.history.pushState(null, '', href);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}
/** A link click the router takes over: a plain left click on a link to a page of this site. Everything else keeps the browser's own behaviour. */
export function internalHref(event: MouseEvent, anchor: HTMLAnchorElement | null, here: Location): string | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  if (anchor === null || (anchor.target !== '' && anchor.target !== '_self') || anchor.hasAttribute('download')) return null;
  let url: URL;
  try {
    url = new URL(anchor.href, here.href);
  } catch {
    return null;
  }
  if (url.origin !== here.origin || !url.pathname.startsWith(BASE)) return null;
  if (url.pathname === here.pathname && url.search === here.search && url.hash !== '') return null;
  if (parsePath(url.pathname, url.search).name === 'notfound') return null;
  return `${url.pathname}${url.search}${url.hash}`;
}
/** Drops a trailing slash from a page other than the home page: GitHub Pages serves /sexton/table/ for the folder copy. */
export const withoutSlash = (pathname: string): string => (pathname.length > BASE.length && pathname.endsWith('/') ? pathname.replace(/\/+$/, '') : pathname);
/**
 * Calls `render` now and on every navigation: a link click, Back and Forward, and an old #/... address. Returns a function that stops listening.
 */
export function startRouter(render: (route: Route, isFirst: boolean) => void): () => void {
  let first = true;
  const tidy = (): void => {
    const old = legacyHref(window.location.hash);
    if (old !== null) window.history.replaceState(null, '', old);
    const clean = withoutSlash(window.location.pathname);
    if (clean !== window.location.pathname) window.history.replaceState(null, '', `${clean}${window.location.search}${window.location.hash}`);
  };
  const run = (): void => {
    tidy();
    render(currentRoute(), first);
    first = false;
  };
  const onClick = (event: MouseEvent): void => {
    const href = internalHref(event, (event.target as Element | null)?.closest?.('a') ?? null, window.location);
    if (href === null) return;
    event.preventDefault();
    navigate(href);
  };
  const onHashChange = (): void => {
    if (legacyHref(window.location.hash) !== null) run();
  };
  window.addEventListener('popstate', run);
  window.addEventListener(NAVIGATE_EVENT, run);
  window.addEventListener('hashchange', onHashChange);
  document.addEventListener('click', onClick);
  run();
  return () => {
    window.removeEventListener('popstate', run);
    window.removeEventListener(NAVIGATE_EVENT, run);
    window.removeEventListener('hashchange', onHashChange);
    document.removeEventListener('click', onClick);
  };
}
/** Fired after replaceQuery, so the nav can carry the new query. */
export const QUERY_EVENT = 'sexton:query';
/**
 * Writes a new query into the address bar without a navigation. The page is not redrawn, so the
 * focus stays where it is. The back button skips these changes on purpose.
 */
export function replaceQuery(query: URLSearchParams): void {
  const qs = query.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${qs === '' ? '' : `?${qs}`}${window.location.hash}`);
  window.dispatchEvent(new Event(QUERY_EVENT));
}
export { BASE, hrefOf };
