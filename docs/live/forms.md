---
title: Forms, email and spam
description: Where form submissions go, how to have them emailed with Cloudflare or Resend, and how to stop spam with Turnstile.
sidebar:
  order: 4
---

The starter's **Form** and **Newsletter** blocks post to `/api/pagestack/form`, on the site's own
Worker. Every submission is saved to the editor's **Inbox** first, so nothing is lost even when no
email is set up or sending fails. Then, if you've set it up, it's emailed to you.

All of this is set up in the editor, under the gear → **Editor settings**. Only admins see Editor settings and the Inbox.

## The Inbox

The **Inbox** (the bell at the top right → **Open the inbox**) lists every submission, newest first, 25 at a time (**Older
messages** for more). A new one shows in the bell at the top too.

- A message counts as read once it has been on screen for a moment.
- **Reply** opens your email app, addressed to the visitor (when the form had a field called
  `email`).
- **Email again** sends it with the current email settings, for example after you've fixed them.
- **Delete** removes it for good.

Each message also says what happened to its email: sent, off (no email set up), or the error.

Submissions are kept in the site's D1 database in your Cloudflare account. They never go into the
repo, and they're never sent anywhere you didn't choose.

## Email

**Editor settings → Email for form submissions** has three choices.

| Choice | |
|---|---|
| **Inbox only** | Nothing is emailed. Check the Inbox. This is where every site starts. |
| **Cloudflare email** | Free, from your own domain. The domain has to be on Cloudflare (see [Move the domain](domain.md)), and on the free plan Cloudflare only sends to addresses you've verified in the account. That's fine for telling the site's owner about a new message. |
| **Resend** | Free for 3,000 emails a month, from any domain you can add DNS records to. |

For both, fill in **Send submissions to** (several addresses, separated by commas) and **Send
from**, an address on the domain you've verified, such as `Website <forms@example.com>`. Replies go
to the visitor, not to the sending address. Then **Save** and **Send a test email**.

### Cloudflare email

1. The site's domain is on Cloudflare. A `workers.dev` address can't send email.
2. Cloudflare dashboard → **Email Service** → **Email Sending**, and add your domain. Cloudflare adds
   its DNS records for you.
3. Add the address that should get submissions under **Destination addresses**, and click the link
   Cloudflare emails to it.
4. Turn it on for the site: in the repo, add this to `wrangler.jsonc` and commit (or ask whoever
   looks after the site's code):

   ```jsonc
   "send_email": [{ "name": "EMAIL" }]
   ```

   The site rebuilds with it. Settings says when the editor can see it.

### Resend

1. Make a free account at [resend.com](https://resend.com/signup), with the email of the person who
   owns the site.
2. **Domains** → **Add domain**. A subdomain for sending, such as `mail.example.com`, keeps the
   form's sending reputation apart from the domain's everyday email. Add the DNS records Resend
   shows; if the domain is on Cloudflare, Resend can add them for you. Wait until it says
   **Verified**.
3. **API Keys** → **Create API key**, **Sending access**, for that domain only. That key can send
   from that one domain and do nothing else.
4. Paste it in **Editor settings** and **Save**. Resend shows a key once; don't save it anywhere else.

A saved key is never shown again, in the editor or anywhere else. Paste a new one to replace it.

## Spam protection

The form endpoint already turns most spam away by itself:

- a hidden field people never see (bots fill it in, and are told it worked);
- a form sent faster than a person could fill it in is refused;
- posts from other sites are refused;
- each address can send at most 20 messages in 10 minutes;
- at most 40 fields, and 64 KB in all.

[Turnstile](https://www.cloudflare.com/application-services/products/turnstile/) is Cloudflare's
free, usually invisible check that a person is there. It stops the rest.

1. Cloudflare dashboard → **Turnstile** → **Add widget**. Add the site's domain, and the
   `workers.dev` address if you'll test there. **Widget mode**: **Managed**.
2. Cloudflare shows a **Site key** and a **Secret key**.
3. The **secret key** goes in the editor: **Editor settings → Spam protection**, then **Save**.
4. The **site key** is public and goes in the site: in the starter, **Site settings → Site details →
   Turnstile site key** (or `turnstileSiteKey` in `src/data/site.json`). Publish, so the site
   rebuilds with it.

Set both or neither. With only the secret, every form is refused; with only the site key, the check
shows but nothing verifies it. Clear the secret in Settings to stop checking.

## Test it

Open the live site, fill in a form with your own email, and send it. Within a minute:

- it's in the editor's **Inbox**;
- with email set up, it arrives at **Send submissions to**, and **Reply** in your email app goes to
  the address typed in the form.

| What you see | What to check |
|---|---|
| "Forms work on the site's main address." | You sent it from a preview of another branch. Previews have no Inbox. |
| "The spam check did not pass" | The page's address isn't in the Turnstile widget's hostnames, or the site key and secret are from different widgets. |
| It's in the Inbox, with an email error | The error says why. Fix the setting, then **Email again**. |
| It's in the Inbox, email "sent", nothing arrives | Check spam. With Resend, **Emails** in Resend's dashboard shows each message and what happened to it. |

In `astro dev`, submissions go to the local Inbox and are never emailed, and Turnstile isn't checked.

## Webhooks

To send every submission on to a CRM, Zapier or Make as well, set a variable on the Worker
(**Workers & Pages** → the Worker → **Settings** → **Variables and Secrets**):

| Variable | |
|---|---|
| `FORM_WEBHOOK_URL` | Every form submission is posted there as JSON. |
| `NEWSLETTER_WEBHOOK_URL` | Newsletter sign-ups (`_kind=newsletter`) are posted there instead. |

The JSON has `form_name`, `page_url`, `submitted_at`, each field by its name, and `labels`. A
webhook that fails is noted on the message in the Inbox; the message itself is kept.

## Your own forms

Any form on the site can post to `/api/pagestack/form`. Fields are named in lowercase letters,
digits and `_` (up to 40 of them); anything else is ignored. A few hidden fields say how to treat the
submission:

| Field | |
|---|---|
| `_form` | The form's name, shown in the Inbox and the email's subject. |
| `_kind` | `newsletter` for a sign-up: it then needs an email address. |
| `_page` | The page it was sent from (a path on the site). |
| `_next` | Where to send the visitor afterwards when the form is posted without JavaScript. A path on the site; default `/thanks/`. |
| `_labels` | JSON from field name to label, so the email says "Your name" rather than `name`. |
| `_email` | Which field holds the visitor's address, for **Reply**. Default: a field called `email`. |
| `_t` | The time the page's script started the form (milliseconds). Used to refuse forms sent too fast. |
| `website_url` | The hidden field for bots. Leave it empty and out of sight. |
| `cf-turnstile-response` | Added by the Turnstile widget. |

Posted with `accept: application/json`, it answers `{ "ok": true }`, or `{ "ok": false, "error":
"…" }` with a message to show the visitor. Otherwise it redirects to `_next`, or shows a short page
with the error.

## Sites set up by hand

A site that set its email with environment variables before can keep them: `RESEND_API_KEY`,
`FORM_TO` and `FORM_FROM` are used until email is first saved in Settings (even as **Inbox only**), and `TURNSTILE_SECRET` when no
secret is saved there. See [Environment variables](../reference/environment.md).

## Ask Claude Code

> This site is built from the PageStack starter. Read `src/sections/Form.astro` and the README's
> Forms section, then walk me through setting up form email and Turnstile in the editor's Settings
> and in the Cloudflare dashboard, one step at a time. Wait for me between steps. Never ask me to
> paste an API key or secret into this chat: they go straight into the editor's Settings. When I
> give you the Turnstile site key (it's public), put it in `turnstileSiteKey` in
> `src/data/site.json`, build, and show me the diff before committing.
