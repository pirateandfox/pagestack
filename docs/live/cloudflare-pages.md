---
title: Connect the repo to Cloudflare Pages
description: Make a Cloudflare Pages project from the site's GitHub repo, so every push rebuilds the site.
sidebar:
  order: 2
---

Cloudflare builds the site from GitHub. Once it's connected, every push to the main branch (or
every **Save** in the PageStack editor) goes live in about a minute, and each other branch gets a
preview address of its own.

## Before you start

- The site's repo is on GitHub, and you can sign in to GitHub as someone who can manage the repo's
  owner (the account, or an owner of the organization).
- You have a Cloudflare account. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up)
  if not; the free plan is all you need.

## 1. Make a Pages project

Cloudflare offers two kinds of project for a site: **Workers** and **Pages**. The starter's forms run
as a Pages Function, so make a **Pages** project.

1. In the Cloudflare dashboard, open **Workers & Pages** and select **Create application**.
2. The page that opens offers Workers first. At the bottom, select the link to continue to Pages
   (**Get started** or **Continue to Pages**), then **Import an existing Git repository**.
3. Select **GitHub**. The first time, GitHub asks you to install the **Cloudflare Workers & Pages**
   app:
   - Choose the account or organization the repo belongs to.
   - Choose **Only select repositories** and pick this site's repo. Cloudflare then sees that repo
     and nothing else. You can add more repos later at GitHub's
     [Applications](https://github.com/settings/installations) page (**Configure**).
4. Back in Cloudflare, select the repo and **Begin setup**.

## 2. Build settings

| Field | Value |
|---|---|
| **Project name** | Becomes the preview address, `name.pages.dev`. Short and lowercase, such as the domain without the dot. |
| **Production branch** | `main` |
| **Framework preset** | `Astro` |
| **Build command** | `npm run build` |
| **Build output directory** | `dist` |
| **Root directory** | Leave empty. |

Under **Environment variables**, add `NODE_VERSION` with the value `22`. The form settings come
later, on [Connect the forms](forms.md).

Select **Save and Deploy**. The first build takes a minute or two. When it finishes, the site is at
`https://name.pages.dev`.

Preview addresses (`*.pages.dev`) are fine to share, but they are public: anyone with the link can
see the site.

## 3. Check it

- Open the `pages.dev` address and click through a few pages.
- Push a small change (or save one in the editor) and watch **Deployments** in the Pages project:
  a new build starts within seconds.
- A build that fails shows its log under **Deployments** → the build → **View details**. The last
  red lines say why.

## Builds on a schedule

Lists of upcoming events and posts dated in the future change with the date, not with a push.
The starter rebuilds every night if you give it a deploy hook. See **Nightly rebuild** in the
starter's README.

## A project made by uploading files

If the Pages project was made with **Upload assets** or `wrangler pages deploy` instead of from
GitHub, Cloudflare can't connect it to GitHub afterwards. Make a new project from the repo as
above, move the custom domain to it, then delete the old one.

## Ask Claude Code

> Read the README and `package.json` of this repo. I'm connecting it to Cloudflare Pages by hand in
> the dashboard. Tell me the framework preset, build command, output directory and Node version to
> enter, and check that `npm run build` works here. Don't deploy anything and don't ask me for any
> Cloudflare keys.
