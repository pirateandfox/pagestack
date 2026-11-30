---
title: Blocks
description: The sections module, block schemas, the components that draw blocks, and presets.
sidebar:
  order: 2
---

## The sections module

The [`sections`](../reference/options.md#sections) option names one module. It tells the editor
everything it can build with:

| Export | | |
|---|---|---|
| `schemas` | required | Every block type: its fields and which blocks it holds. This page. |
| `presets` | required | The ready-made sections offered when adding a block. [Below](#presets). |
| `pageFields` | optional | Fields on the editor's Page tab. [Page settings](page-settings.md). |
| `templates` | optional | Starting points for Add page. [Page settings](page-settings.md#templates). |
| `collections` | optional | Markdown folders, such as posts. [Collections](collections.md). |
| `globals` | optional | Site-wide JSON files, such as menus. [Globals](globals.md). |
| `sampleContent` | optional | What replaces a starter's sample content. [Sample content](sample-content.md). |

The module is loaded on the editor's server and its data sent to the browser, so it should be plain
data plus your component imports. It's never part of the public site unless your own pages import it.

## Block schemas

`schemas` maps each block type to its schema:

```ts
// src/sections/index.ts
import type { BlockSchema, Preset } from '@pirateandfox/pagestack/runtime';

export const schemas = {
  hero: {
    label: 'Hero',
    description: 'A big headline with a picture and buttons.',
    category: 'Intro',
    keywords: ['banner', 'header'],
    fields: {
      title: { type: 'text', label: 'Title', inline: true, marks: true, default: 'A headline' },
      text:  { type: 'richtext', label: 'Text', inline: true },
      image: { type: 'image', label: 'Picture', inline: true },
      background: { type: 'select', label: 'Background', group: 'style', options: [
        { value: 'default', label: 'Default' },
        { value: 'dark', label: 'Dark' },
      ] },
    },
    blocks: ['button'],
  },
  button: {
    label: 'Button',
    fields: {
      label: { type: 'text', label: 'Label', inline: true, default: 'Find out more' },
      href:  { type: 'link', label: 'Link' },
    },
    hidden: true,
  },
} satisfies Record<string, BlockSchema>;
```

| Key | |
|---|---|
| `label` | Required. The block's name in the editor. |
| `description` | A line under the name in the add menu. |
| `fields` | Required. The block's fields, by name. See [Fields](fields.md). Can be `{}`. |
| `blocks` | The block types it can hold: a list, or `'*'` for any type that isn't `hidden`. Leave it out for a block that holds none. |
| `hidden` | `true` keeps it out of the add menu at the top level. Use it for blocks that only make sense inside a parent, such as a gallery's images. They can still be added inside a parent that lists them. |
| `category` | The group it's listed under in the add menu. Default: `Blocks`. |
| `keywords` | More words the add menu's search matches. |
| `transforms` | The types this block may be turned into from its ⋮ menu. Leave it out to allow any type its content fits. [Below](#turn-into). |

The schema drives the sidebar form, the checks on save, the add menu and the names in List View.

**List View names a block after its first inline `text` or `richtext` field that has a value**, so
put the field people recognise, usually the title, first. A block with none is named after the
text inside its children.

## Components

Each block type needs an Astro component that draws it. The editor never sees the components; your
renderer picks one per node. Keep them in a map beside the schema:

```ts
// src/sections/components.ts
import Hero from './Hero.astro';
import Button from './Button.astro';

export const components: Record<string, any> = { hero: Hero, button: Button };
```

Or put each one in its schema as `component: Hero`. The editor strips `component` before it sends
the schema to the browser, so either works. A separate map keeps the schema plain data, which suits
tests and tools.

Each component gets two props: `node` (the block's [node](pages.md#a-page-is-a-json-file)) and
`edit`, the edit context, which is `undefined` on the public site.

## Mark what each component renders

So that a click on the page finds the field behind it, spread two helpers onto your markup:

```astro
---
// src/sections/Hero.astro
import type { Node, EditCtx } from '@pirateandfox/pagestack/runtime';
import { nodeAttrs, fieldAttrs, child } from '@pirateandfox/pagestack/runtime';
import Button from './Button.astro';

interface Props { node: Node; edit?: EditCtx }
const { node, edit } = Astro.props;
const s = node.settings;
---
<section class="hero" {...nodeAttrs(edit, node)}>
  <h1 {...fieldAttrs(edit, 'title', 'text')} set:html={s.title} />
  <div {...fieldAttrs(edit, 'text', 'richtext')} set:html={s.text} />
  {s.image?.src && <img src={s.image.src} alt={s.image.alt} {...fieldAttrs(edit, 'image', 'image')} />}
  <div class="hero__buttons">
    {(node.blocks ?? []).map((b, i) => <Button node={b} edit={child(edit, i)} />)}
  </div>
</section>
```

- **`nodeAttrs(edit, node)`** goes on the block's outer element. It makes the block selectable and
  gives it its toolbar.
- **`fieldAttrs(edit, name, type)`** goes on the element that shows a field. With `inline: true` in
  the schema, clicking it edits it in place: text is typed, an image opens the picker. The `type`
  is the field's type: `text`, `richtext` or `image`.
- **`child(edit, i)`** is the edit context for the i-th child block. Pass it to each child's
  component.

All three return nothing when `edit` is `undefined`, so the public site carries no editor
attributes.

### Things worth knowing

- **Render text fields with `set:html`.** Every text-like field is cleaned as HTML when it's saved,
  so this is safe, and a `text` field with [`marks`](fields.md#bold-and-italic) holds `<strong>` and
  `<em>`.
- **Let empty fields be clicked.** `{s.eyebrow && <p …>}` leaves nothing to click once the eyebrow
  is empty, so there's no way back to it on the page (the sidebar still has it). Render the element
  in the editor anyway: `{(s.eyebrow || edit) && <p …>}`.
- **Fields that only matter in the sidebar** (a colour, a layout choice, a link) need no marking.
- **Lists inside a block.** For a `list` field, mark each row's fields with a path:
  `fieldAttrs(edit, 'items.2.label', 'text')`.
- **Clicks are intercepted in the preview** so that links don't navigate while someone edits. Things
  that need their own click, such as an accordion's `<summary>` or a tab, go in
  [`interactiveSelector`](../reference/options.md#interactiveselector) (default: `summary`).
- **Scripts.** The preview runs your site's own scripts, so tabs and accordions work. Scripts from
  other origins (analytics, captchas, chat widgets) are blocked there unless you set
  [`previewScripts: 'all'`](../reference/options.md#previewscripts).

## Presets

Presets are the sections people add. Each one creates a node, already filled in, so a new section
arrives looking finished rather than blank:

```ts
import { newId } from '@pirateandfox/pagestack/runtime';

export const presets: Preset[] = [
  {
    label: 'Hero',
    description: 'Big headline, a few words, two buttons.',
    create: () => ({
      id: newId(),
      type: 'hero',
      settings: { title: 'Bread worth getting up for', text: '<p>Baked every morning.</p>' },
      blocks: [
        { id: newId(), type: 'button', settings: { label: 'See the menu', href: '/menu/' } },
      ],
    }),
  },
];
```

Several presets can make the same type with different settings: a "Hero" and a "Page banner" that
are both `hero` blocks, for example. A preset is listed in the add menu under its type's
`category`, or `Sections`.

What the add menu offers:

- **At the top level of a page:** your presets, plus every block type that takes any block
  (`blocks: '*'`) under **Layout**, and the site's saved patterns. A site with no presets gets every
  type that isn't `hidden`.
- **Inside a block:** the types that block accepts, plus the presets that fit there.

## Turn into

A block's ⋮ menu has a **Turn into …** item for each type it can become. It changes the block's type
and carries its content across. By default a
block can become any type that fits where it is and has somewhere to put its content: a text field
for its text, an image field for its image, and room for its child blocks. List `transforms` to
allow only certain types.
