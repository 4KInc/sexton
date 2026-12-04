// The README's media: the recorded opening and three stills, saved in docs/img/, and the video line (the YouTube demo).
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
describe('README top media', () => {
  it('has the live link, then the video line, then the opening GIF', () => {
    const lines = readme.split('\n').filter((l) => l !== '');
    const i = lines.findIndex((l) => l.startsWith('**Live site:**'));
    expect(i).toBeGreaterThan(0);
    expect(lines[i + 1]).toBe('Video: https://youtu.be/kTUCk83Lw3A');
    expect(lines[i + 2]).toContain('](docs/img/opening.gif)');
  });
  it('keeps the GIF under 3 MB and the GIF header intact', () => {
    const gif = join(ROOT, 'docs/img/opening.gif');
    expect(statSync(gif).size).toBeLessThan(3_000_000);
    expect(readFileSync(gif).subarray(0, 6).toString('latin1')).toMatch(/^GIF8[79]a$/);
  });
  it('shows a ledger with Cite this, the census and the print view, each a PNG that exists', () => {
    for (const f of ['ledger.png', 'census.png', 'exhumation-report.png']) {
      expect(readme).toContain(`](docs/img/${f})`);
      expect(readFileSync(join(ROOT, 'docs/img', f)).subarray(1, 4).toString('latin1')).toBe('PNG');
    }
    expect(readme).toContain('with Cite this');
    expect(readme).toContain('exhumation report (print view)');
  });
});
