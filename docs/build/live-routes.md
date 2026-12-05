---
title: Live list pages
description: List pages, such as the home page or a blog index, that Browse shows with saved posts before they go live.
sidebar:
  order: 8
---

**Browse** shows the site as it was last built. That's fine for pages stored as JSON, which the
editor always renders fresh. But list pages, such as a blog index or a home page with "latest
posts", would show the posts as they were at the last build. A post saved since, or still waiting
on the staging branch, wouldn't appear in them.

Name those pages in `liveRoutes`, and Browse shows them rendered on request from what has been
saved:

```js
pagestack({
  // …
  liveRoutes: ['/', '/blog'],
})
```

Each entry is a URL path that matches a file in `src/pages`: `'/'` is `src/pages/index.astro`, and
`'/blog'` is `src/pages/blog.astro` or `src/pages/blog/index.astro`. A path with no file of its own
(a block page, or a dynamic route) is left out: block pages are shown from saved content anyway.

The rendered copy lives under the editor, at `/edit/live/<path>` (`/edit/live` for the home page),
where only signed-in people can reach it. The public page at the same path stays static: the
public HTML is exactly what a plain build makes.

## Read collections with `liveEntries`

The page has to read its posts from storage rather than from the build. `liveEntries` does that on
the editor's server, and returns `null` everywhere else, so you fall back to `getCollection`:

```ts
// src/lib/content.ts
import { getCollection } from 'astro:content';
import { liveEntries } from '@pirateandfox/pagestack/live';
import { postSchema } from './schemas'; // the same zod schema content.config.ts uses

export const posts = async () =>
  (await liveEntries('posts', postSchema)) ?? (await getCollection('posts'));
```

- The first argument is the editor's collection id.
- Pass the zod schema so that dates and defaults come out as they do in a build. An entry the schema
  rejects is left out. Without a schema, `data` is the raw frontmatter.
- Each entry has `id`, `collection`, `data`, `body` and `filePath`, like Astro's own entries.
- On GitHub storage, entries are cached until the branch moves, so a list costs one request once
  it's warm.

Import the schema from a file of its own, not from `content.config.ts`: that file's loaders only run
during a build. And the page has to be able to render where the editor runs. On Workers that means
no `node:fs` and no native modules.

The same function serves the editor's previews, so block previews that list posts (a "latest posts"
section) also show what's been saved.

## Sign-in

These pages show unpublished work, so they're only under `/edit/live/`, behind the editor's
sign-in. Opened directly in a browser, they land in **Browse**, with the editor's bar on top. Like
the editor's previews, they run the site's own scripts but none from other sites, unless
[`previewScripts`](../reference/options.md#previewscripts) says otherwise.
