---
title: Pages
description: How a page is stored, the route that renders every page, and the renderer component.
sidebar:
  order: 1
---

## A page is a JSON file

Each page is one file in `src/content/pages/` (change the folder with
[`pagesDir`](../reference/options.md#pagesdir)). The file name is the URL: `about.json` is `/about/`,
`visit/parking.json` is `/visit/parking/`, and `index.json` is the home page. Pages can sit up to
four folders deep.

```json
{
  "title": "Home",
  "description": "Fresh bread, every morning.",
  "layout": { "announcement": true },
  "sections": [
    {
      "id": "c8da6f4",
      "type": "hero",
      "settings": { "title": "Bread worth getting up for", "image": { "src": "/images/loaf.jpg", "alt": "A round loaf" } },
      "blocks": [
        { "id": "1a2b3c4", "type": "button", "settings": { "label": "See the menu", "href": "/menu/" } }
      ]
    }
  ]
}
```

| Key | |
|---|---|
| `title` | Required. The page's name in the editor and usually its `<title>`. |
| `description` | Optional. For your `<meta name="description">`. |
| `ogImage` | Optional. For your social preview image. |
| `status` | `"draft"` keeps the page off the site. Absent (or `"published"`) means it's on the site. |
| `layout` | Anything your site wants per page. The editor never reads it, except to fill the fields you declare as [`pageFields`](page-settings.md). |
| `sample` | `true` marks sample content a starter ships with. See [Sample content](sample-content.md). |
| `sections` | The page's blocks, top to bottom. |

Each entry in `sections` is a **node**:

| Key | |
|---|---|
| `id` | Unique within the page. The editor makes these (seven hex characters). |
| `type` | A key of your [block registry](blocks.md). |
| `settings` | The block's field values, by field name. |
| `blocks` | Child nodes, for blocks that hold other blocks. |
| `attrs` | Passed through untouched, for attributes your components want and editors never see (a class, an `aria-*`). |
| `synced` | Set when the block is a copy of a [synced pattern](../editor/blocks-and-patterns.md#synced-patterns). |

Top-level nodes are usually called sections, and their children blocks, but it's one tree: any
block can hold others if its schema says so.

The editor writes the file with two-space indentation and a final newline, so diffs stay small and
readable.

## Render every page from one route

Render all pages from one catch-all route. A new JSON file is then a new page with nothing else to
add, which is what lets editors add pages:

```astro
---
// src/pages/[...page].astro
import { staticPages } from '@pirateandfox/pagestack/runtime';
import SectionPage from '../components/SectionPage.astro';

export const getStaticPaths = () =>
  staticPages(import.meta.glob('../content/pages/**/*.json', { eager: true }));

const { page } = Astro.props;
---
<SectionPage page={page} />
```

`staticPages` turns the glob into `getStaticPaths` entries: `index.json` becomes the home page, each
other file its own path, and drafts are left out. If your route's parameter isn't called `page`, or
your pages aren't in a folder called `pages`, pass `{ param, base }`. See
[`staticPages`](../reference/runtime.md#staticpages).

Your own `.astro` pages keep working beside it. Astro prefers a specific route file over the
catch-all.

## The renderer

The `renderer` option names the component that draws one page. It gets two props:

| Prop | |
|---|---|
| `page` | The page document. |
| `editing` | `true` when the editor is rendering a preview, otherwise absent. |

Use the same component on the site and in the editor, so the preview is the real page:

```astro
---
// src/components/SectionPage.astro
import type { PageDoc } from '@pirateandfox/pagestack/runtime';
import { rootEdit } from '@pirateandfox/pagestack/runtime';
import Base from '../layouts/Base.astro';
import { components } from '../sections/components';

interface Props { page: PageDoc; editing?: boolean }
const { page, editing = false } = Astro.props;
---
<Base title={page.title} description={page.description}>
  {page.sections.map((node, i) => {
    const Block = components[node.type];
    return Block ? <Block node={node} edit={rootEdit(editing, i)} /> : null;
  })}
</Base>
```

`rootEdit(editing, i)` gives the i-th section its edit context, or `undefined` outside the editor.
Each block passes [`child(edit, i)`](../reference/runtime.md#child) on to its own children. See
[Blocks](blocks.md#mark-what-each-component-renders).

The renderer runs on the editor's server for every preview. Whatever it imports must run there too:
on Cloudflare Workers that rules out `node:fs` reads of the project and native modules such as
`sharp`.

## Drafts

`"status": "draft"` keeps a page off the public site but in the editor. In the editor it's the
**Ready to publish** switch (or **Published**, on a site without a staging branch). New pages start
as drafts. The home page can't be a draft.

Required fields are only checked on pages that are on the site, so a draft can be saved half
finished. See [Required fields](fields.md#required).

## Reserved URLs

Add page refuses URLs that something else already uses:

- the editor's own: `edit`, `api`, `_astro`, `login`, `enroll`, `preview`, `global`, `media`,
  `users`, `collection` and `site`;
- the top-level names of your files in `src/pages` (found automatically);
- anything in [`reservedSlugs`](../reference/options.md#reservedslugs), for URLs that come from
  dynamic routes, such as `/blog/...`, and from other integrations, such as `/docs/...`.

## Moving a page

**Change URL** in the editor renames the file. If the site has a redirects file
([`redirectsFile`](../reference/options.md#redirectsfile), `public/_redirects` by default) and the
file exists, a `301` from the old URL is added in the same commit.
