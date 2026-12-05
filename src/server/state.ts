// What the editor keeps in the site's own store (core/sitestore.ts) rather than the repo: its
// signing key, the site's GitHub App, settings, the people who can sign in, form submissions.
//
// On Cloudflare the store is the site's D1 database, bound as PAGESTACK_DB. src/worker.ts hands
// the Worker's bindings over on every request. A copy of the site with no database (a branch
// Preview) has no editor: editing happens on the site's main address only.
import { D1Store, FileStore, getJson, update, type D1Like, type SiteStore } from '../core/sitestore';
import { canEdit, installationTokens, repoPermission, type AppCredentials } from '../core/githubapp';
import { randomChallenge } from '../core/auth';
import { options } from 'virtual:pagestack/site';

const o = options as { command: string; root: string; secretEnv: string; auth: string; github: { repo?: string } | null; detectedRepo?: string | null };

export const DB_BINDING = 'PAGESTACK_DB';
type Env = Record<string, unknown>;
const g = globalThis as { __PS_ENV__?: Env };

/** The Worker's bindings, when running on Cloudflare (set by src/worker.ts). */
export const cfEnv = (): Env | undefined => g.__PS_ENV__;
export const onCloudflare = () => !!g.__PS_ENV__;
/** A string binding or environment variable: Worker bindings first, then process.env. */
export function envVar(name: string): string | undefined {
  const v = g.__PS_ENV__?.[name];
  if (typeof v === 'string') return v;
  return typeof process !== 'undefined' ? process.env?.[name] : undefined;
}

let store: SiteStore | null | undefined;
let storeDb: unknown;
/** The site store, or null on a copy of the site that has none (a Preview). */
export function siteStore(): SiteStore | null {
  const env = g.__PS_ENV__;
  if (env) {
    const db = env[DB_BINDING] as D1Like | undefined;
    if (!db) return null;
    if (storeDb !== db) { store = new D1Store(db); storeDb = db; }
    return store!;
  }
  if (store === undefined) {
    const base = o.command === 'dev' ? o.root : (typeof process !== 'undefined' ? process.cwd() : '.');
    store = new FileStore(`${base.replace(/\/$/, '')}/.pagestack/site.json`);
  }
  return store;
}

/** Thrown where the editor needs its store and this copy of the site has none. */
export class NoStore extends Error {
  constructor() { super('This copy of the site has no editor. Editing happens on the site\'s main address.'); this.name = 'NoStore'; }
}
export function requireStore(): SiteStore {
  const s = siteStore();
  if (!s) throw new NoStore();
  return s;
}

// ---- the signing key ----

let signing: string | null = null;
/**
 * Loads the signing key: the EDITOR_SECRET variable when one is set, otherwise a random key
 * made on first use and kept in the store. Nobody ever has to make or paste one.
 */
export async function loadSecrets(): Promise<void> {
  if (signing) return;
  const fromEnv = envVar(o.secretEnv) ?? '';
  if (fromEnv.length >= 16) { signing = fromEnv; return; }
  const s = siteStore();
  if (!s) return;
  const key = 'secret:signing';
  const got = await s.get(key);
  if (got) { signing = JSON.parse(got.value); return; }
  const made = randomChallenge(32);
  try { await s.put(key, JSON.stringify(made), null); signing = made; }
  catch { signing = JSON.parse((await s.get(key))!.value); } // made at the same moment elsewhere
}
export function signingKey(): string | null { return signing; }
/** Tests only. */
export function resetState() { signing = null; store = undefined; storeDb = undefined; appCache = null; access.clear(); }

// ---- settings ----

export interface SiteSettings {
  /** The one address the editor runs on (host, e.g. "www.example.com"). Set at setup. */
  primaryHost?: string;
  /** Where GitHub sends people back after signing in: the address the App was made on. */
  callbackOrigin?: string;
  /** Email for form submissions. */
  email?: EmailSettings;
  /** Turnstile secret key for the site's forms (the site key is public and lives in the site). */
  turnstileSecret?: string;
  /** Whether the editor may look up new PageStack versions on npm. Default on. */
  updateCheck?: boolean;
  setupAt?: string;
  /** The GitHub email of whoever set the site up, to prefill the updates opt-in. Never sent anywhere by itself. */
  ownerEmail?: string;
  /** The welcome card after setup was answered or closed. */
  welcomed?: boolean;
}
export interface EmailSettings {
  provider: 'none' | 'resend' | 'cloudflare';
  /** Where submissions go. */
  to?: string;
  /** Sender address on a domain the provider has verified. */
  from?: string;
  resendKey?: string;
}

export const getSettings = async (): Promise<SiteSettings> => (siteStore() ? (await getJson<SiteSettings>(siteStore()!, 'settings')) ?? {} : {});
export const updateSettings = (change: (s: SiteSettings) => SiteSettings) => update<SiteSettings>(requireStore(), 'settings', () => ({}), change);

// ---- the GitHub App ----

/** The repository this site was built from: the `github.repo` option, or the build's git remote. */
export const siteRepo = (): string | null => o.github?.repo ?? o.detectedRepo ?? null;

let appCache: { at: number; app: AppCredentials | null } | null = null;
/** The site's App, read at most every 30 seconds. */
export async function siteApp(now = Date.now()): Promise<AppCredentials | null> {
  if (appCache && now - appCache.at < 30_000) return appCache.app;
  const s = siteStore();
  const app = s ? await getJson<AppCredentials>(s, 'github:app') : null;
  appCache = { at: now, app };
  return app;
}
export async function saveApp(app: AppCredentials | null): Promise<void> {
  const s = requireStore();
  if (app) await update<AppCredentials | null>(s, 'github:app', () => null, () => app);
  else await s.delete('github:app');
  appCache = null;
}

/** A token for the site's repo: GITHUB_TOKEN when set (sites deployed by hand), else the App's. */
export const githubToken: () => Promise<string> = (() => {
  const fromApp = installationTokens(async () => {
    const app = await siteApp(); const repo = siteRepo();
    return app && repo ? { app, repo } : null;
  });
  return async () => envVar('GITHUB_TOKEN') || envVar('EDITOR_GITHUB_TOKEN') || fromApp();
})();

/** True when the editor can write to the repo: a token, or an installed App. */
export async function githubReady(): Promise<boolean> {
  if (envVar('GITHUB_TOKEN') || envVar('EDITOR_GITHUB_TOKEN')) return true;
  return !!(await siteApp())?.installationId;
}

/** Whether people can sign in with GitHub here (the site's App is installed). */
export const githubSignIn = async () => !!(await siteApp())?.installationId;

// ---- GitHub sign-in: repo writers are admins ----

const access = new Map<string, { ok: boolean; at: number }>();
const ACCESS_TTL = 10 * 60_000;
/**
 * Whether a GitHub account may still edit: asked of GitHub at sign-in and then at most every ten
 * minutes per person, so taking someone off the repo takes them out of the editor.
 */
export async function githubCanEdit(login: string, now = Date.now(), fresh = false): Promise<boolean> {
  const hit = access.get(login);
  if (!fresh && hit && now - hit.at < ACCESS_TTL) return hit.ok;
  const repo = siteRepo();
  if (!repo) return false;
  try {
    const ok = canEdit(await repoPermission(await githubToken(), repo, login));
    access.set(login, { ok, at: now });
    return ok;
  } catch (e) {
    if (hit) return hit.ok; // GitHub unreachable for a moment: keep the last answer
    throw e;
  }
}
