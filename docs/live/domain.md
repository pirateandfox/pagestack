---
title: Move the domain
description: Put the domain's DNS on Cloudflare without breaking its email, then point the domain at the site.
sidebar:
  order: 3
---

The domain stays registered where it is, and you keep paying for it there. What moves is its
**DNS**: the list of records saying where the website is and where the email goes. Cloudflare
takes that over, which is free and lets it serve the site on the domain.

Do this after the site is [deployed](deploy-button.md) and checked on its `workers.dev` address.

## What you need

- A sign-in to the **registrar**: the company the domain is registered with (GoDaddy, Namecheap,
  Squarespace, Google/Squarespace Domains, Network Solutions…). If you aren't sure, look the domain
  up at [lookup.icann.org](https://lookup.icann.org): the **Registrar** line says.
- The Cloudflare account that holds the site's Worker. The domain must be added to the same
  account.

## 1. Add the domain to Cloudflare

1. Cloudflare dashboard → **Domains** → **Onboard a domain** (on some accounts, **Add a domain**).
2. Enter the domain without `www` (`example.com`), keep **Quick scan for DNS records** on, and
   select **Continue**.
3. Choose the **Free** plan.
4. Cloudflare shows the DNS records it found. **Don't continue past this page yet.**

## 2. Check the email records first

This is the step that matters. If an email record is missing when the nameservers change, the
domain's email stops arriving, and nobody notices until someone asks why you never answered.

Open the domain's DNS at the current provider (often the registrar, sometimes the old web host) in
another tab, and compare it with Cloudflare's list. Every one of these must be in Cloudflare with the
same value:

- **MX** records: where email is delivered (Google Workspace, Microsoft 365, the registrar's mail…).
- **TXT** records, especially those starting `v=spf1` (SPF), `v=DMARC1` (on `_dmarc`), and any
  `google-site-verification` or `MS=` records.
- **CNAME** or **TXT** records with `domainkey` in the name (DKIM), and `autodiscover`,
  `autoconfig`, `mail`, `webmail` if they exist.
- Anything else you don't recognise. When in doubt, copy it. An extra record does no harm; a
  missing one can.

Add whatever is missing with **Add record**. Email records must be **DNS only** (grey cloud), never
proxied.

Leave the old website's `A` and `www` records alone for now; step 5 replaces them.

Take a screenshot of the old DNS list before you go on. If anything goes wrong, it's the record of
how things were.

## 3. Change the nameservers at the registrar

1. Cloudflare shows two nameservers, such as `ada.ns.cloudflare.com` and `bob.ns.cloudflare.com`.
   (They're also on the domain's **Overview** page.)
2. At the registrar, find the domain's **Nameservers** setting. It's usually under **DNS** or
   **Manage domain**, as "Change nameservers" or "Use custom nameservers".
3. If **DNSSEC** is on at the registrar, turn it off first. You can turn it back on in Cloudflare
   later (**DNS → Settings → DNSSEC**).
4. Replace the existing nameservers with Cloudflare's two, exactly as written, and save.

The change takes from a few minutes to 24 hours. The site and email keep working during it, because
both the old and the new DNS have the same records. Cloudflare emails you and shows the domain as
**Active** when it's done.

## 4. Check email still works

As soon as the domain is **Active**: send an email to an address on the domain from an outside
account (a Gmail address, say), and send one out from it. Both should arrive. If not, compare the
records again with your screenshot.

## 5. Point the domain at the site

1. **Workers & Pages** → the site's Worker → **Settings** → **Domains & Routes** → **Add** →
   **Custom domain**.
2. Enter `example.com` and select **Add domain**. Cloudflare makes the DNS record for the site and
   its certificate. If an old `A`, `AAAA` or `CNAME` record for the same name is in the way, delete
   it under the domain's **DNS** first.
3. Do the same for `www.example.com`.
4. The certificate takes a few minutes. Then open both addresses.

To send `www` to the main address (or the other way round), add a rule: the domain → **Rules** →
**Redirect Rules** → **Create rule** → template **Redirect from WWW to root**.

Leave the `workers.dev` address switched on (it's under the same **Domains & Routes**). Sign-in with
GitHub returns there, because that's the address the site's GitHub app was made on, and hands you on
to the domain. The `workers.dev` address is never shown in search results: PageStack marks it
`noindex`, and only it.

## 6. Move the editor to the domain

The editor works on one address: the one you set it up on, until you change it. In the editor,
**Editor settings → Editing address**, enter the domain the site opens on (such as `www.example.com`) and
select **Move the editor**. From then on, `/edit` on any other address sends you there.

Passkeys belong to an address. People who sign in with GitHub just sign in again on the new
address. Anyone who made a passkey on the old one needs a new invite, so do this before you invite
people who use passkeys.

## 7. After the switch

- Click through the live site, send a test form (see [Forms, email and spam](forms.md#test-it)), and
  check the old addresses still work: the starter's `public/_redirects` sends old page addresses to
  new ones.
- Cancel the old hosting only once you're sure. Keep a copy of anything on it you might want, such
  as an export of the old site.
- If the old host also handled the domain's email (cPanel mail, for example), cancelling it ends
  the email too. Move the email first.

## If something goes wrong

Put the old nameservers back at the registrar. Within an hour or so, everything is as it was.

## Ask Claude Code

> I'm moving a domain's DNS to Cloudflare by hand. I'll paste two lists of DNS records: the current
> provider's and what Cloudflare found. Don't make any changes anywhere. Compare them and tell me,
> as a checklist, every record Cloudflare is missing or has with a different value, especially MX,
> SPF, DKIM, DMARC and anything mail-related, and which records must be "DNS only".
