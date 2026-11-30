---
title: Live API
description: liveEntries and liveGlobal in @pirateandfox/pagestack/live.
sidebar:
  order: 3
---

```ts
import { liveEntries, liveGlobal } from '@pirateandfox/pagestack/live';
```

This module is plain JavaScript with no imports, so the public build can import it without loading
the editor. Outside the editor's server both functions fall back, so the public site is unchanged.

## `liveEntries`

```ts
liveEntries(collection: string, schema?: { parse(data: unknown): any }): Promise<LiveEntry[] | null>
```

On the editor's server (its previews, Browse and `liveRoutes` pages): the collection's entries as
stored now. Everywhere else: `null`, so fall back to `getCollection`.

- `collection` is the editor's collection id.
- `schema` is the collection's zod schema. With it, `data` is parsed the way the build parses it, and
  entries it rejects are left out. Without it, `data` is the raw frontmatter.

```ts
interface LiveEntry {
  id: string;
  collection: string;
  data: any;
  body: string;
  filePath: string;
}
```

See [Live list pages](../build/live-routes.md).

## `liveGlobal`

```ts
liveGlobal<T>(id: string, fallback: T): Promise<T>
```

On the editor's server: the global's JSON as stored now. Everywhere else, and when the stored file
is missing or isn't valid JSON: `fallback`, the file you imported.

- `id` is the global's key in `globals`.

See [Globals](../build/globals.md#globals-in-a-deployed-editor-liveglobal).
