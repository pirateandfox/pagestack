---
title: Staying free
description: What a PageStack site uses on each free plan, the limits that matter, and what to do if a site outgrows them.
sidebar:
  order: 7
---

A PageStack site is meant to cost nothing to run. It uses only Cloudflare and GitHub features with
generous free plans, in the site owner's own accounts. No service run by the PageStack authors is
needed.

This page lists what runs where, so you can see how far a site is from each limit. Free plans
change: check the numbers against Cloudflare's and GitHub's pricing pages if it matters.

## What runs on what

| What | Service | Free allowance | What uses it |
|---|---|---|---|
| Public pages, images, CSS, scripts | Cloudflare static assets | Free and unlimited | Every visitor. No code runs and no request is counted against the Worker. |
| The editor and the form endpoint | Cloudflare Workers | 100,000 requests a day | Only `/edit`, `/edit/*`, `/api/editor/*` and `/api/pagestack/*`: people editing, and form posts. |
| Settings, sign-ins, form submissions | Cloudflare D1 | 5 GB stored, 5 million rows read and 100,000 rows written a day | The editor's own storage (`PAGESTACK_DB`). Saves go to GitHub, not here; a form submission writes a few rows. |
| Builds | Cloudflare Workers Builds | A monthly allowance of build minutes | One build per push to the live branch, and one per push to any other branch (a preview). |
| Content and history | GitHub | Free for public and private repos | Every page, post and image, as files. Each save is a commit. |
| Updates | GitHub Actions | 2,000 minutes a month for private repos, unlimited for public ones | The update workflow, a few minutes each time you press **Update**. |
| Form email (optional) | Resend | 3,000 emails a month, 100 a day | One email per form submission, if you choose Resend. |
| Form email (optional) | Cloudflare Email Service | Free | One email per form submission, if you choose Cloudflare. On the Free plan it sends only to addresses verified in the account, and the domain has to be on Cloudflare. |
| Spam check (optional) | Cloudflare Turnstile | Free | One check per form submission. |

The Worker also has a KV namespace bound as `SESSION`. The Cloudflare adapter asks for it; PageStack
doesn't use it.

A small business site with a handful of editors uses a few hundred Worker requests on a busy
editing day, and nothing at all on the days nobody edits. Visitors never count, however many there
are.

## Limits measured on the Free plan

These are the limits a site could actually hit. Each was checked on a live Worker.

- **50 outside requests per invocation.** A single request to the editor may make at most 50
  requests of its own (to GitHub, D1, email). The 51st fails with `Too many subrequests`. PageStack
  reads folders in as few GitHub requests as it can, so a save stays well under this, but a
  collection with many hundreds of items is where it would show first.
- **CPU time per request.** A request that uses more CPU than the plan allows ends with HTTP 503
  and the text `error code: 1102`. Rendering a very large page preview is the likeliest cause.
- **20,000 files per deploy.** Cloudflare uploads the built site as static assets, at most 20,000
  files on the Free plan. Every page is one file and every image size is one more.

## If a site outgrows it

Nothing stops working silently; you'll see an error in the editor or in the build log. Then:

- **Too many requests, subrequests or CPU** (the editor or forms): upgrade the Cloudflare account
  to **Workers Paid**, $5 a month per Cloudflare account, which raises all three a long way. The
  public site is unaffected either way: static assets are free on every plan.
- **Too many files in a deploy**: Workers Paid raises the limit too. Or use fewer image sizes.
- **Too many emails**: Resend's paid plans, or Cloudflare Email Service on a paid plan.
- **Too many Actions minutes**: make the repo public, or update by hand
  (`npm install @pirateandfox/pagestack@<version> --save-exact`, then commit).

You can see each number in the dashboards: the Worker's **Metrics**, the D1 database's **Metrics**,
and GitHub's **Settings → Billing and licensing**.
