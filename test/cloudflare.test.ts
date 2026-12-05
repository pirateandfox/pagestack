import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WORKER_PATHS, repoFromRemote, workerFirst, writeNoindexHeaders } from '../index.mjs';

/** Cloudflare's run_worker_first matching: `*` matches anything (slashes too), `!` excludes and wins. */
function runsWorker(patterns: string[], p: string): boolean {
  const re = (g: string) => new RegExp('^' + g.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
  const neg = patterns.filter((x) => x.startsWith('!')).map((x) => re(x.slice(1)));
  const pos = patterns.filter((x) => !x.startsWith('!')).map(re);
  return pos.some((r) => r.test(p)) && !neg.some((r) => r.test(p));
}

describe('one Worker per site: what runs code', () => {
  const { value } = workerFirst(undefined) as { value: string[] };

  it('the editor, its API and the form endpoint run the Worker', () => {
    for (const p of ['/edit', '/edit/', '/edit/about', '/edit/site', '/edit/live/journal', '/api/editor/pages', '/api/editor/auth/github', '/api/pagestack/form']) {
      expect(runsWorker(value, p), p).toBe(true);
    }
  });

  it('no public page or file ever does: visitors cost nothing and wait for nothing', () => {
    for (const p of ['/', '/index.html', '/about/', '/journal/', '/journal/a-post/', '/editorial/', '/edits/', '/_astro/x.js', '/images/uploads/a.webp', '/favicon.svg', '/api/form', '/api/other', '/sitemap-index.xml', '/robots.txt', '/404.html']) {
      expect(runsWorker(value, p), p).toBe(false);
    }
  });

  it('replaces the old editor-host setting and keeps a host\'s own patterns', () => {
    expect(workerFirst(['/*', '!/_astro/*']).value).toEqual(WORKER_PATHS);
    expect(workerFirst(['/my-api/*']).value).toEqual([...WORKER_PATHS, '/my-api/*']);
    expect(workerFirst(true)).toMatchObject({ value: true, warn: expect.stringContaining('every page view') });
  });
});

describe('workers.dev stays out of search results', () => {
  it('adds a host rule once, after the site\'s own headers', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-headers-'));
    fs.writeFileSync(path.join(dir, '_headers'), '/*\n  X-Frame-Options: DENY');
    writeNoindexHeaders(dir);
    writeNoindexHeaders(dir);
    const out = fs.readFileSync(path.join(dir, '_headers'), 'utf8');
    expect(out.startsWith('/*\n  X-Frame-Options: DENY\n')).toBe(true);
    expect(out.match(/X-Robots-Tag/g)).toHaveLength(1);
    expect(out).toContain('https://:worker.:account.workers.dev/*\n  X-Robots-Tag: noindex');
    expect(out).not.toMatch(/^\/\*\n\s+X-Robots-Tag/m); // never noindex on the site's own domain
  });
});

describe('which repo a build came from', () => {
  it('reads owner/name from the remote, never keeping a token', () => {
    expect(repoFromRemote('https://github.com/acme/site.git\n')).toBe('acme/site');
    expect(repoFromRemote('git@github.com:acme/site.git')).toBe('acme/site');
    expect(repoFromRemote('https://x-access-token:ghs_abc@github.com/acme/my.site')).toBe('acme/my.site');
    expect(repoFromRemote('https://gitlab.com/acme/site.git')).toBeNull();
    expect(repoFromRemote('')).toBeNull();
  });
});
