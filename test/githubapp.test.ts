import { describe, expect, it } from 'vitest';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { appJwt, appName, canEdit, installationFor, installationTokens, keyToBase64, manifest, pkcs1ToPkcs8, repoPermission } from '../src/core/githubapp';
import { unb64url } from '../src/core/auth';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pkcs1 = privateKey.export({ type: 'pkcs1', format: 'pem' }) as string;

describe('GitHub App keys', () => {
  it('turns GitHub\'s PKCS#1 key into one Web Crypto imports, and signs a JWT GitHub can check', async () => {
    const der = pkcs1ToPkcs8(pkcs1);
    const expected = privateKey.export({ type: 'pkcs8', format: 'der' });
    expect(Buffer.from(der).equals(expected)).toBe(true);
    const jwt = await appJwt({ clientId: 'Iv1.abc', key: keyToBase64(der) }, 1_700_000_000_000);
    const [h, b, s] = jwt.split('.');
    expect(JSON.parse(Buffer.from(unb64url(h)).toString())).toEqual({ alg: 'RS256', typ: 'JWT' });
    const body = JSON.parse(Buffer.from(unb64url(b)).toString());
    expect(body).toEqual({ iat: 1_700_000_000 - 60, exp: 1_700_000_000 - 60 + 540, iss: 'Iv1.abc' });
    const v = createVerify('RSA-SHA256'); v.update(`${h}.${b}`);
    expect(v.verify(publicKey, Buffer.from(unb64url(s)))).toBe(true);
  });
});

describe('manifest', () => {
  it('names the App within GitHub\'s 34 characters and points everything at this site', () => {
    expect(appName('acme/a-very-long-repository-name-for-the-site', 'abcd').length).toBeLessThanOrEqual(34);
    expect(appName('acme/site', 'q1w2')).toBe('PageStack site q1w2');
    const m = manifest('https://x.acme.workers.dev', 'acme/site', 'PageStack site q1w2');
    expect(m.redirect_url).toBe('https://x.acme.workers.dev/api/editor/setup/created');
    expect(m.callback_urls).toEqual(['https://x.acme.workers.dev/api/editor/auth/github']);
    expect(m.public).toBe(true);
    expect(m.hook_attributes.active).toBe(false);
    expect(m.default_permissions.contents).toBe('write');
  });
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('installation tokens', () => {
  it('asks once, for the one repo, and reuses the token until near expiry', async () => {
    const calls: { url: string; body: any }[] = [];
    const app = { id: 1, slug: 's', clientId: 'Iv1.x', clientSecret: 'c', key: keyToBase64(pkcs1ToPkcs8(pkcs1)), owner: 'acme', installationId: 42 };
    let n = 0;
    const token = installationTokens(async () => ({ app, repo: 'acme/site' }), (async (url: string, init: any) => {
      calls.push({ url, body: JSON.parse(init.body) });
      return json({ token: `t${++n}`, expires_at: new Date(Date.now() + 3600_000).toISOString() });
    }) as any);
    expect(await token()).toBe('t1');
    expect(await token()).toBe('t1');
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.github.com/app/installations/42/access_tokens');
    expect(calls[0].body).toEqual({ repositories: ['site'] });
    expect(await token(Date.now() + 56 * 60_000)).toBe('t2');
  });

  it('says plainly when the App is not installed yet', async () => {
    const token = installationTokens(async () => null);
    await expect(token()).rejects.toThrow(/not connected to GitHub/);
  });
});

describe('access', () => {
  it('repo writers may edit, readers may not', async () => {
    const f = (role: string) => (async () => json({ permission: role === 'maintain' ? 'write' : role, role_name: role })) as any;
    expect(canEdit(await repoPermission('t', 'acme/site', 'ann', f('admin')))).toBe(true);
    expect(canEdit(await repoPermission('t', 'acme/site', 'ann', f('maintain')))).toBe(true);
    expect(canEdit(await repoPermission('t', 'acme/site', 'ann', f('write')))).toBe(true);
    expect(canEdit(await repoPermission('t', 'acme/site', 'ann', f('triage')))).toBe(false);
    expect(canEdit(await repoPermission('t', 'acme/site', 'ann', f('read')))).toBe(false);
    expect(await repoPermission('t', 'acme/site', 'ann', (async () => json({}, 404)) as any)).toBe('none');
  });

  it('finds the installation on the site repo through the person\'s own token, and nothing else', async () => {
    const f = (async (url: string) => {
      if (url.includes('/user/installations?')) return json({ installations: [{ id: 7, app_id: 99 }, { id: 8, app_id: 5 }] });
      if (url.includes('/user/installations/7/repositories')) return json({ repositories: [{ full_name: 'acme/site', permissions: { admin: true } }] });
      return json({}, 404);
    }) as any;
    expect(await installationFor('u', 99, 'acme/site', f)).toEqual({ installationId: 7, admin: true });
    expect(await installationFor('u', 99, 'acme/fork', f)).toBeNull();
    expect(await installationFor('u', 5, 'acme/site', f)).toBeNull();
  });
});
