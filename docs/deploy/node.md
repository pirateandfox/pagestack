---
title: A Node host
description: Run the site and its editor as a Node server on Fly, Railway, a VPS or any other Node host.
sidebar:
  order: 4
---

With no adapter of its own, the site's `EDITOR=1` build uses `@astrojs/node` in standalone mode,
which PageStack brings with it. The result is a normal Node server that serves the built site and
runs the editor at `/edit`.

## Build and run

```bash
EDITOR=1 astro build
node dist/server/entry.mjs
```

Run it behind HTTPS. Passkeys need it, and the session cookie is marked `Secure` when the origin is
`https`. Needs Node 22.23.4 or later.

## The editor's storage: a file

On Node, the editor keeps its settings, signing key, GitHub app, passkey sign-ins and form
submissions in one JSON file, `.pagestack/site.json`, in the server's working directory (written
with mode `0600`). Never the site's content: that's in the repo.

- **Keep it on a disk that lasts.** If the file is lost, so is everyone's passkey sign-in and every
  form submission. On a container host, mount a volume at the working directory's `.pagestack`
  folder.
- **Run one instance.** The file is for one server; several instances would each have their own.
- **Keep it out of git.** Add `.pagestack/` to `.gitignore` (it's also where `astro dev` keeps the
  local copy).

## Environment

| | |
|---|---|
| `GITHUB_TOKEN` | A fine-grained token, unless you connect the site's GitHub app from `/edit`. See [The token](github.md#the-token). |
| `EDITOR_SECRET` | 32 or more random characters: `openssl rand -base64 32`. Optional when the storage file is writable (a key is made and kept there), but `pagestack-invite` needs it to make the first invite. |
| `EDITOR_ORIGIN` | The public address, such as `https://www.example.com`, when a proxy in front rewrites the `Host` header. |
| `HOST`, `PORT` | Where the server listens, as `@astrojs/node` reads them. Usually `HOST=0.0.0.0` and whatever port the host gives you. |

The form settings (`RESEND_API_KEY`, `FORM_TO`, `FORM_FROM`, `TURNSTILE_SECRET`, webhooks) work here
too, or set them in **Editor settings**. See [Environment variables](../reference/environment.md).

If your host runs behind a proxy, set
[`clientIpHeader`](../reference/options.md#clientipheader) to the header that carries the visitor's
address (often `x-forwarded-for`), so the sign-in rate limit counts people rather than the proxy.

## Signing in

Two ways to get the first person in:

- **Connect GitHub.** Leave `GITHUB_TOKEN` unset and open `/edit`: the same setup page as on
  Cloudflare makes the site's GitHub app. See [Connecting GitHub](github.md#connecting-github).
- **A token and an invite.** Set `GITHUB_TOKEN` and `EDITOR_SECRET`, then make an invite with
  [`pagestack-invite`](../reference/cli.md) using the same secret.

## What it serves

The server answers the editor's routes and the form endpoint, and serves the built site's pages as
files. Those are the same pages a plain `astro build` makes, from the branch the server was built
from. Every editor response is `noindex` and `no-store`.

Unlike Cloudflare, a Node server doesn't rebuild itself when the repo changes. Rebuild and restart it
when the live branch changes, from your host's Git integration or a workflow. See
[Automation](automation.md).

## Docker

Any Node image works:

```dockerfile
FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN EDITOR=1 npx astro build
ENV HOST=0.0.0.0 PORT=8080
EXPOSE 8080
VOLUME /app/.pagestack
CMD ["node", "dist/server/entry.mjs"]
```

`github.repo` is read from the git remote at build time. A Docker build often has no `.git` folder,
so set `github.repo` in the options for it.
