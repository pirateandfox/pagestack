---
title: Sign-in
description: Passkeys, invite links, the users file and sessions, or a login proxy such as Cloudflare Access.
sidebar:
  order: 5
---

The [`auth`](../reference/options.md#auth) option picks how people sign in:

| `auth` | |
|---|---|
| `passkey` | The default. Passkeys, with people invited by link. |
| `none-behind-proxy` | Something in front of the editor signs people in, such as Cloudflare Access. |
| `none` | No sign-in. Development only: a build with it is refused. |

## Passkeys

### The users file

People and the **public keys** of their passkeys are kept in `editor-users.json` in the repo
(change it with [`usersFile`](../reference/options.md#usersfile)). Nothing in it lets anyone sign in:
a public key is only the half of a passkey that checks a signature. Commit it like any other file.
The editor changes it through the same storage as everything else, so each change is a commit.

It does say who can edit: each person's name and email, and a label for each passkey, such as
"MacBook". In a public repo, set [`EDITOR_DATA_KEY`](#names-and-emails-in-a-public-repo) so those
are stored encrypted.

Changes to it are made carefully: when two of them happen at once (two admins, or an invite used
while an admin changes a role), the later one is re-read and re-applied, so neither is lost.

### The signing secret

`EDITOR_SECRET` (16 characters at least, 32 or more is better) signs three kinds of short-lived
token:

| Token | Lasts |
|---|---|
| A sign-in challenge | 5 minutes |
| The session cookie, `ps_session` (HttpOnly, SameSite=Lax, Secure over HTTPS) | 12 hours |
| An invite link | 3 days, by default |

Each token holds its own expiry and an HMAC-SHA256 signature, so the server keeps no session state.
Changing `EDITOR_SECRET` signs everyone out and makes unused invite links stop working.

If the secret's environment variable has another name in your setup, set
[`secretEnv`](../reference/options.md#secretenv).

### Names and emails in a public repo

Set `EDITOR_DATA_KEY` (32 or more random characters, `openssl rand -base64 32`) on the editor's
server, and the editor encrypts every name, email and passkey label in the users file, including
pending invites and the names of people who have been removed. A reader of the repo sees only text
like `enc1:…`, and user ids such as `u_3f9a2c…`.

- **Commit messages** name people by user id too: `Edited by u_3f9a2c…` instead of a name. The
  editor's history and **Go live** screens show the name again to anyone signed in.
- **Turning it on** needs nothing else: values written before stay readable, and are encrypted the
  next time the file is saved, such as when someone is invited. Commits made before keep the names
  they were made with.
- **Keep a copy of the key**, in a password manager. Without it the editor can't read the file:
  every page says so until the key is back. A key that's lost for good means removing
  `editor-users.json` and inviting everyone again.
- **It's separate from `EDITOR_SECRET`** so that changing that secret, to sign everyone out, never
  touches the file.

The encryption is AES-256-GCM, with keys derived from `EDITOR_DATA_KEY` by HKDF. Each value's IV is
derived from the value itself, so a saved file changes only where something really changed. The
one thing that shows is that two encrypted values are equal.

### Invites

Invites are single-use. Using one records its id on the passkey it made, and that id is never
accepted again, even if the person is later removed.

**The first invite** comes from the command line, since nobody can sign in yet:

```bash
EDITOR_SECRET=… npx pagestack-invite --name "Jane Doe" --email jane@example.com --origin https://edit.example.com
```

It prints the link. Use the same `EDITOR_SECRET` as the deployed editor, and its exact address as
`--origin`. People invited from the command line are admins. See [Command line](../reference/cli.md).

**Later invites** come from the **Users** screen, where an admin picks the role. Unused ones are
listed there and can be withdrawn; a withdrawn link stops working at once. Links made on the command
line aren't listed.

Opening a link goes to `/edit/enroll`, which makes the passkey. Someone can enrol more than one
device with more than one invite.

### Sessions and removal

A session is checked against the users file on each request (re-read every few seconds). Removing a
person ends their sessions within seconds. Removing one passkey ends the sessions signed in with it.

### Details

- **`EDITOR_ORIGIN`** must be the address people use. Passkeys are bound to it. Behind a proxy that
  rewrites the `Host` header, the editor would otherwise see the wrong one.
- **The signature counter** that some authenticators keep isn't stored: it would cost a commit per
  sign-in, and synced passkeys always report zero anyway.
- **Signing out** is a `POST` from the editor's own pages. Opening `/api/editor/auth/logout` from a
  link only shows a **Sign out** button, so another site can't sign anyone out.
- **Rate limit.** Sign-in attempts are limited to 30 per address every 5 minutes. The count is held
  in memory per server instance, so on Workers it slows guessing rather than setting a hard limit.
  Passkeys are what actually stop guessing.

## A login proxy

`auth: 'none-behind-proxy'` trusts something in front of the editor to sign people in: Cloudflare
Access, oauth2-proxy, your company's single sign-on. It suits a site already on Cloudflare whose
people would rather get a code by email than set up a passkey.

The editor takes the person's identity from the first of these headers it finds, for "Edited by" in
commit messages:

1. `Cf-Access-Authenticated-User-Email`
2. `X-Forwarded-User`
3. `X-Forwarded-Email`

A request to a deployed editor with none of them is refused. Everyone the proxy lets in is an admin,
and the **Users** screen isn't used.

### With Cloudflare Access

1. In Zero Trust, add a **self-hosted application** for the editor's address, covering `/edit/*` and
   `/api/editor/*`.
2. Add a policy that allows the people who edit, by email address or by group.
3. Build the editor with `auth: 'none-behind-proxy'`.

### If the editor can be reached without the proxy

Anyone who can reach the editor directly could send those headers themselves. Either make sure the
proxy is the only way in, or set `EDITOR_PROXY_SECRET` on the editor and have the proxy send the same
value in an `x-editor-proxy-secret` header. Requests without it are refused.

PageStack doesn't verify the Cloudflare Access JWT itself. If you need that, verify it in your own
middleware.
