---
title: Overview
description: What gets deployed where when you put the editor online, and the steps in order.
sidebar:
  order: 1
---

Putting the editor online means two deployments from one repo:

1. **The public site**, as you deploy it now: `astro build`, static files, on Cloudflare Pages,
   Netlify, Vercel, GitHub Pages or anywhere else. Nothing about it changes.
2. **The editor**: `EDITOR=1 astro build`, deployed on its own address, such as
   `edit.example.com`. It runs on [Cloudflare Workers](cloudflare.md) or [any Node host](node.md).

The editor commits to GitHub. Your host sees the commit and rebuilds the public site, like any
other push.

## What you need

- The site's repo on **GitHub**. (Other git hosts aren't supported yet.)
- A **fine-grained GitHub token** for that one repo, with *Contents: read and write*. Add
  *Pull requests: read and write* if you use pull request mode. See
  [GitHub storage](github.md#the-token).
- Somewhere to run the editor: a **Cloudflare** account, or a **Node** host.
- An **HTTPS address** for the editor. Passkeys only work over HTTPS (and on `localhost`).

## Steps

1. **Choose where saves go**: straight to the live branch, to a staging branch with
   **Publish changes**, or as pull requests. See [GitHub storage, staging and publishing](github.md).
2. **Configure the integration for the deployed build**: `storage: 'github'`, the `github`
   option, and `auth: 'passkey'`:

   ```js
   const deployed = process.env.EDITOR === '1';

   pagestack({
     renderer: './src/components/SectionPage.astro',
     sections: './src/sections/index.ts',
     auth: deployed ? 'passkey' : 'none',
     storage: deployed ? 'github' : 'local',
     github: { repo: 'acme/site', branch: 'develop', live: 'main', stagingUrl: 'https://develop.acme.pages.dev/' },
   })
   ```

   `auth: 'none'` is refused in a build, so a deployed editor can't be left open by mistake.
3. **Build and deploy the editor**: [Cloudflare Workers](cloudflare.md) or [Node](node.md).
4. **Set its secrets**: `EDITOR_SECRET`, `EDITOR_ORIGIN` and `GITHUB_TOKEN`, and `EDITOR_DATA_KEY` if
   the repo is public. See
   [Environment variables](../reference/environment.md). Until `EDITOR_SECRET` and `GITHUB_TOKEN`
   are set, every editor page says which one is missing.
5. **Invite yourself**: `EDITOR_SECRET=… npx pagestack-invite --name "You" --email you@example.com --origin https://edit.example.com`.
   Open the link and create your passkey. You're the first admin. See [Sign-in](sign-in.md).
6. **Point your host's builds at the right branches.** With a staging branch, production builds
   from the live branch and preview builds from the staging branch.
7. **Optional: automate redeploys** of the editor when your code changes. See
   [Automation](automation.md).

## When to redeploy the editor

The editor reads content from GitHub as it is now: pages, collection items, and globals read through
[`liveGlobal`](../build/globals.md#globals-in-a-deployed-editor-liveglobal). Content changes need no
redeploy.

Everything else is built in: your components, styles, schema, the PageStack version, and globals
imported directly. Redeploy the editor when those change, or set up the
[automation](automation.md) to do it for you.
