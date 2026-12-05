// Form submissions, kept in the site store.
// GET    /api/editor/inbox?before=<ms>  -> { items, more, unread }  (25 a page, newest first)
// PATCH  /api/editor/inbox { id, read } -> { ok }
// DELETE /api/editor/inbox { id }       -> { ok }
// Admins only: submissions hold visitors' names, emails and messages.
// POST   /api/editor/inbox { id, resend: true } -> { ok, email }  (sends it again with the current email settings)
import type { APIRoute } from 'astro';
import { bad, isAdmin, json, opts } from '../../server/context';
import { requireStore } from '../../server/state';
import { emailSettings, sendMail, splitAddresses } from '../../server/email';
import { submissionEmail } from '../../core/forms';
export const prerender = false;

const PAGE = 25;
const labelsOf = (data: Record<string, string>) => { try { return JSON.parse(data._labels ?? '{}'); } catch { return {}; } };
const shown = (data: Record<string, string>) => Object.fromEntries(Object.entries(data).filter(([k]) => !k.startsWith('_')));
const replyOf = (data: Record<string, string>) => data._reply || data.email || '';

export const GET: APIRoute = async ({ url, locals }) => {
  if (!isAdmin(locals)) return bad('Only admins can see form submissions.', 403);
  const store = requireStore();
  const before = Number(url.searchParams.get('before')) || undefined;
  const rows = await store.listSubmissions({ limit: PAGE + 1, before });
  const items = rows.slice(0, PAGE).map((s) => ({ ...s, data: shown(s.data), labels: labelsOf(s.data), reply: replyOf(s.data) }));
  return json({ items, more: rows.length > PAGE, unread: await store.unreadSubmissions() });
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  if (!isAdmin(locals)) return bad('Only admins can see form submissions.', 403);
  const body = await request.json().catch(() => null);
  if (!body?.id) return bad('Which submission?');
  await requireStore().updateSubmission(String(body.id), { read: !!body.read });
  return json({ ok: true });
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  if (!isAdmin(locals)) return bad('Only admins can delete submissions.', 403);
  const body = await request.json().catch(() => null);
  if (!body?.id) return bad('Which submission?');
  await requireStore().deleteSubmission(String(body.id));
  return json({ ok: true });
};

export const POST: APIRoute = async ({ request, locals }) => {
  if (!isAdmin(locals)) return bad('Only admins can see form submissions.', 403);
  const body = await request.json().catch(() => null);
  if (!body?.id || !body.resend) return bad('Nothing to do.');
  const store = requireStore();
  // The id is a cursor-free lookup: read a page around it.
  const all = await store.listSubmissions({ limit: 500 });
  const s = all.find((x) => x.id === body.id);
  if (!s) return bad('That submission is gone.', 404);
  const email = await emailSettings();
  if (email.provider === 'none' || !email.to || !email.from) return bad('Email is not set up. Open Settings → Email.', 409);
  let status = 'sent';
  try {
    const fields = shown(s.data);
    await sendMail(email, { ...submissionEmail(opts.siteName, { name: s.form, page: s.page, fields, labels: labelsOf(s.data) }), to: splitAddresses(email.to), from: email.from, replyTo: replyOf(s.data) || undefined });
  } catch (e: any) { status = `failed: ${e.message}`; }
  await store.updateSubmission(s.id, { email: status });
  return json({ ok: status === 'sent', email: status });
};
