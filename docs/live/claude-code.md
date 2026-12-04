---
title: Getting help from Claude Code
description: Prompts to paste into Claude Code for each going-live step, written so you never hand it an access key.
sidebar:
  order: 6
---

[Claude Code](https://claude.com/claude-code) can read the site's repo, check settings, edit files
and explain what a dashboard is asking for. It's useful for going live, but it doesn't need access to
your Cloudflare, GitHub or Resend accounts to help, and these prompts are written so it never gets
any: you click the buttons, and it tells you what to click and checks your work.

Open Claude Code in the site's folder (`cd my-site && claude`), then paste a prompt.

## Rules worth starting with

Paste this first, in any session that touches going live:

> While we work on this site: never ask me for an API key, token, password or secret, and never
> put one in a file. When a secret is needed, tell me where in which dashboard to paste it. Don't
> deploy, push, or run any command that changes an online service; tell me what you'd run and
> why, and let me decide. Explain each step in plain words before I do it.

## Check the site builds

> Install the dependencies and run `npm run build`. If it fails, tell me why in plain words and
> fix it. Then tell me which settings to enter when I make a Cloudflare Pages project from this
> repo by hand.

## Connect the forms

> This site is built from the PageStack starter. Read `src/lib/form-server.ts` and the README's
> Forms section, then walk me through connecting Resend and Turnstile by hand, one step at a time.
> Wait for me between steps. When I give you the Turnstile site key (it's public), put it in
> `turnstileSiteKey` in `src/data/site.json`, build, and show me the diff before committing.

## Compare DNS records before moving a domain

> Don't change anything anywhere. I'll paste the DNS records from the domain's current provider
> and the list Cloudflare found. Tell me every record Cloudflare is missing or has with a different
> value, as a checklist, starting with the ones email needs (MX, SPF, DKIM, DMARC), and which must
> be "DNS only".

## Old addresses

> The old site had these page addresses (I'll paste a list, or read the old sitemap at <url>).
> Check each one against the pages in `src/content/pages/`. Add a line to `public/_redirects` for
> every old address that no longer exists, pointing at the closest page, then build and show me the
> diff.

## When a form doesn't arrive

> A test form on the live site says it was sent, but nothing arrived. Read
> `src/lib/form-server.ts` and tell me, in order, what to check in the Cloudflare and Resend
> dashboards, and what each likely cause looks like. Don't ask me for any keys.

## Before a handover

> I'm handing this repo to its owner. Find everything that points at my accounts or organization
> (the `github` option in `astro.config.mjs`, `src/data/site.json`, the README, `.github/`
> workflows, `pages.dev` addresses) and list what to change after the transfer. Change only what I
> approve.
