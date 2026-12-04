---
title: Connect the forms
description: Send the site's form messages to your inbox with Resend, and stop spam with Cloudflare Turnstile.
sidebar:
  order: 3
---

The starter's **Form** and **Newsletter** blocks post to a small function that runs on Cloudflare
Pages (`functions/api/form.ts`). It stores nothing: it checks the message, then emails it through
[Resend](https://resend.com), or sends it to a webhook (a CRM, Zapier or Make). Until it has
somewhere to send, a form on the live site says it isn't connected yet.

You can do this before the domain moves, but Resend needs DNS records on the domain, so it's
easiest right after [the domain is on Cloudflare](domain.md). If the domain isn't on Cloudflare yet,
Resend shows the records to add wherever its DNS is now.

## 1. Resend: send from your domain

1. Sign up at [resend.com](https://resend.com) with the email of the person who owns the site. The
   free plan is enough.
2. **Domains** → **Add domain**. Use a subdomain for sending, such as `mail.example.com` or
   `send.example.com`, rather than the domain itself: it keeps the form's sending reputation apart
   from the domain's everyday email, and it can't clash with records the domain's mail already uses.
3. Resend lists the DNS records it needs: a `TXT` record for DKIM, and an `MX` and `TXT` record for
   bounces.
   - If the domain is on Cloudflare, choose **Sign in to Cloudflare** (automatic setup) and approve.
     Resend adds the records itself.
   - Otherwise, add each record at your DNS provider exactly as shown. In Cloudflare, records Resend
     gives you go in as **DNS only** (grey cloud).
4. Select **Verify**. It usually passes within minutes, sometimes an hour.

## 2. Resend: a key that can only send

1. **API Keys** → **Create API key**.
2. Name it after the site, such as `example.com website forms`.
3. **Permission: Sending access**, and under **Domain** choose the domain you just verified.
   This key can send email from that one domain and do nothing else: it can't read your email, add
   domains, or see other keys.
4. Copy the key. Resend shows it once. Paste it straight into Cloudflare (next step); don't email it
   or save it in the repo.

## 3. Cloudflare: the form settings

In Cloudflare: **Workers & Pages** → the site's Pages project → **Settings** → **Variables and
Secrets** → **Add**. Add each of these to **Production**:

| Name | Type | Value |
|---|---|---|
| `RESEND_API_KEY` | **Secret** | The key from step 2. |
| `FORM_TO` | Text | Who receives form messages. Several addresses, separated by commas. |
| `FORM_FROM` | Text | The sender, on the verified domain: `Website <forms@mail.example.com>` |

Optional:

| Name | Value |
|---|---|
| `FORM_WEBHOOK_URL` | Also (or instead) send every form as JSON to a CRM, Zapier or Make. |
| `NEWSLETTER_WEBHOOK_URL` | Where newsletter sign-ups go (Mailchimp, Kit, Buttondown, often via Zapier). Without it, they're emailed like any other form. |

Settings take effect on the **next deployment**. Go to **Deployments**, open the latest production
deployment's **⋯** menu and choose **Retry deployment**, or push any change.

## 4. Turnstile: stop spam

The forms already turn away most spam (a hidden field, a too-fast check, a same-site check).
[Turnstile](https://www.cloudflare.com/application-services/products/turnstile/) is Cloudflare's
free, usually invisible check that a person is there, and it stops the rest.

1. Cloudflare dashboard → **Turnstile** → **Add widget**.
2. **Widget name**: the site's name. **Hostname management**: add the domain (`example.com`) and the
   preview address (`name.pages.dev`). **Widget mode**: **Managed**. Leave pre-clearance off.
3. Select **Create**. Cloudflare shows a **Site key** and a **Secret key**.
4. The **secret key** goes in the Pages project, like the settings above: name `TURNSTILE_SECRET`,
   type **Secret**.
5. The **site key** is public and goes in the site itself: in the PageStack editor, **Site settings →
   Site details → Turnstile site key**, then **Save**. (Or in the repo, `turnstileSiteKey` in
   `src/data/site.json`.) Saving it rebuilds the site, which also picks up the secret.

Set both or neither. With only the secret, every form is refused; with only the site key, the
check shows but nothing verifies it.

## 5. Test it

Open the live site (the `pages.dev` address is fine), fill in a form with your own email and send
it. Within a minute:

- the message arrives at `FORM_TO`, from `FORM_FROM`;
- **Reply** in your email goes to the address typed in the form, not to Resend.

If it doesn't arrive:

| What you see | What to check |
|---|---|
| The form says it isn't connected yet | The settings aren't in the latest deployment. Retry the deployment. |
| "The spam check did not pass" | The page's hostname isn't in the Turnstile widget's **Hostname management**, or the site key and secret are from different widgets. |
| The form says it was sent, nothing arrives | Resend → **Emails** shows each message and why it failed. Usually `FORM_FROM` isn't on the verified domain. Check spam too. |
| Something else | Pages project → **Deployments** → the latest deployment → **Functions** → **Begin log stream**, then send again. Errors start with `[form]`. |

## Ask Claude Code

> This site is built from the PageStack starter. Read `src/lib/form-server.ts` and the README's
> Forms section. I'm connecting Resend and Turnstile by hand in their dashboards. Walk me through it
> one step at a time and wait for me between steps. Never ask me to paste an API key or secret into
> this chat; they go straight into the Cloudflare dashboard. When I give you the Turnstile **site
> key** (it's public), put it in `turnstileSiteKey` in `src/data/site.json`, run the build, and show
> me the diff before committing.
