import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { D1Store, MemoryStore, update, type D1Like, type SiteStore } from '../src/core/sitestore';
import { StaleWrite } from '../src/core/storage';

/** A stand-in for a D1 binding on top of SQLite. */
export function fakeD1(): D1Like {
  const db = new DatabaseSync(':memory:');
  const stmt = (sql: string, args: unknown[] = []) => ({
    bind: (...v: unknown[]) => stmt(sql, v),
    async first() { return (db.prepare(sql).get(...(args as any[])) as any) ?? null; },
    async all() { return { results: db.prepare(sql).all(...(args as any[])) as any[] }; },
    async run() { const r = db.prepare(sql).run(...(args as any[])); return { meta: { changes: Number(r.changes) } }; },
  });
  return { prepare: (sql: string) => stmt(sql) } as unknown as D1Like;
}

for (const [name, make] of [['memory', () => new MemoryStore()], ['d1', () => new D1Store(fakeD1())]] as [string, () => SiteStore][]) {
  describe(`site store (${name})`, () => {
    it('stores values with versions and refuses a stale write', async () => {
      const s = make();
      expect(await s.get('a')).toBeNull();
      expect(await s.put('a', '1', null)).toBe(1);
      await expect(s.put('a', 'x', null)).rejects.toBeInstanceOf(StaleWrite);
      expect(await s.put('a', '2', 1)).toBe(2);
      await expect(s.put('a', 'x', 1)).rejects.toBeInstanceOf(StaleWrite);
      expect(await s.get('a')).toEqual({ value: '2', version: 2 });
      await s.delete('a');
      expect(await s.get('a')).toBeNull();
    });

    it('update() re-applies a change when someone saved in between', async () => {
      const s = make();
      await s.put('n', '1', null);
      let first = true;
      const out = await update<number>(s, 'n', () => 0, async (v) => {
        if (first) { first = false; await s.put('n', '10', 1); } // another save lands mid-change
        return v + 1;
      });
      expect(out).toBe(11);
      expect(JSON.parse((await s.get('n'))!.value)).toBe(11);
    });

    it('keeps submissions newest first, a page at a time', async () => {
      const s = make();
      for (let i = 1; i <= 5; i++) await s.addSubmission({ id: `s${i}`, form: 'contact', page: '/', created: i * 1000, data: { name: `N${i}` }, email: 'off', read: false });
      const page1 = await s.listSubmissions({ limit: 2 });
      expect(page1.map((x) => x.id)).toEqual(['s5', 's4']);
      const page2 = await s.listSubmissions({ limit: 2, before: page1[1].created });
      expect(page2.map((x) => x.id)).toEqual(['s3', 's2']);
      expect(page2[0].data).toEqual({ name: 'N3' });
      await s.updateSubmission('s5', { read: true, email: 'sent' });
      expect((await s.listSubmissions({ limit: 1 }))[0]).toMatchObject({ read: true, email: 'sent' });
      expect(await s.unreadSubmissions()).toBe(4);
      await s.deleteSubmission('s4');
      expect((await s.listSubmissions({ limit: 10 })).map((x) => x.id)).toEqual(['s5', 's3', 's2', 's1']);
    });
  });
}
