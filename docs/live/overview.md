---
title: Go live for free
description: Put a site built from the PageStack starter online on its own domain, with working forms, using free GitHub, Cloudflare and Resend accounts.
sidebar:
  order: 1
---

A site built from the [PageStack starter](https://github.com/pirateandfox/pagestack-starter) can run
on its own domain, with forms that email you, for nothing: every service below has a free plan
that a small business site stays well inside.

These pages are written to be followed by hand, in each service's own dashboard, without access
keys pasted into scripts. Each page ends with a prompt you can paste into
[Claude Code](claude-code.md) if you'd like help with the parts that touch the site's files.

## What you need

| Account | What it does | Free plan |
|---|---|---|
| **GitHub** | Holds the site: every page, image and setting, with its full history. | Free, for public and private repos. |
| **Cloudflare** | Builds the site on every change and serves it worldwide. Runs the form, checks for spam (Turnstile), and manages the domain's DNS. | Free: unlimited visitors, 500 builds a month, 100,000 form sends a day. |
| **Resend** | Delivers form messages to your inbox, from your own domain. | Free: 3,000 emails a month, 100 a day. |
| **The domain** | Stays where it's registered now (GoDaddy, Namecheap, Squarespace…). Only its nameservers change. | You already pay for it. |

Each account should belong to the site's owner. Whoever builds the site can be invited into the
Cloudflare account and the GitHub repo, and removed when the work is done; see
[Handing a site over](handover.md).

## The steps, in order

1. **[Connect the repo to Cloudflare Pages](cloudflare-pages.md).** Every push to the main branch
   rebuilds the site. You get a free preview address, `your-site.pages.dev`, straight away.
2. **[Connect the forms](forms.md)**: Resend for delivery, Turnstile against spam. Until this is
   done, forms on the live site say they aren't connected yet.
3. **[Move the domain](domain.md)** to Cloudflare and point it at the site. This is the only step
   visitors notice, and the only one that can break something (the domain's email), so it comes
   last and has a checklist.
4. **[Hand it over](handover.md)**, if you built it for someone else.

Plan on an hour for the first site, most of it waiting for DNS. Later sites take fifteen minutes.

## What can go wrong, and what can't

- Nothing in steps 1 and 2 touches the current site. It keeps running until the domain moves.
- Moving the domain moves its **DNS**, which includes the records that deliver the domain's
  **email**. Cloudflare copies them across, but not always all of them. [Check them](domain.md#2-check-the-email-records-first)
  before changing anything at the registrar. This is the step to do slowly.
- If something is wrong after the switch, changing the nameservers back at the registrar undoes it.
