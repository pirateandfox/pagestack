---
title: How it works
description: One build and one deploy, what happens when someone edits, saves and publishes, and where everything lives.
sidebar:
  order: 3
---

## One site, one deploy

The site is built once, with the editor in it (`EDITOR=1 astro build`), and deployed to one place.

```
  your repo on GitHub                       the site on Cloudflare  (www.example.com)
 ┌──────────────────────────┐   reads      ┌────────────────────────────────────────┐
 │ src/content/pages/*.json │ ───────────▶ │ /edit, /api/editor: the editor (Worker) │
 │ src/content/posts/*.md   │              │   previews use your own components     │
 │ public/images/…          │ ◀─────────── │   sign in with GitHub or a passkey     │
 └────────────┬─────────────┘  one commit  │                                        │
              │                 per save   │ everything else: static files,         │
              │                            │   no code runs, no editor code         │
              └──── a push rebuilds ─────▶ └────────────────────────────────────────┘
```

- **The public site** is the built pages, served as static files. They're the same as a plain
  `astro build`: visitors download no editor code, and no code runs when they visit.
- **The editor** is PageStack's routes under `/edit` and `/api/editor`, on the same address. On
  Cloudflare only those (and the form endpoint) run the Worker. It reads and writes the repo through
  the GitHub API, with credentials that never leave the server.

The repo is the only place content lives. The editor also keeps a little of its own (settings,
passkey sign-ins, form submissions) in a D1 database on Cloudflare, or a file on Node, but never
content. If you stopped using PageStack, your pages would still be JSON files and your posts
Markdown files, in the places your site already reads them from.

In development, `EDITOR=dev astro dev` runs the same editor against your working tree.

## Editing

The editor shows the page in a frame, at real device widths, rendered by your own components. Every
change sends the unsaved page to the editor's server (`/edit/preview/<slug>`). The server renders it
with your [renderer](../build/pages.md#the-renderer) and sends back HTML, and only the sections that
changed are swapped in the frame.

While rendering a preview, PageStack passes each component an `edit` context. The component spreads
`nodeAttrs` and `fieldAttrs` onto its elements, which adds `data-ps-*` attributes naming the block
and field behind each element. That's how a click on a heading knows which field to edit. On the
public site `edit` is `undefined`, the helpers return nothing, and no attribute reaches the output.
See [Blocks](../build/blocks.md#mark-what-each-component-renders).

Unsaved work is kept in the browser's `localStorage`, so a closed tab doesn't lose it. Undo and redo
last for the session.

## Saving

When someone presses **Save**:

1. The browser sends the page, plus a hash of the version it loaded.
2. The server cleans every field by its type (see [Security](../reference/security.md)), checks the
   page against your schema, and checks [required fields](../build/fields.md#required).
3. If the file has changed since it was loaded, the save is refused (HTTP 409) and the editor asks
   the person to reload. Nobody overwrites anyone else's work without knowing.
4. Otherwise the file is written:
   - **Local storage** (development): the JSON file in your working tree. You commit it.
   - **GitHub storage** (a deployed site): one commit on the configured branch, with "Edited by"
     and who it was in the message. Images uploaded since the last save go in the same commit.

## Publishing

With GitHub storage you choose where saves go:

- **Straight to the live branch.** Each save is a commit on the branch the public site is built
  from, so each save starts a build.
- **To a staging branch, published in one step.** Saves go to `staging` (say), and the public site
  builds from `main`. A **Publish changes** button lists the saves the live site doesn't have yet
  and puts them all on `main` at once. A dozen edits make one production build.
- **As pull requests.** Each save opens a branch and a pull request for someone to merge.

See [GitHub storage, staging and publishing](../deploy/github.md).

## What the editor can see

**Browse** shows the site as visitors see it, and editors can click from a page into editing it.
Pages stored as JSON, and collection items with a [preview layout](../build/item-previews.md), always
show the latest saved version. [Live list pages](../build/live-routes.md) are rendered from saved
content too. Other pages show the site as it was last built.

Changes to your code, components and schema reach the editor when the site is rebuilt, which on
Cloudflare happens on every push to the live branch. Changes to content show in the editor at once.
See [Automation](../deploy/automation.md).

## Sign-in

Anyone with write access to the repo can sign in with GitHub. Everyone else gets a single-use invite
link and signs in with a passkey: Touch ID, Face ID, Windows Hello or a security key. No passwords
are stored anywhere. The list of passkey people is kept in the editor's own storage, never in the
repo. You can use a login proxy such as Cloudflare Access instead. See
[Sign-in](../deploy/sign-in.md).

## Setting up

A new site deployed with the [Deploy to Cloudflare button](../live/deploy-button.md) has nothing
to configure. Its `/edit` asks you to **Connect GitHub**, which makes a GitHub app for the site in
your account and installs it on the repo. From then on saves are commits made with that app's
short-lived tokens. See [Deploy](../deploy/overview.md).
