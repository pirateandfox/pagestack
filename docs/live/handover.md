---
title: Hand a site over
description: Build a site in its owner's own GitHub and Cloudflare accounts, or in accounts made for it, then hand them over.
sidebar:
  order: 6
---

If you build a site for someone else, the site should end up in their accounts: the GitHub repo,
the Cloudflare account with the Worker, its database and the domain, and the email service. Nothing
about the site should depend on yours.

There are two simple ways to get there.

## Build it in the owner's accounts

The owner makes a GitHub account and a Cloudflare account (both free) and adds you:

- **GitHub**: the owner clicks **Deploy to Cloudflare** themselves, or makes the repo, and adds you
  under the repo's **Settings → Collaborators** with write access. With write access you can sign
  in to the editor with GitHub, as an admin.
- **Cloudflare**: **Manage Account → Members → Invite**, with your email and a role that can deploy
  Workers (such as **Administrator**).

You do the work in their accounts. At the end they remove you, or keep you if you look after the
site. Nothing has to move.

## Build it in a new account, then hand it over

If you'd rather start before the owner is ready:

1. **A Cloudflare account for the site.** In the dashboard, **Accounts → Create Account**, named
   after the site. One Cloudflare login can hold many accounts, and each is free. Click [Deploy to
   Cloudflare](deploy-button.md) and choose that account.
2. **The repo** can start in your GitHub account or a GitHub organization of yours.
3. Send the owner the `workers.dev` address to look at.

Leave the domain and email until the owner has approved the site: both need the owner.

Then hand it over.

### 1. The Cloudflare account

In the site's Cloudflare account: **Manage Account → Members → Invite**, with the owner's email and
the role **Super Administrator**. They accept by email and sign in with their own login. From then
on it's their account: they add billing if they ever need a paid feature, and they can remove you.

### 2. The repo

GitHub: the repo → **Settings → General → Danger Zone → Transfer ownership**, to the owner's
account or organization. They accept by email. GitHub redirects the old address to the new one, and
the full history goes with it.

After a transfer:

- In Cloudflare, the Worker's **Settings → Build** has to point at the repo in its new place, and
  Cloudflare's GitHub app needs access to it in the owner's account.
- The site's GitHub app (the one **Connect GitHub** made) belongs to whoever made it. In the editor,
  **Editor settings → GitHub → Disconnect**, then **Connect GitHub** again as the owner: it makes a new app
  in their account. Delete the old one from yours (GitHub → **Settings → Developer settings → GitHub
  Apps**).
- If the repo's name or owner is written in `astro.config.mjs` (`github.repo`), change it. Without
  it, the editor reads the repo from the build, so there is nothing to change.

Or keep the repo where it is, if you look after the site for them. The site doesn't mind which
account the repo is in.

### 3. Domain and email

With the owner: [move the domain](domain.md) into their Cloudflare account, and [set up form
email](forms.md) with an address of theirs (and a Resend account in their name, if they use Resend).

### 4. Leave nothing behind

- The owner removes you from their Cloudflare account and the repo when they like.
- In the editor, **Users**: remove the passkeys of anyone who no longer needs them. People who sign
  in with GitHub lose access as soon as they lose write access to the repo (checked every ten
  minutes).
- Ask the owner to turn on two-factor sign-in for their GitHub and Cloudflare accounts.

## Ask Claude Code

> I'm handing this site's repo to its owner. Check the repo for anything that points at my
> accounts or my organization rather than theirs: the `github` option in `astro.config.mjs`, the
> `name` in `wrangler.jsonc`, addresses in `src/data/site.json`, `README.md`, workflow files in
> `.github/`, and any `workers.dev` addresses in the code. List what needs changing after the
> transfer, and change only what I approve.
