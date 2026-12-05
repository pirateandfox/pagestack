// Sending email for the site: form submissions to the owner, and the test from Settings.
//
//   resend      Resend's API with the key saved in Settings (resend.com; free plan 3,000 a month)
//   cloudflare  Cloudflare Email Service, through a `send_email` binding named EMAIL. Needs the
//               site's domain on Cloudflare; on the free plan it sends only to addresses verified
//               in the account, which is what notifying the owner needs.
//   none        nothing is sent; submissions wait in the inbox
import { cfEnv, envVar, getSettings, type EmailSettings } from './state';

export interface Mail { to: string[]; from: string; subject: string; text: string; html?: string; replyTo?: string }

export const EMAIL_BINDING = 'EMAIL';

/** Settings saved in the editor, or the old environment variables of a site set up by hand. */
export async function emailSettings(): Promise<EmailSettings> {
  const saved = (await getSettings()).email;
  if (saved) return saved; // a choice made in Settings, including "Inbox only", wins
  const key = envVar('RESEND_API_KEY');
  if (key && envVar('FORM_TO') && envVar('FORM_FROM')) return { provider: 'resend', resendKey: key, to: envVar('FORM_TO'), from: envVar('FORM_FROM') };
  return saved ?? { provider: 'none' };
}

export const cloudflareEmailAvailable = () => !!cfEnv()?.[EMAIL_BINDING];

export class MailError extends Error {}

/** Sends one email, or throws MailError with something a person can act on. */
export async function sendMail(settings: EmailSettings, mail: Mail): Promise<void> {
  if (settings.provider === 'resend') {
    if (!settings.resendKey) throw new MailError('No Resend key is saved.');
    let res: Response;
    try {
      res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${settings.resendKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: mail.from, to: mail.to, subject: mail.subject, text: mail.text, ...(mail.html ? { html: mail.html } : {}), ...(mail.replyTo ? { reply_to: mail.replyTo } : {}) }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch { throw new MailError('Resend could not be reached.'); }
    if (!res.ok) {
      const detail = await res.json().catch(() => ({})) as { message?: string };
      throw new MailError(res.status === 401 || res.status === 403 ? 'Resend refused the key. Check it, or make a new one.' : `Resend refused the email: ${detail.message ?? res.status}`);
    }
    return;
  }
  if (settings.provider === 'cloudflare') {
    const binding = cfEnv()?.[EMAIL_BINDING] as { send(m: unknown): Promise<unknown> } | undefined;
    if (!binding) throw new MailError('Cloudflare email is not turned on for this site yet (no EMAIL binding).');
    try {
      await binding.send({ to: mail.to, from: mail.from, subject: mail.subject, text: mail.text, ...(mail.html ? { html: mail.html } : {}), ...(mail.replyTo ? { replyTo: mail.replyTo } : {}) });
    } catch (e: any) {
      const msg = String(e?.message ?? e);
      throw new MailError(/RECIPIENT_PLAN_RESTRICTED|not verified|verified/i.test(msg)
        ? `Cloudflare only sends to addresses verified in your Cloudflare account on the free plan. Verify ${mail.to.join(', ')} under Email Service, or use Resend.`
        : `Cloudflare email refused it: ${msg}`);
    }
    return;
  }
  throw new MailError('Email is off.');
}

export const splitAddresses = (s: string | undefined) => (s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
