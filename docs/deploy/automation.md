---
title: Automation
description: GitHub Actions that redeploy the editor when code changes and keep the staging branch up to date.
sidebar:
  order: 6
---

Two GitHub Actions workflows take care of the routine. Both are for a site that uses a
[staging branch](github.md#a-staging-branch-and-publish-changes) (`develop`) with the editor on
Cloudflare Workers; adapt the branch names and the deploy step to your setup.

## Redeploy the editor when code changes

The editor reads content live, but its code is built in. This workflow redeploys it when `develop`
changes, except when the push only touched content, which is what every editor save is.

```yaml
# .github/workflows/deploy-editor.yml
name: Deploy editor

on:
  push:
    branches: [develop]
    # Content the editor reads live from GitHub needs no redeploy. A push that changes anything
    # else (code, sections, a PageStack upgrade) still redeploys.
    paths-ignore:
      - 'src/content/**'
      - 'src/data/site.json'     # globals read through liveGlobal
      - 'public/images/**'
      - 'public/_redirects'
      - 'editor-users.json'
  workflow_dispatch: {}

permissions:
  contents: read

concurrency:
  group: deploy-editor
  cancel-in-progress: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    env:
      CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
      CLOUDFLARE_ACCOUNT_ID: your-account-id
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci --no-audit --no-fund
      - run: npm run deploy:editor
```

List under `paths-ignore` exactly the files the editor reads live: the content folders, and each
global you read through [`liveGlobal`](../build/globals.md#globals-in-a-deployed-editor-liveglobal).
A global imported directly isn't live, so leave it out of the list and changing it redeploys the
editor.

Make the Cloudflare token with the **Edit Cloudflare Workers** template, and add it to the repo as
an Actions secret called `CLOUDFLARE_API_TOKEN`.

## Keep the staging branch up to date

**Publish changes** moves `develop` onto `main`. But a commit pushed straight to `main` (a hotfix,
or an automation that writes content) isn't on `develop`, so the editor doesn't show it and the next
publish has to merge around it. This workflow merges `main` into `develop` after every push to
`main`:

```yaml
# .github/workflows/sync-main-into-develop.yml
name: Sync main into develop

on:
  push:
    branches: [main]
  workflow_dispatch: {}

permissions:
  contents: write
  actions: write

concurrency:
  group: sync-main-into-develop
  cancel-in-progress: false

jobs:
  sync:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
        with:
          ref: develop
          fetch-depth: 0
      - name: Merge main into develop
        id: merge
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898283+github-actions[bot]@users.noreply.github.com"
          before=$(git rev-parse HEAD)
          if git merge-base --is-ancestor origin/main HEAD; then
            echo "develop already has everything on main."
            exit 0
          fi
          if ! git merge --no-edit origin/main -m "Sync main into develop"; then
            git merge --abort || true
            echo "::error::main and develop conflict. Merge main into develop by hand."
            exit 1
          fi
          git push origin HEAD:develop
          # The same list as paths-ignore in deploy-editor.yml.
          code=$(git diff --name-only "$before" HEAD | grep -vE '^(src/content/|src/data/site\.json$|public/images/|public/_redirects$|editor-users\.json$)' || true)
          echo "changed=${code:+yes}" >> "$GITHUB_OUTPUT"
      - name: Redeploy the editor
        if: steps.merge.outputs.changed == 'yes'
        env:
          GH_TOKEN: ${{ github.token }}
        run: gh workflow run deploy-editor.yml --ref develop
```

- After a publish, `main` is already in `develop`, so it does nothing.
- On a conflict it fails, and GitHub emails you. Merge `main` into `develop` by hand.
- A push made with the workflow's own token doesn't start other workflows, so when the merge
  brings in code, it starts **Deploy editor** itself.

## Rebuilding the public site on a schedule

A static site only changes when it's built. If pages depend on the date, such as events that move
from Upcoming to Past, rebuild the public site on a schedule, for example with a nightly workflow
that calls your host's deploy hook.
