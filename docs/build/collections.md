---
title: Collections
description: Folders of Markdown files, such as posts and events, edited with a form and a Markdown editor.
sidebar:
  order: 5
---

A collection is a folder of Markdown files with frontmatter: blog posts, news, events, team
members. Each file is one item. Declare the collections the editor should show in the sections
module:

```ts
// src/sections/index.ts
import type { CollectionDoc } from '@pirateandfox/pagestack/runtime';

export const collections: Record<string, CollectionDoc> = {
  posts: {
    label: 'Posts',
    singular: 'post',
    dir: 'src/content/posts',
    url: (slug) => `/blog/${slug}/`,
    fields: {
      title: { type: 'text', label: 'Title', required: true },
      date:  { type: 'date', label: 'Date', time: false, required: true },
      excerpt: { type: 'textarea', label: 'Excerpt' },
      tags:  { type: 'tags', label: 'Tags' },
      draft: { type: 'boolean', label: 'Draft' },
    },
  },
};
```

They're edited at `/edit/collection/<id>`, and listed in the editor's navigation under their `label`.
Your site still reads them with Astro's content collections as before: PageStack only edits the
files.

| Key | |
|---|---|
| `label` | Required. The collection's name in the editor, e.g. "Posts". |
| `singular` | One item, e.g. "post". Used in buttons and commit messages ("Add post …"). Default: "item". |
| `dir` | Required. The folder, relative to the repo root. |
| `fields` | Required. The frontmatter fields, in form order. See [Fields](fields.md). |
| `url` | The item's address on the site, from its file name. Gives **View** links and redirects when an item moves. |
| `create` | `false` hides **Add**, for a fixed set of items. |
| `list` | How the list screen orders items. [Below](#the-list-screen). |

Use the Astro collection name as the id (`posts` above). [`liveEntries`](live-routes.md) relies on
it.

## How items are stored

- The file name is the item's slug: `src/content/posts/first-loaf.md` is `first-loaf`. Items sit
  directly in `dir`, not in subfolders.
- Frontmatter is YAML. Only the keys that change are rewritten, so the rest of the file keeps its
  formatting. Keys that aren't in `fields` are kept as they are.
- The body is Markdown. HTML inside it is cleaned on save; code samples are left alone.
- An item's slug can't be the same as a page's.

## Special fields

- **`title`** is the item's name everywhere in the editor. Add always asks for it, a save without
  it is refused, and it's kept as plain text.
- **`draft`**, if it's a `boolean`, gives the item a **Draft** / **Publish** switch, and new items
  start as drafts. Your site decides what a draft means: usually,
  `getCollection('posts', ({ data }) => !data.draft)`.
- **The first `date` field** starts as today on a new item (the editor's local date and time).

## Keep the editor and Astro in step

Astro checks every file against the collection's schema, drafts included, and one bad file stops
the build. So the editor checks the same way:

- Mark `required: true` on every field your Astro schema requires (no `.optional()` and no
  `.default()`). **Add** asks for them along with the title, unless a `default` answers them.
- Give fields the shape Astro expects: a `date` with `time: false` stores `2026-11-05`, which
  `z.coerce.date()` reads. A `multiselect` that has nothing ticked stores `[]`.
- Fields hidden by `showIf` aren't asked for, so make them optional in Astro.

## The list screen

| `list` key | |
|---|---|
| `date` | The date field items are listed by. Default: a field named `date`, or else the first `date` field. |
| `order` | `'newest'` (default): newest first, for posts. `'upcoming'`: soonest first, with Upcoming and Past tabs, for events. |
| `repeats` | A function for items that come round again. [Below](#repeating-items). |

A collection's screen lists its items by a date: `list.date`, or a field named `date`, or else the
first `date` field. By default the newest comes first, which suits posts.

For events, use `order: 'upcoming'`:

```ts
events: {
  label: 'Events',
  singular: 'event',
  dir: 'src/content/events',
  fields: { /* … */ },
  list: { date: 'start', order: 'upcoming' },
},
```

That lists the soonest first on an **Upcoming** tab, and anything dated before today on a **Past**
tab, most recent first. Today is the editor's own date, and an item stays upcoming all day.

### Repeating items

Only your site knows its repeat rules, so give `list.repeats(data, now)` for items that come round
again:

```ts
list: {
  date: 'start',
  order: 'upcoming',
  repeats: (data, now) =>
    data.repeat === 'weekly' ? { label: 'Every week', next: nextWeekly(data.start, now) } : null,
},
```

- `data` is the item's frontmatter as written, and `now` the current moment.
- Return `null` for a one-off.
- Otherwise return `label`, shown beside the item, and `next`: the date to list it by. That's the
  next one, or the last one once the series has ended. Give it as stored (local time) or as a
  `Date` holding that time in its UTC fields.
- The list shows "Next" (or "Last") before that date.
- If the function throws, the item is listed by its stored date.

## Editing an item

An item opens at `/edit/collection/<id>/<slug>`. Without a preview layout it's a form of its fields
beside a Markdown editor with a live preview. With one, it opens on the page as visitors see it, and
the text is edited in place. See [Editing an item on its page](item-previews.md).

The ⋮ menu has:

- **Change URL**, which renames the file. With `url` set and a redirects file on the site, a `301`
  from the old address is added in the same commit.
- **Revisions**: the file's git history. **Restore** loads an old version as unsaved changes.
- **Delete**. Git keeps the file's history.

## A site with no block pages

A site that only needs its posts edited can leave out block pages altogether:

```js
pagestack({ pages: false, sections: './src/sections/index.ts' })
```

The sections module then needs `collections` (and any `globals`). It still exports `schemas` and
`presets`, which can be empty: `export const schemas = {}; export const presets = [];`.
