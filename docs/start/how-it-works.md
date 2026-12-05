---
title: How it works
description: The two builds, what happens when someone edits, saves and publishes, and where everything lives.
sidebar:
  order: 3
---

## Two builds from one repo

The same Astro project builds two things.

```
  your repo on GitHub                        the editor  (edit.example.com)
 ┌──────────────────────────┐   reads      ┌───────────────────────────────────┐
 │ src/content/pages/*.json │ ───────────▶ │ your Astro site + PageStack,      │
 │ src/content/posts/*.md   │              │ built with EDITOR=1               │
 │ public/images/…          │ ◀─────────── │ previews use your own components  │
 └────────────┬─────────────┘  one commit  │ passkey sign-in                   │
              │                 per save   └───────────────────────────────────┘
              │ your normal deploy (Pages, Netlify, Vercel…)
              ▼
 ┌──────────────────────────┐
 │ public site: astro build │  static files, no editor code
 └──────────────────────────┘
```

- **The public site** is `astro build`, exactly as without PageStack. It's static files. Visitors
  download no editor code, and there is no server to keep running.
- **The editor** is `EDITOR=1 astro build`: the same site plus PageStack's routes under `/edit` and
  `/api/editor`, built for a server. It runs on Cloudflare Workers or any Node host. It reads and
  writes the repo through the GitHub API, using a token that never leaves the server.

The repo is the only place content lives. There is no database. If you stopped using PageStack, your
pages would still be JSON files and your posts Markdown files, in the places your site already reads
them from.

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
   - **GitHub storage** (a deployed editor): one commit on the configured branch, with
     "Edited by" and the person's name in the message. Images uploaded since the last save go in
     the same commit.

## Publishing

With GitHub storage you choose where saves go:

- **Straight to the live branch.** Each save is a commit on the branch your host builds the public
  site from, so each save starts a build.
- **To a staging branch, published in one step.** Saves go to `develop` (say), and the public site
  builds from `main`. A **Publish changes** button lists the saves the live site doesn't have yet
  and puts them all on `main` at once. A dozen edits make one production build.
- **As pull requests.** Each save opens a branch and a pull request for someone to merge.

See [GitHub storage, staging and publishing](../deploy/github.md).

## What the editor can see

The editor build carries a built copy of every page of the site, so **Browse** can show the site as
visitors see it and editors can click from a page into editing it. Pages stored as JSON, and
collection items with a [preview layout](../build/item-previews.md), always show the latest saved
version. Other pages show the copy from when the editor was built, unless they are
[live list pages](../build/live-routes.md).

Changes to your code, components and schema reach the editor when it is redeployed. Changes to
content don't need a redeploy. See [Automation](../deploy/automation.md) for redeploying the editor
only when code changes.

## Sign-in

The default is passkeys: Touch ID, Face ID, Windows Hello or a security key. The list of people and
the public keys of their passkeys is a file in the repo (`editor-users.json`). Nothing in it lets
anyone sign in, and with `EDITOR_DATA_KEY` set, names and emails in it are encrypted. New people join from a single-use invite link. You can use a login proxy such as Cloudflare
Access instead. See [Sign-in](../deploy/sign-in.md).
