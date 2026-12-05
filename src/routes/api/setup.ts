// /api/editor/setup/<action> — connecting a new site to GitHub, from /edit/setup. Open without a
// session, and only while the site isn't connected (the middleware sends everything else to setup
// until it is, and these refuse once it is).
//
//   POST start    -> { action, manifest }: the browser posts the manifest to GitHub, which creates
//                    the site's App in the person's account (or the repo's organisation)
//   GET  created  <- GitHub, with a code: the App's keys are fetched and kept as "pending" for this
//                    browser, then on to GitHub's install screen; the install returns to
//                    /api/editor/auth/github, which finishes setup only if the App is on this repo
//   POST hook     -> 200 (the App's webhook is off; this answers if it's ever turned on)
//   POST dev-admin -> { url }: `astro dev` only, with nobody on the list yet: an invite for the first admin
import type { APIRoute } from 'astro';
import { bad, json, opts, secret, loadUsers } from '../../server/context';
import { convertManifest, installUrl, manifest, manifestUrl } from '../../core/githubapp';
import { cookieHeader, createInvite, parseCookies, randomChallenge, sign, verify } from '../../core/auth';
import { githubReady, requireStore, siteRepo } from '../../server/state';
import { relyingParty } from '../../server/webauthn';
export const prerender = false;

export const SETUP_COOKIE = 'ps_setup';
export const pendingKey = (id: string) => `github:pending:${id}`;
const HOUR = 3600;

interface SetupState { kind: 'setup'; id: string }

/**
 * Whether the repo's owner is an organisation: the App is then made there, so the whole team can use
 * it. `null` when GitHub didn't answer: it limits unsigned requests per address, and a Worker shares
 * its address with other sites. The setup page then asks GitHub itself, from the person's browser.
 */
async function ownerIsOrg(owner: string): Promise<boolean | null> {
  try {
    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(owner)}`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'pagestack' } });
    if (!res.ok) return null;
    return (await res.json() as { type?: string }).type === 'Organization';
  } catch { return null; }
}

export const ALL: APIRoute = async ({ params, request, url }) => {
  const action = params.action;
  if (action === 'hook') return new Response(null, { status: 204 });

  if (action === 'dev-admin') {
    if (opts.command !== 'dev' || request.method !== 'POST') return bad('not found', 404);
    if ((await loadUsers()).users.length) return bad('There is already someone who can sign in.', 409);
    const body = await request.json().catch(() => ({}));
    const name = String(body.name ?? '').trim() || 'Admin', email = String(body.email ?? '').trim() || 'admin@localhost';
    const token = await createInvite(name, email, secret(), HOUR, Date.now(), 'admin');
    return json({ url: `/edit/enroll?invite=${encodeURIComponent(token)}` });
  }

  if (opts.storage !== 'github') return bad('This site saves to files here; there is no GitHub to connect.', 400);
  if (await githubReady()) return bad('This site is already connected to GitHub.', 409);
  const repo = siteRepo();
  if (!repo) return bad('The editor does not know which GitHub repository this site is in. Set github.repo in the PageStack options and deploy again.', 500);
  const { origin, secure } = relyingParty(url);

  if (action === 'start') {
    if (request.method !== 'POST') return bad('method not allowed', 405);
    const id = randomChallenge(12);
    const state = await sign<SetupState>({ kind: 'setup', id }, secret(), HOUR);
    const owner = repo.split('/')[0];
    const isOrg = await ownerIsOrg(owner);
    // When the owner's kind is unknown the page checks it and picks between the two addresses.
    return json({ action: manifestUrl(isOrg ? owner : null, state), orgAction: manifestUrl(owner, state), owner, ownerKnown: isOrg !== null,
      manifest: JSON.stringify(manifest(origin, repo)), repo, org: isOrg ? owner : null },
      200, { 'set-cookie': cookieHeader(SETUP_COOKIE, id, HOUR, secure) });
  }

  if (action === 'created') {
    const state = await verify<SetupState>(url.searchParams.get('state'), secret());
    const mine = parseCookies(request.headers.get('cookie'))[SETUP_COOKIE];
    if (!state || state.kind !== 'setup' || state.id !== mine) return bad('This setup link is for another browser, or it expired. Start again from /edit.', 400);
    const code = url.searchParams.get('code');
    if (!code) return bad('GitHub did not send the new App back.', 400);
    const app = await convertManifest(code);
    // Kept for this browser only, until the install proves it is on this site's repo.
    await requireStore().put(pendingKey(state.id), JSON.stringify(app), null).catch(async () => {
      const s = requireStore(); const got = await s.get(pendingKey(state.id));
      await s.put(pendingKey(state.id), JSON.stringify(app), got?.version ?? null);
    });
    return new Response(null, { status: 302, headers: { location: installUrl(app.slug, url.searchParams.get('state')!), 'cache-control': 'no-store' } });
  }

  return bad('unknown action', 404);
};
