---
title: Sign-in
description: Sign in with GitHub for the repo's collaborators, passkeys and invite links for everyone else, sessions, or a login proxy.
sidebar:
  order: 5
---

The [`auth`](../reference/options.md#auth) option picks how people sign in:

| `auth` | |
|---|---|
| `passkey` | The default. Sign in with GitHub (once the site's GitHub app is connected) or with a passkey, from an invite link. |
| `none-behind-proxy` | Something in front of the editor signs people in, such as Cloudflare Access. |
| `none` | No sign-in. Development only: a build with it is refused. |

No passwords are stored anywhere, for anyone.

## GitHub

Once the site is [connected to GitHub](github.md#connecting-github), the sign-in page has **Sign in
with GitHub**. Anyone with **write**, **maintain** or **admin** access to the repo can use it, and
they're an admin in the editor.

- **Who's in is decided on GitHub.** To let someone edit, add them to the repo (the repo → **Settings
  → Collaborators**). To take them out, remove them there. The editor asks GitHub at sign-in, and
  then at most every ten minutes per person, so someone removed from the repo is out of the editor
  within ten minutes. If GitHub can't be reached for a moment, the last answer stands.
- **The Users screen doesn't list them.** It says who can sign in with GitHub and links to the
  repo's collaborators.
- **They can add a passkey**, to skip GitHub next time on this device: **Settings → GitHub → Add a
  passkey on this device**. Signing in with it still needs write access to the repo.

### The editing address and the callback

GitHub sends people back to one fixed address after signing in: the one the site's app was made on,
usually the `workers.dev` address. When the editor has moved to the site's own domain since (see
[the editing address](cloudflare.md#6-a-custom-domain)), GitHub sends people back to the old
address, which hands them on to the editing address with a signed link that works once, within a
minute. Keep the old address working for that.

## Passkeys

For people who don't use GitHub, or for a site without the GitHub app. A passkey is unlocked with
Touch ID, Face ID, Windows Hello, a PIN or a security key, and only works on the address it was made
on.

### The people list

The people who sign in with a passkey, the **public keys** of their passkeys, and unused invites are
kept in the editor's own storage: the site's D1 database on Cloudflare, `.pagestack/site.json` on a
Node host. Never in the repo, so names and emails never appear in its history.

Nothing in the list lets anyone sign in: a public key is only the half of a passkey that checks a
signature. It does say who can edit: each person's name and email, and a label for each passkey,
such as "MacBook".

Changes to it are made carefully: when two of them happen at once (two admins, or an invite used
while an admin changes a role), the later one is re-read and re-applied, so neither is lost.

### Invites

Invites are single-use. Using one records its id on the passkey it made, and that id is never
accepted again, even if the person is later removed.

**From the Users screen.** An admin (including anyone signed in with GitHub) enters a name, email and
role, and gets a link to send. Unused ones are listed there and can be withdrawn; a withdrawn link
stops working at once. Opening a link goes to `/edit/enroll`, which makes the passkey. Someone can
enrol more than one device with more than one invite.

**The first one, on a site without the GitHub app** (a `GITHUB_TOKEN` site, or `storage: 'local'` on
a server): nobody can sign in yet, so it comes from the command line, with the same `EDITOR_SECRET`
as the deployed site:

```bash
EDITOR_SECRET=… npx pagestack-invite --name "Jane Doe" --email jane@example.com --origin https://www.example.com
```

People invited from the command line are admins. Their links aren't listed on the Users screen. See
[Command line](../reference/cli.md).

**In `astro dev`** with `auth: 'passkey'` and nobody on the list, `/edit/setup` makes the first
admin's passkey on your computer.

### Roles

| Role | Can |
|---|---|
| **Editor** | Edit and save pages, posts, globals and media. |
| **Admin** | Also: publish, manage people, see the Inbox, change Settings, install updates, and save raw HTML in code fields. |

People who sign in with GitHub are always admins. A site needs at least one admin among the passkey
people, unless it has GitHub sign-in, where the repo's writers are admins anyway.

## Sessions

The **signing key** signs three kinds of short-lived token:

| Token | Lasts |
|---|---|
| A sign-in challenge | 5 minutes |
| The session cookie, `ps_session` (HttpOnly, SameSite=Lax, Secure over HTTPS) | 12 hours |
| An invite link | 3 days, by default |

Each token holds its own expiry and an HMAC-SHA256 signature, so the server keeps no session state.

The key is `EDITOR_SECRET` when that's set (16 characters at least; 32 or more is better).
Otherwise the editor makes a random one the first time it's needed and keeps it in its storage,
so nobody has to make or paste one. Setting a new `EDITOR_SECRET` signs everyone out and makes
unused invite links stop working. If the variable has another name in your setup, set
[`secretEnv`](../reference/options.md#secretenv).

A session is checked on each request: against the people list for passkeys (re-read every few
seconds), against the repo for GitHub people (every ten minutes). Removing a person ends their
sessions within seconds. Removing one passkey ends the sessions signed in with it.

## Details

- **One address.** The editor runs on one address (**Editor settings → Editing address**). Other addresses
  redirect there. Passkeys are bound to it.
- **`EDITOR_ORIGIN`**: behind a proxy that rewrites the `Host` header, set it to the address people
  use, so passkeys are bound to the right one. Not needed on Cloudflare.
- **The signature counter** that some authenticators keep isn't stored: it would cost a write per
  sign-in, and synced passkeys always report zero anyway.
- **Signing out** is a `POST` from the editor's own pages. Opening `/api/editor/auth/logout` from a
  link only shows a **Sign out** button, so another site can't sign anyone out.
- **Rate limit.** Sign-in attempts are limited to 30 per address every 5 minutes. The count is held
  in memory per server instance, so on Workers it slows guessing rather than setting a hard limit.
  Passkeys and GitHub's own sign-in are what actually stop guessing.

## A login proxy

`auth: 'none-behind-proxy'` trusts something in front of the editor to sign people in: Cloudflare
Access, oauth2-proxy, your company's single sign-on.

The editor takes the person's identity from the first of these headers it finds, for "Edited by" in
commit messages:

1. `Cf-Access-Authenticated-User-Email`
2. `X-Forwarded-User`
3. `X-Forwarded-Email`

A request to a deployed editor with none of them is refused. Everyone the proxy lets in is an admin,
and the **Users** screen isn't used.

### With Cloudflare Access

1. In Zero Trust, add a **self-hosted application** for the site's address, covering `/edit/*` and
   `/api/editor/*` (not the form endpoint, `/api/pagestack/*`, which visitors use).
2. Add a policy that allows the people who edit, by email address or by group.
3. Build the site with `auth: 'none-behind-proxy'`.

### If the editor can be reached without the proxy

Anyone who can reach the editor directly could send those headers themselves. Either make sure the
proxy is the only way in, or set `EDITOR_PROXY_SECRET` on the editor and have the proxy send the same
value in an `x-editor-proxy-secret` header. Requests without it are refused.

PageStack doesn't verify the Cloudflare Access JWT itself. If you need that, verify it in your own
middleware.
