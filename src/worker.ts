// The site's Cloudflare Worker entry, in place of @astrojs/cloudflare's own (index.mjs). It runs
// only for the editor's routes and the site's form endpoint: every public page and file is served
// by Cloudflare as a static asset without running it (`assets.run_worker_first`, set at build).
// It hands the Worker's bindings (the site's D1 database, variables) to the editor, then
// everything goes to the adapter as before.
// @ts-ignore: the host's dependency, present whenever this file is used
import { handle } from '@astrojs/cloudflare/handler';

export default {
  async fetch(request: Request, env: Record<string, unknown>, ctx: unknown) {
    (globalThis as { __PS_ENV__?: unknown }).__PS_ENV__ = env;
    return handle(request, env, ctx);
  },
};
