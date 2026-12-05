// The people list: who signs in with a passkey, identified by the public keys of their passkeys,
// and the invites waiting to be used. Kept in the site's own store (server/context.ts), never in
// the repo. Nothing secret lives here: a public key can't be used to sign in.
// People who sign in with GitHub aren't listed unless they add a passkey too (id "gh:<number>").
// Pure functions.

/** Admins manage people and may write raw HTML. Editors do everything else. */
export type Role = 'admin' | 'editor';

export interface StoredCredential {
  /** Credential id (base64url), what the authenticator sends back on login. */
  id: string;
  /** COSE public key, base64url. */
  publicKey: string;
  counter: number;
  transports?: string[];
  deviceType?: 'singleDevice' | 'multiDevice';
  backedUp?: boolean;
  createdAt: string;
  /** Id of the invite this credential was created from (makes invites single-use). */
  inviteId?: string;
  label?: string;
}

export interface EditorUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  /** Absent means admin, so files from before roles keep working. */
  role?: Role;
  credentials: StoredCredential[];
  /** A GitHub person's passkeys: their access still depends on the repo. */
  github?: { id: number; login: string };
}

/** An invite link made from the Users screen that nobody has used yet. Listed so it can be withdrawn. */
export interface PendingInvite {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
  expiresAt: string;
  /** Name of the admin who made it. */
  by?: string;
}

export interface UsersFile {
  version: 1;
  users: EditorUser[];
  /** Ids of invites that have been used or withdrawn. Kept when the person or passkey is removed, so a link never works twice. */
  usedInvites?: string[];
  /** Invites waiting to be used. Links made with the command-line tool aren't listed. */
  invites?: PendingInvite[];
  /** People who have been removed, so the change history can still name them. */
  former?: FormerUser[];
}

/** Someone who no longer has access. Commit messages name editors by id once names are encrypted. */
export interface FormerUser { id: string; name: string }

export const emptyUsers = (): UsersFile => ({ version: 1, users: [] });

export function parseUsers(raw: string | null | undefined): UsersFile {
  if (!raw || !raw.trim()) return emptyUsers();
  const data = JSON.parse(raw);
  if (!data || typeof data !== 'object' || !Array.isArray(data.users)) throw new Error('editor users file: expected { "users": [] }');
  for (const u of data.users) {
    if (typeof u.id !== 'string' || typeof u.email !== 'string' || !Array.isArray(u.credentials)) throw new Error(`editor users file: malformed user ${JSON.stringify(u.id ?? u)}`);
  }
  const invites = Array.isArray(data.invites) ? data.invites.filter((i: any) => i && typeof i.id === 'string' && typeof i.email === 'string' && typeof i.expiresAt === 'string') : null;
  return {
    version: 1, users: data.users,
    ...(Array.isArray(data.usedInvites) ? { usedInvites: data.usedInvites.filter((x: unknown) => typeof x === 'string') } : {}),
    ...(invites?.length ? { invites } : {}),
    ...(Array.isArray(data.former) ? { former: data.former.filter((f: any) => f && typeof f.id === 'string' && typeof f.name === 'string') } : {}),
  };
}

export const serializeUsers = (file: UsersFile): string => JSON.stringify(file, null, 2) + '\n';

export function findByCredential(file: UsersFile, credentialId: string): { user: EditorUser; credential: StoredCredential } | null {
  for (const user of file.users) {
    const credential = user.credentials.find((c) => c.id === credentialId);
    if (credential) return { user, credential };
  }
  return null;
}

export const findByEmail = (file: UsersFile, email: string) => (email.trim() ? file.users.find((u) => !u.github && u.email.toLowerCase() === email.trim().toLowerCase()) ?? null : null);

export const inviteUsed = (file: UsersFile, inviteId: string) => !!file.usedInvites?.includes(inviteId) || file.users.some((u) => u.credentials.some((c) => c.inviteId === inviteId));

export function newUserId(): string {
  const buf = new Uint8Array(8); crypto.getRandomValues(buf);
  return 'u_' + [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Add a credential to the user with this email (creating the user when new). Returns a new file. */
export function addCredential(file: UsersFile, who: { name: string; email: string; role?: Role }, credential: StoredCredential, now = new Date()): { file: UsersFile; user: EditorUser } {
  if (findByCredential(file, credential.id)) throw new Error('credential already registered');
  const copy: UsersFile = structuredClone(file);
  let user = findByEmail(copy, who.email);
  if (!user) {
    user = { id: newUserId(), name: who.name.trim(), email: who.email.trim().toLowerCase(), createdAt: now.toISOString(), ...(who.role ? { role: who.role } : {}), credentials: [] };
    copy.users.push(user);
  }
  user.credentials.push(credential);
  // Invites live 3 days; the last few hundred ids cover far more than that.
  if (credential.inviteId) {
    copy.usedInvites = [...(copy.usedInvites ?? []), credential.inviteId].slice(-500);
    dropInvite(copy, credential.inviteId, now.getTime());
  }
  return { file: copy, user };
}

/** A passkey for someone already known by id (a GitHub person adding one). Returns a new file. */
export function addCredentialFor(file: UsersFile, who: { id: string; name: string; email?: string; role?: Role; github?: EditorUser['github'] }, credential: StoredCredential, now = new Date()): { file: UsersFile; user: EditorUser } {
  if (findByCredential(file, credential.id)) throw new Error('credential already registered');
  const copy: UsersFile = structuredClone(file);
  let user = copy.users.find((u) => u.id === who.id);
  if (!user) {
    user = { id: who.id, name: who.name, email: (who.email ?? '').toLowerCase(), createdAt: now.toISOString(), ...(who.role ? { role: who.role } : {}), ...(who.github ? { github: who.github } : {}), credentials: [] };
    copy.users.push(user);
  }
  user.credentials.push(credential);
  return { file: copy, user };
}

/** Invite ids on credentials that are about to go: remembered, so those links stay used. */
const keepInvites = (file: UsersFile, gone: StoredCredential[]): string[] | undefined => {
  const ids = [...(file.usedInvites ?? []), ...gone.map((c) => c.inviteId).filter((x): x is string => !!x)];
  return ids.length ? [...new Set(ids)].slice(-500) : undefined;
};

/** Takes an invite off the waiting list, and expired ones with it. Mutates `file`. */
function dropInvite(file: UsersFile, id: string | null, now: number) {
  const left = (file.invites ?? []).filter((i) => i.id !== id && Date.parse(i.expiresAt) > now);
  if (left.length) file.invites = left; else delete file.invites;
}

/** Invites that can still be used, newest first. */
export const pendingInvites = (file: UsersFile, now = Date.now()) =>
  (file.invites ?? []).filter((i) => Date.parse(i.expiresAt) > now && !inviteUsed(file, i.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export function addInvite(file: UsersFile, invite: PendingInvite, now = Date.now()): UsersFile {
  const copy: UsersFile = structuredClone(file);
  dropInvite(copy, null, now);
  copy.invites = [...(copy.invites ?? []), invite];
  return copy;
}

/** The link stops working at once: its id joins the used ones. */
export function withdrawInvite(file: UsersFile, id: string, now = Date.now()): { file: UsersFile; invite: PendingInvite } {
  const invite = pendingInvites(file, now).find((i) => i.id === id);
  if (!invite) throw new Error('That invite has already been used, withdrawn or has expired.');
  const copy: UsersFile = structuredClone(file);
  copy.usedInvites = [...(copy.usedInvites ?? []), id].slice(-500);
  dropInvite(copy, id, now);
  return { file: copy, invite };
}

export function removeCredential(file: UsersFile, credentialId: string): UsersFile {
  const copy: UsersFile = structuredClone(file);
  const used = keepInvites(file, file.users.flatMap((u) => u.credentials.filter((c) => c.id === credentialId)));
  if (used) copy.usedInvites = used;
  for (const u of copy.users) u.credentials = u.credentials.filter((c) => c.id !== credentialId);
  remember(copy, copy.users.filter((u) => !u.credentials.length));
  copy.users = copy.users.filter((u) => u.credentials.length);
  return copy;
}

/** Keeps the names of people being removed, for the change history. Mutates `file`. */
function remember(file: UsersFile, gone: EditorUser[]) {
  if (!gone.length) return;
  const ids = new Set(gone.map((u) => u.id));
  file.former = [...(file.former ?? []).filter((f) => !ids.has(f.id)), ...gone.map((u) => ({ id: u.id, name: u.name }))].slice(-500);
}

/** The name for an id in a commit message: someone with access, or someone who had it. */
export const nameOf = (file: UsersFile, id: string): string | null =>
  file.users.find((u) => u.id === id)?.name ?? file.former?.find((f) => f.id === id)?.name ?? null;

export const roleOf = (user: { role?: Role }): Role => user.role ?? 'admin';
const admins = (file: UsersFile) => file.users.filter((u) => roleOf(u) === 'admin' && !u.github);
const LAST_ADMIN = 'The site needs at least one admin.';

/** Throws when this would leave nobody able to manage users. */
export function setRole(file: UsersFile, userId: string, role: Role, githubAdmins = false): UsersFile {
  const copy: UsersFile = structuredClone(file);
  const user = copy.users.find((u) => u.id === userId);
  if (!user) throw new Error('No such user.');
  if (user.github) throw new Error('People who sign in with GitHub are admins while they can write to the repository.');
  if (!githubAdmins && role !== 'admin' && roleOf(user) === 'admin' && admins(copy).length === 1) throw new Error(LAST_ADMIN);
  user.role = role;
  return copy;
}

/** `githubAdmins`: the repo's writers can always get in, so removing the last listed admin is fine. */
export function removeUser(file: UsersFile, userId: string, githubAdmins = false): UsersFile {
  const user = file.users.find((u) => u.id === userId);
  if (!user) throw new Error('No such user.');
  if (!githubAdmins && !user.github && roleOf(user) === 'admin' && admins(file).length === 1) throw new Error(LAST_ADMIN);
  const used = keepInvites(file, user.credentials);
  const copy: UsersFile = { ...file, users: file.users.filter((u) => u.id !== userId), ...(used ? { usedInvites: used } : {}) };
  remember(copy, [user]);
  return copy;
}

/** What the Users screen sees: no public keys. */
export const publicUsers = (file: UsersFile) => file.users.map((u) => ({
  id: u.id, name: u.name, email: u.email, role: roleOf(u), createdAt: u.createdAt, github: u.github?.login ?? null,
  passkeys: u.credentials.map((c) => ({ id: c.id, label: c.label ?? null, createdAt: c.createdAt, synced: !!c.backedUp })),
}));
