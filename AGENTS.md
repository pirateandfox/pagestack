# Working on PageStack (guide for AI agents and contributors)

PageStack is an Astro integration that adds a visual section editor to a static site. The public
site stays fully static; the editor exists only on `/edit/*` and `/api/editor/*`, only when the host
turns it on; pages are JSON in the host's repo; saving is a file write (dev) or one git commit
(production); login is passkeys. Published on npm as **`@pirateandfox/pagestack`**. Repo:
https://github.com/pirateandfox/pagestack. A demo host lives in `examples/bakery`.

Read this before changing anything. The non-negotiables are in section 6.

## 1. Layout

```
index.mjs              the Astro integration: options, virtual modules, injected routes, middleware, adapter handling
bin/invite.mjs         CLI `pagestack-invite`: mints a one-time passkey invite link (plain JS, no deps)
live.mjs               `@pirateandfox/pagestack/live`: liveEntries() for host list pages, liveGlobal() for globals, typed by live.d.mts (plain JS, no imports, so a
                       public build that never loads the editor can import it)
src/worker.ts          Cloudflare entry: hands the bindings to state.ts, then the adapter
src/upgrades.ts        the upgrades page's copy
src/runtime.ts         the ONLY module hosts import at render time: types, nodeAttrs/fieldAttrs/child, newId, withDefaults, staticPages
src/core/              pure logic, unit-tested, no DOM/Node: schema (validate, form groups), required (what is still to fill in), patch (undo/redo ops),
                       pages (slugs, new/copy page, redirects), insert (inserter items), sanitize (everything saved),
                       transform (Turn into), synced (patterns), frontmatter (Markdown files), media (upload rules), ratelimit,
                       storage (interface) + storage-local (fs) + storage-github (REST, one commit per save), auth (HMAC
                       tokens, sessions), users (the people list), sitestore (the editor's own storage: D1, a JSON file,
                       or memory), githubapp (GitHub App manifest, JWT, installation tokens), forms (form posts),
                       updates (version compare), limits (Cloudflare free-plan limits)
src/server/            context.ts (resolved options, storage instance, page IO), middleware.ts (auth guard, primary host),
                       state.ts (site store, signing key, settings, GitHub App, tokens), email.ts (Resend / Cloudflare email),
                       webauthn.ts (passkey ceremonies), browse.ts (site path -> what Browse shows and edits),
                       live.ts (collections and globals read from storage for editor-rendered pages)
src/routes/            edit-index.astro (/edit), edit-page.astro (/edit/<slug>, the shell), edit-global.astro
                       (/edit/global/<id>), edit-media, edit-users, edit-collection, edit-item, edit-site (/edit/site, Browse), Nav.astro, preview.astro
                       (/edit/preview/<slug>, renders the host's page in edit mode), login.astro, enroll.astro,
                       edit-setup, edit-settings, edit-inbox, edit-upgrades,
                       api/{page,pages,global,patterns,images,users,collection,asset,auth,live,browse,setup,settings,inbox,updates,form}.ts
src/client/            browser code for the shell: editor.ts (orchestration), state.ts (doc + history), tree.ts,
                       form.ts (schema -> sidebar form), inline.ts (click-to-edit text), rich.ts (rich-text toolbar,
                       links, paste), inserter.ts, picker.ts (images), pages.ts (/edit), global.ts (/edit/global), media.ts, users.ts, collection.ts, item.ts, upload.ts,
                       browse.ts (Browse bar + frame), live.ts (Go live button), setup.ts, settings.ts, inbox.ts,
                       bell.ts, welcome.ts, limits.ts (free-plan banner),
                       ui.ts (toast, dialog, menu), icons.ts, auth.ts, invite.ts, shell.css, preview.css (injected
                       into the iframe)
test/                  vitest unit tests for src/core (+ form.ts via happy-dom)
ROADMAP.md             what is planned; CHANGELOG.md: what shipped, per version
```

There is **no build step**. The package ships source (`index.mjs`, `live.mjs`, `bin/`, `src/*.ts|.astro|.css`);
the host's Vite compiles it (`ssr.noExternal` is set for the package name in `index.mjs`). Keep it
that way unless there is a strong reason: it keeps releases trivial and lets hosts read the code.

## 2. How it plugs into a host

The host passes two files to the integration:

- `renderer`: an Astro component with props `{ page: PageDoc, editing?: boolean }` that renders a
  whole page inside the site's own layout. The preview route imports it through the virtual module
  `virtual:pagestack/renderer`, so the editor shows exactly what the static build will produce.
- `sections`: a module exporting `schemas` (a `SchemaRegistry`: field definitions per node type)
  and `presets` (`Preset[]`: labelled factories for "Add section"). Loaded via `virtual:pagestack/site`.
  Optional exports: `pageFields` (Page tab), `templates` (Add page), `globals` (editable JSON files),
  `collections` (Markdown folders).

Pages the editor adds need the host to render `src/content/pages/**/*.json` from one catch-all route
using `staticPages()`, which also leaves out drafts. See `docs/build/pages.md`.

The host's components mark up what is editable with the runtime helpers:
`{...nodeAttrs(edit, node)}` on each node's root element, `{...fieldAttrs(edit, 'name', 'text'|'richtext'|'image')}`
on the element showing a field, `child(edit, i)` for children. These emit `data-ps-node`,
`data-ps-id`, `data-ps-field`, `data-ps-field-type` in edit mode and nothing in a static build.
The client (`editor.ts`, `inline.ts`, `preview.css`) and the host e2e tests depend on those attribute
names. Everything the editor adds to a page, its CSS classes and its globals use the `ps` prefix
(`data-ps-*`, `.ps-*`, `__PS_*__`); it replaced `ase`, from the original name, in 0.1.0-beta.8.

Options (`index.mjs` JSDoc is the source of truth): `renderer`, `sections` (required); `pagesDir`,
`imagesDir`, `uploadsDir`, `publicDir`, `auth` (`passkey` | `none-behind-proxy` | `none`,
dev only), `pages` (`false` for no block pages), `storage` (`local` | `github`), `github: { repo?, branch?, live?, pullRequest? }` (repo detected from
`git remote get-url origin` when left out), `liveRoutes`, `enabled`,
`siteName`, `secretEnv`, `interactiveSelector`, `reservedSlugs`, `redirectsFile`, `patternsFile`, `clientIpHeader`.

The editor's own state (settings, the signing key, the GitHub App, the people list, form
submissions) lives in a site store (`src/core/sitestore.ts`): the D1 database bound as
`PAGESTACK_DB` on Cloudflare, `.pagestack/site.json` on Node and in dev. Never site content. A
Cloudflare deployment without the binding (a preview of another branch) has no editor.

Environment at runtime (all optional on Cloudflare; never in the repo): `EDITOR_SECRET` (16+ chars;
else a key is generated and kept in the store), `EDITOR_ORIGIN` (behind a proxy that rewrites Host),
`EDITOR_PROXY_SECRET` (with `none-behind-proxy`), `GITHUB_TOKEN` (instead of the GitHub App),
`RESEND_API_KEY`, `FORM_TO`, `FORM_FROM`, `TURNSTILE_SECRET`, `FORM_WEBHOOK_URL`,
`NEWSLETTER_WEBHOOK_URL` (fallbacks for what Settings saves). The host conventionally gates the
integration on `EDITOR=dev` / `EDITOR=1`.

Build modes: with the integration disabled the host's build is untouched. Enabled in a build, the
public pages are still prerendered and only the editor routes are server-rendered; if the host has
no adapter we add `@astrojs/node` (standalone) and forward its hooks. With `@astrojs/cloudflare`
the site is one Worker: `assets.run_worker_first` is set to `/edit`, `/edit/*`, `/api/editor/*`,
`/api/pagestack/*` only, so every public request is a static asset that never runs code (free and
unlimited), and the public HTML matches a plain build. Pages that must show unpublished content
(`liveRoutes`, Browse) are served under `/edit/live/`, never at their public path.

## 3. Develop

```bash
npm install
npm test                 # vitest, ~1s, must stay green
```

Node 22.23.4+ is required. Astro 7's `astro dev` backgrounds itself when run by an agent; pass
`--ignore-lock` to keep it in the foreground. Unit tests don't execute `src/server` or the routes, so
a broken import there only shows up in a host: run a type check or the host's suite.

Most behaviour can only be seen inside a host. Use `examples/bakery` (or any host) with a local link:

```bash
# in the host repo
npm install ../pagestack            # or: npm link ../pagestack   (symlink; Vite follows it)
npm run dev:editor                  # EDITOR=dev astro dev -> http://localhost:4321/edit
npm test                            # the host's Playwright suite exercises login, edit, save, rebuild
```

A symlink leaves this package's dependencies unhoisted, so Vite cannot pre-bundle `sortablejs` and the
first load in a fresh dev server reloads itself mid-test. To reproduce what a consumer gets, and to
check that new files ship, install a tarball instead: `npm pack`, then in the host
`npm install --no-save <path>.tgz`.

Do **not** commit the host's `package.json`/lockfile pointing at a local path. Before you finish,
put the host back on a published version (`npm install @pirateandfox/pagestack@<version> --save-exact`).

Checklist for any change:

1. `npm test` here.
2. In a host with the editor on: open `/edit/<slug>`, select a section in the tree and in the preview,
   edit text inline, pick an image, add/duplicate/reorder/delete a block, undo/redo, save, reload.
3. The host's static build (`npm run build`) still has no `dist/server` and no editor attributes in
   its HTML, and the host's `npm test` passes.
4. If you changed anything a host can observe (options, runtime exports, attribute names, routes,
   storage format, site store keys), it is a breaking change: note it in CHANGELOG and
   bump accordingly.
5. Nothing site-specific landed in this package (grep for host names, class names, URLs). Anything a
   host might need to vary is an option with a sensible default.

Never make a GitHub request per file or folder. Use `readDirs` (a folder with contents), `readFiles` (several
files), `listTree` (names below a folder) and one `commit`: a Worker on
Cloudflare's free plan may make 50 requests per page. `test/subrequests.test.ts` enforces it with a fetch
that refuses request 51; add any new screen that lists files.

## 4. Release

Versions are git tags `vX.Y.Z[-beta.N]` on `main`, one CHANGELOG entry each, published to npm.
Pre-1.0 releases go out as `0.1.0-beta.N`, and both the `beta` and `latest` dist-tags point at the newest
one, so a plain `npm install @pirateandfox/pagestack` gets it. Once there is a stable release, `latest`
stays on stable and betas go to `beta` only.

```bash
# 1. make sure main is clean and tests pass
git status && npm test

# 2. write the CHANGELOG entry under a new "## 0.1.0-beta.N — YYYY-MM-DD" heading, commit it

# 3. bump + tag (npm version commits package.json and creates the tag)
npm version prerelease --preid beta        # 0.1.0-beta.4 -> 0.1.0-beta.5
#   npm version minor / patch                for stable releases later

# 4. publish (public scoped package; npm asks for a one-time code if 2FA is on)
npm publish --access public --tag beta --otp <code>
#   stable later: npm publish --access public      (goes to `latest`; skip step 6)

# 5. push the commit and the tag
git push --follow-tags

# 6. once the version is live (a few minutes; step 7's npm view lists it), point `latest` at it.
#    This needs a second one-time code.
npm dist-tag add @pirateandfox/pagestack@<version> latest --otp <code>

# 7. verify, then bump the host(s)
npm view @pirateandfox/pagestack versions dist-tags --prefer-online
cd ../your-host && npm install @pirateandfox/pagestack@<version> --save-exact && npm run build && npm test
```

Notes:

- `npm whoami` must show an account with publish rights on the `@pirateandfox` scope. Login tokens
  expire; re-run `npm login` if publish returns 401 or a bare 404 on the scope.
- Right after a publish the registry can return 404 for the new version, and the old dist-tags, for
  several minutes. Wait; do not re-publish.
- If a host's lockfile still records a `git+ssh` URL for the package after switching to a version,
  `npm uninstall` then `npm install <pkg>@<version> --save-exact` so it resolves to the registry tarball.
- The bare name `pagestack` is blocked by npm's similarity rule (unrelated `page-stack`), and the
  `pagestack` org was taken, hence the company scope. Moving to another name later means publishing
  under it and `npm deprecate`-ing this one with a pointer.
- Unpublishing is only possible within 72 hours and only if nothing depends on it. Prefer a new version.

## 5. Dependencies

- `astro` is a peer dependency (`>=5`). `@astrojs/node` is pinned **exactly** to `10.1.1`: 10.1.2+
  imports `createRequestFromNodeRequest`, which only Astro 6.4+ exports, and hosts are on 6.3.
  Re-check before raising either.
- `@simplewebauthn/browser` + `@simplewebauthn/server` for passkeys; `sortablejs` for drag-reorder.
- `happy-dom` and `vitest` are dev-only. Keep the dependency list this short; every runtime
  dependency ships into every host.

## 6. Non-negotiables

- **The public site stays static and clean.** No editor code, CSS or attributes on public pages. A
  disabled integration must leave the host's build byte-identical.
- **Free on Cloudflare.** A site runs entirely in its owner's own GitHub and Cloudflare accounts,
  using only features with generous free tiers (static assets, Workers, D1, Workers Builds, GitHub
  Actions). No service run by the PageStack authors is required, and nothing is sent to them
  unless the person opts in (the welcome card's newsletter box). The npm update check sends nothing
  about the site and can be turned off. Content lives in the repo; the site store holds only the
  editor's own state. Any new feature names the free allowance it uses (docs/deploy/staying-free.md).
- **Smallest attack surface.** The public site is static files: no code runs on a public request
  except the form endpoint. No passwords are stored anywhere: people sign in with GitHub or a
  passkey. Secrets (the signing key, the GitHub App key, API keys) never go in the repo or the
  browser, and keys saved in Settings are write-only. Every editor route requires sign-in, except
  sign-in itself and setup before anything is connected; setup can only be completed by someone who
  proves, with their own GitHub sign-in, that the app is installed on the site's repo. Everything
  saved is validated. Security therefore rests on GitHub's and Cloudflare's: the docs tell owners
  to turn on two-factor sign-in for both.
- **Nothing site-specific.** No host names, class names, URLs or content in this package, its docs, CHANGELOG or ROADMAP (say "a host"). Vary it by option. Maintainers keep the list of sites that use PageStack outside this repo.
- **Never commit to a host's `main` from the editor** unless the host configured that branch
  explicitly. The `github` storage commits to `github.branch` and can open a PR instead.
- **Security before convenience.** `auth: 'none'` is refused in builds. New routes go behind the
  middleware. Validate every page on save (`validateDoc`). Treat uploaded files, rich text, form
  posts and anything fetched (release notes) as untrusted: client code shows them as text, never HTML.
- **The docs change with the code.** `docs/` is the full documentation (published at
  pagestack.dev/docs). A change people can see (an option, a field setting, a route, an editor
  screen) updates its page in the same commit. `test/docs.test.ts` fails on an option, field type,
  schema key, runtime export, environment variable or route with no docs, and on broken links
  between pages. Pages link to each other as relative `.md` files, so they read on GitHub too.
- **Keep the host contract stable.** `src/runtime.ts` exports, option names, route paths, the
  `data-ps-*` attributes, the page JSON shape, the form field conventions (`_form`, `_page`, `_next`, …)
  and the site store's keys are public API. Changing them
  is a major (or, pre-1.0, a clearly flagged minor) with a migration note.

## 7. Roadmap pointers

See `ROADMAP.md`.
