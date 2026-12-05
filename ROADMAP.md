# Roadmap

What we plan for the editor, roughly in order. Items move to the CHANGELOG when they ship.
Host sites pin an npm version and bump when they want a new one.

## Now (0.1 betas)

- [x] Extract from the first host site; nothing site-specific left (`interactiveSelector` option).
- [x] Name: **PageStack** (`@pirateandfox/pagestack` on npm, GitHub `pirateandfox/pagestack`; bare `pagestack` and a `@pagestack` org were both unavailable).
- [x] Internal prefix renamed from `ase` (the old name) to `ps` (0.1.0-beta.8).
- [x] **Add / delete page** from `/edit`, drafts and Publish, one dynamic route over `src/content/pages/**/*.json` (`staticPages`).
- [x] Rich-text sanitising on save.
- [x] **Hardening**: login rate limiting, upload validation, resizing and size cap, removing users and passkeys, roles, CSRF and header protection.
- [x] **Cloudflare adapter** runs on workerd locally, against a stand-in for the GitHub API.
- [x] Deploy to a real Worker with a real repo, and sign in with a passkey there (2026-11).
- [x] **Dev default off**: hosts enable the editor explicitly (`EDITOR=dev astro dev`) so plain `npm run dev` never writes content.

## Next

- [x] **Go live / staging branch** (`github.live`): saves commit to staging, a branch preview shows them, Go live fast-forwards (or merges into) the live branch. Many saves, one production build.
- [ ] **Build coalescing** guidance: GitHub Action with `concurrency: cancel-in-progress` so a burst of saves is one deploy.
- [x] **Change URL**: move + delete + a line in the host's redirects file, one commit.
- [x] **Page templates**: start from a copy of a page, or from host-defined starters.
- [x] **Global content**: `globals` JSON files with their own fields, repeatable rows via the `list` field.
- [x] **Media library screen**.
- [x] **Blog posts**: Markdown collections (frontmatter form + body with live preview).
- [x] A visual body editor: collection items edited on their own page (`previews`).
- [x] Change URL and revisions for collection items.
- [x] Adding blocks from the page (+ and `/`), lists and quotes edited in place.
- [x] Third-party scripts kept out of the block-page preview (`previewScripts`).
- [x] **Browse site**: the site with an editor bar, Edit this page / View on site, a notice on pages older than the last save.
- [x] **Live list pages** (`liveRoutes`) on the editor's server, so new items show before a rebuild.
- [x] **Live globals** (`liveGlobal`): headers and footers in the editor show the saved menus and site details, not the deploy-time copy.
- [ ] Rebuild the editor after Go live, so its remaining built copies catch up on their own.
- [ ] A group field for nested frontmatter; reading collection fields from the host's Astro schema.
- [x] **Synced patterns**, written to every copy in one commit.
- [x] **Block transforms** and `/` in an empty block.
- [ ] A content security policy that restricts scripts in the editor; hosts' preview scripts need thought first.

- [x] Site pages on a deployed editor need sign-in, and open in Browse (Cloudflare).
- [x] Bold and italic inside single-line text fields (headings), as in WordPress (`marks: true`).
- [ ] Image fields that store width and height, so pages don't shift as images load.
- [x] Hide Astro's dev toolbar inside the editor's preview.
- [x] Admin-only Publish changes; withdraw an unused invite; logout by POST only; no lost writes to the users file.

## Anyone can set up a site (0.1.0-beta.26)

- [x] **One Worker per site**: static assets for every public page, the Worker only for `/edit` and forms.
- [x] **Setup page**: Connect GitHub creates a GitHub App from a manifest in the owner's account; first to prove access to the repo claims the site.
- [x] **Sign in with GitHub** (anyone who can write to the repo); passkeys stay for invited people.
- [x] The editor's own state (settings, people, keys, submissions) in D1, not the repo.
- [x] **Forms**: inbox in the editor, email through Resend or Cloudflare, Turnstile.
- [x] **Updates**: bell, release notes, breaking changes flagged, one-click update through the site's own GitHub Action.
- [x] A clear message when a site outgrows Cloudflare's free plan.
- [ ] Deploy to Cloudflare button on the starter, tested from a brand-new account.
- [ ] "Start a site" on pagestack.dev.
- [ ] Forms straight into a CRM (Stack) as an option.
- [ ] Collections of thousands of items: list them a page at a time, so one request never needs more than the free plan's 50 outside requests.

## Before 1.0

- [ ] A week of real use of Go live on a production site.
- [ ] Table editing on the page (tables open the Markdown today).

## Later / ideas

- **Multilingual sites**: sibling documents per locale, a language switcher in the editor.
- Per-field history and "who changed what" from git log.
- Scheduled publish (commit now, merge at a time) via a GitHub Action.
- Image focal point + crop presets.
- Multi-site: one editor deployment, several repos.
- **Comments on posts**, for sites moving from WordPress whose blogs are still in use. Approved comments are files in the host's repo, built into each post, so the site stays static. Holding new comments for approval is a separate comment service today; it could move into each site's own Worker and D1 later.

## Non-goals

- Content anywhere but the repo. (The editor's own state lives in the site's D1 database.)
- Requiring any service run by the PageStack authors, or anything beyond the free plans of GitHub and Cloudflare.
- Passwords.
- Rendering with anything other than the host site's own Astro components.
- Loading editor code on public pages.
