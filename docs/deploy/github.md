---
title: GitHub storage, staging and publishing
description: How the deployed editor reads and commits to GitHub, the three ways saves can go, and the token it needs.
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

The commit message names the change and the person: `Edit home page via site editor`, then
`Edited by Sam`. The commit's author in git is the token's owner, so the "Edited by" line is where
the person is recorded.

## Where saves go

The `github` option sets this up. There are three ways.

### Straight to the live branch

```js
github: { repo: 'acme/site', branch: 'main' }
```

Every save is a commit on `main`, the branch your host builds the public site from. Simple, but each
save starts a build.

### A staging branch, and Publish changes

```js
github: { repo: 'acme/site', branch: 'develop', live: 'main', stagingUrl: 'https://develop.acme.pages.dev/' }
```

Saves go to `develop`. The public site builds from `main`. Every screen gets a **Publish changes**
button that appears when `develop` has saves `main` doesn't. It lists them, links to `stagingUrl` if
you give one, and puts them all on `main` in one step. A dozen edits make one production build.

- Only admins can publish. Editors see what's waiting.
- When nobody has committed to `main` directly, publishing moves `main` forward to `develop`.
- When someone has, it makes a merge commit on `main` and moves `develop` to it too.
- When their change conflicts with the saves, it refuses and says so. A person merges in GitHub.
- Drafts stay in the files but out of the built site, whatever's published.

Point your host's production deploys at `main` and its preview deploys at `develop`, and give that
preview's address as `stagingUrl`.

To keep `develop` up to date when people push to `main` directly, see
[Automation](automation.md#keep-the-staging-branch-up-to-date).

### Pull requests

```js
github: { repo: 'acme/site', branch: 'main', pullRequest: true }
```

Each save makes a new branch, `site-editor/<time>-<sha>`, and opens a pull request into `branch`.
Someone merges it in GitHub. Use this when every change needs a review. The editor keeps showing the
branch's content, so a save isn't visible in the editor until its pull request is merged.

`live` and `pullRequest` can't be used together.

## The token

The editor reads `GITHUB_TOKEN` (or `EDITOR_GITHUB_TOKEN`) from its environment. It's only used on
the editor's server and never reaches a browser.

Make a **fine-grained personal access token** (GitHub → Settings → Developer settings → Personal
access tokens → Fine-grained tokens):

- **Repository access**: only the site's repo.
- **Permissions**: *Contents: read and write*. Add *Pull requests: read and write* for pull request
  mode.
- An expiry date you'll remember to renew. When it expires, saves fail until you replace it.

For an organisation repo, the organisation may need to approve fine-grained tokens first.

## Conflicts

- **Two people on one page.** The second save is refused, because the page changed since it was
  loaded, and that person is asked to reload. Nobody overwrites anyone without knowing.
- **Someone commits to the branch from elsewhere.** Saves still work: each one is a new commit on
  top of the branch as it is now. Only the files a save touches are checked for changes.

## GitHub Enterprise

Set `EDITOR_GITHUB_API` to your API's address, such as `https://github.example.com/api/v3`.
