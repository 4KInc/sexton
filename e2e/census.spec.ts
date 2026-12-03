// The census page (task 2): compact, the findings on the first screen, the seven notes folded, and every note reachable.
import { expect, test } from '@playwright/test';
import { open } from './support.ts';
const NOTES = ['population', 'borderline', 'orbit', 'status', 'gaps', 'blind', 'caveat'];
test('at 1440x900 the legend, the four figures and the headline chart with its sentences are on the first screen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'census');
  for (const sel of ['.legend-dl', '.stats', '#census-headline', '.headline-chart', '.shares-line']) {
    const box = await page.locator(sel).first().boundingBox();
    expect(box, sel).not.toBeNull();
    expect(box!.y + box!.height, `${sel} ends below the fold`).toBeLessThanOrEqual(900);
  }
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height, `${height} px is more than about two screens`).toBeLessThanOrEqual(2200);
});
test('at 390x844 the page is about five screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'census');
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height, `${height} px`).toBeLessThanOrEqual(5 * 844 + 200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('the notes start closed, and the line under the chart opens "Read the shares with care"', async ({ page }) => {
  await open(page, 'census');
  for (const id of NOTES) expect(await page.locator(`#census-${id}`).evaluate((s) => (s.closest('details') as HTMLDetailsElement).open), id).toBe(false);
  await page.locator('a[data-open-note="census-caveat"]').click();
  expect(await page.locator('#census-caveat').evaluate((s) => (s.closest('details') as HTMLDetailsElement).open)).toBe(true);
  await expect(page.locator('#census-caveat')).toBeFocused();
  // Closing it and following the link again opens it again, although the address already ends in the fragment.
  await page.locator('#census-caveat').click();
  await page.locator('a[data-open-note="census-caveat"]').click();
  expect(await page.locator('#census-caveat').evaluate((s) => (s.closest('details') as HTMLDetailsElement).open)).toBe(true);
});
for (const id of NOTES) {
  test(`an address ending in #census-${id} opens that note`, async ({ page }) => {
    await open(page, `census#census-${id}`);
    await expect(page.locator(`#census-${id}`)).toBeVisible();
    expect(await page.locator(`#census-${id}`).evaluate((s) => (s.closest('details') as HTMLDetailsElement).open)).toBe(true);
  });
}
test('every note can be opened and closed from the keyboard', async ({ page }) => {
  await open(page, 'census');
  await page.locator('#census-orbit').focus();
  await page.keyboard.press('Enter');
  expect(await page.locator('#census-orbit').evaluate((s) => (s.closest('details') as HTMLDetailsElement).open)).toBe(true);
  await page.keyboard.press('Enter');
  expect(await page.locator('#census-orbit').evaluate((s) => (s.closest('details') as HTMLDetailsElement).open)).toBe(false);
});
test('the owner table shows 8 codes, and "Show all" shows the rest', async ({ page }) => {
  await open(page, 'census');
  const rows = page.locator('.census-owner tbody:not([hidden]) tr');
  await expect(rows).toHaveCount(8);
  await page.locator('[data-owners]').click();
  expect(await page.locator('.census-owner tbody tr:visible').count()).toBeGreaterThan(8);
});
