---
title: Security
description: The two rules PageStack is built on, how a PageStack site compares to a typical WordPress site, and what the editor checks and enforces.
sidebar:
  order: 7
---

PageStack follows two rules.

1. **Free on Cloudflare.** Only Cloudflare and GitHub features with generous free plans, in the site
   owner's own accounts. No service run by PageStack's authors is required, and nothing is sent to
   them unless someone opts in.
2. **The smallest attack surface.** The public site is static files. No passwords are stored
   anywhere. Secrets never go in the repo or the browser. Every editor route needs a sign-in. Every
   thing saved is checked.

The second rule means a site's security rests on GitHub's and Cloudflare's. **Turn on two-factor
sign-in for the GitHub and Cloudflare accounts that own the site**, and for everyone with write
access to the repo.

## Compared with a typical WordPress site

A typical WordPress site is a PHP application with a database behind every page, a login form at a
well-known address, and plugins that run on every request. Most attacks on WordPress sites go
through one of those. A PageStack site has none of them:

| A typical WordPress site | A PageStack site |
|---|---|
| A public login form at a guessable address (`/wp-login.php`), checked against passwords stored in the site's database. | No passwords anywhere. People sign in with GitHub or a passkey; a passkey can't be phished or guessed, and the editor keeps only its public half. |
| Every page is built by PHP on request, from a database. | Every public page is a static file, built ahead of time. No code of the site's runs when someone visits, and there's no database behind it. |
| Plugins and themes run on every public request, each one more code to keep patched. | Nothing runs on public requests. Blocks are your own Astro components, run at build time. |
| The server, PHP and the database have to be kept up to date. | No server of yours. Cloudflare runs the Worker and serves the files. |
| Content and users in one database, backed up separately. | Content in Git, with its full history. The editor's database holds settings and form submissions, never content. |

What runs code at all is small: the editor (`/edit`, `/api/editor`), which needs a sign-in for
everything except signing in, and the form endpoint (`/api/pagestack/form`), which only saves what
a form sends and checks it on the way.

So to change a PageStack site, an attacker needs one of:

- **the GitHub account** of someone with write access to the repo (they could change the files);
- **the Cloudflare account** that runs the site (it could change the Worker or the domain);
- **a passkey** of someone on the people list, which means their unlocked device.

The first two are why two-factor sign-in matters most. GitHub and Cloudflare both support passkeys
and security keys for that too.

## Where secrets are

| Secret | Kept in | Sent to a browser |
|---|---|---|
| The signing key (sessions, invites) | `EDITOR_SECRET`, or the editor's storage | Never |
| The site's GitHub app private key | The editor's storage | Never |
| GitHub installation tokens (an hour each, for this one repo) | The Worker's memory | Never |
| A `GITHUB_TOKEN`, if you use one | The environment | Never |
| The Resend key and Turnstile secret | The editor's storage (saved in Settings), or the environment | Never: saved keys are write-only, and Settings only says that one is saved |

The editor's storage is the site's D1 database on Cloudflare (in the owner's account), or
`.pagestack/site.json` (mode `0600`) on Node. Nothing secret is ever written to the repo, which may
be public. Commit messages name people by GitHub login or by an id, never by name or email.

## What the site sends elsewhere

- **To GitHub**: reads and commits, with the app's or the token's credentials.
- **To your email provider**: form submissions, if you set email up.
- **To Cloudflare Turnstile**: the visitor's check, if you set it up.
- **To the npm registry**: a request for the newest PageStack version number, at most every six
  hours. It carries nothing about the site. Turn it off in **Editor settings → Updates**.
- **To pagestack.dev**: only an email address someone types into the welcome card after setup, and
  only if they tick the box.

Nothing else. There's no analytics and no telemetry.

## Everything saved is checked

On every save, the server cleans each field by its type before it's written:

| Field | Cleaned to |
|---|---|
| `text`, `textarea`, `richtext`, `link` | Safe HTML: a list of content tags (paragraphs, headings, lists, links, tables, images and the like), with their safe attributes. Scripts, styles, frames, forms and event handlers go. Links and image sources must be `http(s)`, `mailto:`, `tel:` or relative. |
| `text` with `marks` | Only `<strong>` and `<em>`. |
| `select`, `multiselect` | One of the options, or a plain word. |
| `number`, `boolean` | A number or a boolean. |
| `color` | A value with no characters that could break out of CSS. |
| `image` | A safe URL, and plain-text alt text. |
| `svg` | A list of safe SVG elements and attributes. |
| `code` | Raw markup, but only an admin can save new raw markup. When an editor saves, values that were already there are kept, and anything new is cleaned as HTML. |
| Anything not in the schema | Cleaned as HTML. |
| Markdown bodies | HTML inside them is cleaned. Code samples are left alone. |

So a component can render any field with `set:html`.

The page is also checked against the schema: known block types only, unique ids, and only children
a block accepts.

### Uploads

Uploads are checked by their bytes, not their name. Only JPEG, PNG, WebP, GIF, AVIF and SVG are
accepted, up to 10 MB. SVGs are cleaned to a list of safe elements and attributes.

### The editor's responses

Every response from the editor (`/edit` and `/api/editor`) carries:

- `X-Robots-Tag: noindex` and `Cache-Control: no-store`;
- `X-Frame-Options: SAMEORIGIN` and a `frame-ancestors 'self'` policy, so the editor can't be framed
  by another site;
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin` and
  `Cross-Origin-Opener-Policy: same-origin`;
- a content security policy that forbids inline event handlers (`script-src-attr 'none'`), plugins
  and `<base>` changes;
- `Strict-Transport-Security` over HTTPS.

Requests that change anything must come from the editor's own pages; others are refused. The
**Preview** tab, which shows unsaved work, is sandboxed away from the editor's session.

Site pages shown inside the editor run the site's own scripts only, unless
[`previewScripts`](options.md#previewscripts) says otherwise.

## Sign-in

See [Sign-in](../deploy/sign-in.md). In short: GitHub sign-in for the repo's writers, checked
against the repo every ten minutes; passkeys and single-use invites for everyone else; signed
sessions that end within seconds of someone being removed; one editing address; and a rate limit
on sign-in attempts.

Setting up a new site can only be finished by someone who can install apps on its repo, so nobody
can claim a new site by finding its `/edit` first.

## The form endpoint

`/api/pagestack/form` is public, so it's guarded:

- posts from other sites are refused (`Origin` must match);
- at most 64 KB, 40 fields and 5,000 characters a field; control characters are removed;
- at most 20 posts from one address in 10 minutes (held per Worker instance);
- a hidden field bots fill in, and a minimum time to fill the form in;
- Cloudflare Turnstile, when a secret is set;
- a redirect after posting only goes to a path on the same site.

Submissions are shown in the Inbox as text, never as HTML, and only to admins.

## Reporting a problem

Please don't open a public issue. See
[SECURITY.md](https://github.com/pirateandfox/pagestack/blob/main/SECURITY.md) for how to report it
privately.
