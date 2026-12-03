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
