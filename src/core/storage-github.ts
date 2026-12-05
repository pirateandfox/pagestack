// GitHub adapter: reads single files through the Contents API and folders through GraphQL, writes one commit per save through the Git Data
// API (blobs -> tree -> commit -> ref). Optionally commits to a fresh branch and opens a pull
// request instead of touching the target branch ("preview before publish").
//
// The token lives only on the server (GITHUB_TOKEN or options.github.token).
//
// Uploads wait on a side branch until the next save brings them along in its one commit, then the
// branch goes away. Keeping them in the repo rather than in memory means an upload and the save
// after it can land on different server instances (Workers), and a restart loses nothing.
import type { CommitResult, DirFile, FileChange, PendingChanges, Revision, Storage } from './storage';
import { fromBase64, isSha, safeRelPath, StaleWrite, toBase64 } from './storage';

export interface GitHubOptions {
  /** "owner/name" */
  repo: string;
  /** Branch to read from and (unless pullRequest) commit to. */
  branch?: string;
  /** Commit to a new branch and open a PR against `branch` instead of committing directly. */
  pullRequest?: boolean;
  /**
   * The branch the public site builds from. Saves go to `branch` (staging) and only Go live
   * moves them here. Leave out to have saves go straight to `branch`.
   */
  live?: string;
  /** A token, or a function giving a fresh one (the site's GitHub App mints one an hour). */
  token: string | (() => Promise<string>);
  apiBase?: string;
  /** Injected for tests. */
  fetch?: typeof fetch;
  /** Commit author shown in git history. */
  author?: { name: string; email: string };
}

const UPLOADS = 'pagestack-uploads';

/** Blob contents by git hash. A hash names exactly one content, so entries never go stale. */
const blobs = new Map<string, string>();
const BLOB_CACHE_MAX = 2000;
function remember(oid: string, text: string) {
  if (blobs.size >= BLOB_CACHE_MAX) blobs.delete(blobs.keys().next().value!);
  blobs.set(oid, text);
}

/** Files per request when a folder can't be read in one. */
const BATCH = 50;
/** Where a folder listing too long for GitHub to return whole stops. */
const LIST_MAX = 10_000;
const BLOB = '... on Blob { oid text isBinary isTruncated }';
/** A folder's files, and `depth` levels of subfolders. */
const treeFields = (depth: number): string => `... on Tree { entries { name type object { ${BLOB}${depth > 0 ? ` ${treeFields(depth - 1)}` : ''} } } }`;

function flatten(entries: any[], prefix = ''): { name: string; object: any }[] {
  return entries.flatMap((e) => e.type === 'blob' ? [{ name: prefix + e.name, object: e.object }]
    : e.type === 'tree' && e.object?.entries ? flatten(e.object.entries, `${prefix}${e.name}/`) : []);
}

/** Without a byte order mark, as the other reads (TextDecoder) return it: `expect` compares the two. */
const clean = (text: string) => text.replace(/^\uFEFF/, '');

class GraphQLError extends Error {
  /** `retry`: a smaller query may work (a timeout, an answer too large). */
  constructor(message: string, readonly retry: boolean) { super(message); }
}

export class GitHubStorage implements Storage {
  readonly kind = 'github' as const;
  private fetchImpl: typeof fetch;
  private api: string;
  private branch: string;
  constructor(private opts: GitHubOptions) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(opts.repo)) throw new Error(`github.repo must be "owner/name", got "${opts.repo}"`);
    if (!opts.token) throw new Error('GitHub storage needs a token (GITHUB_TOKEN)');
    this.fetchImpl = opts.fetch ?? ((input, init) => globalThis.fetch(input, init)); // workerd refuses a detached fetch
    this.api = (opts.apiBase ?? 'https://api.github.com').replace(/\/$/, '');
    this.branch = opts.branch ?? 'main';
  }

  private async req<T = any>(method: string, url: string, body?: unknown, allow404 = false): Promise<T | null> {
    const res = await this.raw(method, url, body);
    if (res.status === 404 && allow404) return null;
    if (!res.ok) throw new Error(`GitHub ${method} ${url} -> ${res.status} ${(await res.text()).slice(0, 300)}`);
    return (res.status === 204 ? null : await res.json()) as T;
  }
  private async authToken(): Promise<string> { return typeof this.opts.token === 'function' ? this.opts.token() : this.opts.token; }
  private async raw(method: string, url: string, body?: unknown): Promise<Response> {
    return this.fetchImpl(`${this.api}${url}`, {
      method,
      headers: { authorization: `Bearer ${await this.authToken()}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'pagestack', ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  private get repoUrl() { return `/repos/${this.opts.repo}`; }

  async readFile(p: string): Promise<string | null> { return this.textAt(p, this.branch); }

  async readFiles(paths: string[], ref = this.branch): Promise<Record<string, string | null>> {
    if (paths.length === 1) return { [paths[0]]: await this.textAt(paths[0], ref) };
    const out: Record<string, string | null> = {};
    for (let at = 0; at < paths.length; at += BATCH) {
      const batch = paths.slice(at, at + BATCH);
      const vars = { ref, ...Object.fromEntries(batch.map((p, i) => [`e${i}`, `${ref}:${safeRelPath(p)}`])) };
      const repo = await this.graphql(`at: object(expression: $ref) { oid } ${batch.map((_, i) => `f${i}: object(expression: $e${i}) { ${BLOB} }`).join(' ')}`, vars);
      // Without this, a commit GitHub can't see yet would read as every file missing.
      if (!repo.at) throw new Error(`GitHub has no ${ref} in ${this.opts.repo}`);
      await Promise.all(batch.map(async (p, i) => { out[p] = repo[`f${i}`]?.oid ? await this.blobText(repo[`f${i}`]) : null; }));
    }
    return out;
  }

  async listTree(dirs: string[]): Promise<Record<string, { name: string; size?: number }[]>> {
    const out: Record<string, { name: string; size?: number }[]> = {};
    if (!dirs.length) return out;
    const refs = [this.branch, UPLOADS];
    const at = dirs.flatMap((d) => refs.map((ref) => `${ref}:${safeRelPath(d)}`));
    const repo = await this.graphql(at.map((_, i) => `t${i}: object(expression: $e${i}) { oid }`).join(' '), Object.fromEntries(at.map((e, i) => [`e${i}`, e])));
    await Promise.all(dirs.map(async (d, i) => {
      const [main, waiting] = await Promise.all(refs.map((_, r) => this.walk(repo[`t${i * refs.length + r}`]?.oid)));
      const seen = new Set(main.map((f) => f.name));
      out[d] = [...main, ...waiting.filter((f) => !seen.has(f.name))];
    }));
    return out;
  }
  /** One request, unless GitHub cuts the listing short (tens of thousands of files): then per subfolder, newest first, up to LIST_MAX. */
  private async walk(sha: string | undefined, prefix = ''): Promise<{ name: string; size?: number }[]> {
    if (!sha) return [];
    const url = `${this.repoUrl}/git/trees/${sha}`;
    const files = (t: any): { name: string; size?: number }[] => (t.tree as any[]).filter((e) => e.type === 'blob').map((e) => ({ name: prefix + e.path as string, size: e.size as number | undefined }));
    const all = await this.req<any>('GET', `${url}?recursive=1`);
    if (!all.truncated) return files(all);
    const top = await this.req<any>('GET', url);
    const out = files(top);
    for (const e of (top.tree as any[]).filter((x) => x.type === 'tree').sort((a, b) => b.path.localeCompare(a.path))) {
      if (out.length >= LIST_MAX) break;
      out.push(...await this.walk(e.sha, `${prefix}${e.path}/`));
    }
    return out;
  }

  async listDir(p: string) {
    const data = await this.req<any[]>('GET', `${this.repoUrl}/contents/${encodePath(safeRelPath(p))}?ref=${encodeURIComponent(this.branch)}`, undefined, true);
    if (!Array.isArray(data)) return [];
    const out = data.map((e) => ({ name: e.name as string, type: (e.type === 'dir' ? 'dir' : 'file') as 'dir' | 'file', size: e.size as number | undefined }));
    const waiting = await this.req<any[]>('GET', `${this.repoUrl}/contents/${encodePath(safeRelPath(p))}?ref=${UPLOADS}`, undefined, true);
    const seen = new Set(out.map((e) => e.name));
    if (Array.isArray(waiting)) for (const e of waiting) if (e.type === 'file' && !seen.has(e.name)) out.push({ name: e.name, type: 'file', size: e.size });
    return out;
  }

  async head(): Promise<string> {
    const ref = await this.req<any>('GET', `${this.repoUrl}/git/ref/heads/${encodeURIComponent(this.branch)}`);
    return ref.object.sha as string;
  }

  async lastChange(): Promise<string | null> {
    const c = await this.req<any>('GET', `${this.repoUrl}/commits/${encodeURIComponent(this.branch)}`, undefined, true);
    return c?.commit?.committer?.date ?? c?.commit?.author?.date ?? null;
  }

  async readDir(p: string): Promise<DirFile[]> {
    return (await this.readDirs([p]))[p];
  }

  /**
   * Several folders in one GraphQL request (file names and text), instead of a listing plus one
   * request per file. `ref` pins the read to a commit; `depth` levels of subfolders come along.
   * When GitHub can't answer that in one go, the files are read in batches (`readInBatches`), never
   * one by one: a Worker on Cloudflare's free plan may make 50 requests per page.
   */
  async readDirs(dirs: string[], ref = this.branch, depth = 0): Promise<Record<string, DirFile[]>> {
    const paths = dirs.map(safeRelPath);
    const out: Record<string, DirFile[]> = {};
    if (!paths.length) return out;
    let repo: any;
    try {
      const vars = Object.fromEntries(paths.map((d, i) => [`e${i}`, `${ref}:${d}`]));
      repo = await this.graphql(paths.map((_, i) => `d${i}: object(expression: $e${i}) { ${treeFields(depth)} }`).join(' '), vars);
    } catch (e) {
      // Refused (token, rate limit) or not there at all: asking again in pieces can't help.
      if (e instanceof GraphQLError && !e.retry) throw e;
      return this.readInBatches(dirs, paths, ref, depth);
    }
    await Promise.all(dirs.map(async (d, i) => { out[d] = await this.textFiles(flatten(repo[`d${i}`]?.entries ?? [])); }));
    return out;
  }

  /** One listing of the whole repo, then the folders' files `BATCH` at a time, skipping any already seen. */
  private async readInBatches(dirs: string[], paths: string[], ref: string, depth: number): Promise<Record<string, DirFile[]>> {
    const listing = await this.req<any>('GET', `${this.repoUrl}/git/trees/${encodeURIComponent(ref)}?recursive=1`);
    if (listing.truncated) throw new Error('GitHub could not list the repository: it has too many files.');
    const found = paths.map((d) => (listing.tree as any[])
      .filter((e) => e.type === 'blob' && e.path.startsWith(`${d}/`))
      .map((e) => ({ name: e.path.slice(d.length + 1) as string, oid: e.sha as string }))
      .filter((f) => f.name.split('/').length <= depth + 1));
    const got = new Map<string, any>();
    const missing = [...new Set(found.flat().map((f) => f.oid))].filter((oid) => !blobs.has(oid));
    for (let at = 0; at < missing.length; at += BATCH) {
      const batch = missing.slice(at, at + BATCH);
      const repo = await this.graphql(batch.map((_, i) => `b${i}: object(oid: $e${i}) { ${BLOB} }`).join(' '), Object.fromEntries(batch.map((oid, i) => [`e${i}`, oid])), 'GitObjectID!');
      batch.forEach((oid, i) => got.set(oid, repo[`b${i}`]));
    }
    const out: Record<string, DirFile[]> = {};
    await Promise.all(dirs.map(async (d, i) => {
      out[d] = await this.textFiles(found[i].map((f) => ({ name: f.name, object: got.get(f.oid) ?? { oid: f.oid, text: blobs.get(f.oid) } })));
    }));
    for (const b of got.values()) if (b && !b.isBinary && !b.isTruncated && typeof b.text === 'string') remember(b.oid, clean(b.text));
    return out;
  }

  /** Blob objects as files. Only a text too long for GraphQL to return whole costs its own request. */
  private async textFiles(files: { name: string; object: any }[]): Promise<DirFile[]> {
    return Promise.all(files.filter((f) => f.object && !f.object.isBinary).map(async ({ name, object }) => ({ name, content: await this.blobText(object) })));
  }
  private async blobText(object: any): Promise<string> {
    if (!object.isTruncated && typeof object.text === 'string') return clean(object.text);
    let content = blobs.get(object.oid);
    if (content === undefined) {
      const blob = await this.req<any>('GET', `${this.repoUrl}/git/blobs/${object.oid}`);
      content = new TextDecoder().decode(fromBase64(String(blob.content).replace(/\n/g, '')));
      remember(object.oid, content);
    }
    return content;
  }

  /** A query on the repository; `vars` are variables of one type. */
  private async graphql(fields: string, vars: Record<string, string>, type = 'String!'): Promise<any> {
    const [owner, name] = this.opts.repo.split('/');
    const query = `query(${['$owner: String!', '$name: String!', ...Object.keys(vars).map((v) => `$${v}: ${type}`)].join(', ')}) { repository(owner: $owner, name: $name) { ${fields} } }`;
    const res = await this.fetchImpl(`${this.api.replace(/\/api\/v3$/, '/api')}/graphql`, { // GitHub Enterprise: beside /api/v3, not under it
      method: 'POST',
      headers: { authorization: `Bearer ${await this.authToken()}`, 'content-type': 'application/json', 'user-agent': 'pagestack' },
      body: JSON.stringify({ query, variables: { owner, name, ...vars } }),
    });
    if (!res.ok) throw new GraphQLError(`GitHub GraphQL -> ${res.status} ${(await res.text()).slice(0, 300)}`, res.status >= 500);
    const body = await res.json() as any;
    const repo = body?.data?.repository;
    if (!repo || body.errors?.length) {
      const refused = (body?.errors ?? []).some((e: any) => ['RATE_LIMITED', 'FORBIDDEN', 'NOT_FOUND'].includes(e?.type));
      throw new GraphQLError('GitHub GraphQL: ' + JSON.stringify(body?.errors ?? body).slice(0, 300), !refused);
    }
    return repo;
  }

  private async uploadsBranch() {
    if (await this.req('GET', `${this.repoUrl}/git/ref/heads/${UPLOADS}`, undefined, true)) return;
    const head = await this.req<any>('GET', `${this.repoUrl}/git/ref/heads/${encodeURIComponent(this.branch)}`);
    await this.req('POST', `${this.repoUrl}/git/refs`, { ref: `refs/heads/${UPLOADS}`, sha: head.object.sha });
  }

  async putAsset(p: string, bytes: Uint8Array): Promise<void> {
    const path = safeRelPath(p);
    await this.uploadsBranch();
    await this.req('PUT', `${this.repoUrl}/contents/${encodePath(path)}`, { message: `Upload ${path.split('/').pop()}`, content: toBase64(bytes), branch: UPLOADS });
  }

  async pendingAsset(p: string): Promise<Uint8Array | undefined> {
    return this.bytesAt(p, UPLOADS);
  }

  async asset(p: string): Promise<Uint8Array | undefined> {
    return (await this.pendingAsset(p)) ?? this.bytesAt(p, this.branch);
  }

  private async bytesAt(p: string, ref: string): Promise<Uint8Array | undefined> {
    const data = await this.req<any>('GET', `${this.repoUrl}/contents/${encodePath(safeRelPath(p))}?ref=${encodeURIComponent(ref)}`, undefined, true);
    if (!data || data.type !== 'file') return undefined;
    const content = data.encoding === 'base64' ? data.content : (await this.req<any>('GET', `${this.repoUrl}/git/blobs/${data.sha}`)).content;
    return fromBase64(String(content).replace(/\n/g, ''));
  }

  /** What is waiting on the uploads branch, as tree entries that need no re-upload. */
  private async waiting(): Promise<{ path: string; mode: string; type: string; sha: string }[]> {
    const diff = await this.req<any>('GET', `${this.repoUrl}/compare/${encodeURIComponent(this.branch)}...${UPLOADS}`, undefined, true);
    return (diff?.files ?? []).filter((f: any) => f.status !== 'removed').map((f: any) => ({ path: f.filename, mode: '100644', type: 'blob', sha: f.sha }));
  }

  async history(p: string, limit = 30): Promise<Revision[]> {
    const q = new URLSearchParams({ path: safeRelPath(p), sha: this.branch, per_page: String(limit) });
    const data = await this.req<any[]>('GET', `${this.repoUrl}/commits?${q}`, undefined, true);
    return (data ?? []).map((c) => ({ sha: c.sha, message: String(c.commit.message).split('\n')[0], author: editorOf(c.commit.message) ?? c.commit.author?.name ?? '', date: c.commit.author?.date ?? '' }));
  }

  async readAt(p: string, sha: string): Promise<string | null> {
    return isSha(sha) ? this.textAt(p, sha) : null;
  }
  /** `ref` here is trusted: a branch name or a sha this adapter got from GitHub itself. */
  private async textAt(p: string, ref: string): Promise<string | null> {
    const data = await this.req<any>('GET', `${this.repoUrl}/contents/${encodePath(safeRelPath(p))}?ref=${encodeURIComponent(ref)}`, undefined, true);
    if (!data || data.type !== 'file') return null;
    // Files over 1 MB come without content; fetch the blob.
    const content = data.encoding === 'base64' ? data.content : (await this.req<any>('GET', `${this.repoUrl}/git/blobs/${data.sha}`)).content;
    return new TextDecoder().decode(fromBase64(String(content).replace(/\n/g, '')));
  }

  async commit({ message, files, deletes = [], expect }: { message: string; files: FileChange[]; deletes?: string[]; expect?: Record<string, string | null> }): Promise<CommitResult> {
    const all: FileChange[] = files.map((f) => ({ ...f, path: safeRelPath(f.path) }));
    const removed = deletes.map(safeRelPath);
    const uploads = (await this.waiting()).filter((u) => !removed.includes(u.path));
    if (!all.length && !removed.length && !uploads.length) throw new Error('nothing to commit');
    const baseSha: string = await this.branchHead();
    const baseCommit = await this.req<any>('GET', `${this.repoUrl}/git/commits/${baseSha}`);
    const now = await this.readFiles(Object.keys(expect ?? {}), baseSha);
    for (const [p, want] of Object.entries(expect ?? {})) if (now[p] !== want) throw new StaleWrite(p);

    // Text goes in the tree itself: a blob each would be a request per file.
    const tree: { path: string; mode: string; type: string; sha?: string | null; content?: string }[] = [...removed.map((path) => ({ path, mode: '100644', type: 'blob', sha: null })), ...uploads];
    for (const f of all) {
      if (typeof f.content === 'string') { tree.push({ path: f.path, mode: '100644', type: 'blob', content: f.content }); continue; }
      const blob = await this.req<any>('POST', `${this.repoUrl}/git/blobs`, { content: toBase64(f.content), encoding: 'base64' });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const newTree = await this.req<any>('POST', `${this.repoUrl}/git/trees`, { base_tree: baseCommit.tree.sha, tree });
    const commit = await this.req<any>('POST', `${this.repoUrl}/git/commits`, { message, tree: newTree.sha, parents: [baseSha], ...(this.opts.author ? { author: this.opts.author } : {}) });

    let branch = this.branch; let pullRequest: string | undefined;
    if (this.opts.pullRequest) {
      branch = `site-editor/${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${commit.sha.slice(0, 7)}`;
      await this.req('POST', `${this.repoUrl}/git/refs`, { ref: `refs/heads/${branch}`, sha: commit.sha });
      const pr = await this.req<any>('POST', `${this.repoUrl}/pulls`, { title: message, head: branch, base: this.branch, body: `Opened by the site editor.\n\nFiles:\n${[...all.map((f) => f.path), ...uploads.map((u) => u.path), ...removed].map((f) => `- ${f}`).join('\n')}` });
      pullRequest = pr.html_url;
    } else {
      const moved = await this.raw('PATCH', `${this.repoUrl}/git/refs/heads/${encodeURIComponent(this.branch)}`, { sha: commit.sha, force: false });
      // Not a fast-forward: another save landed after this one read the branch.
      if (moved.status === 422 && expect) throw new StaleWrite(Object.keys(expect)[0]);
      if (!moved.ok) throw new Error(`GitHub PATCH ${this.branch} -> ${moved.status} ${(await moved.text()).slice(0, 300)}`);
    }
    if (uploads.length) await this.req('DELETE', `${this.repoUrl}/git/refs/heads/${UPLOADS}`, undefined, true).catch(() => { /* an empty next commit is harmless */ });
    return { kind: 'github', files: [...all.map((f) => f.path), ...uploads.map((u) => u.path), ...removed], commit: commit.sha, url: commit.html_url ?? `https://github.com/${this.opts.repo}/commit/${commit.sha}`, branch, pullRequest };
  }

  /**
   * The head of the branch saves go to. A new site's repo has only its live branch: the staging
   * branch is made from it on the first save.
   */
  private async branchHead(): Promise<string> {
    const ref = await this.req<any>('GET', `${this.repoUrl}/git/ref/heads/${encodeURIComponent(this.branch)}`, undefined, true);
    if (ref) return ref.object.sha;
    if (!this.opts.live || this.opts.pullRequest) throw new Error(`The branch ${this.branch} does not exist in ${this.opts.repo}.`);
    await this.ensureBranch();
    return (await this.req<any>('GET', `${this.repoUrl}/git/ref/heads/${encodeURIComponent(this.branch)}`)).object.sha;
  }

  /** Makes the staging branch from the live one when it is missing. True when it was made. */
  async ensureBranch(): Promise<boolean> {
    if (!this.opts.live || this.branch === this.opts.live) return false;
    if (await this.req<any>('GET', `${this.repoUrl}/git/ref/heads/${encodeURIComponent(this.branch)}`, undefined, true)) return false;
    const live = await this.req<any>('GET', `${this.repoUrl}/git/ref/heads/${encodeURIComponent(this.opts.live)}`);
    const made = await this.raw('POST', `${this.repoUrl}/git/refs`, { ref: `refs/heads/${this.branch}`, sha: live.object.sha });
    if (!made.ok && made.status !== 422) throw new Error(`GitHub could not create ${this.branch} (${made.status}).`);
    return made.ok;
  }

  /** Saved but not yet live: commits on `branch` that `live` doesn't have. */
  async pending(): Promise<PendingChanges> {
    const live = this.opts.live;
    if (!live) throw new Error('no live branch configured');
    const cmp = await this.req<any>('GET', `${this.repoUrl}/compare/${encodeURIComponent(live)}...${encodeURIComponent(this.branch)}?per_page=50`);
    const commits: any[] = cmp.commits ?? [];
    const changes = commits.slice(-50).reverse().map((c) => ({ sha: c.sha, message: String(c.commit.message).split('\n')[0], author: editorOf(c.commit.message) ?? c.commit.author?.name ?? '', date: c.commit.author?.date ?? '' }));
    return { branch: this.branch, live, count: cmp.ahead_by ?? commits.length, changes };
  }

  /**
   * Moves `live` to the staging head. A fast-forward when `live` has nothing of its own; when it
   * does (someone committed to it directly), a merge commit, and staging follows so the next Go
   * live is a fast-forward again. A conflict is refused and left to a person in GitHub.
   */
  async goLive(message: string): Promise<{ commit: string; url: string; merged: boolean } | null> {
    const live = this.opts.live;
    if (!live) throw new Error('no live branch configured');
    const head = await this.req<any>('GET', `${this.repoUrl}/git/ref/heads/${encodeURIComponent(this.branch)}`);
    const sha: string = head.object.sha;
    const url = (c: string) => `https://github.com/${this.opts.repo}/commit/${c}`;
    const ff = await this.raw('PATCH', `${this.repoUrl}/git/refs/heads/${encodeURIComponent(live)}`, { sha, force: false });
    if (ff.ok) return { commit: sha, url: url(sha), merged: false };
    if (ff.status !== 422) throw new Error(`GitHub PATCH ${live} -> ${ff.status} ${(await ff.text()).slice(0, 300)}`);
    const merge = await this.raw('POST', `${this.repoUrl}/merges`, { base: live, head: sha, commit_message: message });
    if (merge.status === 204) return null; // nothing to put live
    if (merge.status === 409) throw new Error(`The live branch (${live}) has changes that conflict with these. Someone needs to merge ${this.branch} into ${live} in GitHub.`);
    if (!merge.ok) throw new Error(`GitHub merge -> ${merge.status} ${(await merge.text()).slice(0, 300)}`);
    const merged = await merge.json() as any;
    await this.raw('PATCH', `${this.repoUrl}/git/refs/heads/${encodeURIComponent(this.branch)}`, { sha: merged.sha, force: false }).catch(() => { /* a save landed meanwhile; the next Go live merges again */ });
    return { commit: merged.sha, url: merged.html_url ?? url(merged.sha), merged: true };
  }
}

function encodePath(p: string) { return p.split('/').map(encodeURIComponent).join('/'); }

/** The person named by `commitMessage` ("Edited by …"), since every commit's author is the token's. */
function editorOf(message: string): string | undefined {
  return /\n\nEdited by (.+)$/m.exec(String(message))?.[1]?.trim();
}
