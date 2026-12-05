// The editor's own settings (admins only). Keys are write-only: they are saved, never sent back.
// GET  /api/editor/settings -> what the Settings screen shows
// POST /api/editor/settings { email?, turnstileSecret?, updateCheck?, primaryHost? } -> same as GET
// POST /api/editor/settings { test: "email" } -> { ok } | { error }   sends a test email
// POST /api/editor/settings { disconnect: "github" } -> { ok }       forgets the site's GitHub App
import type { APIRoute } from 'astro';
import { bad, editorOf, isAdmin, json, opts } from '../../server/context';
import { EMAIL_RE } from '../../core/forms';
import { getSettings, saveApp, siteApp, siteRepo, updateSettings, type EmailSettings, type SiteSettings } from '../../server/state';
import { cloudflareEmailAvailable, emailSettings, MailError, sendMail, splitAddresses } from '../../server/email';
export const prerender = false;

async function view(url: URL, locals: unknown) {
  const s = await getSettings();
  const app = await siteApp(0);
  const email = await emailSettings();
  return {
    repo: siteRepo(),
    app: app ? { slug: app.slug, owner: app.owner, installed: !!app.installationId } : null,
    primaryHost: s.primaryHost ?? url.host,
    here: url.host,
    email: { provider: email.provider, to: email.to ?? '', from: email.from ?? '', hasResendKey: !!email.resendKey, fromEnvironment: !s.email && email.provider !== 'none' },
    cloudflareEmail: cloudflareEmailAvailable(),
    hasTurnstileSecret: !!s.turnstileSecret,
    updateCheck: s.updateCheck !== false,
    githubPerson: !!editorOf(locals)?.id.startsWith('gh:'),
  };
}

const HOST = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(:\d{1,5})?$/i;

export const GET: APIRoute = async ({ url, locals }) => (isAdmin(locals) ? json(await view(url, locals)) : bad('Only admins can change settings.', 403));

export const POST: APIRoute = async ({ request, url, locals }) => {
  if (!isAdmin(locals)) return bad('Only admins can change settings.', 403);
  const body = await request.json().catch(() => null) as any;
  if (!body || typeof body !== 'object') return bad('Nothing to save.');

  if (body.test === 'email') {
    const email = await emailSettings();
    if (email.provider === 'none' || !email.to || !email.from) return bad('Choose how to send email and fill in both addresses first.');
    try {
      await sendMail(email, { to: splitAddresses(email.to), from: email.from, subject: `Test from ${opts.siteName}`, text: `This is a test from your website's editor. Form submissions will arrive like this.\n\n${url.origin}` });
      return json({ ok: true });
    } catch (e: any) { return bad(e instanceof MailError ? e.message : `Sending failed: ${e.message}`, 502); }
  }

  if (body.disconnect === 'github') {
    await saveApp(null);
    return json({ ok: true });
  }

  const change: Partial<SiteSettings> = {};
  if (body.email) {
    const e = body.email as Partial<EmailSettings> & { resendKey?: string };
    const provider = e.provider === 'resend' || e.provider === 'cloudflare' ? e.provider : 'none';
    const to = splitAddresses(e.to);
    if (provider !== 'none' && (!to.length || !to.every((a) => EMAIL_RE.test(a)))) return bad('Enter the address that should get form submissions.');
    const from = String(e.from ?? '').trim();
    if (provider !== 'none' && !/<?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/.test(from)) return bad('Enter the address emails come from, on your own domain (for example forms@example.com).');
    const before = (await getSettings()).email;
    const resendKey = typeof e.resendKey === 'string' && e.resendKey.trim() ? e.resendKey.trim() : before?.resendKey;
    if (provider === 'resend' && !resendKey) return bad('Paste your Resend API key.');
    if (provider === 'resend' && !/^re_[A-Za-z0-9_]{8,}$/.test(resendKey!)) return bad('That doesn\'t look like a Resend API key (they start with re_).');
    change.email = { provider, to: to.join(', '), from, ...(resendKey ? { resendKey } : {}) };
  }
  if (typeof body.turnstileSecret === 'string') change.turnstileSecret = body.turnstileSecret.trim() || undefined;
  if (typeof body.updateCheck === 'boolean') change.updateCheck = body.updateCheck;
  if (body.welcomed === true) change.welcomed = true;
  if (typeof body.primaryHost === 'string') {
    const host = body.primaryHost.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!HOST.test(host)) return bad('Enter a domain, such as www.example.com.');
    change.primaryHost = host;
  }
  await updateSettings((s) => ({ ...s, ...change }));
  return json(await view(url, locals));
};
