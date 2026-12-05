---
title: People and passkeys
description: Signing in with GitHub or a passkey, inviting people, roles, and removing someone.
sidebar:
  order: 5
---

## Two ways to sign in

- **Sign in with GitHub**, if you can write to the site's repository on GitHub. You're an admin.
  Whoever looks after the repository adds or removes you there (the repository's **Settings →
  Collaborators**), not in the editor.
- **Sign in with a passkey**, from an invite link. You don't need GitHub for this.

If you sign in with GitHub, you can add a passkey too, to skip GitHub next time on this device:
**Editor settings → GitHub → Add a passkey on this device**.

## Passkeys

You sign in to the editor with a passkey instead of a password. A passkey lives on your device, or
in your password manager or iCloud Keychain, and you unlock it the way you unlock the device:
Touch ID, Face ID, Windows Hello, a PIN, or a security key.

- Nothing to remember, and nothing that can be phished or leaked: a passkey only works on the site
  it was made for.
- A passkey saved in iCloud Keychain, Google Password Manager or a password manager works on your
  other devices too.
- You can have more than one, such as one on your laptop and one on your phone. Ask an admin for
  another invite and set it up on the new device.

A sign-in lasts 12 hours.

## Joining

An admin sends you an invite link. Open it on the device you'll edit from and press the button to
create your passkey. That's it: you're signed in, and from then on you sign in with **Sign in with a
passkey**.

Invite links work once, and expire after three days.

## Roles

| Role | Can |
|---|---|
| **Editor** | Edit and save pages, posts, site settings and media. |
| **Admin** | Everything an editor can, and also: publish changes, invite and remove people, change roles, read the Inbox, change Settings, install updates, hide or delete sample content, and put raw code (such as an embed) into code fields. |

Everyone who signs in with GitHub is an admin.

## The Users screen (admins)

**Users** is in Settings (the gear at the top right). On a site connected to GitHub it starts with
**Sign in with GitHub**: everyone with write access to the repository, read from GitHub each time
you open the screen, with you marked. They're added and removed on GitHub, through the link to the
repository's collaborators, not here.

Below that, **Sign in with a passkey** lists everyone invited by link, their passkeys, and invites
nobody has used yet.

- **Invite someone**: their name, email and role, then **Create invite link**. You get a link to
  send them yourself; the editor doesn't send email.
- **Withdraw** an unused invite: the link stops working at once.
- **Change a role** between Editor and Admin.
- **Remove a passkey**, such as one on a lost phone. Anyone signed in with it is signed out.
- **Remove a person**. They're signed out within seconds, everywhere.

The list is kept in the editor's own storage, not in the site's files, so names and emails never
end up in the repository.

A passkey works on one address. If the editor moves to a new address (**Editor settings → Editing
address**), people who sign in with a passkey need a new invite.

## Sites that use another sign-in

Some sites put the editor behind their own sign-in, such as Cloudflare Access with a code sent by
email. Then you sign in that way instead, and people are managed there rather than on the Users
screen.
