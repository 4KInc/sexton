// The counts the docs state must equal the counts measured from the repository.
// Fix a failure with: npm run stamp-counts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROPS_FILE, ROOT, STAMPED_FILES, format, measureTests, propertyCalls, propertyTable, stampProps, stampedFiles, staticCounts, statedCounts } from '../scripts/counts.ts';
import type { CountKey } from '../scripts/counts.ts';
import { TOOL_NAMES } from '../scripts/mcp/server.ts';
const counting = process.env['SEXTON_COUNTING'] === '1';
const fix = 'Run `npm run stamp-counts`.';
describe('stated counts', () => {
  const measured = staticCounts();
  const stated = statedCounts();
  it('every stamped file holds at least one marked count, and every key is known', () => {
    expect(stampedFiles().slice(0, 2)).toEqual(['README.md', 'docs/kiro-usage.md']);
    for (const file of stampedFiles()) expect(stated.some((s) => s.file === file), `${file} has no <!-- count:KEY --> mark`).toBe(true);
    for (const s of stated) expect(Object.keys({ ...measured, tests: 0 }), `${s.file}: unknown key ${s.key}`).toContain(s.key);
  });
  it('every stated static count equals the measured one', () => {
    for (const s of stated) {
      if (s.key === 'tests') continue;
      const want = format(measured[s.key as Exclude<CountKey, 'tests'>], s.style);
      expect(s.text, `${s.file}: count:${s.key} says "${s.text}", the repository has ${want}. ${fix}`).toBe(want);
    }
  });
  it('the property table in docs/kiro-usage.md is the one generated from the test code, and it covers every fc.assert call', () => {
    const calls = propertyCalls();
    expect(calls.reduce((n, c) => n + c.total, 0)).toBe(measured.props);
    expect(calls.length).toBe(measured.propFiles);
    expect(JSON.stringify(calls)).not.toContain('(no test title found)');
    const doc = readFileSync(join(ROOT, PROPS_FILE), 'utf8');
    expect(stampProps(doc, propertyTable()), `the property table is stale. ${fix}`).toBe(doc);
    expect(doc).not.toContain('TODO(owner)');
  });
  it('stampProps replaces only the block between its markers, and refuses a file without them', () => {
    expect(stampProps('a\n<!-- props:start -->\nold\n<!-- props:end -->\nb', 'NEW')).toBe('a\n<!-- props:start -->\nNEW\n<!-- props:end -->\nb');
    expect(() => stampProps('no markers', 'NEW')).toThrow(/markers/);
  });
  it('the MCP tool count agrees across the server, the Kiro config and the power', () => {
    expect(TOOL_NAMES.length).toBe(measured.tools);
    const config = JSON.parse(readFileSync(join(ROOT, '.kiro/settings/mcp.json'), 'utf8')) as { mcpServers: { sexton: { autoApprove: string[] } } };
    expect([...config.mcpServers.sexton.autoApprove].sort()).toEqual([...TOOL_NAMES].sort());
    const bundle = readFileSync(join(ROOT, 'powers/sexton/server/sexton-mcp.mjs'), 'utf8');
    for (const name of TOOL_NAMES) expect(bundle, `the power's server lacks ${name}`).toContain(`server.registerTool("${name}"`);
  });
  it('no test count is typed outside a mark (the dated CI run is history, not a current count)', () => {
    for (const file of stampedFiles()) {
      const marked = readFileSync(join(ROOT, file), 'utf8').replace(/<!-- count:[^>]*-->[^<]*<!-- \/count -->/g, 'N');
      for (const line of marked.split('\n')) {
        if (line.includes('45353477849') || line.includes('46768818545')) continue;
        expect(line, `${file}: a test count is typed, not stamped`).not.toMatch(/\b\d[\d,]* (Vitest and fast-check )?tests\b/);
      }
    }
  });
  it.skipIf(counting)(
    'the stated test and test-file totals equal what Vitest runs',
    () => {
      const run = measureTests();
      for (const s of stated.filter((x) => x.key === 'tests' || x.key === 'files')) {
        const want = format(s.key === 'tests' ? run.tests : run.files, s.style);
        expect(s.text, `${s.file}: count:${s.key} says "${s.text}", Vitest ran ${want}. ${fix}`).toBe(want);
      }
      expect(run.files).toBe(measured.files);
    },
    120_000,
  );
});
