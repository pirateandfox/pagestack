---
title: Go live for free
description: Put a site built from the PageStack starter online, on its own domain, with working forms, using free GitHub and Cloudflare accounts.
sidebar:
  order: 1
---

A site built from the [PageStack starter](https://github.com/pirateandfox/pagestack-starter) can run
on its own domain, with an editor and forms, for nothing. It uses only Cloudflare and GitHub
features with generous free plans, in the site owner's own accounts. No service run by PageStack's
authors is involved, and nothing is sent to them unless you opt in.

These pages are written to be followed by hand, in each service's own dashboard, without access
keys pasted anywhere. Most end with a prompt you can paste into [Claude Code](claude-code.md) if
you'd like help.

## What you need

| Account | What it does | Free plan |
|---|---|---|
| **GitHub** | Holds the site: every page, image and setting, with its full history. Signs people in to the editor. | Free, for public and private repos. |
| **Cloudflare** | Builds the site on every change and serves it worldwide. Runs the editor and the forms, keeps the editor's settings and form submissions, and manages the domain's DNS. | Free: unlimited visitors. See [Staying free](../deploy/staying-free.md) for the limits. |
| **Resend** (optional) | Emails form submissions to you, from your own domain. Cloudflare can do this too, for free, once the domain is on Cloudflare. | Free: 3,000 emails a month. |
| **The domain** | Stays where it's registered now. Only its nameservers change. | You already pay for it. |

Each account should belong to the site's owner. Whoever builds the site can be added to the GitHub
repo and the Cloudflare account, and removed when the work is done; see [Hand a site
over](handover.md).

Turn on two-factor sign-in for the GitHub and Cloudflare accounts. The site's security rests on
theirs: see [Security](../reference/security.md).

## The steps, in order

1. **[Deploy to Cloudflare](deploy-button.md).** One button copies the starter into your GitHub
   account, makes the Worker and its database, and builds the site at
   `<name>.<account>.workers.dev`. Then open `/edit` and click **Connect GitHub**. You can edit the
   site from here on.
2. **[Move the domain](domain.md)** to Cloudflare and point it at the site. This is the only step
   visitors notice, and the only one that can break something (the domain's email), so it has a
   checklist.
3. **[Forms, email and spam](forms.md).** Form submissions are saved in the editor's **Inbox** from
   the start. Choose how you'd like them emailed, and turn on Turnstile against spam, in
   **Editor settings**.
4. **[Previews and staging](previews.md)**, if you'd like a link to share before changes go live.
5. **[Hand it over](handover.md)**, if you built it for someone else.

Plan on half an hour for the first site, most of it waiting for DNS.

## What can go wrong, and what can't

- Nothing in step 1 touches the site you have now. It keeps running until the domain moves.
- Moving the domain moves its **DNS**, which includes the records that deliver the domain's
  **email**. Cloudflare copies them across, but not always all of them. [Check
  them](domain.md#2-check-the-email-records-first) before changing anything at the registrar.
- If something is wrong after the switch, changing the nameservers back at the registrar undoes it.
