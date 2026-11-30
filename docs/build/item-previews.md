---
title: Editing an item on its page
description: Give a collection a preview layout and its items open on their real page, edited in place.
sidebar:
  order: 6
---

By default a collection item is edited as a form and a Markdown editor. Give the collection a
layout in [`previews`](../reference/options.md#previews) and its items open on the page as visitors
see it instead:

```js
pagestack({
  // …
  previews: { posts: './src/editor/PostPreview.astro' },
})
```

## What editors can do

- Click the title, a paragraph, a heading, a list or a quote and type.
- Click an image to pick another.
- Tables, code and nested lists open the Markdown view with that block selected.
- The **+** beside a block, or `/` in an empty one, adds a paragraph, heading, list, quote, image or
  table there.
- **Page** and **Markdown** switch between the two views. **Preview ↗** shows the unsaved item in a
  new tab.

An edited block is turned back into Markdown and replaces only its own lines, so the rest of the
file stays exactly as it was. Bold, italic and links are written back as Markdown.

## The layout

The layout gets two props:

| Prop | |
|---|---|
| `item.id` | The slug. |
| `item.collection` | The collection id. |
| `item.data` | The frontmatter as written. Apply your schema's defaults and date parsing yourself. |
| `item.body` | The Markdown. |
| `item.html` | The body as HTML, cleaned and with each block marked for editing. Render it with `set:html`. |
| `item.headings` | `[{ depth, slug, text }]`, as Astro gives them, for a table of contents. |
| `editing` | `true`. |

The type is `ItemPreviewProps` from the runtime. Share one component between the real page and the
preview so they can't drift apart:

```astro
---
// src/editor/PostPreview.astro
import type { ItemPreviewProps } from '@pirateandfox/pagestack/runtime';
import PostPage from '../components/PostPage.astro';

const { item, editing } = Astro.props as ItemPreviewProps;
---
<PostPage data={{ ...item.data, date: new Date(item.data.date) }} headings={item.headings} editing={editing}>
  <Fragment set:html={item.html} />
</PostPage>
```

## Marking the item's own fields

The body is marked for you. To make frontmatter fields clickable, such as the title or the main
image, mark them with `itemField`:

```astro
---
import { itemField } from '@pirateandfox/pagestack/runtime';
const { data, editing } = Astro.props;
---
<h1 {...itemField(editing, 'title')}>{data.title}</h1>
{data.image && <img src={data.image} alt={data.imageAlt} {...itemField(editing, 'image', 'image')} />}
```

`itemField(editing, name, type)` takes `'text'` (the default) or `'image'`, and returns nothing when
`editing` is false. It writes two attributes, `data-ps-field` and `data-ps-field-type`, which you can
also write yourself.

## What the layout can use

The layout renders on the editor's server, on every change. Whatever it imports must run there:

- No `node:fs` reads of the project, and no native modules such as `sharp` or `resvg`.
- No import of `content.config.ts`: its loaders only run during a build.
- `getCollection` works.

The item's page is shown in a sandboxed frame with no scripts, so the site's own scripts are left out
of it.
