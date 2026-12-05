# Changelog

## 0.1.0-beta.31 — 2026-12-05

- **Users lists you under "Sign in with GitHub" on an organisation's repo.** GitHub leaves out people who reach a repository through an organisation (owners, teams) unless the App may read the organisation's members, so the list could come back empty. Whoever is looking is always listed now, and on an organisation's repo the screen says its members with write access can sign in too. New sites' Apps also ask to read the organisation's members, so the full list shows.
- Fixed the docs page "Deploy → Overview", whose front matter wasn't valid YAML and stopped pagestack.dev's docs from building. A test now checks every docs page.

## 0.1.0-beta.30 — 2026-12-05

- **Setup makes the App in the right place for an organisation's repo.** The editor asks GitHub whether the repo's owner is an organisation, and makes the site's App there if so. From Cloudflare that question often went unanswered (GitHub limits unsigned requests per address, and Workers share addresses), and setup then quietly made the App in your personal account, where it can't be installed on the organisation's repo. Now the setup page asks GitHub from your browser when the editor couldn't, and stops with a message if neither gets an answer.
- The update workflow runs the site's tests only if it has any (`npm test --if-present`).

## 0.1.0-beta.29 — 2026-12-05

- **After an update, the bell stops offering the version you just installed.** Its saved answer is tied to the version the editor runs, so a rebuilt editor asks again.
- **Check now** under Editor settings → Updates asks npm straight away (at most once a minute) instead of waiting for the next check.

## 0.1.0-beta.28 — 2026-12-05

- **One Settings area.** The gear opens it, with a list down the left in three groups: **Site** (the site's own settings, such as Site details and Theme), **People** (Users) and **Editor** (Form email, Spam protection, Editing address, GitHub, Updates). The Editor links jump within the page, and the list marks the section you're reading. On a narrow screen the list sits above the content.
- **Users lists the people who sign in with GitHub**: everyone with write access to the repository, read from GitHub each time, with you marked. They're still managed on GitHub; passkey people and invites are listed below them.

## 0.1.0-beta.27 — 2026-12-05

- **A tidier top bar.** The content (Pages, collections, Media) on the left. On the right: **Browse site ↗**, the bell, a gear menu (**Site settings**, and for admins **Users** and **Editor settings**) and a round avatar with your initial (who you're signed in as, and **Sign out**). The Inbox moved into the bell: **Open the inbox** is always at the bottom of it for admins, so cleared messages are a click away. The editor's **Settings** screen is now called **Editor settings**, so it isn't confused with **Site settings**.
- **The Update button adds its own workflow.** Cloudflare's Deploy button copies the starter without its `.github/` folder, so new sites had no update workflow. When **Update** finds none, the editor commits `.github/workflows/pagestack-update.yml` to the live branch and asks you to press **Update** again a minute later. (The starter's nightly rebuild workflow is also left out by Cloudflare's copy; add it by hand if you schedule posts.)
- **A form sent from a preview copy of the site** (another branch's preview) now says forms work on the site's main address, instead of mentioning the editor.
- Docs: the Deploy button's setup page step by step, as it really goes (connect GitHub, then **Back**, tick **private**, name the site), and `session: false` in `astro.config.mjs`: without it the Cloudflare adapter adds a `SESSION` KV binding and Cloudflare's preview builds fail.

Nothing to change in a site that's already on beta.26 and has `session: false`.

## 0.1.0-beta.26 — 2026-12-05

**Breaking: anyone can set up a site on their own free GitHub and Cloudflare accounts.** Existing sites need the migration below.

- **One Cloudflare Worker per site.** With `@astrojs/cloudflare`, Cloudflare serves every public page as a static file (free, unlimited, no code runs) and the Worker runs only for `/edit`, `/edit/*`, `/api/editor/*` and `/api/pagestack/*` (`assets.run_worker_first`, set by the integration). The public HTML is the same as a plain build. A `_headers` rule keeps `*.workers.dev` addresses out of search results. The separate editor Worker, its gate (`src/server/gate.ts`) and the Cloudflare Pages public site are no longer needed.
- **The editor keeps its own state in a D1 database** bound as `PAGESTACK_DB` (on Node and in dev, `.pagestack/site.json`): settings, the signing key, the GitHub App, the people list and form submissions. Never site content. A deployment without the binding, such as a preview of another branch, has no editor: you edit on one address.
- **Setup page, `/edit/setup`.** Connect GitHub creates a GitHub App from a manifest in your own account or organization, scoped to the site's repo. The first person to finish, proving with their own GitHub sign-in that the app is installed on the repo the site was built from, connects the site. Saves then use the app's one-hour, one-repo tokens. `GITHUB_TOKEN` still works and wins when set. `github.repo` is optional: it's read from `git remote get-url origin` at build time.
- **Sign in with GitHub.** Anyone with write access to the repo signs in as an admin, checked against GitHub. Passkeys stay for invited people who don't use GitHub, and GitHub people can add one in Settings.
- **`EDITOR_SECRET` is optional on Cloudflare**: without it a signing key is generated and kept in the database.
- **One editing address.** The editor answers on the address it was set up on, changed in Settings → Editing address; other hosts redirect there.
- **Live list pages moved to `/edit/live/<path>`.** `liveRoutes` pages and Browse's live frames are no longer served at their public path, which is always static now.
- **Forms**: `POST /api/pagestack/form` saves every submission to a new **Inbox** (`/edit/inbox`), then emails it through Resend or Cloudflare email if set up, then calls `FORM_WEBHOOK_URL` / `NEWSLETTER_WEBHOOK_URL`. Origin check, size limit, per-address rate limit, honeypot, minimum fill time and Turnstile.
- **Settings** (`/edit/settings`, admins): email (Inbox only, Cloudflare email, or Resend with a pasted key; keys are write-only), a test email, the Turnstile secret, the editing address, GitHub, updates.
- **Updates**: the editor asks npm for the newest version (at most every 6 hours, sends nothing about the site, can be turned off). A bell in the top bar shows it with its release notes, from a new `pagestack.releases` field in package.json. Breaking releases are flagged and can't be installed with one click; others install with **Update**, which runs the site's `pagestack-update.yml` workflow (the starter ships it): install, build, test, commit only if all pass.
- **Upgrades page** (`/edit/upgrades`) and a welcome card after setup with an optional, unticked newsletter box. Nothing is sent unless it's ticked.
- **A plain message when a site outgrows Cloudflare's free plan** (more than 50 outside requests, or too much CPU, in one request) instead of a bare error.
- **Removed**: the `usersFile` option, `editor-users.json`, `EDITOR_DATA_KEY` and its encryption (beta.25). People are no longer in the repo at all.

### Migrating a site from beta.25

1. `npm install @pirateandfox/pagestack@0.1.0-beta.26 @astrojs/cloudflare --save-exact`.
2. Build the whole site with the editor: `"build": "EDITOR=1 astro build"`, with the Cloudflare adapter in `astro.config.mjs` whenever `EDITOR=1`, `storage: 'github'`, `auth: 'passkey'`, and `session: false` at the top level of the config (otherwise the adapter adds a `SESSION` KV binding and Cloudflare's preview builds fail).
3. One `wrangler.jsonc`: `"assets": { "directory": "./dist/client", "binding": "ASSETS" }`, `"d1_databases": [{ "binding": "PAGESTACK_DB", "database_name": "<site>" }]` (create it with `npx wrangler d1 create <site>`), `"previews": {}`. Remove any `run_worker_first` you set; the integration sets it.
4. Point the site's forms at `/api/pagestack/form` and remove the old form function. Any other Pages Function (`functions/`) doesn't run on a Worker: rewrite it as an Astro endpoint with `export const prerender = false` (for example `src/pages/api/geo.ts`) and add its path to `assets.run_worker_first` in `wrangler.jsonc`. The integration keeps paths you list there.
5. Connect the repo in Cloudflare (Workers → the Worker → Settings → Builds) and deploy. Check the public site on its `workers.dev` address; the old site keeps serving the domain meanwhile.
6. Move the custom domain from the old Pages project to the new Worker.
7. Open `/edit` on the custom domain (passkeys belong to the address they were made on, so set up where people will edit) and Connect GitHub. Re-invite passkey people from Users.
8. Once it works, delete `GITHUB_TOKEN`, `EDITOR_DATA_KEY` and `editor-users.json`, and retire the old editor Worker and the Pages project.

## 0.1.0-beta.25 — 2026-12-04

- **Names and emails can be kept out of a public repo.** Set a new secret, `EDITOR_DATA_KEY` (32+ random characters), on the editor's server, and the editor encrypts every name, email and passkey label in `editor-users.json`, including pending invites. Commit messages then name people by user id (`Edited by u_3f9a2c…`), and the history and Go live screens turn the id back into the name for people signed in. AES-256-GCM, with keys derived by HKDF and an IV derived from each value, so saving the file changes only what really changed. Without the key nothing changes. With it, a file written before is read as it is and encrypted the next time it is saved. A missing, short or wrong key shows a setup page instead of an error. Keep a copy: without it the file can't be read. See docs, Sign-in, "Names and emails in a public repo".
- **`editor-users.json` gains `former`**: the ids and names of people who have been removed, so the history can still name them. Encrypted like the rest when the key is set. Older versions ignore it.
- **Page and item history name the person who saved**, from the commit message, instead of the GitHub account that owns the token, which was the same name on every line.

## 0.1.0-beta.24 — 2026-12-04

- **Docs: Go live.** Six new pages on putting a starter site online for free, by hand in each service's dashboard: connecting the repo to Cloudflare Pages, forms through Resend with a sending-only key and Turnstile against spam, moving the domain's DNS to Cloudflare without losing its email records, handing a site over to its owner, and prompts for Claude Code that never need an access key. No code changes.

## 0.1.0-beta.23 — 2026-11-30

- **Full documentation in `docs/`.** 33 pages: getting started, building a site (pages, blocks, every field type and setting, collections, item previews, globals, live list pages, media, sample content), a guide for the people who edit, deploying (GitHub storage and publishing, Cloudflare Workers, Node, sign-in, automation) and a reference (every option, the runtime and live APIs, environment variables, the command line, routes, security). They ship in the npm package and will be published at pagestack.dev/docs. The README's guide is now a short introduction that links to them.
- `test/docs.test.ts` fails when an option, field type, field setting, schema key, runtime export, environment variable, CLI flag or route has no docs, when a documented option no longer exists, or when a link between pages breaks.
- `interactiveSelector` and `liveRoutes` were missing from the README's options table; both are in the new reference. `liveRoutes` is in the options' JSDoc too.

## 0.1.0-beta.22 — 2026-11-29

- **Globals in the editor show what is saved, through `liveGlobal`.** A component that imported a global (`import menus from '../data/menus.json'`) got the copy built into the editor, so on a deployed editor the header, footer and banners in previews, Browse and `liveRoutes` pages showed the global as of the editor's last deploy. A change saved since, in the editor's global screen, by a commit or by an automation, showed on the public site but not in the editor. New in `@pirateandfox/pagestack/live`: `liveGlobal(id, importedFile)` returns the file as stored now inside an editor request, and the imported file everywhere else, so the public build is unchanged. A missing or invalid stored file also gives the imported file. On GitHub storage all globals are read in one request and kept until the branch moves. Hosts opt in by switching their imports; see README, "Globals in the editor". Changes to a site's code still need the editor redeployed.
- **`examples/bakery`** reads `site` through `liveGlobal`.

## 0.1.0-beta.21 — 2026-11-28

- **An item's title can always be edited.** In the page view the Title box was hidden, and the title could only be edited by clicking it on the page, which needs the site's layout to mark it with `itemField(editing, 'title')`. A layout that didn't left the title uneditable there. Now the Title box shows above the page whenever the page has no editable title. Sites should still mark their heading, so the title is edited in place.
- **Collection lists in date order, with Upcoming and Past tabs for events.** A list used to sort only by a field named `date`, so a collection dated by another field (events by `start`) came out in file order. It now uses `list.date`, else `date`, else the first date field. Each item shows its date with the weekday and time. A new optional `list` on a collection (type `CollectionList` in the runtime): `order: 'upcoming'` lists soonest first, and moves anything dated before today, by the editor's clock, to a Past tab. `repeats(data, now)` lets the site say an item repeats, how often (shown as a label) and its next date, which it is listed by. See README, "Collection lists". Without `list`, posts are listed as before. `GET /api/editor/collection/<id>` returns items in that order, with `date` taken from the list's field and `repeats` on repeating items.

## 0.1.0-beta.20 — 2026-11-27

- **`@pirateandfox/pagestack/live` has TypeScript types.** `live.d.mts` declares `liveEntries()` and a `LiveEntry` type, so `astro check` no longer reports the import as untyped. Hosts that added their own `declare module '@pirateandfox/pagestack/live'` can delete it. No runtime change.

## 0.1.0-beta.19 — 2026-11-26

- **A new item's date is the editor's time, not the server's.** The first date field started as the server's UTC time, hours out, and in the evening tomorrow; when it was required nobody was asked to correct it. `POST /api/editor/collection/<id>` takes an optional `now` (local time, `"2026-11-24T18:49:35"`).
- **A new list row stores what it shows.** Its defaults and a dropdown's first choice were displayed but not saved, so a row left on "Cancelled" was saved without it. Rows already saved that way are unchanged: mark the field `required` (that writes it on the next save) or give it a default in the schema.
- `CHANGELOG.md` is in the npm package.

## 0.1.0-beta.18 — 2026-11-24

- **Required fields.** `required: true` on any field: the form stars it, and Save says what is missing, opens it and is refused, by the API too. A cleared field the site's Astro schema insists on used to stop the next build. In collections drafts are checked as well, because Astro checks every file, and **Add** asks for what it can't fill in itself (new items could break the build before anyone had opened them). Pages are checked unless they are drafts. Opt-in; hosts should mark the fields their schemas require. `POST /api/editor/collection/<id>` takes an optional `data`.
- **Saving a page no longer takes the cursor out of the field.** The sidebar was redrawn after every save and an edit on the page was ended, so what you typed next went nowhere, and Backspace deleted the selected block.
- **Text typed while a save is running is kept as unsaved.** It was shown as saved, and its recovery copy dropped, though only the earlier text had been sent: on pages, collection items and globals. A second save asked for meanwhile waits for the first; it used to be refused as a conflict.
- ⌘S saves a value still being typed (a number, a date, tags). It used to save what was there before.
- Clearing a number in a collection item now clears it; the old value used to stay in the file.
- The image picker opens above a dialog, and Escape closes the picker first.
- **`examples/bakery`**: a news post's date is required.
- **The editor stays within the 50 requests a page that Cloudflare's free plan allows, however big the site.** Above about 45 files `/edit` and other screens returned a 500, because each file cost a GitHub request. Now:
  - A folder is read in one request, pages in subfolders included: the Pages screen, collections, the page editor, sample content, and the check for where an image is used.
  - A save of many files makes a fixed handful of requests: hiding or deleting sample content, and updating a synced pattern on every page. Checking that the files haven't changed meanwhile costs one request per 50.
  - The media library lists all folders in a few requests; each folder used to cost two.
- When GitHub can't return a folder in one answer, its files are read 50 per request, never one by one. If GitHub refuses GraphQL (token, rate limit), the error says so. A stand-in GitHub API (`EDITOR_GITHUB_API`) must now answer `/graphql`.
- A file over 1 MB can be read at a past revision and in a conditional save (its text came back empty).
- **Post pages no longer go blank in dev.** Once a list page, the editor or a preview had been opened, `liveEntries` gave stored entries to everything in the process, the site's `getStaticPaths` included. Those entries have no rendered HTML, so post pages that use `liveEntries` showed no body. Stored entries now reach only the requests they are meant for: live pages, the editor and its previews. Other on-demand routes of the site get `null`, as documented, and so can't show unpublished work.
- Storage adapters: `readDir` and `readDirs` are required, `readDirs` takes a `depth` for subfolders, and `readFiles` and `listTree` are new.

## 0.1.0-beta.17 — 2026-11-24

- **Checkboxes for several values: the `multiselect` field.** It shows its `options` as checkboxes and stores an array of the ticked values, in option order (`repeatsOn: [mon, wed]`). Values no longer offered stay ticked, marked "(current)", until someone unticks them.
- **Conditional fields: `showIf`.** Any field can be shown only when another has a certain value: `showIf: { field: 'repeats', not: '' }`. It takes `is` and `not` (one value or several), or neither for "has a value", and works in every form and within a list's rows. It only changes the form: hidden values are kept.
- In a list row, choosing a blank option of a `select` that has a default now sticks; the default used to come back.
- Both are opt-in, and existing schemas need no changes. New in the runtime: the `ShowIf` type.
- **`examples/bakery`**: a day marked closed hides its hours field.

## 0.1.0-beta.16 — 2026-11-15

- **Hide or delete sample content.** A starter or theme can mark its sample pages (`"sample": true` in the page JSON) and posts (`sample: true` in front matter). While any are on the site, admins see a notice on the Pages screen with **Hide sample content** (they become drafts, kept in the editor to copy from; a sample home page moves to a `sample-home` draft and the host's replacement takes its place) and **Delete sample content** (they're removed; the confirmation lists them all). Each is one commit. A host can set the replacement home page and reset globals with them through a new optional `sampleContent` export (type `SampleContent` in the runtime). Images are never touched. Saving a sample from the editor drops its mark, so anything someone has edited is theirs and is left alone. Marked pages show a **Sample** pill in the page list. Sites without marked content see no change.
- **Add block goes after the selected block, as in WordPress.** With a section that holds blocks selected (a logo strip, a feature grid), the top bar's **Add block** button and the `/` key put the new block *inside* it, at the end. They now put it right after the selected block, beside it, and the panel says where ("Adding to the page"). To add inside a section, use the **Add block** button on that section's toolbar, as before. With nothing selected, new blocks still go at the end of the page.

## 0.1.0-beta.15 — 2026-11-14

- **Escape really cancels an in-page edit.** Text typed and then cancelled with Escape disappeared from the page but stayed in the draft, so Save lit up and the cancelled words were saved. Escape now puts the draft back as it was before the edit.
- README: a section on bold and italic in headings (`marks`), with how to render it and where to strip the tags.

## 0.1.0-beta.14 — 2026-11-14

- **Bold and italic in headings.** A `text` field with `marks: true` allows bold and italic, as a WordPress heading does. Clicking it on the page shows a small **B** / **I** bar (⌘B / ⌘I work too), the sidebar shows a one-line field with the same two buttons, and pasting keeps bold and italic and drops everything else. The value is HTML holding only `<strong>` and `<em>`, cleaned to exactly that on save; render it with `set:html`. Fields without `marks` are unchanged, so existing sites see no difference until they opt in.
- **`examples/bakery`**: section titles use `marks`. The hero's separate *Word in italics* field is gone; its title is now `Bread worth getting up <em>early</em> for`.

## 0.1.0-beta.13 — 2026-11-13

- **Only admins can publish.** With `github.live`, **Publish changes** puts staging live for admins only. Editors still see the count and the list of what's waiting, with a note that an admin publishes it; the API refuses them (403).
- **Withdraw an invite.** The Users screen lists invite links nobody has used yet (who, role, time left, who sent it), each with **Withdraw**: the link stops working at once. Invites made there are recorded in the users file (`invites`); used, withdrawn and expired ones drop off. Links from the `pagestack-invite` CLI aren't listed.
- **Signing out is a POST.** The Sign out links are now small forms, and the editor menu posts. A GET to `/api/editor/auth/logout` only shows a Sign out button, so a link on another site can't sign anyone out.
- **No lost changes to the users file.** Enrolling, inviting, changing a role and removing someone now read, change and save the file as one step: if another change landed in between, the file is read again and the change re-applied. Storage adapters gained a conditional commit (`expect`, throwing `StaleWrite`).
- Astro's dev toolbar no longer shows inside the editor's preview.
- Hosts: the message for a used invite link is now "This invite link has already been used or was withdrawn."

## 0.1.0-beta.12 — 2026-11-13

- **Site pages on a deployed editor need sign-in, and open in Browse.** The editor's build carries a copy of every site page, and Cloudflare served those files before the editor's code ran: anyone could read them (saved work included, for pages rebuilt from a staging branch), and opening one showed no editor bar. On Cloudflare, editor builds now route everything except hashed build assets through the editor's Worker (`assets.run_worker_first` is set in the generated `dist/server/wrangler.json`, unless the host set it) and PageStack wraps the adapter's entry: a page opened directly goes to Browse, a page loaded any other way needs a session. Styles, scripts, images and fonts are served as before. Hosts change nothing.
- **A deployed editor missing `GITHUB_TOKEN` or `EDITOR_SECRET` says so** on every editor page, instead of a 500.
- The editor's copies of site pages are sent with `X-Robots-Tag: noindex`.
- **Saving in dev no longer reloads the editor.** A save writes files the site's routes import, and Vite answered with a full reload of every open page, which threw away the selection and undo history. Reloads caused by the editor's own writes are now dropped.
- Editor pages have a favicon (the PageStack mark).
- **`examples/bakery`**: Crumb & Co., an invented bakery site to try the editor on (`npm run dev:editor`).
- `@astrojs/cloudflare` is now an optional peer dependency.
- Repo: MIT `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, issue templates; tests run only from `test/`.

## 0.1.0-beta.11 — 2026-11-13

**Security fixes. Upgrade before inviting people.**

- **Rich text could carry a script past the sanitiser.** Its tag reader disagreed with browsers about where an unquoted attribute value ends, so a crafted `<img … onerror=…>` saved by any editor came through unchanged and ran in an admin's editor (and on the public site after a publish). Tags are now read the way the HTML spec's tokenizer reads them, and anything not plainly written is rebuilt from what was read. A new test runs the sanitiser's output through a spec HTML parser (`parse5`, dev only) with known bypasses and 20,000 generated tags. Inline SVG fields had the same problem and get the same fix.
- **No inline event handlers anywhere on the editor's origin**: `script-src-attr 'none'` on every editor response, preview and live page, and (new) on the site's built pages the editor serves, through a block appended to the editor build's static `_headers` file. Those pages also get the site-scripts-only rule.
- **Invite links can't be used twice**, even after the person or the passkey made from them is removed: used invite ids are kept in the users file (`usedInvites`).
- **Removing a passkey ends the sessions it opened.** Sessions now name their passkey and stop working when it is gone (sessions from before this release last until they expire).
- **Removed `/api/editor/asset/*`**, a debugging route that let any signed-in editor read any file in the repo, `editor-users.json` included.
- Sign-in reads the users file through the cache, and a lookup that misses re-reads at most every 5 s, so unauthenticated requests can't spend the GitHub token's quota.
- The uploads route checks that the person still exists, not just the cookie's signature.
- Commit subjects sent by the client are cut to one line and can't claim "Edited by" someone else.
- Sign-in errors no longer echo internal error text. The proxy shared secret is compared in constant time.

- **Ready to publish switch** replaces the Publish / Switch to draft / Save draft / Update buttons on pages and collection items. Flipping it saves straight away and says what it means; Save is always "Save". Without `github.live` the switch reads **Published**. A page only asks before turning into a draft when that takes it off the site at the next build.
- **Go live is now labelled "Publish changes"**, so "publish" always means the public site. Element ids are unchanged (`#ps-live`); `#ps-publish`, `#ps-item-publish` and `#ps-item-draft` are gone (use `#ps-ready` / `#ps-item-ready`, or click `#ps-ready-wrap` / `#ps-item-ready-wrap`).

## 0.1.0-beta.10 — 2026-11-12

- **Faster first load of live pages and previews.** Live collections now load together, pinned to the branch head, in one GitHub GraphQL request instead of a listing plus one request per file (on one real site: 70 requests and about 10 s on a fresh server, now 11 requests and under 5 s locally). Falls back to the REST reads when GraphQL isn't available. New optional storage method `readDirs(paths, ref)`.
- **Browse shows when a page is loading**: a moving strip under the bar and "Loading page…", instead of a blank frame.

## 0.1.0-beta.9 — 2026-11-12

- **Browse site** (`/edit/site`): the site as visitors see it, with a bar on top. Click around; **Edit this page** opens the editor for what's showing, and the editor's **View on site** comes back. Pages and items with a `previews` layout show their latest saved version; other pages show the editor's built copy, and the bar warns when something has been saved since that build. Back and Forward work. The View buttons across the editor now open Browse, and the nav's "View site ↗" is now "Browse site".
- **Live list pages** (`liveRoutes`): in the editor's build only, the named pages render on request, reading collections from storage through the new `@pirateandfox/pagestack/live` export (`liveEntries`). A new or edited item shows in them straight away. The public build is unchanged. Opened directly on a deployed editor, they land in Browse.
- Storage adapters gain optional `readDir`, `head` and `lastChange`. On GitHub, `readDir` caches file contents by blob hash.
- `site` is now a reserved page slug (`/edit/site` is Browse).

## 0.1.0-beta.8 — 2026-11-11

**Breaking, for host sites:** everything the editor puts on a page now uses the `ps` prefix instead of `ase`, from the editor's old name: `data-ps-node`, `data-ps-field`, `data-ps-field-type`, `data-ps-id`, `.ps-*` classes, `window.__PS_*__`. Hosts that only use `nodeAttrs` / `fieldAttrs` / `itemField` need nothing. Hosts that write the attributes by hand, or tests that select `.ase-*`, replace `ase` with `ps` (`data-ase-` → `data-ps-`, `.ase-` → `.ps-`). Editors are signed out once (the session cookie is now `ps_session`).

**Also changed:** the editor is off unless asked for. `astro dev` alone no longer includes it; use `EDITOR=dev astro dev` (or `EDITOR=1`). A host passing `enabled` is unaffected.

- **Go live**: with `github.live`, saves wait on the staging branch and a Go live button on every screen puts them on the live branch in one step, with the list of changes and a link to the staging site (`github.stagingUrl`). Fast-forward when possible, a merge commit when someone committed to live directly, and a clear refusal on a conflict. Saving then says "Use Go live to put it on the site."
- **Collection items**: Change URL (with a redirect), Revisions with Restore, and Delete, from a ⋮ menu.
- **Adding blocks on the page**: a + beside each block, and `/` in an empty one, add a paragraph, heading, list, quote, image or table. A block added and left untouched goes away again.
- **Lists and quotes are edited in place**, like paragraphs: flat bulleted and numbered lists, and one-paragraph quotes. Nested lists, task lists and tables still open the Markdown.
- **Third-party scripts stay out of the block editor's preview**: the site's own scripts run, scripts from other origins are refused (`previewScripts: 'all'` to allow them). The item frame no longer loads the site's scripts at all, which also ends a console error per script.

## 0.1.0-beta.7 — 2026-11-09

- **Collection items on their own page**: with `previews: { <collection>: './Layout.astro' }`, an item opens in the site's layout and is edited in place: title and fields, paragraphs and headings (back to Markdown, only that block's lines change), images, with Page / Markdown views and Preview in a tab. New runtime export `itemField` and type `ItemPreviewProps`. The frame is sandboxed, so the site's own scripts (analytics, spam checks) don't run in the editor.
- **Uploads show in a deployed editor**: images uploaded or committed after the editor was built were 404s on Workers (the static 404 page answered before any editor code ran). They are now served from the repo to signed-in editors by a route at the uploads URL. Storage adapters gain `asset(path)`.
- Image fields redraw after a pick in the item and global editors (they used to show "No image" until a reload). `altField` on an `asUrl` image field takes the alt text from the picker.
- Passkeys must verify the user (Touch ID, PIN). The request said "preferred" while the check required it, so an authenticator that skipped it was refused with a confusing error.
- The item editor's title is the large heading it was meant to be (an invalid `font` shorthand was ignored).

## 0.1.0-beta.6 — 2026-11-06

- **`pages: false`** for a site with no block pages: `renderer` becomes optional, and the Pages screen and Add page go away.
- **New collection items** start from each field's `default`, so required frontmatter is there. `create: false` on a collection hides Add.
- Prerendered routes skip the middleware, so a build no longer needs `EDITOR_SECRET`.

## 0.1.0-beta.5 — 2026-11-05

A WordPress block-editor user should feel at home. Everything is additive: pages, options, routes, `data-ase-*` and `editor-users.json` keep working unchanged, and a site that adopts none of this builds byte-identically.

- **Pages screen** at `/edit`: search, status, add, copy, delete. Add page takes a title, an auto slug, and a starting point (blank, a copy of a page, or a host template). Slugs are checked for duplicates, reserved paths and the site's own routes. A new page needs the host's catch-all route (see README).
- **Draft / Publish**: optional `status: 'draft'` in the page JSON. Absent means published, so existing pages are unaffected. `staticPages()` (new runtime export) leaves drafts out of the build.
- **Change URL** moves the file and adds a 301 to `public/_redirects` (if that file exists) in one commit. **Revisions** lists the git history of a page; picking one loads it as an undoable draft. **Delete page** removes the file in one commit, so it can be recovered from git.
- **Block inserter**: searchable panel with categories (`category`, `keywords` on a schema) and a Patterns tab. Save any block as a pattern, kept in the repo. `+` between sections, an empty-page prompt, breadcrumbs, a block ⋮ menu, copy/paste across pages, keyboard shortcuts.
- **Document Overview**: List View can move blocks between containers; blocks can also be dragged on the canvas.
- **Rich text**: toolbar and link popover both inline and in the sidebar, with an HTML view. Pasted content is cleaned.
- **Previews**: real device widths (1280 / 1024 / 390) scaled to fit, plus Preview in a new tab that renders the unsaved draft.
- **Global content**: `globals` in the sections module describes JSON files (menus, footer links) edited at `/edit/global/<id>`. New `list` field type for repeatable rows, `asUrl` on image fields.
- **Host hooks**, all optional: `pageFields`, `templates`, `globals` exports; `reservedSlugs`, `redirectsFile`, `patternsFile` options.
- **Security**: every value is cleaned on save, not only rich text: all field types, keys outside the schema, titles, descriptions, `attrs` and Markdown. Unchanged content stays byte-identical. Select, number, boolean and color values are checked against their type. SVG fields and uploads go through an allowlist. Uploads are judged by their bytes, not their claimed type.
- **Roles**: `admin` and `editor` (no `role` in `editor-users.json` means admin). Only admins invite, manage people, and write raw HTML in `code` fields; editors can't damage what an admin put there. Users screen at `/edit/users`: change roles, remove people or single passkeys. The last admin is protected. Removing someone ends their sessions within seconds.
- **Invites** moved from `/edit` to `/edit/users`. Invites from the screen default to Editor; `pagestack-invite` from the CLI creates admins, so you can always get back in.
- **Hardening**: login rate limit (30 attempts per 5 minutes per IP, per server instance; `clientIpHeader` option behind a proxy), cross-site writes refused, security headers on all editor routes, open redirect after login closed, the Preview tab sandboxed away from the session, `none-behind-proxy` refuses requests with no identity in a build (optional `EDITOR_PROXY_SECRET`).
- **Media library** at `/edit/media`: browse, search, upload, see where an image is used, delete. Large photos are scaled to 2400px in the browser.
- **Date fields** with no time stay day-only (`time: false`, or any stored `2026-11-05`).
- **Posts**: `collections` in the sections module describes Markdown folders, edited at `/edit/collection/<id>`: frontmatter form, Markdown with toolbar and live preview, drafts. New `date` and `tags` field types. Untouched frontmatter keeps its exact formatting.
- **Synced patterns**: copies stay linked and "Update all copies" rewrites them in one commit. Pages stay plain JSON, so the build needs no lookup.
- **Block transforms** ("Turn into…", optional `transforms` on a schema) and `/` in an empty block to open the inserter, with the pick replacing that block.
- **Cloudflare Workers**: runs on workerd with `@astrojs/cloudflare`. Uploads now wait on a `pagestack-uploads` branch instead of in memory, so an upload and the save after it can reach different instances and a restart loses nothing. `pendingAsset` is now async.
- **Requires** Astro 7.2.1+ and Node 22.23.4+; `@astrojs/node` 11.1.11. This clears Astro's AVIF remote code execution advisory and the others against 6.x.
- **Storage**: `commit()` accepts `deletes`; adapters add `history()` and `readAt()`.
- Fixes: toolbar text could be saved into headings (the toolbar is now an overlay); sidebar fields lost focus while typing; a debounced edit could swallow an undo step; `moveNode` used a stale path when moving between lists; "Blank container" no longer assumes a `container` type; the 840px "desktop" preview was not desktop width.

## 0.1.0-beta.4 — 2026-11-04

- First npm release as **`@pirateandfox/pagestack`** (`npm install @pirateandfox/pagestack@beta`). The bare `pagestack` is blocked by npm's similarity rule against an unrelated `page-stack`, and the `pagestack` org name was taken; beta.3 was tagged as `@pagestack/astro` but never published. Imports are `@pirateandfox/pagestack` and `@pirateandfox/pagestack/runtime`; the integration is still named `pagestack` and the CLI `pagestack-invite`.

## 0.1.0-beta.2 — 2026-11-03

- Renamed to **PageStack**: package `pagestack`, integration `pagestack`, CLI `pagestack-invite`, imports `pagestack/runtime` and `pagestack/core/*`. No behaviour change.

## 0.1.0-beta.1 — 2026-11-03

First tagged release, extracted with its history from the site it was first built for.

- Integration: `/edit`, `/edit/login`, `/edit/enroll`, `/edit/preview/*`, `/api/editor/*` routes; static build untouched unless `EDITOR=1`.
- Editor: section tree, schema-driven inspector, inline text editing, image picker + uploads, presets ("Add section"), reorder / duplicate / delete, undo/redo, drafts, page settings.
- Storage: local working tree (dev) or one GitHub commit per save (optional PR), hash check against concurrent saves.
- Auth: passkeys with one-time invite links, stateless HMAC challenges, signed cookie sessions.
- New: `interactiveSelector` option replaces a hard-coded list of host-site class names.
