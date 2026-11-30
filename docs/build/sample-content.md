---
title: Sample content
description: Sample pages and posts a starter or theme can ship with, and one button to clear them.
sidebar:
  order: 10
---

A starter or theme usually ships with sample pages and posts, so it looks finished on day one. The
site's owner then needs to get rid of them. PageStack makes that one button.

## Marking samples

- A page: `"sample": true` at the top of its JSON.
- A collection item: `sample: true` in its frontmatter.

While any are on the site, admins see a notice on the Pages screen with two choices:

- **Hide sample content.** Sample pages become drafts and sample items get `draft: true`. They stay
  in the editor to open and copy from, and leave the public site.
- **Delete sample content.** Every sample page and item is removed. The confirmation lists them
  all.

Either one is a single commit. Images are never touched. Pages still marked show a **Sample** label
in the page list.

Once someone saves a sample from the editor, its mark is dropped: it's theirs now, and Hide and
Delete leave it alone.

## `sampleContent`

Export `sampleContent` from the sections module to say what happens to the rest of the site:

```ts
import type { SampleContent } from '@pirateandfox/pagestack/runtime';

export const sampleContent: SampleContent = {
  label: 'Crumb, the sample bakery',
  home: { title: 'Home', sections: [] },
  globals: { site: { announcement: '' } },
};
```

| Key | |
|---|---|
| `label` | What the notice calls the sample content. |
| `home` | The home page that replaces a sample home page. The home page can't be a draft, so on **Hide** the sample one moves to a draft page `sample-home`; on **Delete** it's removed. Default: an empty page titled Home. |
| `globals` | Values to set in globals, by global id, on either action. For example, an announcement that advertised a sample event. |
