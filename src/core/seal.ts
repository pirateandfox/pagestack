// Encrypts the personal details in the users file (names, emails, passkey labels) so a public repo
// shows who can edit only as ciphertext. The key is EDITOR_DATA_KEY, which lives with the editor's
// other secrets, never in the repo.
//
// AES-256-GCM with a synthetic IV: the IV is an HMAC of the plaintext under a second key, so the
// same value always encrypts to the same text. Saving the users file then changes only the lines
// that really changed, instead of every encrypted value on every save. The cost is that two equal
// values look equal, which tells a reader nothing they can use. Both keys come from
// EDITOR_DATA_KEY through HKDF.
import { b64url, unb64url } from './auth';
import type { UsersFile } from './users';

const te = new TextEncoder();
const td = new TextDecoder();
/** Marks an encrypted value. The version leaves room to change the scheme. */
export const SEALED = 'enc1:';

export interface DataKey { enc: CryptoKey; iv: CryptoKey }

export const isSealed = (v: unknown): v is string => typeof v === 'string' && v.startsWith(SEALED);

/** The two working keys from the secret. At least 32 characters, like a generated key. */
export async function dataKey(secret: string): Promise<DataKey> {
  if (!secret || secret.length < 32) throw new Error('EDITOR_DATA_KEY must be at least 32 characters');
  const base = await crypto.subtle.importKey('raw', te.encode(secret), 'HKDF', false, ['deriveKey']);
  const derive = (info: string, alg: AesKeyGenParams | HmacKeyGenParams, use: KeyUsage[]) =>
    crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: te.encode(`pagestack users ${info}`) }, base, alg, false, use);
  return {
    enc: await derive('encrypt', { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']),
    iv: await derive('iv', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign']),
  };
}

export async function seal(value: string, key: DataKey): Promise<string> {
  if (isSealed(value)) return value;
  const data = te.encode(value);
  const iv = new Uint8Array(await crypto.subtle.sign('HMAC', key.iv, data)).slice(0, 12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key.enc, data));
  const out = new Uint8Array(iv.length + ct.length); out.set(iv); out.set(ct, iv.length);
  return SEALED + b64url(out);
}

/** Plain values pass through, so a file from before encryption reads as it is. */
export async function open(value: string, key: DataKey | null): Promise<string> {
  if (!isSealed(value)) return value;
  if (!key) throw new SealError();
  const raw = unb64url(value.slice(SEALED.length));
  try {
    return td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key.enc, raw.slice(12)));
  } catch {
    throw new SealError('The editor users file was encrypted with a different EDITOR_DATA_KEY. Set the key it was made with.');
  }
}

export class SealError extends Error {
  constructor(message = 'The editor users file is encrypted: set EDITOR_DATA_KEY to the key it was made with.') { super(message); this.name = 'SealError'; }
}

/** Every personal value in the file, as [object, field] pairs. Credential ids and keys stay as they are. */
function personal(file: UsersFile): [Record<string, unknown>, string][] {
  const out: [Record<string, unknown>, string][] = [];
  for (const u of file.users) {
    out.push([u as any, 'name'], [u as any, 'email']);
    for (const c of u.credentials) if (typeof c.label === 'string') out.push([c as any, 'label']);
  }
  for (const i of file.invites ?? []) {
    out.push([i as any, 'name'], [i as any, 'email']);
    if (typeof i.by === 'string') out.push([i as any, 'by']);
  }
  for (const f of file.former ?? []) out.push([f as any, 'name']);
  return out;
}

async function mapFile(file: UsersFile, fn: (v: string) => Promise<string>): Promise<UsersFile> {
  const copy: UsersFile = structuredClone(file);
  await Promise.all(personal(copy).map(async ([obj, field]) => { obj[field] = await fn(String(obj[field])); }));
  return copy;
}

/** The file as stored: personal values encrypted. */
export const sealUsers = (file: UsersFile, key: DataKey) => mapFile(file, (v) => seal(v, key));
/** The file as the editor works with it. Without a key, a file with encrypted values is refused. */
export const openUsers = (file: UsersFile, key: DataKey | null) => mapFile(file, (v) => open(v, key));
