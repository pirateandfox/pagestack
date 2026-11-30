import { beforeEach, describe, expect, it, vi } from 'vitest';
import { liveGlobal } from '../live.mjs';

// Globals rendered by the editor (headers, footers) must come from storage, not the JSON the
// editor's build inlined: otherwise a change made since shows on the public site but not in the editor.
const store = vi.hoisted(() => ({
  head: 'h1' as string | null,
  files: {
    'src/data/menus.json': '{"items":["Stored"]}',
    'src/data/site.json': '{"name":"Stored site"}',
    'src/data/broken.json': '{nope',
  } as Record<string, string>,
  calls: { head: 0, readFiles: 0 },
  reads: [] as { paths: string[]; ref?: string }[],
  fail: false,
}));
vi.mock('../src/server/context', () => ({
  collections: {},
  globals: {
    menus: { label: 'Menus', file: 'src/data/menus.json', fields: {} },
    site: { label: 'Site', file: 'src/data/site.json', fields: {} },
    broken: { label: 'Broken', file: 'src/data/broken.json', fields: {} },
    gone: { label: 'Gone', file: 'src/data/gone.json', fields: {} },
  },
  storage: () => ({
    ...(store.head === null ? {} : { head: async () => { store.calls.head++; return store.head!; } }),
    readFiles: async (paths: string[], ref?: string) => {
      store.calls.readFiles++;
      store.reads.push({ paths, ref });
      if (store.fail) throw new Error('GitHub is down');
      return Object.fromEntries(paths.map((p) => [p, store.files[p] ?? null]));
    },
  }),
}));
const { liveGlobalFile, withLive } = await import('../src/server/live');

const built = { menus: { items: ['Built'] }, site: { name: 'Built site' } };
let clock = 1_000_000;
beforeEach(() => {
  store.calls = { head: 0, readFiles: 0 }; store.reads = []; store.fail = false; store.head = `h${clock}`;
  clock += 60_000;
  vi.spyOn(Date, 'now').mockReturnValue(clock);
});

describe('liveGlobal (what host components import)', () => {
  beforeEach(() => { delete (globalThis as any).__PS_LIVE_GLOBAL__; delete (globalThis as any).__PS_LIVE_SCOPE__; });

  it('is the imported file when the editor is not loaded (the public build)', async () => {
    expect(await liveGlobal('menus', built.menus)).toBe(built.menus);
  });

  it('is the stored file inside an editor request, and the imported file outside it', async () => {
    expect(await withLive(() => liveGlobal('menus', built.menus))).toEqual({ items: ['Stored'] });
    expect(await liveGlobal('menus', built.menus), 'another request in the same process').toBe(built.menus);
  });

  it('falls back for an unknown id, a missing file, invalid JSON or a failed read', async () => {
    expect(await withLive(() => liveGlobal('nope', built.menus))).toBe(built.menus);
    expect(await withLive(() => liveGlobal('gone', built.menus))).toBe(built.menus);
    expect(await withLive(() => liveGlobal('broken', built.menus))).toBe(built.menus);
    store.head = 'down'; store.fail = true;
    vi.spyOn(Date, 'now').mockReturnValue(clock + 5000); // past the head check's second
    expect(await withLive(() => liveGlobal('menus', built.menus))).toBe(built.menus);
  });

  it('falls back when the reader throws', async () => {
    (globalThis as any).__PS_LIVE_GLOBAL__ = () => { throw new Error('x'); };
    expect(await liveGlobal('menus', built.menus)).toBe(built.menus);
  });
});

describe('live globals on the editor server', () => {
  it('a header and a footer in one request cost one read, at the head commit', async () => {
    const [menus, site] = await withLive(() => Promise.all([liveGlobal('menus', built.menus), liveGlobal('site', built.site)]));
    expect(menus).toEqual({ items: ['Stored'] });
    expect(site).toEqual({ name: 'Stored site' });
    expect(store.calls.readFiles).toBe(1);
    expect(store.reads[0].ref).toBe(store.head);
    expect(store.reads[0].paths.sort()).toEqual(['src/data/broken.json', 'src/data/gone.json', 'src/data/menus.json', 'src/data/site.json']);
  });

  it('reads again only when the branch moves', async () => {
    await liveGlobalFile('menus', clock);
    await liveGlobalFile('site', clock + 200);
    await liveGlobalFile('menus', clock + 1500); // head asked again, unchanged
    expect(store.calls).toEqual({ head: 2, readFiles: 1 });
    store.head = 'saved'; store.files['src/data/menus.json'] = '{"items":["Edited"]}';
    expect(await liveGlobalFile('menus', clock + 3000)).toEqual({ items: ['Edited'] });
    expect(store.calls).toEqual({ head: 3, readFiles: 2 });
    store.files['src/data/menus.json'] = '{"items":["Stored"]}';
  });

  it('does not keep a failed read', async () => {
    store.fail = true;
    await expect(liveGlobalFile('menus', clock)).rejects.toThrow();
    store.fail = false;
    expect(await liveGlobalFile('menus', clock + 100)).toEqual({ items: ['Stored'] });
    expect(store.calls.readFiles).toBe(2);
  });

  it('gives each caller its own copy', async () => {
    const a = (await liveGlobalFile('menus', clock)) as { items: string[] };
    a.items.push('changed by a component');
    expect(await liveGlobalFile('menus', clock + 10)).toEqual({ items: ['Stored'] });
  });

  it('without a head to compare, reads just that file every time (local storage is the working tree)', async () => {
    store.head = null;
    await liveGlobalFile('menus', clock);
    await liveGlobalFile('menus', clock + 1);
    expect(store.reads).toEqual([{ paths: ['src/data/menus.json'], ref: undefined }, { paths: ['src/data/menus.json'], ref: undefined }]);
  });
});
