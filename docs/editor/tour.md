---
title: A tour of the editor
description: The screens of the editor and what each part of the page editor does. For the people who edit the site.
sidebar:
  order: 1
---

This part of the docs is for the people who edit a site. If you've used the WordPress block editor,
most of it will feel familiar.

## Getting in

The editor is at `/edit` on the site's own address (such as `www.example.com/edit`). If you can
write to the site's repository on GitHub, press **Sign in with GitHub**. Otherwise press **Sign in
with a passkey**: your device asks for your fingerprint, face or PIN, and you're in. There's no
password. To get your first passkey, you need an invite link from someone who runs the site. See
[People and passkeys](people.md).

## The screens

The bar at the top of every screen has the content on the left:

| Screen | |
|---|---|
| **Pages** | Every page on the site. Search, see which are drafts, add a page, duplicate one, delete one. |
| **Collections** (such as Posts or Events) | One screen each, listing the items. See [Posts, globals and media](collections-and-globals.md). |
| **Media** | Every image. Upload, search, see where one is used, delete. |

And on the right, from left to right:

| | |
|---|---|
| **Publish changes** | On sites with a staging step, when saved changes aren't live yet. See [Saving and publishing](saving-and-publishing.md). |
| **Browse site ↗** | The site as visitors see it. Click around, then **Edit this page**. |
| **The bell** | What's new: form messages, a new version of PageStack. For admins, **Open the inbox** at the bottom lists every message sent through the site's forms. See [Inbox, settings and updates](inbox-and-settings.md). |
| **The gear** | **Site settings**: the site-wide things, such as menus, the footer and contact details (with only one, it has its own name, such as **Site details**). For admins, also **Users** (who can sign in with a passkey, and invites) and **Editor settings** (form email, spam protection, the editing address, GitHub and updates). |
| **Your initial** | Who you're signed in as, and **Sign out**. |

## Editing a page

Open a page and you see it as visitors will, in the middle of the screen.

### The top bar

From left to right:

- **All pages** (back to the list).
- **+** (Add block) opens the block library. So does `/`.
- **List View** shows every block on the page as a tree.
- **Undo** and **Redo**.
- The page's name and address, with a **Draft** label while it's a draft.
- **Desktop**, **Tablet** and **Mobile** show the page at those widths. The page is scaled to fit,
  so you always see the whole width.
- **Discard** throws away unsaved changes. It only appears when there are some.
- **Preview** opens your unsaved page in a new tab, as visitors would see it.
- **View on site** opens the saved page in Browse.
- The **Ready to publish** switch (called **Published** on sites without a staging step). Off means
  a draft. See [Saving and publishing](saving-and-publishing.md).
- **Publish changes**, when the site has a staging step.
- **Save**.
- **Settings** shows or hides the sidebar.

### The page

- **Click text and type.** Headings, paragraphs and buttons are edited right where they are.
  Enter (in a heading or other one-line text) or clicking away keeps the change. Escape cancels it.
- **Select words** in rich text and a small bar offers bold, italic, links and more. In a heading
  that allows it, the bar has bold and italic.
- **Click an image** to choose another, from the library or by uploading one. Every image needs a
  short description (alt text) for people who can't see it.
- **Click anywhere else in a block** to select it. A toolbar appears on it, and the sidebar shows
  its settings.
- Links don't navigate while you're editing. Accordions and tabs still open.

### The block toolbar

- **Select parent block** (for a block inside another).
- The block's **drag handle**, to move it.
- **Move up** and **Move down**.
- **+** to add a block inside it, for blocks that hold others.
- **⋮** for everything else: see [Blocks and patterns](blocks-and-patterns.md).

### The sidebar

The sidebar has two tabs:

- **Block**: the selected block's settings, in up to three groups: **Content**, **Style** and
  **Advanced**. Fields marked with a star are required.
- **Page**: the page's status and address, its title, the description search engines show, its
  social image, and any layout settings your site has. See
  [Page settings](../build/page-settings.md) for what these are.

### List View

List View shows the page as a tree: sections, and the blocks inside them. Click a row to select that
block. Drag rows to reorder them or move a block into another. It's the easiest way to move things
on a long page.

## Unsaved changes

Changes are kept in your browser until you save, so closing the tab by mistake loses nothing. Come
back to the page and they're still there. If someone else saved the page in the meantime, your
older unsaved changes are put aside and you're told.

## Browse site

**Browse site** shows the site as visitors see it, with a slim bar on top. Click around as usual.
**Edit this page** opens the editor on whatever's showing.

Pages and posts show their latest saved version. A few other pages show the copy from when the
editor was last updated; the bar says so when something may have changed since.
