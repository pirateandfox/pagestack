// Collection entries and globals straight from storage, for host pages rendered on the editor's
// server (see live.mjs). The collection name is the editor's collection id, a global's its id.
//
// With a store that knows its head commit (GitHub), what was read is kept until the branch moves,
// and the head is asked at most once a second, so a page that lists four collections and shows two
// globals costs two requests.
import { AsyncLocalStorage } from 'node:async_hooks';
import { collections, globals, storage } from './context';
import { parseMarkdown } from '../core/frontmatter';

export interface LiveEntry { id: string; collection: string; data: Record<string, any>; body: string; filePath: string }

const HEAD_TTL = 1000;
let headCheck: { at: number; sha: Promise<string> } | null = null;
let cached: { sha: string; byName: Map<string, Promise<LiveEntry[]>> } | null = null;

async function currentHead(now: number): Promise<string | null> {
  const s = storage();
  if (!s.head) return null;
  if (!headCheck || now - headCheck.at > HEAD_TTL) headCheck = { at: now, sha: s.head() };
  try { return await headCheck.sha; } catch { headCheck = null; return null; }
}

function toEntries(name: string, dir: string, files: { name: string; content: string }[]): LiveEntry[] {
  return files.filter((f) => f.name.endsWith('.md')).map((f) => {
    const { data, body } = parseMarkdown(f.content);
    return { id: f.name.slice(0, -3), collection: name, data, body, filePath: `${dir}/${f.name}` };
  });
}

async function read(name: string, dir: string): Promise<LiveEntry[]> {
  return toEntries(name, dir, await storage().readDir(dir));
}

/**
 * Every collection at one commit, in one request where the store allows it: a page usually lists
 * more than one (a footer, related items), and on a fresh server each separate read is a round trip.
 */
function readAll(sha: string): Map<string, Promise<LiveEntry[]>> {
  const s = storage();
  const names = Object.keys(collections);
  const byName = new Map<string, Promise<LiveEntry[]>>();
  if (!s.readDirs) return byName; // each collection read when first asked for
  const all = s.readDirs(names.map((n) => collections[n].dir), sha);
  for (const n of names) byName.set(n, all.then((r) => toEntries(n, collections[n].dir, r[collections[n].dir] ?? [])));
  for (const p of byName.values()) p.catch(() => {}); // collections nobody asked for yet: no unhandled rejection
  return byName;
}

export async function liveCollection(name: string, now = Date.now()): Promise<LiveEntry[] | null> {
  const c = Object.hasOwn(collections, name) ? collections[name] : null;
  if (!c) return null;
  const sha = await currentHead(now);
  if (!sha) return read(name, c.dir);
  if (cached?.sha !== sha) cached = { sha, byName: readAll(sha) };
  let entries = cached.byName.get(name);
  if (!entries) {
    entries = read(name, c.dir);
    cached.byName.set(name, entries);
  }
  const mine = entries;
  // A failed read is not kept: the next request tries again.
  mine.catch(() => { if (cached?.byName.get(name) === mine) cached.byName.delete(name); });
  return entries;
}

let cachedGlobals: { sha: string; files: Promise<Record<string, string | null>> } | null = null;

/**
 * A global's JSON as stored now, or null when the editor doesn't know the id, the file is missing or
 * isn't valid JSON: the host then shows the copy it was built with rather than a broken header.
 * At a head commit every global is read in one request, since a header and a footer render together.
 * Parsed on each call, so a component that changes what it gets can't change it for the next one.
 */
export async function liveGlobalFile(id: string, now = Date.now()): Promise<unknown> {
  const g = Object.hasOwn(globals, id) ? globals[id] : null;
  if (!g) return null;
  const sha = await currentHead(now);
  let files: Promise<Record<string, string | null>>;
  if (!sha) files = storage().readFiles([g.file]); // local storage: the working tree, read every time
  else {
    if (cachedGlobals?.sha !== sha) {
      const mine = { sha, files: storage().readFiles([...new Set(Object.values(globals).map((x) => x.file))], sha) };
      // A failed read is not kept: the next request tries again.
      mine.files.catch(() => { if (cachedGlobals === mine) cachedGlobals = null; });
      cachedGlobals = mine;
    }
    files = cachedGlobals.files;
  }
  const raw = (await files)[g.file];
  if (typeof raw !== 'string') return null;
  try { return JSON.parse(raw); } catch { return null; }
}

interface Scope { entries(name: string): Promise<LiveEntry[] | null>; global(id: string): Promise<unknown> }

/**
 * Runs `run` with live.mjs's `liveEntries` and `liveGlobal` giving what is stored, for that request
 * alone: its whole render, streamed parts included. Anything else in the process must keep getting
 * null. In dev the same process runs the site's getStaticPaths, and a stored entry has no rendered
 * HTML, so a post page built from one came out blank. Kept on globalThis because dev can load this
 * module twice; the readers are set each time, so a reloaded module's shape always matches.
 */
export function withLive<T>(run: () => T): T {
  const g = globalThis as {
    __PS_LIVE_SCOPE__?: AsyncLocalStorage<Scope>;
    __PS_LIVE__?: (name: string) => Promise<LiveEntry[] | null> | null;
    __PS_LIVE_GLOBAL__?: (id: string) => Promise<unknown> | null;
  };
  const scope = (g.__PS_LIVE_SCOPE__ ??= new AsyncLocalStorage<Scope>());
  g.__PS_LIVE__ = (name) => scope.getStore()?.entries(name) ?? null;
  g.__PS_LIVE_GLOBAL__ = (id) => scope.getStore()?.global(id) ?? null;
  return scope.run({ entries: (name) => liveCollection(name), global: (id) => liveGlobalFile(id) }, run);
}
