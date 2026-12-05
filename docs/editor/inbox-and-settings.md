---
title: Inbox, settings and updates
description: Form messages in the Inbox, Editor settings, the bell, and installing a new version of PageStack. For admins.
sidebar:
  order: 6
---

These screens are for admins. (Anyone who signs in with GitHub is an admin.)

## The Inbox

Everything sent through the site's forms is in the **Inbox** (the bell → **Open the inbox**), newest first, whether or not it was
emailed. Each message shows the form's name, the page it came from, when, what was filled in, and
what happened to its email.

- A message counts as read once it has been on screen for a moment.
- **Reply** opens your email app, addressed to the person who sent it.
- **Email again** sends it with the current email settings, for example after you've fixed them.
- **Delete** removes it for good.
- **Older messages** loads the next 25.

## Editor settings

**Editor settings**, in the gear menu at the top right (not to be confused with **Site settings**, the site's own menus and details),
is for the editor and the site's forms. Keys you save here are kept in the site's own storage and
never shown again: to change one, paste a new one.

| Section | |
|---|---|
| **Email for form submissions** | **Inbox only**, **Cloudflare email** or **Resend**; where to send submissions, and the address they come from. **Send a test email** checks it. See [Forms, email and spam](../live/forms.md#email). |
| **Spam protection** | The Turnstile secret key. See [Spam protection](../live/forms.md#spam-protection). |
| **Editing address** | The one address the editor works on. Change it after the site moves to its own domain. See [Move the domain](../live/domain.md#6-move-the-editor-to-the-domain). |
| **GitHub** | A link to the site's app on GitHub; **Add a passkey on this device**, for people who signed in with GitHub; **Disconnect**. |
| **Updates** | The version the site runs, what's new, the **Update** button, **Check now**, and whether to check for new versions. |

## The bell

The bell in the top bar collects what's new: new form messages, a new version of PageStack and what
it changes, and a page about upgrades for the site's business. Close an item with **×**; that's
remembered in this browser only. **Open the inbox**, at the bottom, is always there for admins, so a
message you've cleared from the bell is still a click away.

## Updates

A few times a day at most, the editor asks the npm registry for the newest version of PageStack.
That request carries nothing about the site or the people who edit it. Turn it off in **Settings →
Updates**.

When there's a newer version, the bell says so, and **Editor settings → Updates** shows what's new in each
version since the one the site runs.

- **Update** starts a workflow in the site's repository on GitHub. It installs the new version,
  builds and tests the site, and commits only if all of that passes. The commit then rebuilds the
  site like any other. **Editor settings → Updates** shows how the last update went, with a link to it on
  GitHub.
- **Some updates can't be installed with one click**: those that say they change how sites are
  built, and any update from one 0.x version to the next (0.1 to 0.2) or to a new major version
  (1.x to 2.x). They come with notes on what to change in the site's code. Whoever looks after the
  site's code does those.

A site without the workflow (`.github/workflows/pagestack-update.yml`, which the starter has) is told
the command to run instead.

## Upgrades

**Upgrades** (from the bell) describes Stack, a CRM and marketing product for small businesses, for
sites that need more than a website. The page is built into the editor: nothing is loaded from
elsewhere to show it.
