// The parish list (task 3): the full width, columns, one line per entry, and a short page.
import { expect, test } from '@playwright/test';
import { open } from './support.ts';
const SIZES = [
  { width: 1440, height: 900, ops: '4', owners: '8', maxHeight: Math.round(1.6 * 900) },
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
    const lines = await page.evaluate(() => [...document.querySelectorAll('.parish-list li')].map((li) => ({ h: li.getBoundingClientRect().height, name: li.querySelector('a')!.textContent, title: li.querySelector('a')!.getAttribute('title') })));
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
test('a cut name keeps its full text in the title, and every link keeps its name and goes to its page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'parish');
  const cut = await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>('[data-parish="operators"] a')].filter((a) => a.scrollWidth > a.clientWidth).map((a) => ({ text: a.textContent, title: a.title, href: a.getAttribute('href') })));
  expect(cut.length).toBeGreaterThan(0);
  for (const c of cut) {
    expect(c.title).toBe(c.text);
    expect(c.href).toMatch(/^\/sexton\/parish\/op\//);
  }
  const owner = page.getByRole('link', { name: /^US\b/ });
  await expect(owner.first()).toHaveAttribute('href', '/sexton/parish/owner/US');
  await expect(owner.first().locator('xpath=..')).toContainText('181');
});
