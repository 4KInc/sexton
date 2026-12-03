// Path routes on the built site: direct load and reload of each route, the old #/ forms, real links, Back and Forward.
import { expect, test } from '@playwright/test';
import { open, ROUTES, settle } from './support.ts';
const TITLES: Record<string, RegExp> = {
  churchyard: /^Churchyard · Sexton$/,
  table: /^Table · Sexton$/,
  ledger: /^Ledger: NORAD 27378 · Sexton$/,
  'ledger with operator': /^Ledger: NORAD 41308 · Sexton$/,
  census: /^Census · Sexton$/,
  method: /^Method · Sexton$/,
  'parish list': /^Parish · Sexton$/,
  'parish operator': /^Parish: Intelsat · Sexton$/,
  'parish owner': /^Parish: JPN · Sexton$/,
};
for (const route of ROUTES) {
  test(`${route.name}: a direct load and a reload keep the clean address and draw the page`, async ({ page }) => {
    await open(page, route.path);
    const want = `/sexton/${route.path}`;
    expect(new URL(page.url()).pathname).toBe(want);
    expect(page.url()).not.toContain('#');
    await expect(page).toHaveTitle(TITLES[route.name]!);
    await page.reload();
    await settle(page, route.path);
    expect(new URL(page.url()).pathname).toBe(want);
    await expect(page).toHaveTitle(TITLES[route.name]!);
  });
  test(`${route.name}: the old #/ address becomes the path, with replaceState`, async ({ page }) => {
    await page.addInitScript((key) => window.sessionStorage.setItem(key, 'played'), 'sexton.intro');
    await page.goto(`./#/${route.path}`);
    await settle(page, route.path);
    const url = new URL(page.url());
    expect(url.pathname).toBe(`/sexton/${route.path}`);
    expect(url.hash).toBe('');
    await expect(page).toHaveTitle(TITLES[route.name]!);
    // replaceState: Back leaves the site, it does not return to the #/ form.
    const length = await page.evaluate(() => window.history.length);
    expect(length).toBeLessThanOrEqual(2);
  });
}
test('an old address keeps its query', async ({ page }) => {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, 'played'), 'sexton.intro');
  await page.goto('./#/table?owner=US&verdict=unquiet');
  await settle(page, 'table');
  const url = new URL(page.url());
  expect(url.pathname).toBe('/sexton/table');
  expect(url.searchParams.get('owner')).toBe('US');
  expect(url.searchParams.get('verdict')).toBe('unquiet');
  await page.goto('./#/?verdict=buried');
  await settle(page, '');
  expect(new URL(page.url()).search).toBe('?verdict=buried');
});
test('the nav links are real hrefs, and a click follows them without a reload, with Back and Forward', async ({ page }) => {
  await open(page, '');
  await page.evaluate(() => ((window as unknown as { __kept: number }).__kept = 1));
  const nav = page.locator('#nav-list a');
  await expect(nav.nth(2)).toHaveAttribute('href', '/sexton/census');
  await expect(nav.nth(1)).toHaveAttribute('href', '/sexton/table');
  await nav.nth(2).click();
  await expect(page).toHaveURL(/\/sexton\/census$/);
  await expect(page).toHaveTitle(/^Census/);
  await nav.nth(4).click();
  await expect(page).toHaveURL(/\/sexton\/method$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/sexton\/census$/);
  await expect(page).toHaveTitle(/^Census/);
  await page.goBack();
  await expect(page).toHaveURL(/\/sexton\/$/);
  await expect(page).toHaveTitle(/^Churchyard/);
  await page.goForward();
  await expect(page).toHaveURL(/\/sexton\/census$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/sexton\/method$/);
  await expect(page).toHaveTitle(/^Method/);
  // One page, never reloaded: the marker set before the first click is still there.
  expect(await page.evaluate(() => (window as unknown as { __kept?: number }).__kept)).toBe(1);
});
test('a ledger link in the table is a real href (open in a new tab and copy link work), and Cite this has the path address', async ({ page }) => {
  await open(page, 'sat/27378');
  await expect(page.locator('.ledger-section', { hasText: 'Cite this' })).toContainText('https://4kinc.github.io/sexton/sat/27378');
  await open(page, 'table?owner=US');
  const link = page.locator('a[href^="/sexton/sat/"]').first();
  const href = await link.getAttribute('href');
  expect(href).toMatch(/^\/sexton\/sat\/\d+$/);
  expect(await link.evaluate((a) => (a as HTMLAnchorElement).href)).toBe(new URL(href!, page.url()).href);
  // The address is a page of its own: opening it fresh draws that ledger.
  const fresh = await page.context().newPage();
  await fresh.addInitScript((key) => window.sessionStorage.setItem(key, 'played'), 'sexton.intro');
  await fresh.goto(new URL(href!, page.url()).href);
  await expect(fresh).toHaveTitle(/^Ledger: NORAD \d+ · Sexton$/);
  await fresh.close();
});
test('the focus moves to the page title after a link, as it did with hash routes', async ({ page }) => {
  await open(page, '');
  await page.locator('#nav-list a', { hasText: 'Census' }).click();
  await expect(page.locator('#page-title')).toBeFocused();
});
test('an unknown path draws the not-found page, not a blank one', async ({ page }) => {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, 'played'), 'sexton.intro');
  await page.goto('./no-such-page');
  await expect(page.locator('#page-title')).toHaveText('An empty plot');
});
