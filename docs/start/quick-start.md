---
title: Quick start
description: Run the PageStack starter site and its editor on your own machine.
sidebar:
  order: 1
---

The quickest way to see PageStack is the starter: a small Astro site with more than thirty blocks,
three themes, a journal, events and forms, all set up for the editor.

You need Node 22.23.4 or later.

## Run it

```bash
git clone https://github.com/pirateandfox/pagestack-starter my-site
cd my-site
npm install
npm run dev:editor
```

Open `http://localhost:4321/edit`. You get the list of pages. Open one and:

- click a heading on the page and type;
- press **+** in the top bar, or `/`, to add a block;
- drag a block by its handle in **List View** to move it;
- press **Save**.

In development there is no sign-in, and Save writes straight to the files in `src/content`. Run
`git diff` to see exactly what the editor wrote. That's all a save ever is: a change to a file.

## Two ways to run it

| Command | What you get |
|---|---|
| `npm run dev` | The site alone. No editor, and nothing can write to your content. |
| `npm run dev:editor` | The site plus the editor at `/edit`. Saves write to your working tree. |

`dev:editor` is `EDITOR=dev astro dev`. The editor only loads when `EDITOR` is set. `npm run build`
is `EDITOR=1 astro build`, the site as it's deployed: the static pages, which have no editor code in
them, plus the editor at `/edit`.

## Next

- To put the site and its editor online, for free, see [Go live](../live/overview.md).
- To add PageStack to a site you already have, see [Add PageStack to an Astro site](install.md).
- To understand what you just used, read [How it works](how-it-works.md).

## The example in the PageStack repo

The PageStack repo has a smaller demo too, an invented bakery called Crumb & Co. It's the
quickest way to try a change to PageStack itself:

```bash
git clone https://github.com/pirateandfox/pagestack.git
cd pagestack/examples/bakery
npm install
npm run dev:editor
```
