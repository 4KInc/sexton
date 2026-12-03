// GitHub Pages has no fallback to the home page: the build writes a copy of index.html for each fixed route, and 404.html for the rest.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { parishGroups } from '../src/engine/parish.ts';
import type { Register } from '../src/engine/types.ts';
import { deepRoutes, FIXED_ROUTES, isFolderKey } from '../scripts/route-paths.ts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const register = JSON.parse(readFileSync(join(ROOT, 'data/register.json'), 'utf8')) as Register;
describe('the built site on GitHub Pages', () => {
  let out = '';
  const read = (f: string): string => readFileSync(join(out, f), 'utf8');
  beforeAll(async () => {
    out = mkdtempSync(join(tmpdir(), 'sexton-routes-'));
    await build({ root: ROOT, logLevel: 'silent', build: { outDir: out, emptyOutDir: true } });
  }, 90_000);
  afterAll(() => rmSync(out, { recursive: true, force: true }));
  it('has a folder copy of index.html for each fixed route, so it returns 200', () => {
    const index = read('index.html');
    for (const route of ['table', 'census', 'method', 'parish']) expect(read(`${route}/index.html`), route).toBe(index);
  });
  it('has 404.html as a copy of index.html, for any other path, and no copy at the folders that only hold others', () => {
    expect(read('404.html')).toBe(read('index.html'));
    for (const parent of ['sat', 'parish/op', 'parish/owner']) expect(existsSync(join(out, parent, 'index.html')), parent).toBe(false);
  });
  it('has a copy for every object in the register (sat/<NORAD>), so every ledger answers 200', () => {
    expect(register.records.length).toBeGreaterThan(1000);
    const index = read('index.html');
    for (const r of register.records) expect(read(`sat/${r.norad}/index.html`), `sat/${r.norad}`).toBe(index);
  });
  it('has a copy for every operator and every owner code (parish/op/<key>, parish/owner/<code>) that can be a folder name', () => {
    const { operators, owners } = parishGroups(register.records);
    expect(operators.length).toBeGreaterThan(20);
    expect(owners.length).toBeGreaterThan(40);
    const index = read('index.html');
    for (const o of operators.filter((g) => isFolderKey(g.key))) expect(read(`parish/op/${o.key}/index.html`), `parish/op/${o.key}`).toBe(index);
    for (const o of owners.filter((g) => isFolderKey(g.key))) expect(read(`parish/owner/${o.key}/index.html`), `parish/owner/${o.key}`).toBe(index);
    // Every key in the register today can be a folder name, so no parish page falls back to a 404.
    expect([...operators, ...owners].filter((g) => !isFolderKey(g.key))).toEqual([]);
    expect(read('parish/owner/US/index.html')).toBe(index);
  });
  it('lists exactly the fixed routes and the deep routes, once each', () => {
    const routes = [...FIXED_ROUTES, ...deepRoutes(register.records)];
    expect(new Set(routes).size).toBe(routes.length);
    expect(routes.filter((r) => r.startsWith('sat/'))).toHaveLength(register.records.length);
  });
  it('still holds the page without JavaScript on every copy: the headline, the census and a real link to the method page', () => {
    for (const f of ['index.html', 'table/index.html', 'census/index.html', 'method/index.html', 'parish/index.html', '404.html']) {
      const html = read(f);
      expect(html, f).toContain('class="static-register"');
      expect(html, f).toContain('href="/sexton/method"');
      expect(html, f).toContain('<noscript>');
      expect(html, f).not.toMatch(/src="\.|href="\.\.?\//);
      expect(html, f).toMatch(/src="\/sexton\/assets\/index-[^"]+\.js"/);
    }
  });
  it('keeps register.json and og-cover.png at the site root', () => {
    expect(existsSync(join(out, 'register.json'))).toBe(true);
    expect(existsSync(join(out, 'og-cover.png'))).toBe(true);
  });
  it('leaves the og: and twitter: image addresses as they are', () => {
    const html = read('index.html');
    expect(html).toContain('property="og:image" content="https://4kinc.github.io/sexton/og-cover.png"');
    expect(html).toContain('property="og:image" content="https://4kinc.github.io/sexton/og-cover.png"');
    expect(html).toContain('name="twitter:image" content="https://4kinc.github.io/sexton/og-cover.png"');
  });
});
