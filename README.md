<p align="center">
  <img src="docs/media/logo.svg" width="72" height="72" alt="">
</p>
<h1 align="center">PageStack</h1>

<p align="center">
  <strong>A block editor for Astro sites. Your content stays in your repo.</strong><br>
  Click a heading on the real page and type. Drag sections around. Press Save, and it's a git commit.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@pirateandfox/pagestack"><img src="https://img.shields.io/npm/v/@pirateandfox/pagestack/beta?label=npm%20%40beta&color=2563eb" alt="npm beta version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1e1e1e" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/status-beta-f59e0b" alt="Beta">
</p>

<p align="center">
  <img src="docs/media/demo.gif" width="860" alt="Editing a bakery's home page in PageStack: clicking a heading to change it, adding a section, and saving">
</p>

## Why

Static Astro sites are fast, cheap and hard to break, and the people who write for them usually
can't touch them. The usual fix is a headless CMS: another service, another login, content in
someone else's database, and a site that no longer builds from the repo alone.

PageStack takes the other route. It adds an editor **to the site itself**:

- **Edit on the real page.** The preview is your site, rendered by your own components. Click text to
  change it, click an image to swap it, press **+** or **/** to add a block. If you've used the
  WordPress block editor, you already know it.
- **Content is files in your repo.** Pages are JSON, posts are Markdown. Saving writes a file in dev
  and makes **one commit** in production. `git log` is your revision history.
- **The public site stays fully static.** Public pages are plain files with no editor code, served
  by Cloudflare for free. Code runs only for `/edit` and the site's forms.
- **Your accounts, free.** One click on **Deploy to Cloudflare** puts a site in your own GitHub and
  Cloudflare accounts, on their free plans. Nothing runs on anyone else's server.
- **No passwords.** Sign in with GitHub, or with a passkey (Touch ID, Face ID, Windows Hello or a
  security key) from a single-use invite.
- **Forms included.** Submissions are kept in an inbox in the editor and emailed to you, with spam
  protection.
- **Draft, stage, publish.** Saves can go to a staging branch, and **Publish changes** puts them live
  in one step, so a dozen edits make one production build.

## How it works

```
  your repo on GitHub                        your Cloudflare account: one Worker
 ┌──────────────────────────┐   reads      ┌───────────────────────────────────┐
 │ src/content/pages/*.json │ ───────────▶ │ /edit  the editor (sign-in)        │
 │ src/content/posts/*.md   │              │ /api/pagestack/form  forms         │
 │ public/images/…          │ ◀─────────── │ everything else: static files,     │
 └────────────┬─────────────┘  one commit  │ no code runs                       │
              │                 per save   └───────────────────────────────────┘
              │ Cloudflare rebuilds on       the editor's settings, sign-ins and
              ▼ every push                   form submissions: a D1 database
```

Saves use a GitHub App that you create in one click from the editor's setup page. It can only
touch the one repo, and its key never leaves your Cloudflare account. You can also run the editor
on any Node host with a GitHub token.

## Try it in two minutes

The repo includes a demo site, an invented bakery called **Crumb & Co.**

```bash
git clone https://github.com/pirateandfox/pagestack.git
cd pagestack/examples/bakery
npm install
npm run dev:editor          # then open http://localhost:4321/edit
```

In dev there is no sign-in, and saving writes straight to `examples/bakery/src/content`. Run
`git diff` afterwards to see exactly what the editor wrote.

## Status

**Beta** (`0.1.0-beta.x`). It runs real sites today, and the API can still change between betas, so
pin an exact version. What's solid: block pages, Markdown collections edited in place, media,
global content, synced patterns, revisions, Browse, passkeys, staging and publish. What's next is
in the [roadmap](ROADMAP.md); every release is in the [changelog](CHANGELOG.md). Found a security
problem? See [SECURITY.md](SECURITY.md).

## Documentation

The full docs are in [`docs/`](docs/README.md):

- **Start here:** [quick start](docs/start/quick-start.md), [add PageStack to an Astro site](docs/start/install.md), [how it works](docs/start/how-it-works.md).
- **Build a site:** [pages](docs/build/pages.md), [blocks](docs/build/blocks.md), [fields](docs/build/fields.md), [collections](docs/build/collections.md), [globals](docs/build/globals.md), [live list pages](docs/build/live-routes.md), [media](docs/build/media.md).
- **Using the editor:** [a tour](docs/editor/tour.md), [saving and publishing](docs/editor/saving-and-publishing.md), [people and passkeys](docs/editor/people.md), [shortcuts](docs/editor/shortcuts.md).
- **Deploy:** [overview](docs/deploy/overview.md), [GitHub storage and publishing](docs/deploy/github.md), [Cloudflare Workers](docs/deploy/cloudflare.md), [Node](docs/deploy/node.md), [sign-in](docs/deploy/sign-in.md), [automation](docs/deploy/automation.md).
- **Reference:** [options](docs/reference/options.md), [runtime API](docs/reference/runtime.md), [live API](docs/reference/live.md), [environment variables](docs/reference/environment.md), [command line](docs/reference/cli.md), [routes](docs/reference/routes.md), [security](docs/reference/security.md).

The docs ship in the npm package too, in `node_modules/@pirateandfox/pagestack/docs`.

## Install

```bash
npm install @pirateandfox/pagestack@beta --save-exact
```

```js
// astro.config.mjs
import pagestack from '@pirateandfox/pagestack';

export default defineConfig({
  integrations: [
    pagestack({
      renderer: './src/components/SectionPage.astro', // renders one page
      sections: './src/sections/index.ts',            // your blocks
    }),
  ],
});
```

```bash
EDITOR=dev astro dev        # the editor at http://localhost:4321/edit, saving to your files
astro build                 # the static site, with no editor code
EDITOR=1 astro build        # the editor, to deploy on its own
```

Requires Node 22.23.4+ and Astro 7.2.1+. Next: [what the site provides](docs/start/install.md#3-give-the-editor-what-it-needs).

## Open-source pieces used

- [SortableJS](https://github.com/SortableJS/Sortable) (MIT) for the tree drag-and-drop.
- [@simplewebauthn/server + browser](https://simplewebauthn.dev) (MIT) for WebAuthn.
- [@astrojs/node](https://docs.astro.build/en/guides/integrations-guide/node/) (MIT) as the editor's adapter.
- [Puck](https://puckeditor.com) was used as a design reference for JSON page editing only; no code.

MIT © Pirate & Fox LLC. See [LICENSE](LICENSE).
