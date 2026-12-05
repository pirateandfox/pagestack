---
title: A Node host
description: Run the editor as a Node server on Fly, Railway, a VPS or any other Node host.
sidebar:
  order: 4
---

With no adapter of its own, the editor's build uses `@astrojs/node` in standalone mode, which
PageStack brings with it. The result is a normal Node server.

## Build and run

```bash
EDITOR=1 astro build
node dist/server/entry.mjs
```

Set these in the host's environment:

| | |
|---|---|
| `EDITOR_SECRET` | 32 or more random characters: `openssl rand -base64 32`. |
| `EDITOR_ORIGIN` | The editor's public address, such as `https://edit.example.com`. |
| `GITHUB_TOKEN` | The fine-grained token. See [GitHub storage](github.md#the-token). |
| `EDITOR_DATA_KEY` | For a public repo: 32 or more random characters. Encrypts names and emails in the users file. See [Sign-in](sign-in.md#names-and-emails-in-a-public-repo). |
| `HOST`, `PORT` | Where the server listens, as `@astrojs/node` reads them. Usually `HOST=0.0.0.0` and whatever port the host gives you. |

Run it behind HTTPS. Passkeys need it, and the session cookie is marked `Secure` when the origin is
`https`. Needs Node 22.23.4 or later.

If your host runs behind a proxy, set
[`clientIpHeader`](../reference/options.md#clientipheader) to the header that carries the visitor's
address (often `x-forwarded-for`), so the sign-in rate limit counts people rather than the proxy.

## What it serves

The server answers the editor's routes and serves the site pages it was built with, so Browse works.
The public site is still deployed separately, as static files, from the same repo.

Unlike on Workers, those built site pages are served as plain files, without a sign-in. They can
show saved work that isn't published yet. If that matters, put the editor behind an access proxy, or
use [`auth: 'none-behind-proxy'`](sign-in.md#a-login-proxy).

Every editor response is `noindex` and `no-store`.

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
CMD ["node", "dist/server/entry.mjs"]
```
