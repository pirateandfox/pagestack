// A site's forms: what a submission may contain, read from what the browser posted. Pure; the
// endpoint (routes/api/form.ts) checks Turnstile, saves it to the inbox, then emails it.
//
// The fields the form markup sends about itself start with "_" (`_form`, `_kind`, `_page`, `_t`,
// `_labels`, `_email`, `_next`); `website_url` is a honeypot people never see.

export const MIN_FILL_MS = 3000;
export const MAX_BODY = 64 * 1024;
const MAX_FIELDS = 40;
const MAX_VALUE = 5000;
export const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

export class FormError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export interface ParsedForm {
  /** A bot filled in the honeypot: answer as if it worked, keep nothing. */
  bot: boolean;
  kind: 'form' | 'newsletter';
  name: string;
  page: string;
  fields: Record<string, string>;
  labels: Record<string, string>;
  replyTo: string;
  next?: string;
  turnstile?: string;
}

export async function readBody(request: Request): Promise<Record<string, string>> {
  const type = request.headers.get('content-type') ?? '';
  const text = await request.text();
  if (text.length > MAX_BODY) throw new FormError('That is too much to send at once.', 413);
  if (type.includes('application/json')) {
    let data: unknown;
    try { data = JSON.parse(text || '{}'); } catch { throw new FormError('The form could not be read.'); }
    return Object.fromEntries(Object.entries((data ?? {}) as object).map(([k, v]) => [k, String(v ?? '')]));
  }
  if (type.includes('multipart/form-data')) {
    const fd = await new Response(text, { headers: { 'content-type': type } }).formData();
    return fromPairs(fd.entries());
  }
  return fromPairs(new URLSearchParams(text).entries());
}

/** Repeated names (several ticked checkboxes) are joined with commas. */
function fromPairs(pairs: Iterable<[string, FormDataEntryValue]>) {
  const out: Record<string, string> = {};
  for (const [k, v] of pairs) if (typeof v === 'string') out[k] = k in out ? `${out[k]}, ${v}` : v;
  return out;
}

export const clean = (v: unknown, max: number, multiline = false) => {
  let s = String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
  if (!multiline) s = s.replace(/\n/g, ' ');
  return s.trim().slice(0, max);
};

function parseLabels(raw?: string): Record<string, string> {
  try {
    const obj = JSON.parse(raw || '{}');
    return Object.fromEntries(Object.entries(obj).filter(([k, v]) => /^[a-z0-9_]{1,40}$/.test(k) && typeof v === 'string').slice(0, MAX_FIELDS).map(([k, v]) => [k, clean(v, 200)]));
  } catch { return {}; }
}

function pageUrl(raw: string | undefined, base: URL) {
  try {
    const u = new URL(raw || '/', base);
    return u.host === base.host ? u.href.slice(0, 500) : base.origin + '/';
  } catch { return base.origin + '/'; }
}

/** Checks a posted form and pulls out what it says. Throws FormError with a message for the visitor. */
export function parseForm(raw: Record<string, string>, url: URL, now = Date.now()): ParsedForm {
  const kind = raw._kind === 'newsletter' ? 'newsletter' : 'form';
  const base = { kind, name: '', page: '', fields: {}, labels: {}, replyTo: '', next: raw._next } as const;
  // Honeypot: people never see this field. Pretend it worked so the bot learns nothing.
  if (raw.website_url) return { ...base, bot: true };
  // Too fast to be a person. Only checked when the page's script stamped the time (no-JS posts skip it).
  if (raw._t) {
    const t = Number(raw._t);
    if (!Number.isFinite(t) || t > now + 60_000) throw new FormError('The form could not be checked. Please reload the page and try again.');
    if (now - t < MIN_FILL_MS) throw new FormError('That was quick. Please wait a moment and send it again.');
  }
  const name = clean(raw._form, 80) || (kind === 'newsletter' ? 'Newsletter' : 'Contact form');
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k.startsWith('_') || k === 'website_url' || k === 'cf-turnstile-response') continue;
    if (!/^[a-z0-9_]{1,40}$/.test(k)) continue;
    if (Object.keys(fields).length >= MAX_FIELDS) break;
    fields[k] = clean(v, MAX_VALUE, true);
  }
  if (!Object.values(fields).some(Boolean)) throw new FormError('Please fill in the form before sending.');
  const emailKey = /^[a-z0-9_]{1,40}$/.test(raw._email ?? '') ? raw._email : Object.keys(fields).find((k) => k === 'email');
  const replyTo = emailKey ? fields[emailKey] ?? '' : '';
  if (emailKey && replyTo && !EMAIL_RE.test(replyTo)) throw new FormError('Please enter a valid email address.');
  if (kind === 'newsletter' && !replyTo) throw new FormError('Please enter your email address.');
  return { bot: false, kind, name, page: pageUrl(raw._page, url), fields, labels: parseLabels(raw._labels), replyTo, next: raw._next, turnstile: raw['cf-turnstile-response'] };
}

/** Where a no-JS post lands afterwards: a path on this site only. */
export const nextPath = (raw?: string) => (raw && /^\/(?!\/)[\w\-./]*$/.test(raw) ? raw : '/thanks/');

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** The email about a submission, as text and HTML. */
export function submissionEmail(siteName: string, f: Pick<ParsedForm, 'name' | 'page' | 'fields' | 'labels'>) {
  const rows = Object.entries(f.fields).filter(([, v]) => v);
  const text = rows.map(([k, v]) => `${f.labels[k] || k}:\n${v}`).join('\n\n') + `\n\n—\nSent from ${f.page}`;
  const html = `<table style="font:15px/1.5 system-ui,sans-serif;border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#666;vertical-align:top;white-space:nowrap">${esc(f.labels[k] || k)}</td><td style="padding:6px 0">${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('')}</table><p style="font:13px system-ui,sans-serif;color:#888">Sent from <a href="${esc(f.page)}">${esc(f.page)}</a></p>`;
  return { subject: `${f.name}: ${siteName} website`, text, html };
}

export const resultPage = (title: string, body: string) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><body style="font:17px/1.6 system-ui,sans-serif;max-width:36rem;margin:15vh auto;padding:0 1.25rem"><h1 style="font-size:1.6rem">${esc(title)}</h1>${body}</body>`;
export { esc };
