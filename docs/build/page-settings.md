---
title: Page settings and templates
description: Fields on the editor's Page tab, and starting points for Add page.
sidebar:
  order: 4
---

## The Page tab

With no block selected, the sidebar's **Page** tab shows the page itself:

- **Status** (Draft, Published, or Ready to publish) and the page's **URL**, with **Change** to move it;
- **Title**, **Description** ("Shown in search results and link previews") and **Social image**,
  stored as the page's `title`, `description` and `ogImage`;
- a **Layout** form of your own `pageFields`, if you declare any.

## Page fields

Export `pageFields` from the sections module for settings that belong to the whole page, such as
which footer it uses or whether it shows a banner:

```ts
// src/sections/index.ts
import type { Field } from '@pirateandfox/pagestack/runtime';

export const pageFields: Record<string, Field> = {
  announcement: { type: 'boolean', label: 'Show the announcement bar', default: true },
  footer: { type: 'select', label: 'Footer', options: [
    { value: 'big', label: 'Big' },
    { value: 'small', label: 'Small' },
  ] },
};
```

They're stored in the page's `layout`:

```json
{ "title": "About", "layout": { "announcement": false, "footer": "small" }, "sections": [] }
```

Your renderer reads them from `page.layout`. They're ordinary [fields](fields.md): `required`,
`showIf` and the rest all work. Other keys in `layout` are left alone, so a site can keep data there
that the editor doesn't show.

## Templates

**Add page** asks for a title and a URL, and a starting point under **Start from**: a blank page,
one of your templates, or a copy of an existing page. When there are templates, the first one is
chosen to begin with, so put the most common first.

```ts
import type { PageTemplate } from '@pirateandfox/pagestack/runtime';

export const templates: PageTemplate[] = [
  {
    label: 'Standard page',
    description: 'A page banner and a column of text.',
    create: ({ title }) => ({
      title,
      sections: [
        { id: newId(), type: 'hero', settings: { title, variant: 'banner' } },
        { id: newId(), type: 'text', settings: { html: '<p>Start writing here.</p>' } },
      ],
    }),
  },
];
```

`create` gets the title the person typed and returns the start of a page: any of `title`,
`description`, `layout` and `sections`. Reusing your [presets](blocks.md#presets) inside a template
keeps the two in step. A new page starts as a draft whichever starting point is chosen.
