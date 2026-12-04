---
title: Hand a site over
description: Build a site in your own GitHub and Cloudflare accounts, then give the owner the repo and the site, with nothing left behind.
sidebar:
  order: 5
---

If you build sites for other people, it's simplest to build in your own accounts, show the owner the
`pages.dev` preview, and hand everything over once they approve. After the handover the owner holds
every account, and you keep only the access they choose to give you.

## Build in your own accounts

- A **GitHub organization** for the sites you're building, such as `yourstudio-sites`, with the
  people who build them as members. Organizations are free.
- A **Cloudflare account** for the same work, with the same people as members (**Manage Account →
  Members → Invite**). One Cloudflare login can belong to several accounts, so this needn't be
  your personal one.
- Connect each repo to Pages as in [Connect the repo to Cloudflare Pages](cloudflare-pages.md).
  Install the Cloudflare app on the organization once, with **Only select repositories**, and add
  each new repo to it.

Leave the domain and Resend until the handover: they belong in the owner's accounts from the start.

## The handover

### 1. The owner's accounts

The owner signs up, with their own email, at:

- [github.com](https://github.com/signup) (free);
- [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) (free);
- [resend.com](https://resend.com) (free), when you connect the forms.

They don't need to understand any of them; they need to be able to sign in.

### 2. Move the repo

GitHub: the repo → **Settings** → **General** → **Danger Zone** → **Transfer ownership**, to the
owner's username (or their organization). They accept by email. GitHub redirects the old address to
the new one, and the full history goes with it.

If they'd like you to keep working on it, they add you under the repo's **Settings → Collaborators**.

### 3. Move the site

A Pages project can't move between Cloudflare accounts, so the owner's account gets a new one from
the same repo. Either sign in as them with them watching, or have them invite you as a member of
their Cloudflare account (**Manage Account → Members → Invite**, role **Administrator**), then:

1. In their account, [connect the repo to Pages](cloudflare-pages.md) (they install the Cloudflare
   app on their GitHub account, for this one repo).
2. Copy any variables and secrets across from the old project. Secrets can't be read back, so
   create new ones where needed (a new Resend key, for instance).
3. [Move the domain](domain.md) into their account, and [connect the forms](forms.md).
4. Once the domain is live on their project, delete the project in your account.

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
