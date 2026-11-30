---
title: Saving and publishing
description: What Save does, drafts, publishing changes, revisions, and moving or deleting a page.
sidebar:
  order: 3
---

## Save

**Save** (or `⌘S`) stores the page. On a live site, each save is recorded in the site's history
with your name on it, so every change can be seen and undone later.

- **Nothing is saved until you press Save.** Your changes are kept in this browser until then.
- If something required is missing, Save says what and takes you to it.
- If someone else saved the same page while you had it open, Save stops and asks you to reload, so
  neither of you overwrites the other. Copy anything you need first.

After saving, what happens depends on how the site is set up.

### Sites without a staging step

Your save goes to the live site. The site is rebuilt, which usually takes a minute or two, and then
the change is public.

### Sites with a staging step

Your save is kept, but not live yet: "Saved. Use Publish changes to put it on the site." This lets
several people make a batch of changes and put them live together.

## Publish changes

**Publish changes**, at the top of the screen, appears when there are saved changes the live site
doesn't have yet. It opens a list of them: what changed, who saved it and when. There may be a link
to see them on a staging copy of the site first.

Press **Publish changes** in that list and they all go live together: "Published. 3 changes are on
the way to the site; it updates in a few minutes."

- **Only admins can publish.** Editors can see what's waiting, and their saves go live when an admin
  publishes.
- If a developer changed the live site directly and their change clashes with yours, publishing
  stops and says so. A developer has to sort it out.

## Drafts

The **Ready to publish** switch (**Published** on sites without a staging step) says whether a page
is on the site at all.

- **Off**: a draft. It's kept, and you can edit and save it, but it isn't on the public site.
  Required fields aren't checked yet, so you can save it half finished.
- **On**: on the site, after the next build or the next Publish changes.

Flipping the switch saves straight away. New pages start as drafts. The home page is always on.

## Revisions

Every save of a page is kept. **Revisions**, on the Page tab or in the page's ⋮ menu, lists them
with who saved each one and when. **Restore** loads an old version as unsaved changes: look it over,
then Save to keep it.

## Changing a page's address

**Change** beside the URL on the Page tab moves the page to a new address. If the site keeps a
redirects file, the old address forwards to the new one, so links elsewhere keep working.

## Deleting a page

**Delete page** on the Page tab removes it. The site's history keeps it, so a developer can bring it
back. The home page can't be deleted.

## Adding a page

On the **Pages** screen, **Add page** asks for a title and an address, and what to start from: a
blank page, one of the site's templates, or a copy of a page that already exists. New pages start
as drafts.
