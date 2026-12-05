---
title: Deploy to Cloudflare
description: Put the PageStack starter online with the Deploy to Cloudflare button, then connect the editor to GitHub.
sidebar:
  order: 2
---

The [PageStack starter](https://github.com/pirateandfox/pagestack-starter) has a **Deploy to
Cloudflare** button in its README. One click makes everything the site needs, in your own accounts.
Then you open the editor once and connect it to GitHub. That's the whole setup: no keys to copy, no
settings to type.

## Before you start

- A **GitHub** account. Sign up at [github.com](https://github.com/signup) if you don't have one.
  Turn on two-factor sign-in (**Settings → Password and authentication**): your site is only as safe
  as this account.
- A **Cloudflare** account. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up);
  the free plan is all you need. Turn on two-factor sign-in here too (**My Profile →
  Authentication**).

A new Cloudflare account has to **verify its email address** before it can deploy anything. Click
the link in Cloudflare's welcome email first, or the deploy stops with an error about it.

## 1. Click Deploy to Cloudflare

Open the [starter on GitHub](https://github.com/pirateandfox/pagestack-starter) and click **Deploy to
Cloudflare**. Sign in to Cloudflare, or make a free account. Verify its email address first: nothing
deploys until it's verified.

Cloudflare shows one setup page. Go down it in order:

1. **Git account.** If GitHub is already connected to this Cloudflare account, choose your GitHub
   account and go on. If not:
   - Click **New GitHub connection**. GitHub asks you to install Cloudflare's app. Choose **All
     repositories** (your site's repository doesn't exist yet, so there's nothing to pick) and click
     **Install**.
   - You land on a Cloudflare screen asking you to choose a repository, with no way to make a new
     private one. **Don't pick a repository there.** Click **Back** to return to the setup page,
     choose your GitHub account under **Git account**, and carry on with the next step.
2. **Create private Git repository.** Tick it. It starts unticked, and a public repository shows
   your site's files to anyone. (You can change it later on GitHub: the repo → **Settings →
   General → Danger Zone**.)
3. **Project name.** Replace `my-website` with your site's name, in lowercase with dashes. It names
   the new repository, the Worker (the site) and the site's first address,
   `<name>.<account>.workers.dev`.
4. **D1 database.** Leave it on **Create new** and give it the same name. It's the editor's own
   storage (settings, sign-ins, form submissions), never the site's content, which stays in the
   repository. Leave the location on automatic and read replication off.
5. **Build settings.** Leave the commands as they are. Keep **Enable Preview builds** on: it gives
   you a preview address for changes before they go live. Leave **Protect with Cloudflare Access**
   off, or the public site needs a login.
6. Click **Deploy**.

Cloudflare copies the starter into the new repository, builds it and deploys it. The first build
takes two or three minutes. When it finishes, open `https://<name>.<account>.workers.dev`. That's
your site.

## 2. Connect the editor to GitHub

Open `https://<name>.<account>.workers.dev/edit`. A new site sends you to **Set up your site's
editor**, which shows the repo the site was built from. Click **Connect GitHub**, then on GitHub:

1. **Create the site's app.** GitHub shows an app called "PageStack" and the repo's name. Click
   **Create GitHub App**. It belongs to you (or to the organization that owns the repo) and works
   only for this site.
2. **Install it.** Choose **Only select repositories**, pick the site's repo, and click **Install**.
3. **Authorize**, if GitHub asks.

You're back in the editor, signed in as its admin, with a short welcome. Every save from now on is a
commit to the repo, and every change that goes live rebuilds the site by itself.

### What that did

- The app may read and write this one repo's files and pull requests, and start its update
  workflow. It can't see your other repos.
- The app's key is kept in the site's D1 database, never in the repo, and the editor uses it to get
  short-lived tokens for the one repo. Nothing is sent to PageStack's authors.
- Only someone who can install apps on the site's repo can finish this step. Someone who opened
  your `/edit` before you could make an app in their own account, but couldn't install it on your
  repo, so they'd get nowhere.
- From now on, **anyone with write access to the repo** can sign in with GitHub, as an admin. Invite
  everyone else from **Users**: they sign in with a passkey and don't need GitHub. See
  [Sign-in](../deploy/sign-in.md).
- The editor made a `staging` branch. Saves go there, and **Publish changes** puts them on `main`,
  which the public site is built from. See [Saving and publishing](../editor/saving-and-publishing.md).

## 3. Check it

- Click through a few pages of the site.
- In the editor, change a heading and **Save**, then **Publish changes**. In Cloudflare, **Workers &
  Pages** → the Worker → **Deployments** shows a new build within seconds, and the change is live a
  minute or two later.
- A build that fails shows its log there: open the build and read the last red lines.

## Next

- [Put the site on its own domain](domain.md).
- [Set up email for the forms](forms.md), and spam protection.
- [Previews and staging](previews.md): what other branches do, and a link to share before you publish.
- [Hand the site over](handover.md), if you built it for someone else.

## If you'd rather deploy by hand

The button does nothing you can't do yourself. [Cloudflare Workers](../deploy/cloudflare.md) walks
through the Wrangler file, the database and `wrangler deploy` for any PageStack site, not only the
starter.

## Ask Claude Code

> This repo was made from the PageStack starter with the Deploy to Cloudflare button. Read
> `wrangler.jsonc`, `astro.config.mjs` and `package.json`, run `npm ci` and `npm run build`, and tell
> me in plain words whether it builds and what Cloudflare runs. Don't deploy anything and don't ask
> me for any Cloudflare or GitHub keys.
