import { describe, expect, it } from 'vitest';
import { dataKey, isSealed, open, openUsers, seal, sealUsers, SealError } from '../src/core/seal';
import { addCredential, addInvite, emptyUsers, nameOf, parseUsers, removeCredential, removeUser, serializeUsers, type StoredCredential } from '../src/core/users';

const SECRET = 'k'.repeat(32) + '-test-data-key';
const cred = (id: string, label?: string): StoredCredential => ({ id, publicKey: 'pk_' + id, counter: 0, createdAt: '2026-01-01T00:00:00.000Z', inviteId: 'inv_' + id, ...(label ? { label } : {}) });

function sample() {
  let { file } = addCredential(emptyUsers(), { name: 'Jane Doe', email: 'jane@example.com' }, cred('c1', 'MacBook'));
  ({ file } = addCredential(file, { name: 'Sam Roe', email: 'sam@example.com', role: 'editor' }, cred('c2')));
  file = addInvite(file, { id: 'inv9', name: 'Pat Lee', email: 'pat@example.com', role: 'editor', createdAt: '2026-01-01T00:00:00.000Z', expiresAt: '2999-01-01T00:00:00.000Z', by: 'Jane Doe' }, Date.parse('2026-01-01'));
  return file;
}

describe('encrypted users file', () => {
  it('refuses a short key', async () => {
    await expect(dataKey('short')).rejects.toThrow(/32 characters/);
  });

  it('round-trips a value, and the same value always seals the same way', async () => {
    const key = await dataKey(SECRET);
    const a = await seal('jane@example.com', key);
    expect(isSealed(a)).toBe(true);
    expect(a).not.toContain('jane');
    expect(await seal('jane@example.com', key)).toBe(a); // no churn on every save
    expect(await seal('sam@example.com', key)).not.toBe(a);
    expect(await seal(a, key)).toBe(a); // never sealed twice
    expect(await open(a, key)).toBe('jane@example.com');
    expect(await open('plain', null)).toBe('plain');
  });

  it('leaves no name, email or device label readable in the stored file', async () => {
    const key = await dataKey(SECRET);
    const file = sample();
    const stored = serializeUsers(await sealUsers(file, key));
    for (const word of ['Jane', 'jane@', 'Sam', 'sam@', 'Pat', 'pat@', 'MacBook']) expect(stored).not.toContain(word);
    // What sign-in needs stays as it is.
    expect(stored).toContain('pk_c1');
    expect(stored).toContain(file.users[0].id);
    const back = await openUsers(parseUsers(stored), key);
    expect(back).toEqual(file);
  });

  it('reads an unencrypted file as it is, so existing sites keep working', async () => {
    const key = await dataKey(SECRET);
    const file = sample();
    expect(await openUsers(file, key)).toEqual(file);
    expect(await openUsers(file, null)).toEqual(file);
  });

  it('refuses to read encrypted values without the key, or with the wrong one', async () => {
    const stored = await sealUsers(sample(), await dataKey(SECRET));
    await expect(openUsers(stored, null)).rejects.toBeInstanceOf(SealError);
    await expect(openUsers(stored, await dataKey('x'.repeat(40)))).rejects.toThrow(/different EDITOR_DATA_KEY/);
  });

  it('keeps removed people for the change history, encrypted like the rest', async () => {
    const key = await dataKey(SECRET);
    const file = sample();
    const [jane, sam] = file.users;
    const gone = removeCredential(removeUser(file, sam.id), 'nope');
    expect(nameOf(gone, sam.id)).toBe('Sam Roe');
    expect(nameOf(gone, jane.id)).toBe('Jane Doe');
    expect(nameOf(gone, 'u_0000000000000000')).toBeNull();
    // Losing their last passkey removes someone too.
    expect(nameOf(removeCredential(file, 'c2'), sam.id)).toBe('Sam Roe');
    const stored = serializeUsers(await sealUsers(gone, key));
    expect(stored).not.toContain('Sam');
    expect(nameOf(await openUsers(parseUsers(stored), key), sam.id)).toBe('Sam Roe');
  });
});
