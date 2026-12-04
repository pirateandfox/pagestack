---
title: Hand a site over
description: Give each site its own Cloudflare account from the start, then invite the owner into it and hand over the repo.
sidebar:
  order: 5
---

If you build sites for other people, the simplest arrangement is that each site gets its own
Cloudflare account from the start, made by you and later shared with its owner. You do the hard
part (the account, the GitHub connection, the first deploy), the owner gets a working site in an
account that is already theirs, and nothing has to move at the handover.

## Build

- A **GitHub organization** for the sites you're building, such as `yourstudio-sites`, with the
  people who build them as members. Organizations are free. Install Cloudflare's **Workers & Pages**
  app on it once (GitHub → the organization → **Settings → GitHub Apps**, or the first time you
  connect a repo); every repo in it can then be connected.
- A **Cloudflare account for each site**: in the dashboard, **Accounts → Create Account**, named
  after the site. One Cloudflare login can hold many accounts, and each is free.
- In that account, [connect the site's repo to Pages](cloudflare-pages.md). The `pages.dev`
  address is the preview you send the owner.

Leave the domain and Resend until the owner has approved the site: both need the owner.

## The handover

### 1. Invite the owner into their Cloudflare account

In the site's Cloudflare account: **Manage Account → Members → Invite**, with the owner's email and
the role **Super Administrator**. They accept by email and sign in with their own login. From then
on it is their account: they add billing if they ever need a paid feature, and they can remove you.

### 2. Move the repo

GitHub: the repo → **Settings** → **General** → **Danger Zone** → **Transfer ownership**, to the
owner's username or organization. They accept by email. GitHub redirects the old address to the
new one, and the full history goes with it. The owner then gives Cloudflare's app access to it
(their account → **Settings → Applications → Cloudflare Workers and Pages → Configure**), and in
the Pages project, **Settings → Builds → Git repository → Manage** points at the new owner. If
they'd like you to keep working on it, they add you under the repo's **Settings → Collaborators**.

Or keep the repo where it is, if you look after the site for them. The site doesn't care which
account the repo is in.

### 3. Domain and forms

With the owner: [move the domain](domain.md) into their account and [connect the
forms](forms.md), with a Resend account in their name.

### 4. Leave nothing behind

- The owner removes you from their Cloudflare account and repo when they like, or keeps you there
  if you look after the site.
- Nothing about the site depends on your accounts any more: not the build, not the domain, not the
  email.
- If the site uses the PageStack editor, invite the owner and remove yourself from **People** in
  the editor.

## Ask Claude Code

> I'm handing this site's repo to its owner. Check the repo for anything that points at my
> accounts or my organization rather than theirs: the `github` option in `astro.config.mjs`,
> addresses in `src/data/site.json`, `README.md`, workflow files in `.github/`, and any `pages.dev`
> or organization names in the code. List what needs changing after the transfer, and change only
> what I approve.
