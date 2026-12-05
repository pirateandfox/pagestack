// Admins only.
// GET    /api/editor/users                 -> { users, invites, github }   (github: who can sign in with GitHub, or null)
// PATCH  /api/editor/users { id, role }    -> changes a role
// DELETE /api/editor/users { id }          -> removes a person; their sessions end within seconds
// DELETE /api/editor/users { credential }  -> removes one passkey
// DELETE /api/editor/users { invite }      -> withdraws an unused invite link
import type { APIRoute } from 'astro';
import { githubSignIn, githubToken, siteRepo } from '../../server/state';
import { apiHeaders } from '../../core/githubapp';
import { bad, editorOf, isAdmin, json, loadUsers, named, opts, updateUsers } from '../../server/context';
import { pendingInvites, publicUsers, removeCredential, removeUser, setRole, withdrawInvite, type Role, type UsersFile } from '../../core/users';
export const prerender = false;

const guard = (locals: unknown) => (opts.auth !== 'passkey' ? bad('Users are managed by your login proxy.', 400) : isAdmin(locals) ? null : bad('Only admins can manage users.', 403));
/** With names encrypted, people appear by id, and a pending invite (which has none yet) by its invite id. */
const message = (who: { id: string; name: string } | undefined, what: string, locals: unknown) =>
  `${what} ${(who && named(who)) ?? 'unknown'} (site editor)\n\nBy ${named(editorOf(locals)) ?? 'unknown'}`;
const view = (file: UsersFile) => ({ users: publicUsers(file), invites: pendingInvites(file) });

export const GET: APIRoute = async ({ locals }) => guard(locals) ?? json({ ...view(await loadUsers()), github: await githubPeople(locals) });

/**
 * People who can sign in with GitHub: everyone with write access to the repository, read from
 * GitHub each time (GitHub is where they're added and removed). Null when GitHub sign-in is off;
 * `error` when GitHub couldn't be asked.
 */
async function githubPeople(locals: unknown): Promise<{ people: { login: string; url: string; admin: boolean; you: boolean }[]; org?: string; error?: string } | null> {
  if (!(await githubSignIn().catch(() => false))) return null;
  const repo = siteRepo();
  if (!repo) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/collaborators?affiliation=all&per_page=100`, { headers: apiHeaders(await githubToken()) });
    if (!res.ok) return { people: [], error: `GitHub answered ${res.status}.` };
    const me = editorOf(locals);
    const list = await res.json() as { id: number; login: string; html_url: string; permissions?: { push?: boolean; admin?: boolean } }[];
    const people = list.filter((c) => c.permissions?.push || c.permissions?.admin)
      .map((c) => ({ login: c.login, url: c.html_url, admin: !!c.permissions?.admin, you: me?.id === `gh:${c.id}` }));
    // On an organisation's repository GitHub leaves out people who have access through the
    // organisation (owners, teams) unless the App may read its members. Whoever is looking was
    // checked against the repository when they signed in, so they're always on the list.
    if (me?.id.startsWith('gh:') && !people.some((p) => p.you)) {
      people.unshift({ login: me.name, url: `https://github.com/${encodeURIComponent(me.name)}`, admin: false, you: true });
    }
    // A personal repository always lists its owner; when the owner isn't listed, it's an organisation.
    const owner = repo.split('/')[0];
    return { people, ...(list.some((c) => c.login.toLowerCase() === owner.toLowerCase()) ? {} : { org: owner }) };
  } catch { return { people: [], error: 'GitHub could not be reached.' }; }
}

export const PATCH: APIRoute = async ({ request, locals }) => {
  const denied = guard(locals); if (denied) return denied;
  const body = await request.json().catch(() => null);
  if (body?.role !== 'admin' && body?.role !== 'editor') return bad('Unknown role.');
  try {
    const who = (await loadUsers()).users.find((u) => u.id === body.id);
    const gh = await githubSignIn();
    const { file } = await updateUsers((f) => setRole(f, String(body.id), body.role as Role, gh), message(who, `Make ${body.role}:`, locals));
    return json({ ok: true, ...view(file) });
  } catch (e: any) { return bad(e.message); }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const denied = guard(locals); if (denied) return denied;
  const body = await request.json().catch(() => null);
  try {
    const now = await loadUsers();
    const gh = await githubSignIn();
    if (body?.invite) {
      const invite = pendingInvites(now).find((i) => i.id === body.invite);
      const { file } = await updateUsers((f) => withdrawInvite(f, String(body.invite)).file, message(invite && { id: invite.id, name: invite.name }, 'Withdraw invite for', locals));
      return json({ ok: true, ...view(file) });
    }
    const who = body?.credential ? now.users.find((u) => u.credentials.some((c) => c.id === body.credential)) : now.users.find((u) => u.id === body?.id);
    const { file } = await updateUsers((before) => {
      if (body?.credential) {
        const owner = before.users.find((u) => u.credentials.some((c) => c.id === body.credential));
        if (!owner) throw new Error('No such passkey.');
        // Their last passkey takes the person with it, so the last-admin rule has to hold here too.
        return owner.credentials.length === 1 ? removeUser(before, owner.id, gh) : removeCredential(before, body.credential);
      }
      return removeUser(before, String(body?.id), gh);
    }, message(who, 'Remove access for', locals));
    return json({ ok: true, ...view(file) });
  } catch (e: any) { return bad(e.message); }
};
