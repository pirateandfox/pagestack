---
title: Editor routes
description: Every route PageStack adds to the site, its screens, its API and the form endpoint.
sidebar:
  order: 6
---

PageStack adds these routes, and only when it's [enabled](options.md#enabled). They're rendered on
request, and every response under `/edit` and `/api/editor` is `noindex` and `no-store`. Everything
there except sign-in and first-time setup needs a session.

On Cloudflare these are the only paths that run the Worker: `/edit`, `/edit/*`, `/api/editor/*` and
`/api/pagestack/*`. Every other path is a static file.

## Screens

| Route | |
|---|---|
| `/edit` | Pages |
| `/edit/<slug>` | The page editor. The home page is `/edit/index`. |
| `/edit/collection/<id>` | A collection's items |
| `/edit/collection/<id>/<slug>` | One item |
| `/edit/global/<id>` | A global |
| `/edit/media` | Media |
| `/edit/users` | Users (admins) |
| `/edit/inbox` | Form submissions (admins) |
| `/edit/settings` | Email, spam protection, the editing address, GitHub and updates (admins) |
| `/edit/upgrades` | A page about Stack, a CRM and marketing product (admins reach it from the bell) |
| `/edit/site` | Browse site. `?path=/about/` opens a page. |
| `/edit/login` | Sign in. Public. |
| `/edit/enroll` | Make a passkey from an invite. Public. |
| `/edit/setup` | Set up a new site: **Connect GitHub**, or in `astro dev` the first admin's passkey. Public, and only while nobody can sign in yet. |
| `/edit/preview/<slug>` | A page rendered for the editor's frame. A form `POST` here is **Preview**: the unsaved page in its own sandboxed tab. |
| `/edit/preview-item/<id>/<slug>` | A collection item rendered in its preview layout. |
| `/edit/live` | The home page, if it's in [`liveRoutes`](options.md#liveroutes), rendered from saved content for Browse. |
| `/edit/live/<path>` | Any other page in `liveRoutes`, the same way. Opened directly, it lands in Browse. |

## API

The editor's browser code talks to these. They're listed so that you know what's there, not as a
stable interface to build on.

| Route | Methods | |
|---|---|---|
| `/api/editor/pages` | `GET`, `POST` | List pages; add one. |
| `/api/editor/page/<slug>` | `GET`, `PUT`, `DELETE` | Read (`?revisions=1`, `?rev=<sha>`), save (and move), delete a page. |
| `/api/editor/patterns` | `GET`, `POST`, `PUT`, `DELETE` | Saved patterns; `PUT` updates a synced pattern and all its copies. |
| `/api/editor/global/<id>` | `GET`, `PUT` | Read and save a global. |
| `/api/editor/collection/<id>` | `GET`, `POST` | List items; add one. |
| `/api/editor/collection/<id>/<slug>` | `GET`, `PUT`, `DELETE` | Read (with revisions), save (and move), delete an item. |
| `/api/editor/images` | `GET`, `POST`, `DELETE` | The library (`?q=`), where an image is used (`?used=`), upload, delete. |
| `/api/editor/users` | `GET`, `PATCH`, `DELETE` | Passkey people, roles, passkeys, unused invites. Admins only. |
| `/api/editor/live` | `GET`, `POST` | What's waiting to publish; publish (admins only). |
| `/api/editor/samples` | `GET`, `POST` | Sample content; hide or delete it (admins only). |
| `/api/editor/browse` | `GET` | What Browse shows for a site address. |
| `/api/editor/auth/<action>` | `GET`, `POST` | Sign-in and sign-out. See below. |
| `/api/editor/setup/<action>` | `GET`, `POST` | Connecting a new site to GitHub. See below. |
| `/api/editor/settings` | `GET`, `POST` | Read and change Settings, send a test email, disconnect GitHub. Admins only. Saved keys are never sent back. |
| `/api/editor/inbox` | `GET`, `PATCH`, `DELETE`, `POST` | Form submissions, 25 a page (`?before=`); mark read; delete; email one again. Admins only. |
| `/api/editor/updates` | `GET`, `POST` | Whether a newer PageStack is out, and its notes; start the update workflow (admins only). |

Writes must come from the editor's own pages: requests from other sites are refused.

### Sign-in actions

`/api/editor/auth/<action>`:

| Action | |
|---|---|
| `login-options`, `login-verify` | Sign in with a passkey. |
| `register-options`, `register-verify` | Make a passkey from an invite. |
| `github-start` | Start signing in with GitHub. |
| `github` | Where GitHub sends people back, after sign-in or after installing the site's app. |
| `handoff` | Carries a GitHub sign-in from the address GitHub returns to over to the editing address. A signed link that works once, within a minute. |
| `passkey-options`, `passkey-verify` | Someone signed in with GitHub adds a passkey. |
| `invite` | Make an invite link (admins). |
| `me` | The current session. |
| `logout` | Sign out (`POST`; a `GET` only shows a button). |

### Setup actions

`/api/editor/setup/<action>`, open only while the site isn't connected:

| Action | |
|---|---|
| `start` | The manifest for a new GitHub app, and where to post it. |
| `created` | Where GitHub returns with the new app, before it's installed. |
| `hook` | The app's webhook address. The webhook is off; this just answers. |
| `dev-admin` | In `astro dev` only, with nobody on the list: an invite for the first admin. |

## The form endpoint

| Route | Methods | |
|---|---|---|
| `/api/pagestack/form` | `POST` | Where the site's forms post. Public. Saves to the Inbox, then emails it if email is set up. See [Forms, email and spam](../live/forms.md#your-own-forms). |

## Uploads

With GitHub storage, a route for the uploads folder (such as `/images/uploads/<path>`) serves
uploads the deployed site doesn't have as files yet: ones waiting on the uploads branch, and ones
committed since it was built. Signed-in editors only.

## Which address

The editor runs on one address, its editing address (**Editor settings → Editing address**). On any other
address, `/edit` pages redirect there and the API answers HTTP 421. The GitHub sign-in return and the
setup actions work on any address. On a copy of the site with no database (a preview of another
branch), everything here answers 404 "No editor here".
