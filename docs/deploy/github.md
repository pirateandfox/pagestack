---
title: GitHub storage, staging and publishing
description: How the deployed editor connects to GitHub, how it reads and commits, the three ways saves can go, and using a token instead of the site's GitHub app.
sidebar:
  order: 2
---

## Storage

The [`storage`](../reference/options.md#storage) option decides where the editor reads and writes:

| | `local` | `github` |
|---|---|---|
| Default | in `astro dev` | in a build |
| Reads | your working tree | the GitHub API, on `github.branch` |
| Saves | write the file; you commit it | one commit per save |
| Uploads | written into `uploadsDir` | kept on a `pagestack-uploads` branch until the next save commits them |

A save is always **one commit**, whatever it touches: a page, a moved page and its redirect, a
synced pattern and every page that has a copy. It's made with the Git Data API (blobs, a tree, a
commit, then the branch moves), so a save can't half happen.

The repo is `github.repo`, or, when that's left out, the repo the site was built from: the build
reads `git remote get-url origin` and keeps only `owner/name`.

## Connecting GitHub

On a deployed site with GitHub storage, the editor needs a way to write to the repo. The usual one
is the site's own **GitHub app**, made from the editor in a minute:

1. A new site's `/edit` opens **Set up your site's editor**. Click **Connect GitHub**.
2. GitHub makes an app for this site from a manifest the editor sends: in your account, or in the
   organization that owns the repo. Click **Create GitHub App**.
3. Install it on the site's repo only (**Only select repositories**), and authorize it if asked.
4. Back in the editor, it checks with your GitHub sign-in that the app is installed on the repo the
   site was built from. If it is, the site is connected and you're signed in as an admin.

The first person to finish this connects the site. Only someone who can install apps on the repo can
finish it, so nobody else can claim a new site by opening its `/edit` first.

What the app may do: read and write the repo's contents and pull requests, and start its workflows
(for [updates](../editor/inbox-and-settings.md#updates)). It reads your email address to fill in the
welcome card. It sees no other repo.

Its private key is kept in the editor's storage (the site's D1 database), never in the repo or a
browser. The editor uses it to get an installation token, which lasts an hour and works only on this
one repo, and gets a new one when it runs out.

**Editor settings → GitHub** links to the app on GitHub and has **Disconnect**, which makes the editor
forget the app. The editor then asks to be connected again. To remove the app from GitHub as well,
delete it from **Settings → Developer settings → GitHub Apps** in the account that owns it.

The app also lets people [sign in with GitHub](sign-in.md#github).

### A new repo and the staging branch

With [`live`](#a-staging-branch-and-publish-changes) set, saves go to a staging branch. A repo made
from a template has only `main`, so connecting makes the staging branch from it, and a save to a
missing staging branch makes it too.

## Commits

The commit message names the change and the person: `Edit home page via site editor`, then
`Edited by @sam` for someone who signs in with GitHub, or `Edited by u_3f9a2c…` (their id) for
someone who signs in with a passkey. The repo may be public, so names and emails are never written
into it. The editor's history and **Publish changes** screens turn ids back into names for anyone
signed in.

The commit's author in git is the site's app (as `<app>[bot]`), or the token's owner with a token.

## Where saves go

The `github` option sets this up. There are three ways.

### Straight to the live branch

```js
github: { branch: 'main' }
```

Every save is a commit on `main`, the branch the public site is built from. Simple, but each save
starts a build.

### A staging branch, and Publish changes

```js
github: { branch: 'staging', live: 'main', stagingUrl: 'https://staging-my-site.my-account.workers.dev/' }
```

Saves go to `staging`. The public site builds from `main`. Every screen gets a **Publish changes**
button that appears when `staging` has saves `main` doesn't. It lists them, links to `stagingUrl` if
you give one, and puts them all on `main` in one step. A dozen edits make one production build.

- Only admins can publish. Editors see what's waiting.
- When nobody has committed to `main` directly, publishing moves `main` forward to `staging`.
- When someone has, it makes a merge commit on `main` and moves `staging` to it too.
- When their change conflicts with the saves, it refuses and says so. A person merges in GitHub.
- Drafts stay in the files but out of the built site, whatever's published.

On Cloudflare, `main` builds the site and `staging` builds a preview: give that preview's address as
`stagingUrl`. See [Previews and staging](../live/previews.md).

To keep `staging` up to date when people push to `main` directly, see
[Automation](automation.md#keep-the-staging-branch-up-to-date).

### Pull requests

```js
github: { branch: 'main', pullRequest: true }
```

Each save makes a new branch, `site-editor/<time>-<sha>`, and opens a pull request into `branch`.
Someone merges it in GitHub. Use this when every change needs a review. The editor keeps showing the
branch's content, so a save isn't visible in the editor until its pull request is merged.

`live` and `pullRequest` can't be used together.

## The token

Instead of the site's app, the editor can use a token from its environment: `GITHUB_TOKEN` (or
`EDITOR_GITHUB_TOKEN`). When one is set, it's used for every save, and the setup page isn't shown.
It's only used on the server and never reaches a browser.

Use a token for a site deployed by hand that shouldn't have an app, or on a Node host. Without the
app there's no sign-in with GitHub: people sign in with passkeys, and the first invite comes from
[`pagestack-invite`](../reference/cli.md).

Make a **fine-grained personal access token** (GitHub → Settings → Developer settings → Personal
access tokens → Fine-grained tokens):

- **Repository access**: only the site's repo.
- **Permissions**: *Contents: read and write*. Add *Pull requests: read and write* for pull request
  mode, and *Actions: read and write* for the editor's **Update** button.
- An expiry date you'll remember to renew. When it expires, saves fail until you replace it.

For an organisation repo, the organisation may need to approve fine-grained tokens first.

## Conflicts

- **Two people on one page.** The second save is refused, because the page changed since it was
  loaded, and that person is asked to reload. Nobody overwrites anyone without knowing.
- **Someone commits to the branch from elsewhere.** Saves still work: each one is a new commit on
  top of the branch as it is now. Only the files a save touches are checked for changes.

## GitHub Enterprise

Set `EDITOR_GITHUB_API` to your API's address, such as `https://github.example.com/api/v3`, and use
a token. (Connecting an app from the setup page works with github.com only.)
