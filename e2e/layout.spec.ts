// R15.4: no sideways scroll at 390 px, and the chart or the key numbers inside the first screen.
import { expect, test } from '@playwright/test';
import { open, PHONE, ROUTES, VIEWPORTS } from './support.ts';

/** The main picture or the key numbers of each route, which must start inside the first screen (design.md steering, Layout). */
const FIRST_SCREEN: Record<string, string> = {
  churchyard: 'svg.chart',
  table: '.ag-root, table.register-table',
  ledger: '.ledger-head .readings',
  'ledger with operator': '.ledger-head .readings',
  census: '.stats',
  method: '.method h2, #view h2',
  'parish list': '.parish-list',
  'parish operator': '.parish-table',
  'parish owner': '.parish-table',
};

for (const route of ROUTES) {
  test(`no sideways scroll at 390 px: ${route.name}`, async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, route.hash);
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
    expect(scrollWidth, `${route.name}: the page is ${scrollWidth} px wide on a ${innerWidth} px screen`).toBeLessThanOrEqual(innerWidth);
  });
}

for (const route of ROUTES) {
  for (const viewport of VIEWPORTS) {
    test(`the first screen shows the picture or the key numbers: ${route.name} at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await open(page, route.hash);
      const selector = FIRST_SCREEN[route.name]!;
      const box = await page.locator(selector).first().boundingBox();
      expect(box, `${route.name}: nothing matches ${selector}`).not.toBeNull();
      // At least 80 px of the element is above the fold.
      expect(box!.y, `${route.name}: ${selector} starts ${Math.round(box!.y)} px down a ${viewport.height} px screen`).toBeLessThan(viewport.height - 80);
    });
  }
}

// The headline is two deliberate lines: the figure, then the sentence. A phrase of the sentence never breaks in the middle.
for (const width of [1440, 1280, 1024, 390]) {
  test(`the headline is two lines and breaks only between phrases at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await open(page, '#/');
    const box = await page.evaluate(() => {
      const figure = document.querySelector('.headline-figure')!.getBoundingClientRect();
      const label = document.querySelector('.headline-label')!.getBoundingClientRect();
      const phrases = [...document.querySelectorAll('.headline-phrase')].map((p) => {
        const r = p.getBoundingClientRect();
        return { height: r.height, lineHeight: parseFloat(getComputedStyle(p).lineHeight), text: p.textContent };
      });
      return { figureBottom: figure.bottom, labelTop: label.top, labelHeight: label.height, labelLine: parseFloat(getComputedStyle(document.querySelector('.headline-label')!).lineHeight), phrases };
    });
    expect(box.labelTop, 'the sentence sits under the figure').toBeGreaterThanOrEqual(box.figureBottom - 1);
    if (width >= 1024) expect(box.labelHeight, 'the sentence is one line on a wide screen').toBeLessThan(box.labelLine * 1.6);
    expect(box.phrases).toHaveLength(3);
    for (const p of box.phrases) expect(p.height, `"${p.text}" breaks inside the phrase`).toBeLessThan(p.lineHeight * 1.6);
  });
}
test('the opening still counts the headline up to the final figure', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, '#/?demo=1', { keepIntro: true });
  const figure = page.locator('.headline-figure');
  await expect(figure).toHaveText('36 of 131', { timeout: 20_000 });
  await expect(figure).not.toHaveAttribute('aria-hidden', 'true');
});
