---
title: Automation
description: What rebuilds the site, keeping the staging branch up to date, the update workflow, and rebuilding on a schedule.
sidebar:
  order: 6
---

## What rebuilds the site

On Cloudflare, with the repo connected (the [Deploy to Cloudflare button](../live/deploy-button.md)
does this), every push to the live branch rebuilds the whole site: the public pages and the editor,
in one Worker. There's nothing else to redeploy. Every other branch builds a
[preview](../live/previews.md).

The editor reads content from GitHub as it is now, so a save shows in the editor at once. A save
reaches the public site when it's on the live branch (straight away, or with **Publish changes**)
and that build finishes.

A site [deployed by hand](cloudflare.md) without Cloudflare's builds, or on a [Node host](node.md),
needs its own deploy on each push to the live branch: your host's Git integration, or a workflow
that runs `npm ci`, `npm run build` and your deploy command.

## Keep the staging branch up to date

**Publish changes** moves `staging` onto `main`. But a commit pushed straight to `main` (a hotfix,
or an automation that writes content) isn't on `staging`, so the editor doesn't show it and the next
publish has to merge around it. This workflow merges `main` into `staging` after every push to
`main`:

```yaml
# .github/workflows/sync-main-into-staging.yml
name: Sync main into staging

on:
  push:
    branches: [main]
  workflow_dispatch: {}

permissions:
  contents: write

concurrency:
  group: sync-main-into-staging
  cancel-in-progress: false

jobs:
  sync:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
        with:
          ref: staging
          fetch-depth: 0
      - name: Merge main into staging
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898283+github-actions[bot]@users.noreply.github.com"
          if git merge-base --is-ancestor origin/main HEAD; then
            echo "staging already has everything on main."
            exit 0
          fi
          if ! git merge --no-edit origin/main -m "Sync main into staging"; then
            git merge --abort || true
            echo "::error::main and staging conflict. Merge main into staging by hand."
            exit 1
          fi
          git push origin HEAD:staging
```

- After a publish, `main` is already in `staging`, so it does nothing.
- On a conflict it fails, and GitHub emails you. Merge `main` into `staging` by hand.
- A push made with the workflow's own token doesn't start other workflows. Cloudflare's builds
  aren't a workflow, so the staging preview still rebuilds.

## The update workflow

The editor's **Update** button (**Editor settings → Updates**) doesn't change anything itself. It starts a
workflow in the site's repo, `.github/workflows/pagestack-update.yml`, with the version to install.
The starter ships it. It installs that version of `@pirateandfox/pagestack`, builds and tests the
site, and commits only if all of that passes; the commit then rebuilds the site like any other.

Sites made with Cloudflare's Deploy button start without it, because Cloudflare's copy of the
starter leaves out the `.github/` folder. The first time you press **Update**, the editor adds the
workflow to the live branch through the site's GitHub app and asks you to press **Update** again a
minute later, once GitHub has picked it up.

When the workflow can't be added (a site without the GitHub app), the editor shows the command to
run by hand:

```bash
npm install @pirateandfox/pagestack@<version> --save-exact
```

The button needs the site's GitHub app (or a token with *Actions: read and write*). See
[Updates](../editor/inbox-and-settings.md#updates).

## Rebuilding on a schedule

A static site only changes when it's built. If pages depend on the date, such as events that move
from Upcoming to Past, rebuild on a schedule: for example a nightly workflow that pushes an empty
commit to the live branch, or calls your host's deploy hook.
