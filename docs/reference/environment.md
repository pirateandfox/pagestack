---
title: Environment variables
description: Every environment variable and binding PageStack reads, at build time and where the site runs.
sidebar:
  order: 4
---

Secrets go in the environment (or in the **Editor settings**), never in the repo. On Cloudflare
nothing here is required: setup makes what it needs and keeps it in the site's database.

## At build time

| Variable | |
|---|---|
| `EDITOR` | `dev` turns the editor on in `astro dev`. `1` turns it on in any command, including `astro build`. Anything else (it's often your shell's text editor) leaves it off. See [`enabled`](options.md#enabled). |

## Cloudflare bindings

Set in `wrangler.jsonc`. See [Cloudflare Workers](../deploy/cloudflare.md#3-the-wrangler-file).

| Binding | Needed | |
|---|---|---|
| `PAGESTACK_DB` | yes | A D1 database: the editor's settings, signing key, GitHub app, passkey sign-ins and form submissions. A copy of the site without it (a preview of another branch) has no editor. |
| `EMAIL` | for Cloudflare email | A `send_email` binding, for emailing form submissions through Cloudflare Email Service. See [Forms, email and spam](../live/forms.md#cloudflare-email). |

## Where the site runs

On Cloudflare, set these under the Worker's **Settings → Variables and Secrets** (or with `npx
wrangler secret put`). On Node, in the server's environment.

| Variable | Needed | |
|---|---|---|
| `EDITOR_SECRET` | see below | Signs sessions, sign-in challenges and invite links. At least 16 characters; use 32 or more random ones. When it isn't set, the editor makes a key and keeps it in its storage. Setting a new one signs everyone out. The name can be changed with [`secretEnv`](options.md#secretenv). |
| `GITHUB_TOKEN` | see below | A fine-grained token for the repo. When set, it's used instead of the site's GitHub app, and there's no setup page and no sign-in with GitHub. See [The token](../deploy/github.md#the-token). |
| `EDITOR_GITHUB_TOKEN` | | Used instead of `GITHUB_TOKEN` when that isn't set, if the name is taken by something else. |
| `EDITOR_GITHUB_API` | | The GitHub API address, for GitHub Enterprise (with a token). Default: `https://api.github.com`. |
| `EDITOR_ORIGIN` | behind a proxy | The public address, such as `https://www.example.com`, when a proxy in front rewrites the `Host` header. Passkeys are bound to it, invite links are made with it, and cross-site requests are checked against it. |
| `EDITOR_PROXY_SECRET` | | With `auth: 'none-behind-proxy'`: requests must carry the same value in an `x-editor-proxy-secret` header. See [A login proxy](../deploy/sign-in.md#a-login-proxy). |
| `RESEND_API_KEY` | | With `FORM_TO` and `FORM_FROM`: email form submissions through Resend when nothing is chosen in **Editor settings → Email**. |
| `FORM_TO` | | Where form submissions are emailed. Several addresses, separated by commas. |
| `FORM_FROM` | | The sender, on a domain Resend has verified: `Website <forms@example.com>`. |
| `TURNSTILE_SECRET` | | The Turnstile secret key, when none is saved in **Editor settings → Spam protection**. |
| `FORM_WEBHOOK_URL` | | Every form submission is also posted there as JSON. See [Webhooks](../live/forms.md#webhooks). |
| `NEWSLETTER_WEBHOOK_URL` | | Newsletter sign-ups are posted there instead of `FORM_WEBHOOK_URL`. |

### When `EDITOR_SECRET` and `GITHUB_TOKEN` are needed

- **On Cloudflare**, neither. The signing key is made and kept in the D1 database, and saves use the
  site's GitHub app, connected from `/edit`.
- **On Node**, neither, as long as the storage file (`.pagestack/site.json`) is writable and lasts.
  Set `EDITOR_SECRET` if you'll make the first invite with
  [`pagestack-invite`](cli.md), which needs the same secret.
- **With a token instead of the app** (on either), set `GITHUB_TOKEN` and `EDITOR_SECRET`, and make
  the first invite with `pagestack-invite`.

A value saved in **Editor settings** wins over the environment: a Turnstile secret saved there, or any email
choice, **Inbox only** included. The email variables are used only until email is first saved in
Settings.
