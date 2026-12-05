// Guards /edit/* and /api/editor/*. Public pages are untouched (and don't exist in SSR anyway:
// they're prerendered). Uploads the build doesn't have are served by routes/uploaded.ts.
import { defineMiddleware } from 'astro:middleware';
import { FREE_PLAN_CODE, FREE_PLAN_HELP, FREE_PLAN_MESSAGE, hitFreePlanLimit } from '../core/limits';
import { activeUser, loadUsers, opts, secret, publicUrl } from './context';
import { SESSION_COOKIE, clearCookieHeader, readSession } from '../core/auth';
import { roleOf } from '../core/users';
import { rateLimiter } from '../core/ratelimit';
import { withLive } from './live';
import { getSettings, githubCanEdit, githubReady, loadSecrets, siteStore } from './state';

const PUBLIC = [/^\/edit\/login\/?$/, /^\/edit\/enroll\/?$/, /^\/edit\/setup\/?$/, /^\/api\/editor\/auth\//, /^\/api\/editor\/setup\//];
/** Reached on whichever address GitHub sends people back to, so not moved to the editing address. */
const ANY_HOST = [/^\/api\/editor\/auth\/(github|handoff)$/, /^\/api\/editor\/setup\//];
/** Open while the site isn't connected yet. */
const SETUP = [/^\/edit\/setup\/?$/, /^\/api\/editor\/setup\//, /^\/api\/editor\/auth\//, /^\/edit\/enroll\/?$/];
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
  // The setup page posts the site's App manifest to GitHub; no other form leaves the editor.
  const forms = url.pathname.replace(/\/$/, '') === '/edit/setup' ? "'self' https://github.com" : "'self'";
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
    h.set('content-security-policy', `frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action ${forms}; script-src-attr 'none'${sandbox ? '; sandbox allow-scripts allow-forms allow-popups' : ''}${frame ? SITE_SCRIPTS_ONLY : ''}`);
    if ((process.env.EDITOR_ORIGIN || url.origin).startsWith('https:')) h.set('strict-transport-security', 'max-age=31536000');
  } catch { /* an immutable Response, e.g. a redirect from a host's own middleware */ }
  return res;
}

/** Compare secrets without an early exit, so response time says nothing about how much matched. */
function sameText(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}


/** Nobody can sign in yet: the site isn't connected to GitHub, or (without GitHub) has nobody on its list. */
async function needsSetup(): Promise<boolean> {
  if (opts.auth !== 'passkey') return false;
  if (opts.storage === 'github') return !(await githubReady());
  return (await loadUsers()).users.length === 0;
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
function setupPage(message: string, title = 'One more setup step', after = 'Once it is added, reload this page.'): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title>
<style>body{font:16px/1.55 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f6f4;color:#1d1d1b}main{max-width:34rem;padding:2rem;background:#fff;border:1px solid #e3e3df;border-radius:12px}h1{font-size:1.25rem;margin:0 0 .5rem}p{margin:.5rem 0 0}</style></head>
<body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>${after ? `<p>${escapeHtml(after)}</p>` : ''}</main></body></html>`;
}

const page = (status: number, html: string, headers: Record<string, string> = {}) => new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...headers } });

export const onRequest = defineMiddleware(async (ctx, next) => {
  if (ctx.isPrerendered) return next(); // public pages, which never carry a session
  const { pathname } = ctx.url;
  const { request } = ctx;
  const isEditor = pathname === '/edit' || pathname.startsWith('/edit/') || pathname.startsWith('/api/editor/');
  if (!isEditor) return next();
  const isApi = pathname.startsWith('/api/');

  // A form POST here is the Preview button: an unsaved draft shown in its own tab, walled off from the session.
  const sandbox = pathname.startsWith('/edit/preview') && request.method === 'POST' && !(request.headers.get('content-type') ?? '').includes('json');
  // Site pages shown inside the editor (previews, Browse's live list pages) run the site's own
  // scripts but nothing from other origins: no analytics counting editors, no captchas or chat.
  const frame = request.method === 'GET' && /^\/edit\/(preview(-item)?|live)\//.test(pathname) && opts.previewScripts !== 'all';
  const done = (res: Response) => harden(res, ctx.url, sandbox, frame);

  if (crossSite(request, ctx.url)) return done(json({ error: 'cross-site request refused' }, 403));

  // A copy of the site with no store (a branch Preview on Cloudflare) has no editor.
  if (!siteStore()) {
    const msg = pathname.startsWith('/api/pagestack/form')
      ? 'This is a preview copy of the site, so forms aren\'t sent from here. They work on the site\'s main address.'
      : 'This copy of the site has no editor. Editing happens on the site\'s main address.';
    return done(isApi ? json({ error: msg }, 404) : page(404, setupPage(msg, 'No editor here', '')));
  }
  await loadSecrets();

  // The editor runs on one address. Passkeys belong to an address, so it matters which.
  if (!ANY_HOST.some((re) => re.test(pathname))) {
    const { primaryHost } = await getSettings();
    if (primaryHost && primaryHost !== ctx.url.host && opts.command === 'build') {
      if (isApi) return done(json({ error: `The editor is at https://${primaryHost}/edit` }, 421));
      return done(new Response(null, { status: 302, headers: { location: `https://${primaryHost}${pathname}${ctx.url.search}` } }));
    }
  }

  if (await needsSetup() && !SETUP.some((re) => re.test(pathname))) {
    if (isApi) return done(json({ error: 'The editor is not set up yet. Open /edit.' }, 503));
    return done(new Response(null, { status: 302, headers: { location: '/edit/setup' } }));
  }

  if (pathname.startsWith('/api/editor/auth/') && request.method === 'POST') {
    const { ok, retryAfter } = authAttempts(clientIp(ctx));
    if (!ok) return done(json({ error: 'Too many attempts. Try again in a few minutes.' }, 429, { 'retry-after': String(retryAfter) }));
  }

  if (opts.auth === 'passkey' && !PUBLIC.some((re) => re.test(pathname))) {
    const session = await readSession(request.headers.get('cookie'), secret());
    let who: { id: string; name: string; role: 'admin' | 'editor' } | null = null;
    if (session) {
      // GitHub people: repo writers, checked with GitHub (cached for minutes). A GitHub person who
      // added a passkey signs in with it as the same id, and the same check applies.
      const viaGithub = session.sub.startsWith('gh:');
      const listed = session.cred || !viaGithub ? await activeUser(session.sub, session.cred) : null;
      if (viaGithub) {
        const login = listed?.github?.login ?? session.name;
        if ((!session.cred || listed) && await githubCanEdit(login).catch(() => false)) who = { id: session.sub, name: login, role: 'admin' };
      } else if (listed) who = { id: listed.id, name: listed.name, role: roleOf(listed) };
    }
    if (!who) {
      // A valid session for someone who was removed ends here, without waiting for it to expire.
      const headers: Record<string, string> = session ? { 'set-cookie': clearCookieHeader(SESSION_COOKIE, ctx.url.protocol === 'https:') } : {};
      if (isApi) return done(json({ error: 'unauthenticated' }, 401, headers));
      return done(new Response(null, { status: 302, headers: { ...headers, location: `/edit/login?next=${encodeURIComponent(pathname + ctx.url.search)}` } }));
    }
    ctx.locals.editorUser = who;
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
  // A live list page opened directly rather than inside Browse: show it with the editor's bar.
  if (pathname.startsWith('/edit/live/') && request.method === 'GET' && request.headers.get('sec-fetch-dest') === 'document') {
    return done(new Response(null, { status: 302, headers: { location: `/edit/site?path=${encodeURIComponent(pathname.slice('/edit/live'.length) || '/')}` } }));
  }
  // Host code rendered here (live list pages, previews) reads collections from storage.
  let res: Response;
  try { res = await withLive(() => next()); }
  catch (e) {
    if (!hitFreePlanLimit(String((e as Error)?.message ?? e))) throw e;
    return done(isApi ? json({ error: FREE_PLAN_MESSAGE, code: FREE_PLAN_CODE }, 503) : new Response(setupPage(FREE_PLAN_MESSAGE, 'Over the free plan', `What to do: ${FREE_PLAN_HELP}`), { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } }));
  }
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
