---
title: PageStack docs
description: How PageStack works, how to build a site with it, how to deploy the editor, and every option.
---

PageStack is a block editor for Astro sites. People edit the real page: they click a heading and
type, drag sections into place and press Save. Each save is a git commit in your repo. The public
site stays a static Astro build with no editor code in it.

These docs cover everything PageStack does. They are written for the developer who sets a site up;
the [Using the editor](editor/tour.md) pages are also fine to hand to the people who edit it.

## Start here

- [Quick start](start/quick-start.md): the starter site, running in two minutes.
- [Add PageStack to an Astro site](start/install.md): install it in a site you already have.
- [How it works](start/how-it-works.md): the two builds, what happens on Save, and on Publish.

## Build a site

- [Pages](build/pages.md): the JSON a page is stored as, and the route that renders it.
- [Blocks](build/blocks.md): the block registry, components, and presets.
- [Fields](build/fields.md): every field type and every field option.
- [Page settings and templates](build/page-settings.md): fields on the Page tab, and starting points for Add page.
- [Collections](build/collections.md): Markdown folders such as posts and events.
- [Editing an item on its page](build/item-previews.md): posts edited in place, in their real layout.
- [Globals](build/globals.md): menus, footers and site details.
- [Live list pages](build/live-routes.md): list pages that show saved work in the editor.
- [Images and media](build/media.md): the library, uploads, and image fields.
- [Sample content](build/sample-content.md): sample pages a starter or theme can ship with.

## Using the editor

- [A tour of the editor](editor/tour.md)
- [Blocks and patterns](editor/blocks-and-patterns.md)
- [Saving and publishing](editor/saving-and-publishing.md)
- [Posts, globals and media](editor/collections-and-globals.md)
- [People and passkeys](editor/people.md)
- [Keyboard shortcuts](editor/shortcuts.md)

## Deploy

- [Overview](deploy/overview.md): what gets deployed where.
- [GitHub storage, staging and publishing](deploy/github.md)
- [Cloudflare Workers](deploy/cloudflare.md)
- [A Node host](deploy/node.md)
- [Sign-in](deploy/sign-in.md): passkeys, invites, or a login proxy.
- [Automation](deploy/automation.md): redeploying the editor and keeping branches in step.

## Go live

- [Go live for free](live/overview.md): GitHub, Cloudflare and Resend, and the steps in order.
- [Connect the repo to Cloudflare Pages](live/cloudflare-pages.md): every push rebuilds the site.
- [Connect the forms](live/forms.md): Resend for delivery, Turnstile against spam.
- [Move the domain](live/domain.md): DNS to Cloudflare without breaking email.
- [Hand a site over](live/handover.md): a Cloudflare account per site, shared with its owner.
- [Getting help from Claude Code](live/claude-code.md): prompts that never need an access key.

## Reference

- [Integration options](reference/options.md)
- [Runtime API](reference/runtime.md): `@pirateandfox/pagestack/runtime`
- [Live API](reference/live.md): `@pirateandfox/pagestack/live`
- [Environment variables](reference/environment.md)
- [Command line](reference/cli.md)
- [Editor routes](reference/routes.md)
- [Security](reference/security.md)

PageStack is in beta (`0.1.0-beta.x`). It runs real sites, but the API can still change between
betas, so pin an exact version. Every release is in the
[changelog](https://github.com/pirateandfox/pagestack/blob/main/CHANGELOG.md).
