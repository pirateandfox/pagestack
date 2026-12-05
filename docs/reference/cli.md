---
title: Command line
description: pagestack-invite, which makes the first invite link.
sidebar:
  order: 5
---

## `pagestack-invite`

Makes an invite link without a running editor, for the first person to sign in on a site that
doesn't use the GitHub app: one that saves with a `GITHUB_TOKEN`, or uses `storage: 'local'` on a
server. Later invites are made on the **Users** screen.

A site connected to GitHub from `/edit/setup` doesn't need it: sign in with GitHub, then invite
people from **Users**.

```bash
EDITOR_SECRET=… npx pagestack-invite --name "Jane Doe" --email jane@example.com --origin https://www.example.com
```

It signs the link with `EDITOR_SECRET`, so it only works for a site that sets one. A site that
leaves it unset keeps a key of its own in its storage, which the command can't see.

It prints the link on standard output, and who it's for on standard error.

| Flag | |
|---|---|
| `--name` | Required. The person's name, shown in the editor. |
| `--email` | Required. Their email address, kept in the editor's people list. |
| `--origin` | Required. The editing address, exactly as people will use it. |
| `--days` | How long the link works. Default: `3`. |
| `--secretEnv` | The environment variable that holds the secret. Default: `EDITOR_SECRET`. |
| `--help` | Shows usage. |

- The secret must be the deployed editor's `EDITOR_SECRET`, or the link won't be accepted.
- People invited this way are admins.
- Links made here aren't listed on the Users screen, so they can't be withdrawn there. Changing
  `EDITOR_SECRET` stops every unused link working.
