// The site's own small store, for what must not be in the repo: the people who can sign in, the
// keys the editor generates or is given (signing secret, GitHub App key, email keys), settings, and
// form submissions. On Cloudflare it is the site's D1 database (one per site, in the owner's
// account, free plan); in `astro dev` and on a Node server it is a JSON file.
//
// Values are JSON text under a key, each with a version number, so two saves at once can't
// overwrite each other (`put` with the version that was read throws StaleWrite when it moved on).
import { StaleWrite } from './storage';

export interface Stored { value: string; version: number }

export interface Submission {
  id: string;
  /** The form's name, as the site sent it (`_form`), or "contact". */
  form: string;
  /** The page it was sent from. */
  page: string;
  /** ms since epoch */
  created: number;
  /** Field name -> value, as sent. */
  data: Record<string, string>;
  /** What happened to the email: "sent", "off" (no email set up) or an error message. */
  email: string;
  read: boolean;
}

export interface SiteStore {
  readonly kind: 'd1' | 'file' | 'memory';
  get(key: string): Promise<Stored | null>;
  /** `expect`: the version read, or null for "must not exist yet". Returns the new version. */
  put(key: string, value: string, expect: number | null): Promise<number>;
  delete(key: string): Promise<void>;
  addSubmission(s: Submission): Promise<void>;
  /** Newest first; `before` is a `created` value from the previous page. */
  listSubmissions(opts: { limit: number; before?: number }): Promise<Submission[]>;
  updateSubmission(id: string, change: Partial<Pick<Submission, 'email' | 'read'>>): Promise<void>;
  deleteSubmission(id: string): Promise<void>;
  unreadSubmissions(): Promise<number>;
}

/** Reads JSON under `key`, changes it and saves it, retrying when someone else saved in between. */
export async function update<T>(store: SiteStore, key: string, empty: () => T, change: (v: T) => T | Promise<T>, tries = 4): Promise<T> {
  for (let i = 0; ; i++) {
    const got = await store.get(key);
    const next = await change(got ? (JSON.parse(got.value) as T) : empty());
    try { await store.put(key, JSON.stringify(next), got?.version ?? null); return next; }
    catch (e) { if (!(e instanceof StaleWrite) || i >= tries - 1) throw e; }
  }
}

export async function getJson<T>(store: SiteStore, key: string): Promise<T | null> {
  const got = await store.get(key);
  return got ? (JSON.parse(got.value) as T) : null;
}

// ---- in memory (tests) and the file store built on it ----

interface Snapshot { kv: Record<string, Stored>; submissions: Submission[] }

export class MemoryStore implements SiteStore {
  readonly kind: 'memory' | 'file' = 'memory';
  protected state: Snapshot = { kv: {}, submissions: [] };
  protected async load(): Promise<void> {}
  protected async save(): Promise<void> {}
  async get(key: string) { await this.load(); const s = this.state.kv[key]; return s ? { ...s } : null; }
  async put(key: string, value: string, expect: number | null) {
    await this.load();
    const cur = this.state.kv[key];
    if ((cur?.version ?? null) !== expect) throw new StaleWrite(key);
    const version = (cur?.version ?? 0) + 1;
    this.state.kv[key] = { value, version };
    await this.save();
    return version;
  }
  async delete(key: string) { await this.load(); delete this.state.kv[key]; await this.save(); }
  async addSubmission(s: Submission) { await this.load(); this.state.submissions.push(structuredClone(s)); await this.save(); }
  async listSubmissions({ limit, before }: { limit: number; before?: number }) {
    await this.load();
    return this.state.submissions.filter((s) => before === undefined || s.created < before).sort((a, b) => b.created - a.created).slice(0, limit).map((s) => structuredClone(s));
  }
  async updateSubmission(id: string, change: Partial<Pick<Submission, 'email' | 'read'>>) {
    await this.load();
    const s = this.state.submissions.find((x) => x.id === id);
    if (s) { Object.assign(s, change); await this.save(); }
  }
  async deleteSubmission(id: string) { await this.load(); this.state.submissions = this.state.submissions.filter((s) => s.id !== id); await this.save(); }
  async unreadSubmissions() { await this.load(); return this.state.submissions.filter((s) => !s.read).length; }
}

/** A JSON file, for `astro dev` and Node servers. Not for many writers at once; one server is fine. */
export class FileStore extends MemoryStore {
  readonly kind = 'file' as const;
  private loaded = false;
  constructor(private file: string) { super(); }
  protected async load() {
    const fs = await import('node:fs/promises');
    try { this.state = JSON.parse(await fs.readFile(this.file, 'utf8')); } catch (e: any) { if (e.code !== 'ENOENT') throw e; }
    this.state.kv ??= {}; this.state.submissions ??= [];
    this.loaded = true;
  }
  protected async save() {
    if (!this.loaded) return;
    const fs = await import('node:fs/promises');
    const path = await import('node:path');
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    // It holds the signing key and people's details: never let it be committed by accident.
    await fs.writeFile(path.join(path.dirname(this.file), '.gitignore'), '*\n', { flag: 'wx' }).catch(() => {});
    const tmp = `${this.file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(this.state, null, 2) + '\n', { mode: 0o600 });
    await fs.rename(tmp, this.file);
  }
}

// ---- Cloudflare D1 ----

/** The parts of a D1 binding we use (so tests can pass a stand-in). */
export interface D1Like {
  prepare(sql: string): { bind(...v: unknown[]): D1Stmt } & D1Stmt;
  batch?(stmts: D1Stmt[]): Promise<unknown>;
}
interface D1Stmt {
  first<T = any>(): Promise<T | null>;
  all<T = any>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta?: { changes?: number } }>;
}

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS ps_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, ver INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS ps_submissions (id TEXT PRIMARY KEY, form TEXT NOT NULL, page TEXT NOT NULL, created INTEGER NOT NULL, data TEXT NOT NULL, email TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS ps_submissions_created ON ps_submissions (created)',
];

export class D1Store implements SiteStore {
  readonly kind = 'd1' as const;
  private ready: Promise<void> | null = null;
  constructor(private db: D1Like) {}
  /** Tables are made on first use, so a new site needs no migration step. */
  private init() {
    this.ready ??= (async () => { for (const sql of SCHEMA) await this.db.prepare(sql).run(); })();
    this.ready.catch(() => { this.ready = null; });
    return this.ready;
  }
  async get(key: string) {
    await this.init();
    const row = await this.db.prepare('SELECT v, ver FROM ps_kv WHERE k = ?').bind(key).first<{ v: string; ver: number }>();
    return row ? { value: row.v, version: row.ver } : null;
  }
  async put(key: string, value: string, expect: number | null) {
    await this.init();
    const res = expect === null
      ? await this.db.prepare('INSERT INTO ps_kv (k, v, ver) VALUES (?, ?, 1) ON CONFLICT (k) DO NOTHING').bind(key, value).run()
      : await this.db.prepare('UPDATE ps_kv SET v = ?, ver = ver + 1 WHERE k = ? AND ver = ?').bind(value, key, expect).run();
    if (!res.meta?.changes) throw new StaleWrite(key);
    return expect === null ? 1 : expect + 1;
  }
  async delete(key: string) { await this.init(); await this.db.prepare('DELETE FROM ps_kv WHERE k = ?').bind(key).run(); }
  async addSubmission(s: Submission) {
    await this.init();
    await this.db.prepare('INSERT INTO ps_submissions (id, form, page, created, data, email, read) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(s.id, s.form, s.page, s.created, JSON.stringify(s.data), s.email, s.read ? 1 : 0).run();
  }
  async listSubmissions({ limit, before }: { limit: number; before?: number }) {
    await this.init();
    const stmt = before === undefined
      ? this.db.prepare('SELECT * FROM ps_submissions ORDER BY created DESC LIMIT ?').bind(limit)
      : this.db.prepare('SELECT * FROM ps_submissions WHERE created < ? ORDER BY created DESC LIMIT ?').bind(before, limit);
    const { results } = await stmt.all<any>();
    return results.map((r) => ({ id: r.id, form: r.form, page: r.page, created: r.created, data: JSON.parse(r.data), email: r.email, read: !!r.read }));
  }
  async updateSubmission(id: string, change: Partial<Pick<Submission, 'email' | 'read'>>) {
    await this.init();
    if (change.email !== undefined) await this.db.prepare('UPDATE ps_submissions SET email = ? WHERE id = ?').bind(change.email, id).run();
    if (change.read !== undefined) await this.db.prepare('UPDATE ps_submissions SET read = ? WHERE id = ?').bind(change.read ? 1 : 0, id).run();
  }
  async deleteSubmission(id: string) { await this.init(); await this.db.prepare('DELETE FROM ps_submissions WHERE id = ?').bind(id).run(); }
  async unreadSubmissions() {
    await this.init();
    return (await this.db.prepare('SELECT COUNT(*) AS n FROM ps_submissions WHERE read = 0').first<{ n: number }>())?.n ?? 0;
  }
}

export function newId(prefix = ''): string {
  const b = new Uint8Array(10); crypto.getRandomValues(b);
  return prefix + [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}
