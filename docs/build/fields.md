---
title: Fields
description: Every field type, what it stores, how it is edited, and every field option.
sidebar:
  order: 3
---

Fields describe what a block, a page, a collection item or a global holds. The same field types
work everywhere.

```ts
fields: {
  title: { type: 'text', label: 'Title', inline: true, required: true },
  style: { type: 'select', label: 'Style', group: 'style', options: [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ], default: 'light' },
}
```

The order you list fields in is the order of the form.

## Field types

| Type | Stores | Edited with |
|---|---|---|
| `text` | A string, one line. | A text box, or typing on the page with `inline`. With [`marks`](#bold-and-italic), bold and italic too. |
| `richtext` | HTML. | A rich text box: bold, italic, underline, strikethrough, links, headings, quotes, lists, and an HTML view. On the page with `inline`. |
| `textarea` | A string, several lines. | A text area, in the sidebar only. |
| `image` | `{ src, alt, width?, height? }`, or a URL string with [`asUrl`](#asurl-and-altfield). | The image picker: the library or an upload. Alt text is required. On the page with `inline`. |
| `link` | A URL string. | A text box that suggests the site's own pages. |
| `color` | A CSS colour: `#2563eb`, `rgb(…)`, `var(--brand)`. | A colour picker beside a text box. |
| `select` | One of its `options`' values. | A dropdown. |
| `multiselect` | An array of its `options`' values, in option order. | Checkboxes. Nothing ticked is `[]`. |
| `number` | A number. | A number box, with `min`, `max` and `step`. |
| `boolean` | `true` or `false`. | A checkbox. |
| `date` | `"2026-11-05T18:30:00"`, or `"2026-11-05"` with `time: false`. | A date and time picker, or a date picker. |
| `tags` | An array of strings. | A text box: tags separated by commas. |
| `code` | Raw HTML or SVG. | A monospaced text area. Only admins can save raw markup here; see [below](#code). |
| `svg` | An icon name from `icons`, or SVG markup. | A dropdown of the icons, or **Custom SVG…** to paste one. Pasted SVG is cleaned. |
| `list` | An array of objects, one per row. | Rows of the sub-fields in `fields`: add, remove, move up and down. |

Dates are stored as written, with no time zone: the local time the editor picked. Read them the
same way on the site.

## Field options

| Option | For | |
|---|---|---|
| `type` | all | Required. One of the types above. |
| `label` | all | Required. Shown in the form. |
| `default` | all | The value a new block (or item) starts with, and what the form shows while nothing is stored. |
| `help` | all | A line of help under the field. |
| `group` | blocks | Which part of the sidebar the field is in: `content` (default), `style` or `advanced`. |
| `inline` | `text`, `richtext`, `image` | Edit it by clicking it on the page. The component must [mark it](blocks.md#mark-what-each-component-renders). |
| `marks` | `text` | Allow bold and italic. [Below](#bold-and-italic). |
| `required` | all but `boolean` | Must have a value before saving. [Below](#required). |
| `showIf` | all | Show the field only when another field has a certain value. [Below](#fields-that-depend-on-others). |
| `options` | `select`, `multiselect` | `[{ value, label }]`. |
| `min`, `max`, `step` | `number` | Limits for the number box. |
| `time` | `date` | `false` stores a day with no time. |
| `icons` | `svg` | Names offered in the dropdown. Your component turns a name into an icon. |
| `fields` | `list` | The fields of one row. |
| `itemLabel` | `list` | The sub-field that names each row ("Item 3" otherwise). |
| `asUrl` | `image` | Store just the URL string instead of `{ src, alt }`. |
| `altField` | `image` with `asUrl` | The `text` field that holds the image's alt text. The picker fills it in. |

## Required

`required: true` stars the field, and Save won't go ahead without it: it says what's missing and
goes to it.

```ts
fields: {
  title: { type: 'text', label: 'Title', required: true },
  date:  { type: 'date', label: 'Date', time: false, required: true },
}
```

When it's checked depends on what holds the field:

- **Pages** are checked when they're on the site. A draft can be saved half finished. This covers
  block fields and [`pageFields`](page-settings.md).
- **Collections** are checked always, drafts included, because Astro checks every file against the
  collection's schema and one bad file stops the whole build. **Add** asks for required fields
  along with the title, unless a `default` answers them. Mark every field your Astro schema insists
  on (no `.optional()`, no `.default()`).
- **Globals** are checked always.

Other rules:

- A field hidden by `showIf` isn't asked for. Keep it optional in your Astro schema.
- Fields inside a `list` can be required in each row.
- A `boolean` can't be required: off is an answer.
- A required field showing its `default`, or a `select` showing its first option, counts as filled
  in. In collections and globals, that value is then written to the file.

## Fields that depend on others

`showIf` shows a field only when another field has a certain value:

```ts
repeats: { type: 'select', label: 'Repeats', options: [
  { value: '', label: 'Never' },
  { value: 'weekly', label: 'Weekly' },
] },
repeatsOn: { type: 'multiselect', label: 'Repeats on',
  options: [{ value: 'mon', label: 'Mon' }, { value: 'wed', label: 'Wed' }],
  showIf: { field: 'repeats', is: 'weekly' } },
until: { type: 'date', label: 'Until', time: false,
  showIf: { field: 'repeats', not: '' } },
```

- `field` names a field in the same form, or in the same row of a `list`.
- `is` and `not` take one value or a list (any may match). With neither, the field shows when the
  other field has any value.
- Missing, `''`, `false` and an empty list all count as no value. A `multiselect` matches when any
  ticked value does.
- While nothing is stored, the other field's `default` (or a `select`'s first option) is what's
  compared, since that's what the form shows.
- A field that depends on a hidden field is hidden too. A `showIf` naming a field that doesn't exist
  is ignored, so a typo can't hide a field for good.
- **Hiding a field doesn't clear it.** The stored value stays. Your component should check the same
  condition (`repeats && until`), not the dependent field alone.
- In a collection, allow for both `[]` and a missing key: `z.array(z.string()).default([])`.

## Bold and italic

A `text` field is plain text. Add `marks: true` and it works like a heading in a word processor:
select words and press **B** or **I** in the small bar that appears, or `⌘B` / `⌘I`. The sidebar
shows it as one line with the same two buttons. Pasting keeps bold and italic and drops every other
kind of formatting.

```ts
title: { type: 'text', label: 'Title', inline: true, marks: true, default: 'Bread worth getting up <em>early</em> for' },
```

```astro
<h2 {...fieldAttrs(edit, 'title', 'text')} set:html={s.title} />
```

- The value is HTML holding only `<strong>` and `<em>`. Saving cleans it to exactly that: `<b>` and
  `<i>` become `<strong>` and `<em>`, and line breaks, links, spans and attributes go. It's safe
  with `set:html`.
- Render it with `set:html`. With `{s.title}` the tags show up as text.
- Where the value is used as plain text (a `<title>`, an `alt`, an `aria-label`, a URL), strip the
  tags: `s.title.replace(/<[^>]*>/g, '')`. Leave `marks` off fields that only ever end up there.
- Turning it on for an existing field is safe: plain values stay as they are. Values holding other
  markup lose it the next time they're saved, so check for that first.
- Headings inside a Markdown body need nothing: they get the full toolbar already, and bold and
  italic are written back as `**bold**` and `*italic*`.

## Images

An `image` field stores `{ src, alt }`, plus `width` and `height` when known. `src` is a site URL
such as `/images/uploads/2026/11/loaf.jpg`. The picker insists on alt text. See
[Images and media](media.md).

### `asUrl` and `altField`

Collections often keep an image as a plain URL in the frontmatter, with the alt text in a field of
its own. `asUrl` stores just the URL, and `altField` names the field the picker fills in with the
alt text:

```ts
image:    { type: 'image', label: 'Picture', asUrl: true, altField: 'imageAlt' },
imageAlt: { type: 'text', label: 'Picture description' },
```

## Code

A `code` field holds raw markup that your component renders as is (an embed, say). Because raw
markup can do anything, only admins can save new raw markup into one. When an editor saves, a value
that was already there is kept as it was, and anything new is cleaned like rich text. See
[Security](../reference/security.md).

## Lists

A `list` is a repeatable group of fields, such as the links in a menu:

```ts
nav: {
  type: 'list', label: 'Main menu', itemLabel: 'label',
  fields: {
    label: { type: 'text', label: 'Label', required: true },
    href:  { type: 'link', label: 'Link' },
  },
},
```

It stores `[{ "label": "Menu", "href": "/menu/" }, …]`. Rows can be added, removed, and moved up and
down. `showIf` inside a row looks at fields in the same row.

Use a `list` for small repeated data inside one block or global. Use child blocks when the repeated
things are visual blocks people should select, move and style on the page.
