import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import type { Register } from './src/engine/types.ts';
import { checkCaseDir } from './scripts/check-cases.ts';
import { registerText } from './scripts/register-source.ts';
import { deepRoutes, FIXED_ROUTES } from './scripts/route-paths.ts';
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

/**
 * After a build that writes files: a copy of index.html for each fixed route, for every ledger (sat/<NORAD>) and for every operator and owner
 * page, so GitHub Pages answers each with 200. 404.html is the same file again, for any other path (a mistyped address, an operator whose name
 * has a slash): Pages serves it with status 404, and the app reads the path and draws the page or the not-found page. Every copy is the same
 * file, so the page without JavaScript is the same on all of them.
 */
function routeCopiesPlugin(): Plugin {
  let outDir = 'dist';
  let root = process.cwd();
  let write = true;
  return {
    name: 'sexton-route-copies',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
      write = config.build.write !== false;
    },
    closeBundle() {
      const index = join(outDir, 'index.html');
      // A build that stopped (a bad case file) wrote no index.html, and its own error is the one to show.
      if (!write || !existsSync(index)) return;
      const records = (JSON.parse(registerText(root).text) as Register).records;
      const folders = [...FIXED_ROUTES, ...deepRoutes(records)];
      for (const to of [...folders.map((r) => join(outDir, r, 'index.html')), join(outDir, '404.html')]) {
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
