// The parish list (task 3): the full width, columns, one line per entry, and a short page.
import { expect, test } from '@playwright/test';
import { open } from './support.ts';
const SIZES = [
  { width: 1440, height: 900, ops: '3', owners: '8', maxHeight: Math.round(1.6 * 900) },
  { width: 768, height: 1024, ops: '2', owners: '4', maxHeight: Math.round(2.6 * 1024) },
  { width: 390, height: 844, ops: '1', owners: '2', maxHeight: Math.round(4.2 * 844) },
] as const;
for (const size of SIZES) {
  test(`at ${size.width} px the operators run in ${size.ops} column(s), the owner codes in ${size.owners}, one line each, in a short page`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await open(page, 'parish');
    // The number of columns is the number of distinct left edges among the list's entries.
    const columns = await page.evaluate(() => ({
      ops: String(new Set([...document.querySelectorAll('[data-parish="operators"] li')].map((li) => Math.round(li.getBoundingClientRect().left))).size),
      owners: String(new Set([...document.querySelectorAll('[data-parish="owners"] li')].map((li) => Math.round(li.getBoundingClientRect().left))).size),
      opsWidth: document.querySelector('[data-parish="operators"]')!.getBoundingClientRect().width,
      mainWidth: document.querySelector('main')!.getBoundingClientRect().width,
    }));
    expect(columns.ops).toBe(size.ops);
    expect(columns.owners).toBe(size.owners);
    expect(columns.opsWidth, 'the list uses the full content width').toBeGreaterThan(columns.mainWidth - 80);
    const lines = await page.evaluate(() => [...document.querySelectorAll('.parish-list li')].map((li) => ({ h: li.getBoundingClientRect().height, name: li.querySelector('.parish-name')!.textContent, title: li.querySelector('a')!.getAttribute('title') })));
    expect(lines.length).toBeGreaterThan(50);
    for (const l of lines) {
      expect(l.h, `${l.name} wraps`).toBeLessThan(40);
      expect(l.title, 'the title holds the full name').toBe(l.name);
    }
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(height, `${height} px tall`).toBeLessThanOrEqual(size.maxHeight);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
  });
}
test('at 1440 no operator name is cut', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'parish');
  const cut = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.parish-name')].filter((n) => n.scrollWidth > n.clientWidth).map((n) => n.textContent));
  expect(cut).toEqual([]);
});
test('a cut name keeps its full text in the title (at 1280 px the longest is cut)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, 'parish');
  const cut = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-parish="operators"] .parish-name')].filter((n) => n.scrollWidth > n.clientWidth).map((n) => ({ text: n.textContent, title: n.closest('a')!.title, href: n.closest('a')!.getAttribute('href') })));
  expect(cut.length).toBeGreaterThan(0);
  for (const c of cut) {
    expect(c.title).toBe(c.text);
    expect(c.href).toMatch(/^\/sexton\/parish\/op\//);
  }
});
test('every link reads as its name and its count, shows the count as a bare number, and goes to its page; the label is once per list', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'parish');
  const isro = page.getByRole('link', { name: 'ISRO, 10 retired payloads', exact: true });
  await expect(isro).toHaveAttribute('href', '/sexton/parish/op/ISRO');
  await expect(isro.locator('.parish-count')).toHaveText('10');
  const owner = page.getByRole('link', { name: 'US, 181 retired payloads', exact: true });
  await expect(owner).toHaveAttribute('href', '/sexton/parish/owner/US');
  await expect(page.getByRole('link', { name: 'JAXA, 2 retired payloads', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'NASA, 1 retired payload', exact: true })).toBeVisible();
  // One label over each list, hidden from a screen reader (the links say it), and none inside a cell.
  await expect(page.locator('.parish-unit')).toHaveCount(2);
  await expect(page.locator('.parish-unit').first()).toHaveText('Retired payloads');
  expect(await page.locator('.parish-row').evaluateAll((rows) => rows.filter((r) => /Retired payloads/.test((r as HTMLElement).innerText)).length)).toBe(0);
});
// A group page (task 3): the verdict summary, then the payloads in a compact table paged like the table page.
test('parish/owner/US at 1440 is under about two screens, with the summary and the first payloads on the first screen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'parish/owner/US');
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height, `${height} px tall`).toBeLessThanOrEqual(1800);
  for (const sel of ['[data-parish-part="onOrAfter"]', '.parish-rows tbody tr']) {
    const box = await page.locator(sel).first().boundingBox();
    expect(box!.y, sel).toBeLessThan(900);
  }
  await expect(page.locator('.parish-rows tbody tr')).toHaveCount(50);
  const hrefs = await page.locator('.parish-rows tbody th a[href^="/sexton/sat/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
  expect(hrefs).toHaveLength(50);
  expect(await page.locator('.parish-rows thead th').allInnerTexts()).toEqual(['Name', 'NORAD id', 'Verdict', 'Perigee above GEO (km)']);
});
test('the pager pages the payloads, keeps page= and size= in the address, and a reload or a direct load shows the same page', async ({ page }) => {
  await open(page, 'parish/owner/US');
  // From the keyboard (a click does not focus a button in Safari): focus stays on "Next" while the rows change.
  await page.locator('button[data-page="next"]').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/sexton\/parish\/owner\/US\?page=2$/);
  await expect(page.locator('#pager-range')).toHaveText('Rows 51\u2013100 of 181');
  await expect(page.locator('button[data-page="next"]')).toBeFocused();
  await page.locator('#page-size').selectOption('25');
  await expect(page).toHaveURL(/\?size=25$/);
  await expect(page.locator('.parish-rows tbody tr')).toHaveCount(25);
  await page.locator('button[data-page="next"]').click();
  await expect(page).toHaveURL(/\?page=2&size=25$/);
  await page.reload();
  await expect(page.locator('#pager-range')).toHaveText('Rows 26\u201350 of 181');
  await open(page, 'parish/owner/US?page=4&size=50');
  await expect(page.locator('#pager-range')).toHaveText('Rows 151\u2013181 of 181');
  await page.locator('#page-size').selectOption('all');
  await expect(page.locator('.parish-rows tbody tr')).toHaveCount(181);
  await expect(page).toHaveURL(/\?size=all$/);
  await open(page, 'parish/owner/US?size=7&page=abc');
  await expect(page.locator('.parish-rows tbody tr')).toHaveCount(50);
});
test('on a phone the group page is one column about four screens tall at most, with no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'parish/owner/US');
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height, `${height} px tall`).toBeLessThanOrEqual(Math.round(4.2 * 844));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('a small operator page shows all its payloads, a pager that says so, and the source link of each', async ({ page }) => {
  await open(page, 'parish/op/Intelsat');
  await expect(page.locator('.parish-rows tbody tr')).toHaveCount(4);
  await expect(page.locator('#pager-range')).toHaveText('Rows 1\u20134 of 4');
  await expect(page.locator('.parish-rows .row-source')).toHaveCount(4);
  await expect(page.locator('.parish-rows tbody th a[href^="/sexton/sat/"]')).toHaveCount(4);
});
