// GitHub Pages has no fallback to the home page: the build writes a copy of index.html for each fixed route, and 404.html for the rest.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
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
  it('has 404.html as a copy of index.html, for the dynamic routes (sat/, parish/op/, parish/owner/)', () => {
    expect(read('404.html')).toBe(read('index.html'));
    for (const dynamic of ['sat', 'parish/op', 'parish/owner']) expect(existsSync(join(out, dynamic, 'index.html')), dynamic).toBe(false);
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
