// POST /api/pagestack/form — where the site's forms post. Public: it runs the Worker (it is one
// of the few paths that do), checks the spam guards, saves the submission to the inbox in /edit,
// then emails it if email is set up. A failed email doesn't lose anything: it waits in the inbox.
//
// Answers JSON to `accept: application/json` ({ ok } or { ok: false, error }), otherwise a
// redirect to `_next` (a path on the site, /thanks/ by default) or a short page with the error.
import type { APIRoute } from 'astro';
import { FormError, MAX_BODY, nextPath, parseForm, readBody, resultPage, esc, submissionEmail } from '../../core/forms';
import { newId } from '../../core/sitestore';
import { opts } from '../../server/context';
import { envVar, getSettings, siteStore } from '../../server/state';
import { emailSettings, sendMail, splitAddresses } from '../../server/email';
import { rateLimiter } from '../../core/ratelimit';
export const prerender = false;

const perIp = rateLimiter({ limit: 20, windowMs: 10 * 60_000 });

async function turnstileOk(secret: string, token: string | undefined, ip: string | null) {
  if (!token) return false;
  const body = new FormData();
  body.set('secret', secret); body.set('response', token);
  if (ip) body.set('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(8_000) });
    return ((await res.json()) as { success?: boolean }).success === true;
  } catch { return false; }
}

async function webhook(url: string, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`webhook answered ${res.status}`);
}

export const POST: APIRoute = async ({ request, url }) => {
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  const ok = (next?: string) => wantsJson ? Response.json({ ok: true }) : new Response(null, { status: 303, headers: { location: nextPath(next) } });
  try {
    const origin = request.headers.get('origin');
    if (origin && new URL(origin).host !== url.host) throw new FormError('Forbidden.', 403);
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) throw new FormError('That is too much to send at once.', 413);
    const ip = request.headers.get('cf-connecting-ip');
    if (!perIp(ip ?? 'unknown').ok) throw new FormError('Too many messages from here. Please try again later.', 429);
    const store = siteStore();
    if (!store) throw new FormError('Forms work on the site\'s main address.', 404);

    const form = parseForm(await readBody(request), url);
    if (form.bot) return ok(form.next);

    const settings = await getSettings();
    const secret = settings.turnstileSecret || envVar('TURNSTILE_SECRET');
    if (secret && opts.command !== 'dev' && !(await turnstileOk(secret, form.turnstile, ip))) throw new FormError('The spam check did not pass. Please try again.');

    // Kept first, so nothing is lost if sending fails.
    const id = newId('f_');
    await store.addSubmission({ id, form: form.name, page: form.page, created: Date.now(), data: { ...form.fields, ...(Object.keys(form.labels).length ? { _labels: JSON.stringify(form.labels) } : {}), ...(form.replyTo ? { _reply: form.replyTo } : {}) }, email: 'pending', read: false });

    let status = 'off';
    const email = await emailSettings();
    if (opts.command === 'dev') status = 'off: not sent from astro dev';
    else if (email.provider !== 'none' && email.to && email.from) {
      try {
        await sendMail(email, { ...submissionEmail(opts.siteName, form), to: splitAddresses(email.to), from: email.from, replyTo: form.replyTo || undefined });
        status = 'sent';
      } catch (e: any) { status = `failed: ${e.message}`; console.error('[pagestack] form email', e); }
    }
    // A site set up by hand may also forward to a CRM or a newsletter service.
    const hook = form.kind === 'newsletter' ? envVar('NEWSLETTER_WEBHOOK_URL') : envVar('FORM_WEBHOOK_URL');
    if (hook && opts.command !== 'dev') await webhook(hook, { form_name: form.name, page_url: form.page, submitted_at: new Date().toISOString(), ...form.fields, labels: form.labels }).catch((e) => { status += `; webhook failed: ${e.message}`; });
    await store.updateSubmission(id, { email: status });
    return ok(form.next);
  } catch (e) {
    const err = e instanceof FormError ? e : new FormError('Something went wrong and the message was not sent. Please try again.', 500);
    if (!(e instanceof FormError)) console.error('[pagestack] form', e);
    return wantsJson
      ? Response.json({ ok: false, error: err.message }, { status: err.status })
      : new Response(resultPage('Not sent', `<p>${esc(err.message)}</p><p><a href="javascript:history.back()">Go back</a></p>`), { status: err.status, headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
};
