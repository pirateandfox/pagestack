---
title: Runtime API
description: The helpers and types in @pirateandfox/pagestack/runtime.
sidebar:
  order: 2
---

```ts
import { nodeAttrs, fieldAttrs, child, rootEdit, itemField, staticPages } from '@pirateandfox/pagestack/runtime';
import type { BlockSchema, Field, Node, PageDoc, Preset, EditCtx } from '@pirateandfox/pagestack/runtime';
```

The runtime has no dependencies and touches neither the DOM nor Node, so it's safe to import from
any component, on the public site too.

## Marking components

### `nodeAttrs`

```ts
nodeAttrs(edit: EditCtx | undefined, node: Node): Record<string, string>
```

Attributes for a block's outer element, so the editor can select it. Empty when `edit` is
`undefined`. See [Blocks](../build/blocks.md#mark-what-each-component-renders).

### `fieldAttrs`

```ts
fieldAttrs(edit: EditCtx | undefined, name: string, type: FieldType): Record<string, string>
```

Attributes for the element that shows a field. `name` can be a path into a list:
`'items.2.label'`. Empty when `edit` is `undefined`.

### `child`

```ts
child(edit: EditCtx | undefined, i: number): EditCtx | undefined
```

The edit context for the i-th child block.

### `rootEdit`

```ts
rootEdit(editing: boolean, i: number): EditCtx | undefined
```

The edit context for the i-th section of a page. Used by the renderer.

### `itemField`

```ts
itemField(editing: boolean | undefined, name: string, type?: 'text' | 'image'): Record<string, string>
```

Attributes for a collection item's own field in a [preview layout](../build/item-previews.md).

## Pages and nodes

### `staticPages`

```ts
staticPages(modules: Record<string, unknown>, options?: { param?: string; base?: string })
```

`getStaticPaths` for one catch-all page route. Pass it `import.meta.glob(…, { eager: true })`.
Drafts are left out, and `index` becomes the home page. `param` is the route's parameter name
(default `'page'`). `base` is the part of each file path that ends the prefix (default `'pages/'`).
See [Pages](../build/pages.md#render-every-page-from-one-route).

### `newId`

```ts
newId(): string
```

A new node id: seven hex characters. Use it in presets and templates.

### `withDefaults`

```ts
withDefaults(node: Node, schema?: BlockSchema): Node
```

A copy of the node with each missing setting filled from its field's `default`.

### `cloneWithNewIds`

```ts
cloneWithNewIds(node: Node): Node
```

A deep copy of a node, and all its children, with fresh ids.

## Types

| Type | |
|---|---|
| `PageDoc` | A page: `title`, `status?`, `description?`, `ogImage?`, `layout?`, `sample?`, `sections`. See [Pages](../build/pages.md). |
| `Node` | A block: `id`, `type`, `settings`, `blocks?`, `attrs?`, `synced?`. |
| `BlockSchema` | A block type: `label`, `description?`, `fields`, `blocks?`, `hidden?`, `category?`, `keywords?`, `transforms?`. See [Blocks](../build/blocks.md#block-schemas). |
| `Field` | A field. See [Fields](../build/fields.md#field-options). |
| `FieldType` | `'text' \| 'richtext' \| 'image' \| 'link' \| 'color' \| 'select' \| 'multiselect' \| 'number' \| 'boolean' \| 'textarea' \| 'code' \| 'svg' \| 'date' \| 'tags' \| 'list'` |
| `ShowIf`, `ShowIfValue` | A field's `showIf` condition. See [Fields](../build/fields.md#fields-that-depend-on-others). |
| `ImageValue` | `{ src, alt, width?, height? }` |
| `Preset` | `{ label, description?, create: () => Node }` |
| `PageTemplate` | `{ label, description?, create: ({ title }) => Partial<PageDoc> }` |
| `CollectionDoc`, `CollectionList` | A collection. See [Collections](../build/collections.md). |
| `GlobalDoc` | A global. See [Globals](../build/globals.md). |
| `SampleContent` | See [Sample content](../build/sample-content.md). |
| `EditCtx` | `{ path: string }`, the edit context passed to components. |
| `ItemPreviewProps` | The props of a preview layout. See [Editing an item on its page](../build/item-previews.md#the-layout). |
| `SchemaRegistry` | `Record<string, BlockSchema>`: the schemas as the browser gets them. |
