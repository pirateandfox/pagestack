---
title: Add PageStack to an Astro site
description: Install PageStack in an existing Astro site, and the three things the site provides.
sidebar:
  order: 2
---

PageStack is an Astro integration. You need Node 22.23.4 or later and Astro 7.2.1 or later.

## 1. Install it

```bash
npm install @pirateandfox/pagestack@beta --save-exact
```

PageStack is in beta and the API can change between betas, so pin the exact version and read the
[changelog](https://github.com/pirateandfox/pagestack/blob/main/CHANGELOG.md) when you upgrade.

## 2. Add the integration

Load it only when the editor is wanted, so the normal build never imports it:

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';

const editor = process.env.EDITOR === 'dev' || process.env.EDITOR === '1';
const { default: pagestack } = editor ? await import('@pirateandfox/pagestack') : {};

export default defineConfig({
  integrations: [
    ...(editor
      ? [pagestack({
          renderer: './src/components/SectionPage.astro', // renders one page
          sections: './src/sections/index.ts',            // your blocks
          siteName: 'Acme site editor',
        })]
      : []),
  ],
});
```

Check for the exact values `dev` and `1`: `$EDITOR` is also the shell's default text editor, so it
is often set to something like `vim`. PageStack checks the same way when you add it unconditionally,
and stays off unless `EDITOR` is `dev` (in `astro dev`) or `1`.

Add the scripts:

```json
{
  "scripts": {
    "dev": "astro dev",
    "dev:editor": "EDITOR=dev astro dev",
    "build": "astro build",
    "build:editor": "EDITOR=1 astro build"
  }
}
```

| Command | Result |
|---|---|
| `astro dev` | The site alone. Nothing can write content. |
| `EDITOR=dev astro dev` | The editor at `http://localhost:4321/edit`, saving to your working tree. |
| `astro build` | The static site, with no editor code. Unchanged by PageStack. |
| `EDITOR=1 astro build` | The same static site, plus the editor at `/edit` for a server (with an adapter, such as Cloudflare's). The deployed build. See [Deploy](../deploy/overview.md). |

In development the editor keeps its own small store (its signing key, the local form Inbox) in
`.pagestack/site.json`. Add `.pagestack/` to `.gitignore`: it's never meant for the repo.

## 3. Give the editor what it needs

The editor needs three things from the site. Each has its own page.

1. **Pages stored as JSON**, one file per page in `src/content/pages/`, and a route that renders
   them. See [Pages](../build/pages.md).
2. **A block registry**: a module that lists your blocks, their fields and the components that
   draw them. See [Blocks](../build/blocks.md) and [Fields](../build/fields.md).
3. **Components that mark what they render**, so a click on the page finds the field behind it.
   This is two helper calls per component. See [Marking components](../build/blocks.md#mark-what-each-component-renders).

A site that has no block pages, only Markdown posts, can skip the first two: set `pages: false` and
declare [collections](../build/collections.md).

## 4. Open it

```bash
npm run dev:editor
```

Open `http://localhost:4321/edit`. In development there is no sign-in and saves write files
directly. Commit them as you would any other change.

## Adding to a site with its own pages

A site with an `.astro` file per page keeps working. The editor can edit any page that has a JSON
file, but a page someone adds in the editor has no route until the site renders pages from one
catch-all route. See [Pages](../build/pages.md#render-every-page-from-one-route).

The editor finds the top-level URLs your own route files already use (in `src/pages`) and won't let
anyone add a page there. URLs that come from dynamic routes, such as `/blog/...`, can't be found
that way: list them in [`reservedSlugs`](../reference/options.md#reservedslugs).
