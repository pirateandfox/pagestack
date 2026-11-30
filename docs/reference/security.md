---
title: Security
description: How PageStack treats what editors send, what the editor's responses enforce, and how to report a problem.
sidebar:
  order: 7
---

## Everything an editor sends is untrusted

On every save, the server cleans each field by its type before it's written:

| Field | Cleaned to |
|---|---|
| `text`, `textarea`, `richtext`, `link` | Safe HTML: a list of content tags (paragraphs, headings, lists, links, tables, images and the like), with their safe attributes. Scripts, styles, frames, forms and event handlers go. Links and image sources must be `http(s)`, `mailto:`, `tel:` or relative. |
| `text` with `marks` | Only `<strong>` and `<em>`. |
| `select`, `multiselect` | One of the options, or a plain word. |
| `number`, `boolean` | A number or a boolean. |
| `color` | A value with no characters that could break out of CSS. |
| `image` | A safe URL, and plain-text alt text. |
| `svg` | A list of safe SVG elements and attributes. |
| `code` | Raw markup, but only an admin can save new raw markup. When an editor saves, values that were already there are kept, and anything new is cleaned as HTML. |
| Anything not in the schema | Cleaned as HTML. |
| Markdown bodies | HTML inside them is cleaned. Code samples are left alone. |

So a component can render any field with `set:html`.

The page is also checked against the schema: known block types only, unique ids, and only children
a block accepts.

## Uploads

Uploads are checked by their bytes, not their name. Only JPEG, PNG, WebP, GIF, AVIF and SVG are
accepted, up to 10 MB. SVGs are cleaned to a list of safe elements and attributes.

## The editor's responses

Every response from the editor carries:

- `X-Robots-Tag: noindex` and `Cache-Control: no-store`;
- `X-Frame-Options: SAMEORIGIN` and a `frame-ancestors 'self'` policy, so the editor can't be framed
  by another site;
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin` and
  `Cross-Origin-Opener-Policy: same-origin`;
- a content security policy that forbids inline event handlers (`script-src-attr 'none'`), plugins
  and `<base>` changes;
- `Strict-Transport-Security` over HTTPS.

Requests that change anything must come from the editor's own pages; others are refused. The
**Preview** tab, which shows unsaved work, is sandboxed away from the editor's session.

Site pages shown inside the editor run the site's own scripts only, unless
[`previewScripts`](options.md#previewscripts) says otherwise.

## Sign-in

See [Sign-in](../deploy/sign-in.md). In short: passkeys, single-use invites, signed sessions that
end within seconds of someone being removed, and a rate limit on sign-in attempts.

## Secrets

The GitHub token and the signing secret live only in the editor's environment. Neither is sent to a
browser or written to the repo. The users file holds only public keys.

## Reporting a problem

Please don't open a public issue. See
[SECURITY.md](https://github.com/pirateandfox/pagestack/blob/main/SECURITY.md) for how to report it
privately.
