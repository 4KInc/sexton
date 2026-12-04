// @vitest-environment happy-dom
// The parish view in a DOM: the unknown owner's title, and the download buttons.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { UiRegister } from '../src/ui/register.ts';
import { QUERY_EVENT } from '../src/ui/router.ts';
import { mountParish, parishCsv } from '../src/ui/views/parish.ts';
const ROOT = process.cwd();
const real = JSON.parse(readFileSync(join(ROOT, 'data/register.json'), 'utf8')) as UiRegister;
function page(): HTMLElement {
  document.body.innerHTML = '<h1 id="page-title">Parish: unknown</h1><div id="view"></div>';
  return document.getElementById('view')!;
}
describe('mountParish', () => {
  it('titles the unknown owner "Owner not given"', () => {
    const withOne: UiRegister = { ...real, records: real.records.map((r) => (r.norad === 32500 ? { ...r, owner: null } : r)) };
    const view = page();
    mountParish(view, withOne, 'owner', 'unknown');
    expect(document.getElementById('page-title')!.textContent).toBe('Parish: Owner not given');
    expect(document.title).toContain('Owner not given');
  });
  it('the CSV button saves the CSV of the page, with a byte-order mark and a plain file name', async () => {
    const view = page();
    const stop = mountParish(view, real, 'operator', 'JAXA');
    let blob: Blob | null = null;
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => {
      blob = b as Blob;
      return 'blob:x';
    });
    URL.revokeObjectURL = vi.fn();
    const names: string[] = [];
    const orig = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = orig(tag);
      if (tag === 'a') {
        (el as HTMLAnchorElement).click = () => names.push((el as HTMLAnchorElement).download);
      }
      return el;
    });
    view.querySelector<HTMLButtonElement>('[data-parish-csv]')!.click();
    expect(names).toEqual(['sexton-parish-operator-JAXA-2026-11-22.csv']);
    expect(await (blob as unknown as Blob).text()).toBe(`\uFEFF${parishCsv(real, 'operator', 'JAXA')}`);
    stop();
    vi.restoreAllMocks();
  });
  it('draws the page the address asks for (page= and size=), and keeps them in the address when the pager is used', () => {
    const view = page();
    window.history.replaceState(null, '', '/sexton/parish/owner/US?page=2&size=25');
    const stop = mountParish(view, real, 'owner', 'US', new URLSearchParams('page=2&size=25'));
    const rows = (): number => view.querySelectorAll('.parish-rows tbody tr').length;
    expect(rows()).toBe(25);
    expect(view.querySelector('#pager-range')!.textContent).toBe('Rows 26\u201350 of 181');
    let queries = 0;
    window.addEventListener(QUERY_EVENT, () => queries++);
    view.querySelector<HTMLButtonElement>('button[data-page="next"]')!.click();
    expect(window.location.search).toBe('?page=3&size=25');
    expect(view.querySelector('#pager-range')!.textContent).toBe('Rows 51\u201375 of 181');
    view.querySelector<HTMLButtonElement>('button[data-page="prev"]')!.click();
    view.querySelector<HTMLButtonElement>('button[data-page="prev"]')!.click();
    expect(window.location.search).toBe('?size=25');
    // The pager is drawn again after each change, so the select is looked up each time.
    const pick = (value: string): void => {
      const select = view.querySelector<HTMLSelectElement>('#page-size')!;
      select.value = value;
      select.dispatchEvent(new window.Event('change', { bubbles: true }));
    };
    pick('100');
    expect(rows()).toBe(100);
    expect(window.location.search).toBe('?size=100');
    pick('50');
    expect(window.location.search).toBe('');
    pick('all');
    expect(rows()).toBe(181);
    expect(window.location.search).toBe('?size=all');
    expect(queries).toBeGreaterThan(3);
    stop();
  });
  it('falls back to the first 50 rows for a bad page or size, and draws every row while the page prints', () => {
    const view = page();
    const stop = mountParish(view, real, 'owner', 'US', new URLSearchParams('page=zzz&size=7'));
    expect(view.querySelectorAll('.parish-rows tbody tr')).toHaveLength(50);
    window.dispatchEvent(new window.Event('beforeprint'));
    expect(view.querySelectorAll('.parish-rows tbody tr')).toHaveLength(181);
    expect(view.querySelector('#pager')).toBeNull();
    window.dispatchEvent(new window.Event('afterprint'));
    expect(view.querySelectorAll('.parish-rows tbody tr')).toHaveLength(50);
    expect(view.querySelector('#pager')).not.toBeNull();
    stop();
  });
  it('the list needs no listener', () => {
    const view = page();
    expect(() => mountParish(view, real, 'index', '')()).not.toThrow();
    expect(view.querySelector('.parish-list')).not.toBeNull();
  });
});
