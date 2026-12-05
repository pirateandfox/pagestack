---
title: Images and media
description: The image library, uploads, what is accepted, and where files go.
sidebar:
  order: 9
---

## The library

The image picker and the **Media** screen (`/edit/media`) show every image under
[`imagesDir`](../reference/options.md#imagesdir) (`public/images` by default), subfolders included.
Uploads come first. Search matches the file's path.

An image's URL is its path with [`publicDir`](../reference/options.md#publicdir) taken off:
`public/images/loaf.jpg` is `/images/loaf.jpg`.

## Uploads

Uploads go into [`uploadsDir`](../reference/options.md#uploadsdir) (`public/images/uploads`),
named by the day and the original name: `2026-11-30-sourdough-loaf.jpg`. A name that's taken gets
`-2`, `-3` and so on.

| | |
|---|---|
| Types | JPEG, PNG, WebP, GIF, AVIF and SVG. |
| Size | Up to 10 MB. |
| Checks | The file's bytes decide its type, not its name or what the browser claims. SVGs are cleaned down to a list of safe SVG elements and attributes, so no scripts or event handlers survive. |

Where an upload goes depends on [storage](../deploy/github.md):

- **Local** (development): written straight into `uploadsDir`. Commit it with the rest.
- **GitHub**: kept on a branch called `pagestack-uploads` until the next save, of anything, which
  commits every waiting upload along with what's being saved. So a burst of uploads and a save
  make one commit, not one each. Uploads that aren't in the site's last build yet are served by
  the editor itself, to signed-in editors only.

## Deleting

The Media screen shows where an image is used: which pages, globals and saved patterns mention its
URL. Deleting an image that's in use asks first and lists them.

## Image fields

An `image` field stores `{ src, alt, width?, height? }`. The picker won't use an image until it has
alt text. For collections that keep the URL and alt text in separate frontmatter
fields, use [`asUrl` and `altField`](fields.md#asurl-and-altfield).

PageStack doesn't resize or optimise images. Use Astro's `<Image>` component or your host's image
service on the site if you want that.
