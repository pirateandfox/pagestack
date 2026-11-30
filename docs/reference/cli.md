---
title: Command line
description: pagestack-invite, which makes the first invite link.
sidebar:
  order: 5
---

## `pagestack-invite`

Makes an invite link without a running editor, for the first person to sign in. Later invites are
made on the **Users** screen.

```bash
EDITOR_SECRET=… npx pagestack-invite --name "Jane Doe" --email jane@example.com --origin https://edit.example.com
```

It prints the link on standard output, and who it's for on standard error.

| Flag | |
|---|---|
| `--name` | Required. The person's name, used in "Edited by" lines. |
| `--email` | Required. Their email address, kept in the users file. |
| `--origin` | Required. The editor's address, exactly as people will use it. |
| `--days` | How long the link works. Default: `3`. |
| `--secretEnv` | The environment variable that holds the secret. Default: `EDITOR_SECRET`. |
| `--help` | Shows usage. |

- The secret must be the deployed editor's `EDITOR_SECRET`, or the link won't be accepted.
- People invited this way are admins.
- Links made here aren't listed on the Users screen, so they can't be withdrawn there. Changing
  `EDITOR_SECRET` stops every unused link working.
