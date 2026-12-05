// Guards /edit/* and /api/editor/*. Public pages are untouched (and don't exist in SSR anyway:
// they're prerendered). Uploads the build doesn't have are served by routes/uploaded.ts.
import { SealError } from '../core/seal';
import { defineMiddleware } from 'astro:middleware';
import { activeUser, opts, secret, storage, publicUrl } from './context';
import { SESSION_COOKIE, clearCookieHeader, readSession } from '../core/auth';
import { roleOf } from '../core/users';
import { rateLimiter } from '../core/ratelimit';
import { withLive } from './live';
import { isLiveRoute } from './browse';

const PUBLIC = [/^\/edit\/login\/?$/, /^\/edit\/enroll\/?$/, /^\/api\/editor\/auth\//];
const authAttempts = rateLimiter({ limit: 30, windowMs: 5 * 60_000 });

const json = (body: unknown, status: number, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

function clientIp(ctx: { request: Request; clientAddress: string }): string {
  const fromProxy = opts.clientIpHeader && ctx.request.headers.get(opts.clientIpHeader);
  if (fromProxy) return fromProxy.split(',')[0].trim();
  try { return ctx.clientAddress; } catch { return 'unknown'; }
}

/** Writes come from our own pages. Covers proxy logins too, where SameSite is not ours to set. */
function crossSite(request: Request, url: URL): boolean {
  if (request.method === 'GET' || request.method === 'HEAD') return false;
  const site = request.headers.get('sec-fetch-site');
  if (site === 'cross-site' || site === 'same-site') return true;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  if (origin === (process.env.EDITOR_ORIGIN || url.origin).replace(/\/$/, '')) return false;
  try { return new URL(origin).host !== request.headers.get('host'); } catch { return true; }
}

/** See `frame` below. */
const SITE_SCRIPTS_ONLY = "; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:";

function harden(res: Response, url: URL, sandbox: boolean, frame = false): Response {
  const h = res.headers;
  try {
    h.set('x-robots-tag', 'noindex');
    h.set('cache-control', 'no-store');
    h.set('x-content-type-options', 'nosniff');
    h.set('x-frame-options', 'SAMEORIGIN');
    h.set('referrer-policy', 'same-origin');
    h.set('cross-origin-opener-policy', 'same-origin');
    // No inline event handler attributes anywhere in the editor or the site pages it shows: the
    // editor never writes them, and they are how injected markup would run.
    h.set('content-security-policy', `frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; script-src-attr 'none'${sandbox ? '; sandbox allow-scripts allow-forms allow-popups' : ''}${frame ? SITE_SCRIPTS_ONLY : ''}`);
    if ((process.env.EDITOR_ORIGIN || url.origin).startsWith('https:')) h.set('strict-transport-security', 'max-age=31536000');
  } catch { /* an immutable Response, e.g. a redirect from a host's own middleware */ }
  return res;
}

let warned = false;

/** Compare secrets without an early exit, so response time says nothing about how much matched. */
function sameText(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}


/** A deployed editor missing a secret it can't work without: said plainly rather than a 500. */
function setupProblem(): string | null {
  if (opts.storage === 'github' && !(process.env.GITHUB_TOKEN || process.env.EDITOR_GITHUB_TOKEN)) {
    return 'The editor is not connected to GitHub yet. Add a GITHUB_TOKEN secret (a fine-grained token for this repository with Contents: read and write) to the editor deployment.';
  }
  if (opts.auth === 'passkey' && (process.env[opts.secretEnv] ?? '').length < 16) {
    return `The editor has no signing key yet. Add an ${opts.secretEnv} secret (at least 16 random characters) to the editor deployment.`;
  }
  const dataKey = process.env.EDITOR_DATA_KEY ?? '';
  if (dataKey && dataKey.length < 32) return 'EDITOR_DATA_KEY is too short. Use at least 32 random characters, such as the output of: openssl rand -base64 32.';
  return null;
}
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
function setupPage(message: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Editor setup needed</title>
<style>body{font:16px/1.55 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f6f4;color:#1d1d1b}main{max-width:34rem;padding:2rem;background:#fff;border:1px solid #e3e3df;border-radius:12px}h1{font-size:1.25rem;margin:0 0 .5rem}p{margin:.5rem 0 0}</style></head>
<body><main><h1>One more setup step</h1><p>${escapeHtml(message)}</p><p>Once it is added, reload this page.</p></main></body></html>`;
}

export const onRequest = defineMiddleware(async (ctx, next) => {
  if (ctx.isPrerendered) return next(); // public pages, which never carry a session
  const { pathname } = ctx.url;
  const { request } = ctx;
  const isEditor = pathname === '/edit' || pathname.startsWith('/edit/') || pathname.startsWith('/api/editor/');
  // A site page rendered live shows saved, unpublished work: editors only.
  const isLive = !isEditor && isLiveRoute(pathname);

  if (!isEditor && !isLive) return next();

  // A form POST here is the Preview button: an unsaved draft shown in its own tab, walled off from the session.
  const sandbox = pathname.startsWith('/edit/preview') && request.method === 'POST' && !(request.headers.get('content-type') ?? '').includes('json');
  // Site pages shown inside the editor (previews, Browse, live list pages) run the site's own
  // scripts but nothing from other origins: no analytics counting editors, no captchas or chat.
  const frame = request.method === 'GET' && (isLive || /^\/edit\/preview(-item)?\//.test(pathname)) && opts.previewScripts !== 'all';
  const done = (res: Response) => harden(res, ctx.url, sandbox, frame);

  if (opts.command === 'build' && !warned) {
    warned = true;
    if (opts.auth === 'passkey' && !process.env.EDITOR_ORIGIN) console.warn('[pagestack] Set EDITOR_ORIGIN to the public https origin: without it invite links trust the Host header, and behind a proxy cookies may not be marked Secure.');
  }
  if (crossSite(request, ctx.url)) return done(json({ error: 'cross-site request refused' }, 403));
  const missing = setupProblem();
  if (missing) {
    if (pathname.startsWith('/api/')) return done(json({ error: missing }, 503));
    return done(new Response(setupPage(missing), { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }));
  }

  if (pathname.startsWith('/api/editor/auth/') && request.method === 'POST') {
    const { ok, retryAfter } = authAttempts(clientIp(ctx));
    if (!ok) return done(json({ error: 'Too many attempts. Try again in a few minutes.' }, 429, { 'retry-after': String(retryAfter) }));
  }

  if (opts.auth === 'passkey' && !PUBLIC.some((re) => re.test(pathname))) {
    const session = await readSession(request.headers.get('cookie'), secret());
    let user: Awaited<ReturnType<typeof activeUser>> = null;
    try { user = session && await activeUser(session.sub, session.cred); } catch (e) {
      // The users file is encrypted and the key is missing or wrong: say so, like a missing secret.
      if (!(e instanceof SealError)) throw e;
      if (pathname.startsWith('/api/')) return done(json({ error: e.message }, 503));
      return done(new Response(setupPage(e.message), { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }));
    }
    if (!user) {
      // A valid session for someone who was removed ends here, without waiting for it to expire.
      const headers: Record<string, string> = session ? { 'set-cookie': clearCookieHeader(SESSION_COOKIE, ctx.url.protocol === 'https:') } : {};
      if (pathname.startsWith('/api/')) return done(json({ error: 'unauthenticated' }, 401, headers));
      return done(new Response(null, { status: 302, headers: { ...headers, location: `/edit/login?next=${encodeURIComponent(pathname)}` } }));
    }
    ctx.locals.editorUser = { id: user.id, name: user.name, role: roleOf(user) };
  } else if (opts.auth === 'none-behind-proxy') {
    // Identity comes from the proxy that already authenticated the request (Cloudflare Access,
    // oauth2-proxy, …). No identity means the request didn't come through it.
    const h = request.headers;
    const shared = process.env.EDITOR_PROXY_SECRET;
    if (shared && !sameText(h.get('x-editor-proxy-secret') ?? '', shared)) return done(json({ error: 'not from the proxy' }, 403));
    const who = h.get('cf-access-authenticated-user-email') || h.get('x-forwarded-user') || h.get('x-forwarded-email');
    if (!who && opts.command === 'build') return done(json({ error: 'no identity from the proxy' }, 401));
    if (who) ctx.locals.editorUser = { id: who, name: who, role: 'admin' };
  }
  // A live site page opened directly rather than inside Browse: show it with the editor's bar.
  // Deployed editors only; in `astro dev` the site's pages stay plain pages.
  if (isLive && opts.command === 'build' && request.method === 'GET' && request.headers.get('sec-fetch-dest') === 'document') {
    return done(new Response(null, { status: 302, headers: { location: `/edit/site?path=${encodeURIComponent(pathname)}` } }));
  }
  // Host code rendered here (liveRoutes, previews) reads collections from storage.
  const res = await withLive(() => next());
  // The item frame is sandboxed with no scripts, so the site's scripts there would only fail
  // (one console error each); leave them out.
  if (!sandbox && pathname.startsWith('/edit/preview-item/') && !ctx.url.searchParams.has('view') && (res.headers.get('content-type') ?? '').includes('text/html')) {
    const html = (await res.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    const headers = new Headers(res.headers); headers.delete('content-length');
    return done(new Response(html, { status: res.status, headers }));
  }
  return done(res);
});

export { publicUrl };
