// /edit/setup: Connect GitHub posts the site's App manifest to GitHub, as GitHub's manifest flow asks.
const root = document.querySelector<HTMLElement>('[data-ps-setup]');
const errEl = document.getElementById('ps-setup-error');
const fail = (msg: string, btn?: HTMLButtonElement | null) => { if (errEl) { errEl.textContent = msg; errEl.hidden = false; } if (btn) btn.disabled = false; };

document.getElementById('ps-setup-go')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget as HTMLButtonElement;
  btn.disabled = true;
  try {
    const res = await fetch('/api/editor/setup/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return fail(data.error || `Setup could not start (${res.status}).`, btn);
    const form = document.createElement('form');
    form.method = 'post'; form.action = data.action;
    const field = document.createElement('input');
    field.type = 'hidden'; field.name = 'manifest'; field.value = data.manifest;
    form.append(field); document.body.append(form); form.submit();
  } catch (err: any) { fail(err?.message ?? String(err), btn); }
});

document.getElementById('ps-setup-dev')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget as HTMLButtonElement;
  btn.disabled = true;
  const name = (document.getElementById('ps-setup-name') as HTMLInputElement).value;
  const email = (document.getElementById('ps-setup-email') as HTMLInputElement).value;
  const res = await fetch('/api/editor/setup/dev-admin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, email }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return fail(data.error || `Could not continue (${res.status}).`, btn);
  location.assign(data.url);
});
if (root) root.dataset.ready = '1';

export {};
