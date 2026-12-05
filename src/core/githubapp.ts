// The site's own GitHub App: created in the owner's GitHub account from a manifest on the setup
// page, installed on the site's repository, then used for two things:
//   - commits: an installation token, minted from the App's private key, limited to the one repo;
//   - sign-in: GitHub's OAuth flow for the App; anyone with write access to the repo may edit.
// No Node APIs: Web Crypto and fetch, so it runs in a Worker.
import { b64url, unb64url } from './auth';

export interface AppCredentials {
  id: number;
  slug: string;
  clientId: string;
  clientSecret: string;
  /** PKCS#8 private key, base64 (DER). GitHub hands out PKCS#1 PEM; converted once at setup. */
  key: string;
  owner: string;
  /** Set once installed on the site's repo. */
  installationId?: number;
}

const GITHUB = 'https://github.com';
const te = new TextEncoder();

export function apiHeaders(token?: string): Record<string, string> {
  return { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'pagestack', ...(token ? { authorization: `Bearer ${token}` } : {}) };
}

// ---- keys ----

function pemBody(pem: string): Uint8Array {
  const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const bin = atob(b64); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function derLength(n: number): number[] {
  if (n < 0x80) return [n];
  const bytes: number[] = [];
  while (n > 0) { bytes.unshift(n & 0xff); n >>= 8; }
  return [0x80 | bytes.length, ...bytes];
}
const der = (tag: number, body: Uint8Array | number[]) => new Uint8Array([tag, ...derLength(body.length), ...body]);

/** PKCS#1 RSAPrivateKey (what GitHub gives) -> PKCS#8 PrivateKeyInfo (what Web Crypto imports). */
export function pkcs1ToPkcs8(pem: string): Uint8Array {
  const rsa = pemBody(pem);
  if (/BEGIN PRIVATE KEY/.test(pem)) return rsa; // already PKCS#8
  const version = [0x02, 0x01, 0x00];
  const algorithm = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]; // rsaEncryption, NULL
  const octet = der(0x04, rsa);
  return der(0x30, [...version, ...algorithm, ...octet]);
}

export const keyToBase64 = (der: Uint8Array) => btoa(String.fromCharCode(...der));
const base64ToBytes = (s: string) => { const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };

/** A JWT for the App, signed RS256, valid ~9 minutes (GitHub allows 10). */
export async function appJwt(app: Pick<AppCredentials, 'clientId' | 'key'>, now = Date.now()): Promise<string> {
  const key = await crypto.subtle.importKey('pkcs8', base64ToBytes(app.key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const iat = Math.floor(now / 1000) - 60;
  const head = b64url(te.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const body = b64url(te.encode(JSON.stringify({ iat, exp: iat + 540, iss: app.clientId })));
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, te.encode(`${head}.${body}`)));
  return `${head}.${body}.${b64url(sig)}`;
}

// ---- tokens ----

/**
 * Installation tokens for one repository, reused until five minutes before they expire (an hour),
 * so the editor asks GitHub for one about once an hour.
 */
export function installationTokens(get: () => Promise<{ app: AppCredentials; repo: string } | null>, fetchImpl: typeof fetch = (i, o) => globalThis.fetch(i, o)) {
  let cached: { token: string; until: number; key: string } | null = null;
  return async function token(now = Date.now()): Promise<string> {
    const found = await get();
    if (!found?.app.installationId) throw new Error('The editor is not connected to GitHub yet. Open /edit to finish setting up.');
    const { app, repo } = found;
    const key = `${app.id}:${app.installationId}:${repo}`;
    if (cached && cached.key === key && cached.until > now) return cached.token;
    const res = await fetchImpl(`https://api.github.com/app/installations/${app.installationId}/access_tokens`, {
      method: 'POST', headers: { ...apiHeaders(await appJwt(app, now)), 'content-type': 'application/json' },
      body: JSON.stringify({ repositories: [repo.split('/')[1]] }),
    });
    if (!res.ok) throw new Error(`GitHub refused the editor's App token (${res.status}). If the App was uninstalled, open /edit/settings to connect GitHub again.`);
    const data = await res.json() as { token: string; expires_at: string };
    cached = { token: data.token, until: Date.parse(data.expires_at) - 5 * 60_000, key };
    return data.token;
  };
}

// ---- the manifest flow ----

/** At most 34 characters and unique across GitHub, so a short random tail. */
export function appName(repo: string, rand = b64url(crypto.getRandomValues(new Uint8Array(3))).toLowerCase().replace(/[^a-z0-9]/g, 'x')): string {
  const short = repo.split('/')[1] ?? repo;
  return `PageStack ${short}`.slice(0, 29).trim() + ` ${rand.slice(0, 4)}`;
}

/** The manifest the setup page posts to GitHub. `origin` is where this editor runs. */
export function manifest(origin: string, repo: string, name = appName(repo)) {
  return {
    name,
    url: origin,
    description: `Edits ${repo} from its website's editor (PageStack). Each save is a commit.`,
    hook_attributes: { url: `${origin}/api/editor/setup/hook`, active: false },
    redirect_url: `${origin}/api/editor/setup/created`,
    callback_urls: [`${origin}/api/editor/auth/github`],
    request_oauth_on_install: true,
    // Public so other people with write access can sign in with it. Installing it on another repo
    // gives nobody access to this site: the editor only uses its installation on this repo.
    public: true,
    // members: read lets the Users screen list people who reach the repo through an organisation; ignored on personal accounts.
    default_permissions: { contents: 'write', pull_requests: 'write', actions: 'write', workflows: 'write', metadata: 'read', emails: 'read', members: 'read' },
    default_events: [],
  };
}

/** Where the manifest is posted: the person's own account, or an organisation that owns the repo. */
export const manifestUrl = (org: string | null, state: string) =>
  `${GITHUB}/${org ? `organizations/${encodeURIComponent(org)}/` : ''}settings/apps/new?state=${encodeURIComponent(state)}`;

export const installUrl = (slug: string, state: string) => `${GITHUB}/apps/${encodeURIComponent(slug)}/installations/new?state=${encodeURIComponent(state)}`;

/** Turns the code GitHub sends back after creating the App into its credentials. */
export async function convertManifest(code: string, fetchImpl: typeof fetch = (i, o) => globalThis.fetch(i, o)): Promise<AppCredentials> {
  const res = await fetchImpl(`https://api.github.com/app-manifests/${encodeURIComponent(code)}/conversions`, { method: 'POST', headers: apiHeaders() });
  if (!res.ok) throw new Error(`GitHub did not hand over the new App (${res.status}). The link is valid for an hour; start again from /edit.`);
  const d = await res.json() as { id: number; slug: string; client_id: string; client_secret: string; pem: string; owner?: { login: string } };
  return { id: d.id, slug: d.slug, clientId: d.client_id, clientSecret: d.client_secret, key: keyToBase64(pkcs1ToPkcs8(d.pem)), owner: d.owner?.login ?? '' };
}

// ---- sign-in (OAuth for the App; the state is signed and expires in 10 minutes. pkce() is here for
// when GitHub Apps accept it everywhere; sign-in doesn't use it yet) ----

export async function pkce(): Promise<{ verifier: string; challenge: string }> {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(verifier))));
  return { verifier, challenge };
}

export const authorizeUrl = (clientId: string, redirectUri: string, state: string, challenge: string) =>
  `${GITHUB}/login/oauth/authorize?${new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, state, code_challenge: challenge, code_challenge_method: 'S256' })}`;

export async function exchangeCode(app: AppCredentials, code: string, redirectUri: string, verifier: string | undefined, fetchImpl: typeof fetch = (i, o) => globalThis.fetch(i, o)): Promise<string> {
  const res = await fetchImpl(`${GITHUB}/login/oauth/access_token`, {
    method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json', 'user-agent': 'pagestack' },
    body: JSON.stringify({ client_id: app.clientId, client_secret: app.clientSecret, code, redirect_uri: redirectUri, ...(verifier ? { code_verifier: verifier } : {}) }),
  });
  const d = await res.json().catch(() => ({})) as { access_token?: string; error_description?: string };
  if (!d.access_token) throw new Error(d.error_description || 'GitHub sign-in did not complete. Try again.');
  return d.access_token;
}

export interface GitHubUser { id: number; login: string; name: string | null; email: string | null }

export async function currentUser(userToken: string, fetchImpl: typeof fetch = (i, o) => globalThis.fetch(i, o)): Promise<GitHubUser> {
  const res = await fetchImpl('https://api.github.com/user', { headers: apiHeaders(userToken) });
  if (!res.ok) throw new Error(`Could not read your GitHub account (${res.status}).`);
  const d = await res.json() as GitHubUser;
  return { id: d.id, login: d.login, name: d.name, email: d.email };
}

/** The person's primary verified email, when the App may read it. Null otherwise. */
export async function primaryEmail(userToken: string, fetchImpl: typeof fetch = (i, o) => globalThis.fetch(i, o)): Promise<string | null> {
  const res = await fetchImpl('https://api.github.com/user/emails', { headers: apiHeaders(userToken) });
  if (!res.ok) return null;
  const list = await res.json() as { email: string; primary: boolean; verified: boolean }[];
  return list.find((e) => e.primary && e.verified)?.email ?? null;
}

export type RepoPermission = 'admin' | 'maintain' | 'write' | 'triage' | 'read' | 'none';

/** What this GitHub user may do on the repo, asked with the installation token (one request). */
export async function repoPermission(installationToken: string, repo: string, login: string, fetchImpl: typeof fetch = (i, o) => globalThis.fetch(i, o)): Promise<RepoPermission> {
  const res = await fetchImpl(`https://api.github.com/repos/${repo}/collaborators/${encodeURIComponent(login)}/permission`, { headers: apiHeaders(installationToken) });
  if (res.status === 404) return 'none';
  if (!res.ok) throw new Error(`GitHub did not say whether ${login} may edit ${repo} (${res.status}).`);
  const d = await res.json() as { permission?: string; role_name?: string };
  const role = (d.role_name ?? d.permission ?? 'none') as RepoPermission;
  return (['admin', 'maintain', 'write', 'triage', 'read'] as string[]).includes(role) ? role : (d.permission as RepoPermission) ?? 'none';
}

/** Repo writers edit the site. */
export const canEdit = (p: RepoPermission) => p === 'admin' || p === 'maintain' || p === 'write';

/**
 * After install: the installations this person can see, and whether one of them has the site's
 * repo. Asked with the person's own token, so a made-up installation_id in the URL proves nothing.
 */
export async function installationFor(userToken: string, appId: number, repo: string, fetchImpl: typeof fetch = (i, o) => globalThis.fetch(i, o)): Promise<{ installationId: number; admin: boolean } | null> {
  const res = await fetchImpl('https://api.github.com/user/installations?per_page=100', { headers: apiHeaders(userToken) });
  if (!res.ok) return null;
  const { installations } = await res.json() as { installations: { id: number; app_id: number }[] };
  for (const inst of installations.filter((i) => i.app_id === appId)) {
    const r = await fetchImpl(`https://api.github.com/user/installations/${inst.id}/repositories?per_page=100`, { headers: apiHeaders(userToken) });
    if (!r.ok) continue;
    const { repositories } = await r.json() as { repositories: { full_name: string; permissions?: { admin?: boolean } }[] };
    const hit = repositories.find((x) => x.full_name.toLowerCase() === repo.toLowerCase());
    if (hit) return { installationId: inst.id, admin: !!hit.permissions?.admin };
  }
  return null;
}

export { unb64url };
