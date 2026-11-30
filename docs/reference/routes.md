---
title: Editor routes
description: Every route the editor adds to the site, its screens and its API.
sidebar:
  order: 6
---

The editor adds these routes, and only when it's [enabled](options.md#enabled). They're rendered
on request, and every response is `noindex` and `no-store`. Everything except sign-in needs a
session.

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
| `/edit/site` | Browse site. `?path=/about/` opens a page. |
| `/edit/login` | Sign in. Public. |
| `/edit/enroll` | Make a passkey from an invite. Public. |
| `/edit/preview/<slug>` | A page rendered for the editor's frame. A form `POST` here is **Preview**: the unsaved page in its own sandboxed tab. |
| `/edit/preview-item/<id>/<slug>` | A collection item rendered in its preview layout. |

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
| `/api/editor/users` | `GET`, `PATCH`, `DELETE` | People, roles, passkeys, unused invites. Admins only. |
| `/api/editor/live` | `GET`, `POST` | What's waiting to publish; publish (admins only). |
| `/api/editor/samples` | `GET`, `POST` | Sample content; hide or delete it (admins only). |
| `/api/editor/browse` | `GET` | What Browse shows for a site address. |
| `/api/editor/auth/<action>` | `GET`, `POST` | Sign-in, enrolment, invites, sign-out, and the current session. |

Writes must come from the editor's own pages: requests from other sites are refused.

## Uploads

With GitHub storage, a route for the uploads folder (such as `/images/uploads/<path>`) serves
uploads the deployed editor doesn't have as files yet: ones waiting on the uploads branch, and ones
committed since it was built. Signed-in editors only.

## Live list pages

With [`liveRoutes`](options.md#liveroutes), those site pages are rendered on request in the editor's
build and need a session.
