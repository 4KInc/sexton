import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import type { Register } from './src/engine/types.ts';
import { checkCaseDir } from './scripts/check-cases.ts';
import { registerText } from './scripts/register-source.ts';
import { fillIndexHtml } from './scripts/static-page.ts';

const BASE = '/sexton/';

/** Serves and emits register.json: data/register.json, or the fixture marked as sample data. */
function registerPlugin(): Plugin {
  let root = process.cwd();
  return {
    name: 'sexton-register',
    configResolved(config) {
      root = config.root;
    },
    // The page without JavaScript, written from the register (scripts/static-page.ts). The app replaces it on start.
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return fillIndexHtml(html, JSON.parse(registerText(root).text) as Register, BASE);
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        if (path === `${BASE}register.json` || path === '/register.json') {
          res.setHeader('Content-Type', 'application/json');
          res.end(registerText(root).text);
        } else {
          next();
        }
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'register.json', source: registerText(root).text });
      // The link-preview image (og:image in index.html): the Devpost cover, 1200 by 630, at a fixed address on the site.
      this.emitFile({ type: 'asset', fileName: 'og-cover.png', source: readFileSync(join(root, 'docs/images/devpost-cover.png')) });
    },
  };
}

/** The routes with a fixed path. GitHub Pages has no fallback to the home page, so each gets its own copy of index.html (a 200, not a 404). */
export const FIXED_ROUTES = ['table', 'census', 'method', 'parish'] as const;
/**
 * After a build that writes files: <route>/index.html for each fixed route, and 404.html for every other path (a ledger at sat/<NORAD>, an
 * operator or owner page, a mistyped address). GitHub Pages serves 404.html for those, and the app reads the path and draws the right page.
 * Every copy is the same file, so the page without JavaScript is the same on all of them.
 */
function routeCopiesPlugin(): Plugin {
  let outDir = 'dist';
  let write = true;
  return {
    name: 'sexton-route-copies',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      write = config.build.write !== false;
    },
    closeBundle() {
      const index = join(outDir, 'index.html');
      // A build that stopped (a bad case file) wrote no index.html, and its own error is the one to show.
      if (!write || !existsSync(index)) return;
      for (const to of [...FIXED_ROUTES.map((r) => join(outDir, r, 'index.html')), join(outDir, '404.html')]) {
        mkdirSync(dirname(to), { recursive: true });
        copyFileSync(index, to);
      }
    },
  };
}
/** Stops the build, naming the file, when a case file in data/cases/ is bad. SEXTON_CASES_DIR is for tests. */
function casesPlugin(): Plugin {
  let root = process.cwd();
  return {
    name: 'sexton-cases',
    configResolved(config) {
      root = config.root;
    },
    buildStart() {
      const dir = process.env.SEXTON_CASES_DIR ?? `${root}/data/cases`;
      try {
        checkCaseDir(dir);
      } catch (error) {
        this.error(error instanceof Error ? error.message : String(error));
      }
    },
  };
}
export default defineConfig({
  base: BASE,
  plugins: [registerPlugin(), casesPlugin(), routeCopiesPlugin()],
});
