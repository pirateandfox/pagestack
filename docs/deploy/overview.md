---
title: Overview
description: "How a PageStack site is deployed: one build, one Cloudflare Worker that serves the static site and runs the editor, and the project's two rules."
sidebar:
  order: 1
---

A PageStack site is deployed as **one build** to **one place**. On Cloudflare that's one Worker:

- **The public site** is the built pages, served by Cloudflare as static files. No code runs for
  them, so they're free and unlimited, and they're identical to a plain `astro build`.
- **The editor** runs in the same Worker, at `/edit` on the same address. Only `/edit`, `/edit/*`,
  `/api/editor/*` and the form endpoint `/api/pagestack/*` run code.

The editor commits to GitHub. Cloudflare sees the commit and rebuilds the site, like any other push.

## Two rules

Everything about how PageStack is deployed follows from two rules.

1. **Free on Cloudflare.** Only Cloudflare and GitHub features with generous free plans, in the site
   owner's own accounts. No service run by PageStack's authors is required, and nothing is sent to
   them unless you opt in. See [Staying free](staying-free.md).
2. **The smallest attack surface.** The public site is static files. No passwords are stored
   anywhere. Secrets never go in the repo or the browser. Every editor route needs a sign-in, and
   everything saved is checked. So a site's security rests on GitHub's and Cloudflare's: turn on
   two-factor sign-in for both. See [Security](../reference/security.md).

## Where things live

| What | Where |
|---|---|
| Pages, posts, images, globals, patterns | The site's GitHub repo. Each save is one commit. |
| The editor's settings, its signing key, the site's GitHub app credentials, the people who sign in with a passkey, form submissions | The editor's own storage: a D1 database bound as `PAGESTACK_DB` on Cloudflare, or a JSON file, `.pagestack/site.json`, under Node and in `astro dev`. Never the repo. |
| Who can sign in with GitHub | The repo's collaborators: anyone with write access. |

If you stopped using PageStack, your pages would still be JSON files and your posts Markdown files
in the repo. The editor's storage holds nothing the site needs to build.

## Ways to deploy

- **[The Deploy to Cloudflare button](../live/deploy-button.md)** on the starter. One click makes the
  repo, the Worker and its database; then **Connect GitHub** on the setup page. Nothing to type.
- **[Cloudflare Workers, by hand](cloudflare.md)**, for any Astro site: a Wrangler file with the
  database, then `npm run build && npx wrangler deploy`.
- **[A Node host](node.md)**: Fly, Railway, a VPS. The same build, with the editor's storage in a file.

Whichever you choose:

- The site's repo is on **GitHub**. (Other git hosts aren't supported yet.)
- The editor needs **HTTPS**. Passkeys only work over HTTPS (and on `localhost`).
- `auth: 'none'` is refused in a build, so a deployed editor can't be left open by mistake.

## The configuration

```js
// astro.config.mjs
const editor = process.env.EDITOR === 'dev' || process.env.EDITOR === '1';
const deployed = process.env.EDITOR === '1';
const { default: pagestack } = editor ? await import('@pirateandfox/pagestack') : {};

pagestack({
  renderer: './src/components/SectionPage.astro',
  sections: './src/sections/index.ts',
  auth: deployed ? 'passkey' : 'none',
  storage: deployed ? 'github' : 'local',
  github: { branch: 'staging', live: 'main' },
})
```

The site is built with `EDITOR=1 astro build`. `github.repo` can be left out: the build reads it
from the git remote it was checked out from (`git remote get-url origin`). See
[`github`](../reference/options.md#github).

## Setting up a new site

On a deployed site with GitHub storage and nothing connected yet, `/edit` opens **Set up your site's
editor**. **Connect GitHub** makes a GitHub app for the site in your account (or the organization
that owns the repo) and installs it on the repo. The first person to finish, proving with their own
GitHub sign-in that the app is installed on the repo the site was built from, is signed in as an
admin. See [GitHub storage](github.md#connecting-github).

A site deployed with a `GITHUB_TOKEN` instead skips this: saves use the token, and the first person
signs in from an invite link made with [`pagestack-invite`](../reference/cli.md).

## When the editor changes

The editor reads content from GitHub as it is now: pages, collection items, and globals read through
[`liveGlobal`](../build/globals.md#globals-in-a-deployed-editor-liveglobal). Content changes need no
rebuild for the editor to show them.

Everything else is built in: your components, styles, schema, the PageStack version, and globals
imported directly. They change when the site is rebuilt, which on Cloudflare happens on every push
to the live branch. See [Automation](automation.md).
