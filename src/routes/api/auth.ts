// /api/editor/auth/<action> — sign-in with a passkey or GitHub, enrolment via invite, adding a
// passkey, logout, invites. Reachable without a session except `invite` and `passkey-*` (they
// check it themselves), and `me` reports the session.
//
// GitHub sign-in always returns to the address the site's GitHub App was made on (GitHub can't be
// told a new one later). When the editor has moved to the site's own domain since, a one-minute
// signed handoff link carries the person across: `github-start` -> GitHub -> `github` -> `handoff`.
import type { APIRoute } from 'astro';
import { activeUser, bad, json, named, opts, secret, updateUsers } from '../../server/context';
import { AuthError, loginOptions, loginVerify, registerOptions, registerVerify, relyingParty, selfRegisterOptions, selfRegisterVerify } from '../../server/webauthn';
import { SESSION_COOKIE, SESSION_TTL, INVITE_TTL, clearCookieHeader, cookieHeader, createInvite, createSession, readInvite, readSession, safeNext, sign, verify, parseCookies, randomChallenge } from '../../core/auth';
import { addInvite, roleOf } from '../../core/users';
import { authorizeUrl, currentUser, exchangeCode, installationFor, primaryEmail, type AppCredentials } from '../../core/githubapp';
import { getJson } from '../../core/sitestore';
import { getSettings, githubCanEdit, requireStore, saveApp, siteApp, siteRepo, updateSettings } from '../../server/state';
import { SETUP_COOKIE, pendingKey } from './setup';
import { storage } from '../../server/context';
export const prerender = false;

interface GitHubState { kind: 'gh-state'; next: string; host: string; nonce: string }
interface Handoff { kind: 'handoff'; sub: string; name: string; host: string; next: string; jti: string }
const usedHandoffs = new Set<string>();

const errorPage = (title: string, message: string, link?: { href: string; text: string }, status = 403) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{font:16px/1.55 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f6f4;color:#1d1d1b}main{max-width:34rem;padding:2rem;background:#fff;border:1px solid #e3e3df;border-radius:12px}h1{font-size:1.25rem;margin:0 0 .5rem}</style></head>
<body><main><h1>${esc(title)}</h1><p>${esc(message)}</p>${link ? `<p><a href="${esc(link.href)}">${esc(link.text)}</a></p>` : ''}<p><a href="/edit/login">Back to sign-in</a></p></main></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const redirect = (location: string, headers: Record<string, string> = {}) => new Response(null, { status: 302, headers: { location, 'cache-control': 'no-store', ...headers } });

/** Where GitHub sends people back: the address the App was made on. */
async function callbackOrigin(url: URL): Promise<string> {
  return (await getSettings()).callbackOrigin ?? relyingParty(url).origin;
}

/** Signs a GitHub person in on `host`, directly or through a handoff link. */
async function signInGithub(url: URL, gh: { id: number; login: string }, host: string, next: string): Promise<Response> {
  const { secure } = relyingParty(url);
  const sub = `gh:${gh.id}`;
  if (host === url.host) return redirect(next, { 'set-cookie': cookieHeader(SESSION_COOKIE, await createSession({ id: sub, name: gh.login }, secret()), SESSION_TTL, secure) });
  const t = await sign<Handoff>({ kind: 'handoff', sub, name: gh.login, host, next, jti: randomChallenge(12) }, secret(), 60);
  return redirect(`https://${host}/api/editor/auth/handoff?t=${encodeURIComponent(t)}`);
}

export const ALL: APIRoute = async ({ params, request, url, locals }) => {
  const action = params.action;
  const { secure } = relyingParty(url);
  if (action === 'github-start') {
    const app = await siteApp();
    if (!app?.installationId) return redirect('/edit/setup');
    const state = await sign<GitHubState>({ kind: 'gh-state', next: safeNext(url.searchParams.get('next')), host: url.host, nonce: randomChallenge(12) }, secret(), 600);
    return redirect(authorizeUrl(app.clientId, `${await callbackOrigin(url)}/api/editor/auth/github`, state, '').replace(/&code_challenge=&code_challenge_method=S256$/, ''));
  }
  if (action === 'github') return githubCallback(url, request);
  if (action === 'handoff') {
    const h = await verify<Handoff>(url.searchParams.get('t'), secret());
    const expired = () => errorPage('That sign-in link has expired', 'Sign in again; it only takes a moment.', undefined, 400);
    if (!h || h.kind !== 'handoff' || h.host !== url.host || usedHandoffs.has(h.jti)) return expired();
    usedHandoffs.add(h.jti); if (usedHandoffs.size > 1000) usedHandoffs.clear();
    // Single use everywhere, not just in this instance: the first to record it wins.
    try { await requireStore().put(`handoff:${h.jti}`, String(Date.now()), null); } catch { return expired(); }
    if (!(await githubCanEdit(h.name).catch(() => false))) return errorPage('No access', `@${h.name} can no longer write to ${siteRepo()}.`);
    return redirect(safeNext(h.next), { 'set-cookie': cookieHeader(SESSION_COOKIE, await createSession({ id: h.sub, name: h.name }, secret()), SESSION_TTL, secure) });
  }
  if (action === 'logout') {
    // A link elsewhere can't sign anyone out: GET only offers the button, POST (same-site only,
    // see the middleware) does it.
    if (request.method === 'GET') return new Response(SIGN_OUT_PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    const headers = { 'set-cookie': clearCookieHeader(SESSION_COOKIE, secure) };
    if ((request.headers.get('accept') ?? '').includes('application/json')) return json({ ok: true }, 200, headers);
    return new Response(null, { status: 303, headers: { ...headers, location: '/edit/login' } });
  }
  if (action === 'me') {
    const s = opts.auth === 'passkey' ? await readSession(request.headers.get('cookie'), secret()) : null;
    return s ? json({ user: { id: s.sub, name: s.name } }) : json({ user: null }, 401);
  }
  if (opts.auth !== 'passkey') return bad(`passkey auth is not enabled (auth: "${opts.auth}")`, 400);
  if (request.method !== 'POST') return bad('method not allowed', 405);
  let body: any = {};
  try { body = await request.json(); } catch { /* empty body is fine for *-options */ }
  try {
    switch (action) {
      case 'login-options': return json(await loginOptions(url));
      case 'login-verify': {
        const { user, session } = await loginVerify(url, String(body.token ?? ''), body.response);
        return json({ ok: true, user: { id: user.id, name: user.name }, next: safeNext(body.next) }, 200, { 'set-cookie': cookieHeader(SESSION_COOKIE, session, SESSION_TTL, secure) });
      }
      case 'register-options': return json(await registerOptions(url, String(body.invite ?? '')));
      case 'register-verify': {
        const { user, session, commit } = await registerVerify(url, String(body.token ?? ''), body.response, body.label);
        return json({ ok: true, user: { id: user.id, name: user.name }, commit }, 200, { 'set-cookie': cookieHeader(SESSION_COOKIE, session, SESSION_TTL, secure) });
      }
      case 'passkey-options':
      case 'passkey-verify': {
        // A GitHub person adds a passkey to skip GitHub next time on this address.
        const s = await readSession(request.headers.get('cookie'), secret());
        if (!s || !s.sub.startsWith('gh:') || !(await githubCanEdit(s.name).catch(() => false))) return bad('Sign in with GitHub first.', 401);
        const who = { id: s.sub, name: s.name, github: { id: Number(s.sub.slice(3)), login: s.name } };
        if (action === 'passkey-options') return json(await selfRegisterOptions(url, who));
        const { session } = await selfRegisterVerify(url, who, String(body.token ?? ''), body.response, body.label);
        return json({ ok: true }, 200, { 'set-cookie': cookieHeader(SESSION_COOKIE, session, SESSION_TTL, secure) });
      }
      case 'invite': {
        const s = await readSession(request.headers.get('cookie'), secret());
        const listed = s && !s.sub.startsWith('gh:') ? await activeUser(s.sub, s.cred) : null;
        const viaGithub = !!s?.sub.startsWith('gh:') && await githubCanEdit(s.name).catch(() => false);
        if (!s || (!listed && !viaGithub)) return bad('unauthenticated', 401);
        if (listed && roleOf(listed) !== 'admin') return bad('Only admins can invite people.', 403);
        const name = String(body.name ?? '').trim(), email = String(body.email ?? '').trim();
        if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad('name and a valid email are required');
        const role = body.role === 'admin' ? 'admin' : 'editor';
        const now = Date.now();
        const token = await createInvite(name, email, secret(), INVITE_TTL, now, role);
        const invite = (await readInvite(token, secret()))!;
        // Listed on the Users screen until it's used, so it can be withdrawn.
        await updateUsers((f) => addInvite(f, { id: invite.id, name: invite.name, email: invite.email, role, createdAt: new Date(now).toISOString(), expiresAt: new Date(now + INVITE_TTL * 1000).toISOString(), by: s.name }, now), `Invite ${named({ id: invite.id, name: invite.name })} (site editor)\n\nBy ${named({ id: s.sub, name: s.name })}`);
        const { origin } = relyingParty(url);
        return json({ url: `${origin}/edit/enroll?invite=${encodeURIComponent(token)}`, expiresIn: INVITE_TTL, invitedBy: s.name });
      }
      default: return bad('unknown action', 404);
    }
  } catch (e: any) {
    if (e instanceof AuthError) return bad(e.message, e.status);
    console.error('[pagestack] auth error', e);
    return bad('Sign-in failed. Try again, or ask an admin for a new invite.', 400); // details stay in the log
  }
};

const SIGN_OUT_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Sign out</title></head>
<body style="font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;margin:0">
<form method="post" action="/api/editor/auth/logout"><p>Sign out of the site editor?</p><button type="submit">Sign out</button> <a href="/edit">Cancel</a></form>
</body></html>`;

/**
 * GitHub's return. Two cases:
 *  - setup: the site's new App was just installed (with sign-in in the same step). It counts only if
 *    the App is now installed on this site's repository, which only that repository's admins can do,
 *    so whoever opens a new site's /edit first can't claim it.
 *  - sign-in: anyone with write access to the repository.
 */
async function githubCallback(url: URL, request: Request): Promise<Response> {
  const code = url.searchParams.get('code');
  if (!code) return errorPage('GitHub sign-in did not finish', url.searchParams.get('error_description') ?? 'GitHub did not send a code back.', undefined, 400);
  const repo = siteRepo();
  if (!repo) return errorPage('Unknown repository', 'The editor does not know which GitHub repository this site is in. Set github.repo in the PageStack options and deploy again.', undefined, 500);
  const installed = await siteApp(0);
  if (!installed?.installationId) {
    const id = parseCookies(request.headers.get('cookie'))[SETUP_COOKIE];
    const pending = id ? await getJson<AppCredentials>(requireStore(), pendingKey(id)) : null;
    if (!pending) return errorPage('Setup has to start again', 'This browser did not start the setup, or it took longer than an hour.', { href: '/edit/setup', text: 'Start setup' }, 400);
    let userToken: string;
    try { userToken = await exchangeCode(pending, code, `${url.origin}/api/editor/auth/github`, undefined); }
    catch (e: any) { return errorPage('GitHub sign-in did not finish', e.message, { href: '/edit/setup', text: 'Start setup' }, 400); }
    const [gh, inst, email] = await Promise.all([currentUser(userToken), installationFor(userToken, pending.id, repo), primaryEmail(userToken)]);
    if (!inst) {
      return errorPage(`Not installed on ${repo}`, `The App was created, but it isn't installed on ${repo}, the repository this site is built from. On GitHub, add ${repo} to the App's repositories.`, { href: `https://github.com/apps/${pending.slug}/installations/new`, text: 'Choose repositories on GitHub' }, 400);
    }
    await saveApp({ ...pending, installationId: inst.installationId });
    await requireStore().delete(pendingKey(id!));
    await updateSettings((s) => ({ ...s, primaryHost: s.primaryHost ?? url.host, callbackOrigin: url.origin, setupAt: new Date().toISOString(), ...(email ? { ownerEmail: email } : {}) }));
    // Saves go to the staging branch; a new repo has only its live branch.
    await (storage() as { ensureBranch?: () => Promise<boolean> }).ensureBranch?.().catch((e) => console.error('[pagestack] could not create the staging branch', e));
    const sub = `gh:${gh.id}`;
    const res = redirect('/edit?welcome=1');
    res.headers.append('set-cookie', cookieHeader(SESSION_COOKIE, await createSession({ id: sub, name: gh.login }, secret()), SESSION_TTL, relyingParty(url).secure));
    res.headers.append('set-cookie', clearCookieHeader(SETUP_COOKIE, relyingParty(url).secure));
    return res;
  }
  const state = await verify<GitHubState>(url.searchParams.get('state'), secret());
  if (!state || state.kind !== 'gh-state') return errorPage('Sign-in expired', 'That took too long. Sign in again.', undefined, 400);
  let userToken: string;
  try { userToken = await exchangeCode(installed, code, `${url.origin}/api/editor/auth/github`, undefined); }
  catch (e: any) { return errorPage('GitHub sign-in did not finish', e.message, undefined, 400); }
  const gh = await currentUser(userToken);
  if (!(await githubCanEdit(gh.login, Date.now(), true))) {
    return errorPage('No access to this site', `Your GitHub account (@${gh.login}) can't write to ${repo}. Ask the site's owner to add you as a collaborator, or for an invite link.`);
  }
  return signInGithub(url, gh, state.host, state.next);
}
