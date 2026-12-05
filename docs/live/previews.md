---
title: Previews and staging
description: What Cloudflare does with the site's other branches, and a shareable link to what will go live next.
sidebar:
  order: 5
---

Cloudflare builds the site from GitHub. A push to `main` (which is what **Publish changes** does)
updates the live site. A push to any other branch builds a **preview**: a copy of the site at an
address of its own, and the live site doesn't change.

## The staging preview

The editor saves to the `staging` branch, so every save builds a preview of `staging`. That preview
is the site exactly as it will be after the next **Publish changes**: a link you can send someone to
look over before anything goes live.

Find its address in Cloudflare: **Workers & Pages** → the site's Worker → **Deployments**, on the
latest build of `staging`. It looks like `staging-<name>.<account>.workers.dev`, and it stays the
same from one build to the next.

To link to it from the editor's **Publish changes** dialog, give it as `stagingUrl` in the
`github` option in `astro.config.mjs`:

```js
github: { branch: 'staging', live: 'main', stagingUrl: 'https://staging-my-site.my-account.workers.dev/' },
```

## What previews don't have

- **No editor.** A preview has no database, so `/edit` there says "No editor here". You edit on the
  site's main address; that's where passkeys and settings belong.
- **No forms.** A form sent from a preview is refused with "Forms work on the site's main address."
- **No search engines.** Like the main `workers.dev` address, previews are marked `noindex`.

Previews are public: anyone with the link can open them. They show only what's on the branch, which
is the same content the repo holds.

## Turning previews off

If you don't want them: **Workers & Pages** → the Worker → **Settings** → **Build** → **Branch
control**, and turn off builds for non-production branches. The live site and the editor work the
same either way.
