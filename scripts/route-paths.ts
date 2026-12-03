// The paths under /sexton/ that get their own copy of index.html on GitHub Pages (the build writes them; see vite.config.ts).
// Pages has no fallback to the home page, so a path with no file is served as 404.html: the app loads, but the status is 404.
// A copy makes the status 200 for the pages people link to: every ledger, and every operator and owner page. Pure: no file access.
import { parishGroups } from '../src/engine/parish.ts';
import type { SatRecord } from '../src/engine/types.ts';
/** The routes with a fixed path. */
export const FIXED_ROUTES = ['table', 'census', 'method', 'parish'] as const;
/** A key that can be a folder name: no slash, and not "." or "..". An operator name with a slash keeps the 404.html fallback. */
export const isFolderKey = (key: string): boolean => key !== '' && key !== '.' && key !== '..' && !/[\\/]/.test(key);
/**
 * Every ledger path (sat/<NORAD>, one for each object in the register), every operator path (parish/op/<key>) and every owner path
 * (parish/owner/<code>), as the folder names that hold index.html. The key is written as the address names it after the server
 * decodes it, so "parish/op/SES AMERICOM" answers /sexton/parish/op/SES%20AMERICOM.
 */
export function deepRoutes(records: readonly SatRecord[]): string[] {
  const { operators, owners } = parishGroups(records);
  return [
    ...records.map((r) => `sat/${r.norad}`),
    ...operators.filter((o) => isFolderKey(o.key)).map((o) => `parish/op/${o.key}`),
    ...owners.filter((o) => isFolderKey(o.key)).map((o) => `parish/owner/${o.key}`),
  ];
}
