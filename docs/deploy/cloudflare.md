---
title: Cloudflare Workers
description: Deploy the editor as a Cloudflare Worker, with its secrets and a custom domain.
sidebar:
  order: 3
---

The editor runs well as a Worker: there's nothing to keep running, and the free plan is usually
enough. You need `@astrojs/cloudflare` (version 13 or later) and `wrangler`.

```bash
npm install --save-dev @astrojs/cloudflare wrangler
```

## 1. Add the adapter, for the editor's build only

The public site stays static, so only the editor's build gets the adapter:

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';

const editor = process.env.EDITOR === 'dev' || process.env.EDITOR === '1';
const deployed = process.env.EDITOR === '1';
const { default: pagestack } = editor ? await import('@pirateandfox/pagestack') : {};
const { default: cloudflare } = deployed && process.argv.includes('build') ? await import('@astrojs/cloudflare') : {};

export default defineConfig({
  output: 'static',
  ...(cloudflare
    ? { adapter: cloudflare({ configPath: 'wrangler.editor.jsonc', prerenderEnvironment: 'node', imageService: 'passthrough' }) }
    : {}),
  integrations: [
    ...(editor
      ? [pagestack({
          renderer: './src/components/SectionPage.astro',
          sections: './src/sections/index.ts',
          auth: deployed ? 'passkey' : 'none',
          storage: deployed ? 'github' : 'local',
          github: { repo: 'acme/site', branch: 'develop', live: 'main' },
          clientIpHeader: 'cf-connecting-ip',
        })]
      : []),
  ],
});
```

- `prerenderEnvironment: 'node'` builds the site's own pages in Node, as the public build does, so
  pages that read files at build time still work.
- `imageService: 'passthrough'` leaves images as they are. The image service that resizes them
  doesn't run on Workers.
- `clientIpHeader: 'cf-connecting-ip'` gives the sign-in rate limit the visitor's real address.

## 2. A Wrangler file for the editor

Name it something other than `wrangler.jsonc`, so a Cloudflare Pages project for the public site
doesn't pick it up:

```jsonc
// wrangler.editor.jsonc
{
  "name": "acme-site-editor",
  "compatibility_date": "2026-11-01",
  "compatibility_flags": ["nodejs_compat"],
  "main": "@astrojs/cloudflare/entrypoints/server",
  "assets": { "directory": "./dist/client", "binding": "ASSETS" }
}
```

Add `"account_id"` if your Cloudflare login can see several accounts.

## 3. Build and deploy

```json
{
  "scripts": {
    "build:editor": "EDITOR=1 astro build",
    "deploy:editor": "npm run build:editor && wrangler deploy --config dist/server/wrangler.json"
  }
}
```

```bash
npm run deploy:editor
```

Deploy the generated `dist/server/wrangler.json`, not your own file: the adapter writes the final
config there, and PageStack adjusts it.

## 4. Secrets

```bash
npx wrangler secret put EDITOR_SECRET --name acme-site-editor   # 32+ random characters
npx wrangler secret put EDITOR_ORIGIN --name acme-site-editor   # https://edit.example.com
npx wrangler secret put GITHUB_TOKEN  --name acme-site-editor   # the fine-grained token
npx wrangler secret put EDITOR_DATA_KEY --name acme-site-editor # 32+ random characters, for a public repo
```

`EDITOR_DATA_KEY` encrypts names and emails in the users file. Keep a copy of it: see
[Names and emails in a public repo](sign-in.md#names-and-emails-in-a-public-repo).

Make a secret with `openssl rand -base64 32`. Until `EDITOR_SECRET` and `GITHUB_TOKEN` are set,
every editor page explains which one is missing instead of failing.

## 5. A custom domain

In the Cloudflare dashboard: **Workers & Pages** → the editor's Worker → **Settings** → **Domains &
Routes** → **Add** → **Custom domain**, such as `edit.example.com`. Set `EDITOR_ORIGIN` to the same
address.

Passkeys are tied to the address they're made on. Choose the editor's final address before anyone
enrols: a passkey made on `acme-site-editor.workers.dev` won't work on `edit.example.com`.

## What PageStack changes in a Worker build

You don't need to do anything for these. They're here so nothing is a surprise.

- **Site pages need a sign-in.** The editor's build carries a built copy of every site page, and
  Cloudflare would serve those files before any code runs: unpublished work, on the editor's domain,
  with no sign-in. PageStack wraps the adapter's Worker entry and sets `assets.run_worker_first` in
  `dist/server/wrangler.json`, so every request except hashed build files goes through the editor
  first. A site page opened directly lands in **Browse**; loaded any other way, it needs a session.
- **Headers for those pages.** A `_headers` file in the build gives them the editor's rules: framed
  only by the editor, `noindex`, and scripts from the site itself only (see
  [`previewScripts`](../reference/options.md#previewscripts)).
- If your own Wrangler config sets `run_worker_first` to `false`, PageStack leaves it and warns you
  that built pages are served without a sign-in.

## The free plan

The Workers free plan allows 100,000 requests a day and 50 subrequests per request. Each editor
action is a handful of GitHub requests, and PageStack reads folders in as few requests as it can, so
a small team stays well inside it.
