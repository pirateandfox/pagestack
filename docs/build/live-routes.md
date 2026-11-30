---
title: Live list pages
description: List pages, such as the home page or a blog index, that show saved posts in a deployed editor without a redeploy.
sidebar:
  order: 8
---

A deployed editor carries a built copy of every page of the site, made when the editor was
deployed. That's fine for pages stored as JSON, which the editor always renders fresh. But list
pages, such as a blog index or a home page with "latest posts", would show the posts as they were
at that moment. A post saved since wouldn't appear in them until the next deploy.

Name those pages in `liveRoutes`, and in the editor's build they're rendered on each request from
what has been saved:

```js
pagestack({
  // …
  liveRoutes: ['/', '/blog'],
})
```

Each entry is a URL path that matches a file in `src/pages`: `'/'` is `src/pages/index.astro`, and
`'/blog'` is `src/pages/blog.astro` or `src/pages/blog/index.astro`. Only the editor's build changes;
the public build still prerenders them as static pages.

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

These pages show unpublished work, so on the editor they need a signed-in editor, like everything
else there. Opened directly in a browser, they land in **Browse**, with the editor's bar on top.
