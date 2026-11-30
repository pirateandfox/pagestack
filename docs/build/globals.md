---
title: Globals
description: Site-wide JSON files, such as menus, footers and contact details, each edited on its own screen.
sidebar:
  order: 7
---

A global is a JSON file that the whole site uses: the main menu, the footer, an announcement bar,
contact details. Each one gets its own screen at `/edit/global/<id>`.

```ts
// src/sections/index.ts
import type { GlobalDoc } from '@pirateandfox/pagestack/runtime';

export const globals: Record<string, GlobalDoc> = {
  site: {
    label: 'Site details',
    description: 'Menu, announcement bar and contact details.',
    file: 'src/data/site.json',
    fields: {
      announcement: { type: 'text', label: 'Announcement bar', help: 'Blank hides it everywhere.' },
      nav: {
        type: 'list', label: 'Main menu', itemLabel: 'label',
        fields: { label: { type: 'text', label: 'Label' }, href: { type: 'link', label: 'Link' } },
      },
      phone: { type: 'text', label: 'Phone' },
    },
  },
};
```

| Key | |
|---|---|
| `label` | Required. The screen's name in the editor. |
| `description` | A line under the name. |
| `file` | Required. The JSON file, relative to the repo root. |
| `fields` | Required. The form. See [Fields](fields.md). |

Keys in the file that aren't in `fields` are kept when it's saved, so the file can hold settings that
only a developer changes. Required fields are always checked.

Your components import the file as usual: `import site from '../data/site.json'`.

## Globals in a deployed editor: `liveGlobal`

A component that imports a global directly gets the copy that was built into the editor. On a
deployed editor, its header, footer and banners would then show the global as it was when the editor
was deployed, even after someone changes it. The public site would have the change, but the editor
wouldn't show it until it was deployed again.

Read globals through `liveGlobal` instead:

```astro
---
import siteFile from '../data/site.json';
import { liveGlobal } from '@pirateandfox/pagestack/live';

const site = await liveGlobal('site', siteFile);
---
<header>{site.announcement && <p>{site.announcement}</p>}</header>
```

- The id is the global's key in `globals`.
- In a request to the editor (its previews, Browse, [live list pages](live-routes.md)), it returns
  the file as stored now. That's the branch on GitHub storage, or your working tree in development.
- Everywhere else, including the public build, prerendering and plain `astro dev`, it returns the
  imported file. The public site is unchanged.
- If the stored file is missing or isn't valid JSON, it returns the imported file.
- On GitHub storage, all globals are read in one request and kept until the branch moves.

`liveGlobal` is async, so call it in a component's frontmatter, not in a plain module at import time.
