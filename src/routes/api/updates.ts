// New PageStack versions, for the bell and the Update button.
// GET  /api/editor/updates -> UpdateInfo + { checked, run? }   (asks npm at most every 6 hours)
// POST /api/editor/updates { version } -> { ok, url }   (admins: starts the site's update workflow)
//
// The check sends nothing about the site: it is a plain request for the package's latest version.
// It can be turned off in Settings. The update itself is done by a GitHub Actions workflow in the
// site's repo (.github/workflows/pagestack-update.yml, in the starter): it installs the version,
// builds and tests the site, and commits only if all of that passes.
import type { APIRoute } from 'astro';
import pkg from '../../../package.json';
import { bad, isAdmin, json, opts } from '../../server/context';
import { getSettings, githubToken, siteRepo, siteStore } from '../../server/state';
import { getJson } from '../../core/sitestore';
import { updateInfo, type ReleaseNote } from '../../core/updates';
import { apiHeaders } from '../../core/githubapp';
import workflowYaml from '../../templates/pagestack-update.yml?raw';
export const prerender = false;

const WORKFLOW = 'pagestack-update.yml';
const EVERY = 6 * 3600_000;
interface Checked { at: number; latest: string | null; releases: ReleaseNote[] }
let memo: Checked | null = null;
const own = ((pkg as any).pagestack?.releases ?? []) as ReleaseNote[];

async function latest(force = false): Promise<Checked> {
  const now = Date.now();
  // "Check now" asks npm at most once a minute.
  if (memo && now - memo.at < (force ? 60_000 : EVERY)) return memo;
  const store = siteStore();
  const saved = store ? await getJson<Checked>(store, 'updates:checked') : null;
  if (saved && now - saved.at < (force ? 60_000 : EVERY)) return (memo = saved);
  try {
    const res = await fetch(`https://registry.npmjs.org/${(pkg as any).name}/latest`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(String(res.status));
    const doc = await res.json() as { version: string; pagestack?: { releases?: ReleaseNote[] } };
    memo = { at: now, latest: doc.version, releases: doc.pagestack?.releases ?? [] };
  } catch { memo = { at: now, latest: saved?.latest ?? null, releases: saved?.releases ?? [] }; }
  if (store) await store.put('updates:checked', JSON.stringify(memo), (await store.get('updates:checked'))?.version ?? null).catch(() => {});
  return memo;
}

async function lastRun(): Promise<{ status: string; conclusion: string | null; url: string; at: string } | null> {
  const repo = siteRepo();
  if (!repo || opts.storage !== 'github') return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW}/runs?per_page=1`, { headers: apiHeaders(await githubToken()) });
    if (!res.ok) return null;
    const run = (await res.json() as { workflow_runs: any[] }).workflow_runs[0];
    return run ? { status: run.status, conclusion: run.conclusion, url: run.html_url, at: run.created_at } : null;
  } catch { return null; }
}

export const GET: APIRoute = async ({ url }) => {
  const current = (pkg as any).version as string;
  if ((await getSettings()).updateCheck === false) return json({ ...updateInfo(current, null, []), off: true, releases: own });
  const c = await latest(url.searchParams.has('now'));
  const info = updateInfo(current, c.latest, [...c.releases, ...own]);
  return json({ ...info, checked: new Date(c.at).toISOString(), releases: own, run: url.searchParams.has('run') ? await lastRun() : undefined });
};

export const POST: APIRoute = async ({ request, locals }) => {
  if (!isAdmin(locals)) return bad('Only admins can update the editor.', 403);
  const body = await request.json().catch(() => ({})) as { version?: string };
  const current = (pkg as any).version as string;
  const c = await latest();
  const info = updateInfo(current, c.latest, [...c.releases, ...own]);
  if (!info.available || body.version !== info.latest) return bad('There is no newer version to install.', 409);
  if (!info.oneClick) return bad('This update changes how sites are built. Follow its migration notes instead of updating with one click.', 409);
  const repo = siteRepo();
  if (!repo || opts.storage !== 'github') return bad('Update the package in the site\'s code: npm install @pirateandfox/pagestack@' + info.latest, 409);
  const ref = opts.github?.live ?? opts.github?.branch ?? 'main';
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST', headers: { ...apiHeaders(await githubToken()), 'content-type': 'application/json' },
    body: JSON.stringify({ ref, inputs: { version: info.latest } }),
  });
  if (res.status === 404) {
    // Sites made with Cloudflare's Deploy button start without .github/ (Cloudflare's copy leaves it
    // out). Add the workflow to the live branch; GitHub takes a moment to see a new workflow.
    const added = await addWorkflow(repo, ref);
    if (added) return bad('The site didn\'t have the update workflow yet, so it has just been added. Wait a minute, then press Update again.', 409);
    return bad(`This site has no update workflow (.github/workflows/${WORKFLOW}). Update by hand: npm install @pirateandfox/pagestack@${info.latest} --save-exact, then commit.`, 409);
  }
  if (!res.ok) return bad(`GitHub did not start the update (${res.status}).`, 502);
  return json({ ok: true, url: `https://github.com/${repo}/actions/workflows/${WORKFLOW}` });
};

/** Commits the update workflow to `branch` when it isn't there. True when it was added. */
async function addWorkflow(repo: string, branch: string): Promise<boolean> {
  const path = `.github/workflows/${WORKFLOW}`;
  const headers = { ...apiHeaders(await githubToken()), 'content-type': 'application/json' };
  const url = `https://api.github.com/repos/${repo}/contents/${path}`;
  const there = await fetch(`${url}?ref=${encodeURIComponent(branch)}`, { headers });
  if (there.ok) return false;
  const bytes = new TextEncoder().encode(workflowYaml);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  const put = await fetch(url, {
    method: 'PUT', headers,
    body: JSON.stringify({ message: 'Add the PageStack update workflow (used by the editor\'s Update button)', content: btoa(bin), branch }),
  });
  return put.ok;
}
