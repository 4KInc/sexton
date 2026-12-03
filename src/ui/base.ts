// The site's base path and the one place that writes an address inside the site. Vite sets BASE_URL in the browser. Vitest leaves it
// as "/" and plain Node (the build config imports this file) has no import.meta.env, so both get the site's own base, "/sexton/".
const raw = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL;
/** "/sexton/": every page of the site lives under it, on GitHub Pages and on Cloud Run. */
export const BASE: string = raw !== undefined && raw !== '/' && raw.startsWith('/') && raw.endsWith('/') ? raw : '/sexton/';
/** An address inside the site: hrefOf('') is "/sexton/", hrefOf('table', 'owner=US') is "/sexton/table?owner=US". */
export const hrefOf = (path: string, query = ''): string => `${BASE}${path}${query === '' ? '' : `?${query}`}`;
