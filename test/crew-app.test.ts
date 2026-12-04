// The Kiro Crew app crew/sexton-verger: its copies of the Sexton power's server, register and case files are byte for byte the same,
// its manifest and agent parse, the agent can only read and call the five Sexton tools, and the weekly job ships off.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
const ROOT = process.cwd();
const APP = join(ROOT, 'crew/sexton-verger');
const POWER = join(ROOT, 'powers/sexton');
const bytes = (p: string): Buffer => readFileSync(p);
const json = (p: string): Record<string, unknown> => JSON.parse(readFileSync(p, 'utf8')) as Record<string, unknown>;
describe('crew/sexton-verger: copies of powers/sexton', () => {
  it('has the same server, licence file and register, byte for byte', () => {
    const pairs: [string, string][] = [
      ['mcp/sexton-mcp.mjs', 'server/sexton-mcp.mjs'],
      ['mcp/THIRD_PARTY_LICENSES.txt', 'server/THIRD_PARTY_LICENSES.txt'],
      ['data/register.json', 'data/register.json'],
    ];
    for (const [copy, source] of pairs) expect(bytes(join(APP, copy)).equals(bytes(join(POWER, source))), copy).toBe(true);
  });
  it('has exactly the same case files as the power, none extra or missing, each identical', () => {
    const source = readdirSync(join(POWER, 'data/cases')).sort();
    const copy = readdirSync(join(APP, 'data/cases')).sort();
    expect(source.length).toBeGreaterThan(0);
    expect(copy).toEqual(source);
    for (const f of source) expect(bytes(join(APP, 'data/cases', f)).equals(bytes(join(POWER, 'data/cases', f))), f).toBe(true);
  });
});
describe('crew/sexton-verger: manifest and agent', () => {
  const app = json(join(APP, 'app.json'));
  const agent = json(join(APP, 'agents/verger.json'));
  it('names the app, its agent, its skill and its icon, and the files exist', () => {
    expect(app['name']).toBe('sexton-verger');
    expect(app['version']).toBe('0.1.0');
    expect(app['displayName']).toBe('Sexton Verger');
    expect(String(app['description'])).toMatch(/Read-only\.$/);
    expect(app['author']).toBe('Sexton');
    expect(app['agents']).toEqual(['agents/verger.json']);
    expect(app['skills']).toEqual(['skills/verger']);
    for (const f of ['assets/icon.png', 'skills/verger/SKILL.md', 'README.md']) expect(existsSync(join(APP, f)), f).toBe(true);
    expect(app['iconPath']).toBe('assets/icon.png');
  });
  it('ships one weekly job, disabled, with the cron permission declared', () => {
    const crons = app['crons'] as Record<string, unknown>[];
    expect(crons).toHaveLength(1);
    expect(crons[0]).toMatchObject({ name: 'sexton-verger-weekly', cron_expr: '0 3 * * 1', agent: 'verger', enabled: false, silent: true, persistent_session: false });
    expect(app['permissions']).toEqual({ cron: true });
  });
  it('gives the agent fs_read and the five Sexton tools only: no write tool, no shell tool', () => {
    const want = ['fs_read', '@sexton/is_buried', '@sexton/census', '@sexton/explain', '@sexton/list', '@sexton/parish'];
    expect(agent['name']).toBe('verger');
    expect(agent['tools']).toEqual(want);
    expect(agent['allowedTools']).toEqual(want);
    expect(agent['includeMcpJson']).toBe(false);
    for (const t of [...(agent['tools'] as string[]), ...(agent['allowedTools'] as string[])]) expect(t).not.toMatch(/write|shell|bash|execute|edit/i);
  });
  it('starts the server from {APP_ROOT} paths in the agent file, not in app.json', () => {
    const servers = agent['mcpServers'] as Record<string, { command: string; args: string[] }>;
    expect(servers['sexton']).toEqual({
      command: 'node',
      args: ['{APP_ROOT}/mcp/sexton-mcp.mjs', '--register', '{APP_ROOT}/data/register.json', '--cases', '{APP_ROOT}/data/cases'],
    });
    expect(app).not.toHaveProperty('mcpServers');
  });
});
