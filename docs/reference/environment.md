---
title: Environment variables
description: Every environment variable PageStack reads, at build time and on the editor's server.
sidebar:
  order: 4
---

Secrets go in the editor's environment, never in the repo.

## At build time

| Variable | |
|---|---|
| `EDITOR` | `dev` turns the editor on in `astro dev`. `1` turns it on in any command, including `astro build`. Anything else (it's often your shell's text editor) leaves it off. See [`enabled`](options.md#enabled). |

## On the editor's server

| Variable | Needed | |
|---|---|---|
| `EDITOR_SECRET` | with `auth: 'passkey'` | Signs sessions, sign-in challenges and invite links. At least 16 characters; use 32 or more random ones. Changing it signs everyone out. The name can be changed with [`secretEnv`](options.md#secretenv). |
| `EDITOR_ORIGIN` | in production | The editor's public address, such as `https://edit.example.com`. Passkeys are bound to it, invite links are made with it, and cross-site requests are checked against it. Without it the editor trusts the `Host` header, and warns. |
| `GITHUB_TOKEN` | with GitHub storage | A fine-grained token for the repo. See [The token](../deploy/github.md#the-token). |
| `EDITOR_GITHUB_TOKEN` | | Used instead of `GITHUB_TOKEN` when that isn't set, if the name is taken by something else. |
| `EDITOR_GITHUB_API` | | The GitHub API address, for GitHub Enterprise. Default: `https://api.github.com`. |
| `EDITOR_PROXY_SECRET` | | With `auth: 'none-behind-proxy'`: requests must carry the same value in an `x-editor-proxy-secret` header. See [A login proxy](../deploy/sign-in.md#a-login-proxy). |

Until `EDITOR_SECRET` (with passkeys) and `GITHUB_TOKEN` (with GitHub storage) are set, every
editor page says which one is missing.
