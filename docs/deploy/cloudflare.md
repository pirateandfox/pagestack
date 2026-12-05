---
title: Cloudflare Workers
description: Deploy a PageStack site to Cloudflare by hand, as one Worker with a D1 database, and what PageStack changes in the build.
sidebar:
  order: 3
---

The [Deploy to Cloudflare button](../live/deploy-button.md) does all of this for the starter. This
page is the same thing by hand, for any Astro site with PageStack.

The whole site becomes one Worker. Cloudflare serves the built pages as static assets, free and
without running any code; only the editor and the form endpoint run the Worker. You need
`@astrojs/cloudflare` (version 13 or later) and `wrangler`.

```bash
npm install @astrojs/cloudflare wrangler
```

## 1. Add the adapter for the deployed build

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';

const editor = process.env.EDITOR === 'dev' || process.env.EDITOR === '1';
const deployed = process.env.EDITOR === '1';
const { default: pagestack } = editor ? await import('@pirateandfox/pagestack') : {};
const { default: cloudflare } = deployed ? await import('@astrojs/cloudflare') : {};

export default defineConfig({
  output: 'static',
  // PageStack keeps no Astro sessions. Without this the adapter adds a SESSION KV binding, and
  // Cloudflare's preview builds fail ("binding SESSION of type kv_namespace must have a namespace_id").
  session: false,
  ...(cloudflare ? { adapter: cloudflare({ prerenderEnvironment: 'node', imageService: 'passthrough' }) } : {}),
  integrations: [
    ...(editor
      ? [pagestack({
          renderer: './src/components/SectionPage.astro',
          sections: './src/sections/index.ts',
          auth: deployed ? 'passkey' : 'none',
          storage: deployed ? 'github' : 'local',
          github: { branch: 'staging', live: 'main' },
          clientIpHeader: 'cf-connecting-ip',
        })]
      : []),
  ],
});
```

```json
{
  "scripts": {
    "build": "EDITOR=1 astro build",
    "deploy": "wrangler deploy"
  }
}
```

- `output: 'static'` stays: every site page is still prerendered. Only PageStack's routes are
  rendered on request.
- `prerenderEnvironment: 'node'` builds the site's pages in Node, as a plain build does, so pages
  that read files at build time still work.
- `imageService: 'passthrough'` leaves images as they are. The image service that resizes them
  doesn't run on Workers.
- `clientIpHeader: 'cf-connecting-ip'` gives the sign-in rate limit the visitor's real address.
- `github.repo` is read from the git remote at build time. Set it if the build runs somewhere
  without one.

## 2. The database

The editor keeps its settings, signing key, GitHub app, passkey sign-ins and form submissions in a
D1 database in your account. Never the site's content.

```bash
npx wrangler d1 create my-site
```

It prints the database's id. Its tables are made on first use, so there are no migrations to run.

## 3. The Wrangler file

```jsonc
// wrangler.jsonc
{
  "name": "my-site",
  "compatibility_date": "2026-12-01",
  "compatibility_flags": ["nodejs_compat"],
  "main": "@astrojs/cloudflare/entrypoints/server",
  "assets": { "directory": "./dist/client", "binding": "ASSETS" },
  "workers_dev": true,
  "d1_databases": [{ "binding": "PAGESTACK_DB", "database_name": "my-site", "database_id": "<the id>" }],
  // Previews of other branches get no database, so they have no editor.
  "previews": {}
}
```

- The binding must be called `PAGESTACK_DB`. Without it, the build warns, and on Cloudflare the
  editor answers "No editor here".
- Add `"account_id"` if your Cloudflare login can see several accounts.
- To email form submissions through Cloudflare, add `"send_email": [{ "name": "EMAIL" }]`. See
  [Forms, email and spam](../live/forms.md#cloudflare-email).

## 4. Build and deploy

```bash
npm run build && npx wrangler deploy
```

The adapter writes the final config to `dist/server/wrangler.json`, PageStack adjusts it (see
below), and `wrangler deploy` uses it.

To have Cloudflare build on every push instead: **Workers & Pages** → the Worker → **Settings** →
**Build** → **Connect** to the GitHub repo, with build command `npm run build` and deploy command
`npx wrangler deploy`. Other branches then build as previews, with no editor. See [Previews and
staging](../live/previews.md).

## 5. Connect GitHub

Open `https://<name>.<account>.workers.dev/edit` and follow **Connect GitHub**. See
[Connecting GitHub](github.md#connecting-github). There are no secrets to set: the signing key is
made and kept in the database, and saves use the site's GitHub app.

If you'd rather use a token, set it as a secret before anyone opens `/edit`:

```bash
npx wrangler secret put GITHUB_TOKEN    # a fine-grained token, see GitHub storage
npx wrangler secret put EDITOR_SECRET   # 32+ random characters: openssl rand -base64 32
```

With `GITHUB_TOKEN` set, there's no setup page and no sign-in with GitHub. Make the first invite with
[`pagestack-invite`](../reference/cli.md), using the same `EDITOR_SECRET`.

## 6. A custom domain

**Workers & Pages** → the Worker → **Settings** → **Domains & Routes** → **Add** → **Custom domain**,
such as `www.example.com`. The domain's DNS has to be on Cloudflare. Then, in the editor, **Settings
→ Editing address**: enter the domain and **Move the editor**.

- The editor runs on one address. Other addresses redirect `/edit` there, and the editor's API
  answers them with HTTP 421.
- Keep `workers.dev` on. Sign-in with GitHub returns to the address the site's app was made on, then
  hands you on to the editing address with a one-time link.
- Passkeys belong to an address: one made on `workers.dev` won't work on the domain. Move the editor
  before inviting people who use passkeys.

### If the editing address is wrong

If you enter an address the site doesn't answer on, `/edit` redirects there and you can't reach
Settings to change it back. Clear it in the database: Cloudflare dashboard → **Storage & databases**
→ **D1** → the database → **Console**:

```sql
UPDATE ps_kv SET v = json_remove(v, '$.primaryHost'), ver = ver + 1 WHERE k = 'settings';
```

Then `/edit` works on every address again until you set it.

## What PageStack changes in a Worker build

You don't need to do anything for these. They're here so nothing is a surprise.

- **Only the editor runs code.** PageStack sets `assets.run_worker_first` in
  `dist/server/wrangler.json` to `/edit`, `/edit/*`, `/api/editor/*` and `/api/pagestack/*`.
  Everything else is a static file, served by Cloudflare without running the Worker. Patterns your
  own config adds are kept. If your config sets it to `true`, PageStack leaves it and warns that
  every page view would run the Worker.
- **The Worker's entry** is PageStack's, wrapping the adapter's: it hands the Worker's bindings (the
  database, variables) to the editor, then runs the adapter as usual.
- **`workers.dev` stays out of search results.** A rule in the build's `_headers` file adds
  `X-Robots-Tag: noindex` to the `workers.dev` address and its previews, and nothing else. The
  site's own domain is indexed as usual.
- **Live list pages** named in [`liveRoutes`](../reference/options.md#liveroutes) are also built to
  render on request, at `/edit/live/<path>`, for Browse. The public page is unchanged.

The public HTML is the same as a plain `astro build`: no editor code, no extra scripts.

## The free plan

See [Staying free](staying-free.md): what each part of the site uses, and the limits worth knowing.
