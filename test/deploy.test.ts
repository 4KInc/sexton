// The Cloud Run deploy files: a pinned image tag, an ignore file that allows three paths, one nginx server with the headers at server
// level, and a deploy script that names no project, account or address. The smoke script is run against a small local server.
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
const ROOT = process.cwd();
const read = (f: string): string => readFileSync(join(ROOT, f), 'utf8');
const code = (f: string): string[] => read(f).split('\n').map((l) => l.trim()).filter((l) => l !== '' && !l.startsWith('#'));
describe('deploy/Dockerfile', () => {
  const lines = code('deploy/Dockerfile');
  it('starts from a pinned nginx-unprivileged tag, never latest', () => {
    const from = lines.filter((l) => l.startsWith('FROM '));
    expect(from).toEqual(['FROM nginxinc/nginx-unprivileged:1.30.6-alpine']);
    expect(read('deploy/Dockerfile')).not.toMatch(/latest/i);
    expect(from[0]).toMatch(/^FROM [\w./-]+:\d+\.\d+\.\d+(-[a-z0-9.]+)?$/);
  });
  it('copies the config and dist/ to the right places, exposes 8080 and builds nothing', () => {
    expect(lines).toContain('COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf');
    expect(lines).toContain('COPY dist/ /usr/share/nginx/html/sexton/');
    expect(lines).toContain('EXPOSE 8080');
    expect(lines.some((l) => /^RUN\b/.test(l))).toBe(false);
  });
});
describe('.gcloudignore', () => {
  it('ignores everything and then allows only the Dockerfile, deploy/nginx.conf and dist/', () => {
    const lines = code('.gcloudignore');
    expect(lines[0]).toBe('*');
    const allowed = lines.slice(1);
    expect(allowed.every((l) => l.startsWith('!'))).toBe(true);
    // A folder has to be allowed before the file inside it, so deploy/ and dist/** appear beside their paths.
    expect(allowed.map((l) => l.slice(1)).sort()).toEqual(['Dockerfile', 'deploy/', 'deploy/nginx.conf', 'dist/', 'dist/**'].sort());
    const paths = new Set(allowed.map((l) => l.slice(1).replace(/\/\*\*$/, '').replace(/\/$/, '').split('/')[0]));
    expect([...paths].sort()).toEqual(['Dockerfile', 'deploy', 'dist']);
  });
});
describe('deploy/nginx.conf', () => {
  const conf = read('deploy/nginx.conf');
  const lines = code('deploy/nginx.conf');
  it('is one server block listening on 8080, with the three base directives', () => {
    expect(conf.match(/^\s*server\s*\{/gm)).toHaveLength(1);
    for (const d of ['listen 8080;', 'server_tokens off;', 'absolute_redirect off;', 'include /etc/nginx/mime.types;']) expect(lines, d).toContain(d);
  });
  it('sends the two headers at server level only, with always, and no location sets a header', () => {
    const headers = lines.filter((l) => l.startsWith('add_header'));
    expect(headers).toEqual(['add_header X-Content-Type-Options nosniff always;', 'add_header Referrer-Policy strict-origin-when-cross-origin always;']);
    const firstLocation = lines.findIndex((l) => l.startsWith('location'));
    for (const h of headers) expect(lines.indexOf(h)).toBeLessThan(firstLocation);
  });
  it('compresses text, CSS, JS, JSON and SVG', () => {
    const types = lines.find((l) => l.startsWith('gzip_types'))!;
    for (const t of ['text/plain', 'text/css', 'application/javascript', 'application/json', 'image/svg+xml']) expect(types).toContain(t);
    expect(lines).toContain('gzip on;');
  });
  it('redirects / (302) and /sexton (301), keeps assets a year, keeps HTML out of the cache, and 404s the rest', () => {
    expect(conf).toMatch(/location = \/ \{\s*return 302 \/sexton\/;/);
    expect(conf).toMatch(/location = \/sexton \{\s*return 301 \/sexton\/;/);
    expect(conf).toMatch(/location \^~ \/sexton\/assets\/ \{\s*expires 1y;/);
    expect(conf).toMatch(/location ~ \^\/sexton\/\.\*\\\.html\$ \{\s*expires -1;/);
    expect(conf).toMatch(/location \/sexton\/ \{[^}]*try_files \$uri \$uri\/ \/sexton\/index\.html;/);
    // Files stay exact: a missing asset, register.json or image is a 404, never the home page.
    expect(conf).toMatch(/location ~\* \^\/sexton\/\.\+\\\.\(json\|png[^)]*\)\$ \{\s*try_files \$uri =404;/);
    expect(conf).toMatch(/location \/ \{\s*return 404;/);
  });
  it('comments every block in plain words', () => {
    const raw = read('deploy/nginx.conf').split('\n');
    raw.forEach((l, i) => {
      if (/^\s*(server|location)\b/.test(l)) expect(raw.slice(Math.max(0, i - 4), i).some((p) => p.trim().startsWith('#')), l).toBe(true);
    });
  });
});
describe('the deploy and smoke scripts', () => {
  const files = ['scripts/deploy-cloud-run.sh', 'scripts/smoke-cloud-run.sh', 'deploy/Dockerfile', 'deploy/nginx.conf', '.gcloudignore'];
  it('stop when PROJECT is unset, default the region, name the service and build before staging', () => {
    const s = read('scripts/deploy-cloud-run.sh');
    expect(s).toContain('set -euo pipefail');
    expect(s).toContain(': "${PROJECT:?');
    expect(s).toContain('REGION="${REGION:-us-central1}"');
    expect(s).toContain('SERVICE="sexton"');
    expect(s.indexOf('npm run build')).toBeLessThan(s.indexOf('mktemp -d'));
    for (const f of ['dist/index.html', 'dist/register.json']) expect(s).toContain(f);
    for (const flag of ['--allow-unauthenticated', '--port 8080', '--min-instances 0', '--max-instances 2', '--memory 256Mi']) expect(s).toContain(flag);
    const run = spawnSync('bash', [join(ROOT, 'scripts/deploy-cloud-run.sh')], { env: { PATH: process.env['PATH'] ?? '' }, encoding: 'utf8' });
    expect(run.status).not.toBe(0);
    expect(run.stderr).toMatch(/PROJECT/);
  });
  it('hold no project ID, account or service address (the README may name the public short address)', () => {
    for (const f of [...files, 'README.md']) {
      const raw = read(f);
      const text = f === 'README.md' ? raw.split('https://sexton-lwmxdereeq-uc.a.run.app').join('') : raw;
      expect(text, f).not.toMatch(/\.run\.app/);
      expect(raw, f).not.toMatch(/sexton-\d{6,}\./);
      expect(raw, f).not.toMatch(/quick-catcher/);
      expect(raw, f).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    }
  });
});
describe('scripts/smoke-cloud-run.sh', () => {
  type Handler = (req: IncomingMessage, res: ServerResponse) => void;
  /** A stand-in for the deployed service. `broken` names one behaviour to get wrong. */
  const service = (broken: string | null): Handler => (req, res) => {
    const url = req.url ?? '';
    const set = (status: number, headers: Record<string, string>, body = ''): void => {
      res.writeHead(status, { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', ...headers });
      res.end(body);
    };
    if (url === '/') return set(broken === 'root' ? 200 : 302, { Location: '/sexton/' });
    if (url === '/sexton') return set(301, { Location: '/sexton/' });
    if (url === '/sexton/') return set(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-cache' }, '<script src="/sexton/assets/index-abc.js"></script>');
    if (url === '/sexton/register.json') return set(200, { 'Content-Type': broken === 'json' ? 'text/plain' : 'application/json' }, '{}');
    if (url === '/sexton/og-cover.png') return set(200, { 'Content-Type': 'image/png' }, 'x');
    if (url === '/sexton/assets/index-abc.js') return set(200, { 'Content-Type': 'application/javascript', 'Cache-Control': broken === 'cache' ? 'no-cache' : 'max-age=31536000' }, '1');
    if (url === '/sexton/sat/27378') return broken === 'deep' ? set(404, { 'Content-Type': 'text/html' }) : set(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-cache' }, '<html></html>');
    return set(broken === '404' ? 200 : 404, { 'Content-Type': 'text/plain' });
  };
  const smoke = async (broken: string | null): Promise<{ status: number | null; out: string }> => {
    const server = createServer(service(broken));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as { port: number }).port;
    try {
      const run = await new Promise<{ status: number | null; out: string }>((resolve) => {
        // spawn, not spawnSync: this process must stay free to answer the script's requests.
        const p = spawn('bash', [join(ROOT, 'scripts/smoke-cloud-run.sh'), `http://127.0.0.1:${port}`]);
        let out = '';
        p.stdout.on('data', (d: Buffer) => (out += d.toString()));
        p.stderr.on('data', (d: Buffer) => (out += d.toString()));
        p.on('close', (status) => resolve({ status, out }));
      });
      return run;
    } finally {
      server.close();
    }
  };
  it('needs an address', () => {
    expect(spawnSync('bash', [join(ROOT, 'scripts/smoke-cloud-run.sh')], { encoding: 'utf8' }).status).not.toBe(0);
  });
  it.each([[null, 0], ['root', 1], ['json', 1], ['cache', 1], ['404', 1], ['deep', 1]] as const)('against a service with fault %s exits %i', async (fault, want) => {
    const run = await smoke(fault);
    expect(run.status, run.out).toBe(want);
  }, 60_000);
});
