---
title: Integration options
description: Every option of the pagestack() integration, with its default.
sidebar:
  order: 1
---

```js
import pagestack from '@pirateandfox/pagestack';

pagestack({ renderer: './src/components/SectionPage.astro', sections: './src/sections/index.ts' })
```

Paths are relative to the project root.

| Option | Default |
|---|---|
| [`renderer`](#renderer) | required, unless `pages: false` |
| [`sections`](#sections) | required |
| [`pages`](#pages) | `true` |
| [`previews`](#previews) | `{}` |
| [`liveRoutes`](#liveroutes) | `[]` |
| [`siteName`](#sitename) | `'Site editor'` |
| [`auth`](#auth) | `'passkey'` |
| [`storage`](#storage) | `'local'` in dev, `'github'` in a build |
| [`github`](#github) | none |
| [`enabled`](#enabled) | `EDITOR=dev` in dev, or `EDITOR=1` |
| [`pagesDir`](#pagesdir) | `'src/content/pages'` |
| [`imagesDir`](#imagesdir) | `'public/images'` |
| [`uploadsDir`](#uploadsdir) | `'public/images/uploads'` |
| [`publicDir`](#publicdir) | `'public'` |
| [`usersFile`](#usersfile) | `'editor-users.json'` |
| [`patternsFile`](#patternsfile) | `'src/content/pagestack-patterns.json'` |
| [`redirectsFile`](#redirectsfile) | `'public/_redirects'` |
| [`reservedSlugs`](#reservedslugs) | `[]` |
| [`interactiveSelector`](#interactiveselector) | `'summary'` |
| [`previewScripts`](#previewscripts) | `'site'` |
| [`secretEnv`](#secretenv) | `'EDITOR_SECRET'` |
| [`clientIpHeader`](#clientipheader) | none |

## `renderer`

The Astro component that renders one page. It gets `{ page, editing }`. Required unless
`pages: false`. See [Pages](../build/pages.md#the-renderer).

## `sections`

The module that exports `schemas` and `presets`, and optionally `pageFields`, `templates`,
`collections`, `globals` and `sampleContent`. Required. See [Blocks](../build/blocks.md#the-sections-module).

## `pages`

`false` for a site with no block pages: the editor then has only collections, globals and media, and
`renderer` isn't needed. See [Collections](../build/collections.md#a-site-with-no-block-pages).

## `previews`

A layout per collection id, so the collection's items open on their real page and are edited in
place:

```js
previews: { posts: './src/editor/PostPreview.astro' }
```

See [Editing an item on its page](../build/item-previews.md).

## `liveRoutes`

Site paths that, in the editor's build only, are rendered on each request from saved content rather
than prerendered:

```js
liveRoutes: ['/', '/blog']
```

See [Live list pages](../build/live-routes.md).

## `siteName`

Shown in the editor's top bar and page titles. Default: `'Site editor'`.

## `auth`

How people sign in: `'passkey'` (default), `'none-behind-proxy'`, or `'none'`. `'none'` is only
allowed in `astro dev`; a build with it fails. See [Sign-in](../deploy/sign-in.md).

## `storage`

Where the editor reads and writes: `'local'` (the working tree) or `'github'` (commits through the
GitHub API). Default: `'local'` in `astro dev`, `'github'` in a build. `'github'` needs
`github.repo`. See [GitHub storage](../deploy/github.md).

## `github`

```js
github: { repo: 'acme/site', branch: 'develop', live: 'main', stagingUrl: 'https://develop.acme.pages.dev/' }
```

| Key | |
|---|---|
| `repo` | Required with GitHub storage. `owner/name`. |
| `branch` | Where saves go. Default: `main`. |
| `live` | The branch the public site builds from. With it, saves stay on `branch` and **Publish changes** puts them on `live`. Must differ from `branch`. |
| `stagingUrl` | The address of a preview of `branch`, linked from Publish changes. |
| `pullRequest` | `true` opens a pull request per save instead of committing to `branch`. Can't be used with `live`. |

See [Where saves go](../deploy/github.md#where-saves-go).

## `enabled`

Whether the editor is on. By default it's on in `astro dev` when `EDITOR=dev`, and in any command
when `EDITOR=1`, and off otherwise, so plain `astro dev` and `astro build` never include it. Set it to
force the editor on or off.

## `pagesDir`

The folder of page JSON files. Default: `'src/content/pages'`.

## `imagesDir`

The folder the image library shows, subfolders included. Default: `'public/images'`.

## `uploadsDir`

Where uploads go. Default: `'public/images/uploads'`. Should be inside `publicDir`, so uploads are
served as files.

## `publicDir`

Taken off a file's path to make its URL: with `'public'`, `public/images/a.jpg` is `/images/a.jpg`.
Default: `'public'`.

## `usersFile`

The users file for passkey sign-in. Default: `'editor-users.json'`. See
[Sign-in](../deploy/sign-in.md#the-users-file).

## `patternsFile`

Where saved patterns are kept. Default: `'src/content/pagestack-patterns.json'`.

## `redirectsFile`

When this file exists, moving a page or a collection item adds a `301` from the old URL to it, in
Netlify and Cloudflare Pages format (`/old /new 301`). Default: `'public/_redirects'`. If the file
doesn't exist, nothing is added.

## `reservedSlugs`

Top-level URLs that Add page must refuse, on top of the editor's own and the names of your files in
`src/pages`, which are found automatically. Use it for URLs that come from dynamic routes or other
integrations:

```js
reservedSlugs: ['blog', 'docs']
```

## `interactiveSelector`

A CSS selector for elements in the preview that keep their own click: accordion summaries, tab
titles, "load map" buttons. Every other click is intercepted so that links don't navigate while
someone edits. Default: `'summary'`.

```js
interactiveSelector: 'summary, .tabs__title, .map__load'
```

## `previewScripts`

Which scripts run in the editor's previews, Browse and live list pages:

- `'site'` (default): the site's own scripts. Scripts from other origins (analytics, captchas, chat
  widgets) are blocked, so editors aren't counted as visitors and widgets don't get in the way.
- `'all'`: anything, for a site whose preview needs an outside script.

## `secretEnv`

The name of the environment variable that holds the signing secret. Default: `'EDITOR_SECRET'`.

## `clientIpHeader`

The request header that carries the visitor's IP address when the editor is behind a proxy, so the
sign-in rate limit counts people rather than the proxy. For example `'cf-connecting-ip'` on
Cloudflare. Default: none (the connection's address).
