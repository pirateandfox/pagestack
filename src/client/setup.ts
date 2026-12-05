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
    let action: string = data.action;
    // The server couldn't ask GitHub whether the repo belongs to an organisation (GitHub limits
    // unsigned requests from shared addresses). Ask from here: an App for an organisation's repo
    // has to be made in that organisation.
    if (data.ownerKnown === false && data.owner) {
      const who = await fetch(`https://api.github.com/users/${encodeURIComponent(data.owner)}`, { headers: { accept: 'application/vnd.github+json' } }).catch(() => null);
      const kind = who?.ok ? (await who.json().catch(() => ({}))).type : undefined;
      if (kind === 'Organization') action = data.orgAction;
      else if (kind !== 'User') return fail(`GitHub didn't say whether ${data.owner} is an organisation. Wait a minute and try again.`, btn);
    }
    const form = document.createElement('form');
    form.method = 'post'; form.action = action;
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
