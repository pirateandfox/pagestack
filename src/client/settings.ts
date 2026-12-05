// /edit/settings (edit-settings.astro).
import { startRegistration } from '@simplewebauthn/browser';

const root = document.getElementById('ps-settings')!;
const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string) => [...root.querySelectorAll<T>(sel)];
const input = (name: string) => $<HTMLInputElement>(`[name="${name}"]`)!;
const status = (which: string, text: string, kind: 'good' | 'bad' | '' = '') => {
  const el = $(`[data-status="${which}"]`); if (!el) return;
  el.textContent = text; el.className = `ps-status${kind ? ` is-${kind}` : ''}`;
};

async function api(method: string, body?: unknown, path = '/api/editor/settings') {
  const res = await fetch(path, { method, headers: { 'content-type': 'application/json', accept: 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed (${res.status})`);
  return data;
}

let view: any = null;
function show(v: any) {
  view = v;
  const provider = v.email.provider;
  for (const r of $$<HTMLInputElement>('[name="provider"]')) r.checked = r.value === provider;
  input('to').value = v.email.to; input('from').value = v.email.from;
  $('[data-key-saved]')!.hidden = !v.email.hasResendKey;
  $('[data-from-env]')!.hidden = !v.email.fromEnvironment;
  $('[data-turnstile-saved]')!.hidden = !v.hasTurnstileSecret;
  $('[data-primary]')!.textContent = v.primaryHost;
  input('primaryHost').value = v.primaryHost;
  input('updateCheck').checked = v.updateCheck;
  const cf = $('[data-cf-state]')!;
  cf.textContent = v.cloudflareEmail ? 'Cloudflare email is turned on for this site.' : 'Not turned on for this site yet (step 4).';
  cf.className = `ps-status ${v.cloudflareEmail ? 'is-good' : ''}`;
  $('[data-cf-binding]')!.hidden = v.cloudflareEmail;
  const line = $('[data-github-line]');
  if (line) {
    line.textContent = v.app?.installed ? `Connected to ${v.repo} through the app "${v.app.slug}". Anyone with write access to ${v.repo} can sign in with GitHub.` : v.repo ? `Saving to ${v.repo} with an access token set on the server.` : 'Not connected.';
    const link = $<HTMLAnchorElement>('[data-app-link]')!;
    if (v.app) { link.href = `https://github.com/apps/${encodeURIComponent(v.app.slug)}`; link.hidden = false; }
    $('[data-disconnect]')!.hidden = !v.app;
    $('[data-add-passkey]')!.hidden = !v.githubPerson;
    $('[data-passkey-hint]')!.hidden = !v.githubPerson;
  }
  choose();
}
function choose() {
  const p = $<HTMLInputElement>('[name="provider"]:checked')?.value ?? 'none';
  for (const el of $$('[data-for]')) el.hidden = !(el.dataset.for === p || (el.dataset.for === 'send' && p !== 'none'));
  $('[data-test-email]')!.hidden = p === 'none' || !view || view.email.provider !== p;
}
for (const r of $$<HTMLInputElement>('[name="provider"]')) r.addEventListener('change', choose);

$('[data-save="email"]')!.addEventListener('click', async () => {
  status('email', 'Saving…');
  try {
    const provider = $<HTMLInputElement>('[name="provider"]:checked')?.value ?? 'none';
    show(await api('POST', { email: { provider, to: input('to').value, from: input('from').value, resendKey: input('resendKey').value } }));
    input('resendKey').value = '';
    status('email', provider === 'none' ? 'Saved. Submissions wait in the Inbox.' : 'Saved. Send a test email to check it works.', 'good');
  } catch (e: any) { status('email', e.message, 'bad'); }
});
$('[data-test-email]')!.addEventListener('click', async () => {
  status('email', 'Sending…');
  try { await api('POST', { test: 'email' }); status('email', `Sent to ${input('to').value}. Check that inbox (and its spam folder).`, 'good'); }
  catch (e: any) { status('email', e.message, 'bad'); }
});
$('[data-save="spam"]')!.addEventListener('click', async () => {
  try { show(await api('POST', { turnstileSecret: input('turnstileSecret').value })); input('turnstileSecret').value = ''; status('spam', 'Saved.', 'good'); }
  catch (e: any) { status('spam', e.message, 'bad'); }
});
$('[data-save="address"]')!.addEventListener('click', async () => {
  const host = input('primaryHost').value.trim();
  if (!host || host === view?.primaryHost) return;
  status('address', `Checking https://${host}…`);
  // Moving to an address that doesn't answer would lock everyone out: check it first. A request
  // that can't be read (no-cors) still fails on an unknown domain or a bad certificate.
  try { await fetch(`https://${host}/api/editor/setup/hook`, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(8000) }); }
  catch { status('address', `https://${host} doesn't answer yet. Add it to the site in Cloudflare first (Domains & Routes), wait until it opens, then try again.`, 'bad'); return; }
  status('address', '');
  if (!confirm(`Move the editor to ${host}? Passkeys made on ${view?.primaryHost} won't work on ${host}.`)) return;
  try { const v = await api('POST', { primaryHost: host }); location.assign(`https://${v.primaryHost}/edit/login`); }
  catch (e: any) { status('address', e.message, 'bad'); }
});
input('updateCheck').addEventListener('change', async () => {
  try { await api('POST', { updateCheck: input('updateCheck').checked }); sessionStorage.removeItem('ps-cache:/api/editor/updates'); void loadUpdates(); }
  catch (e: any) { status('updates', e.message, 'bad'); }
});
$('[data-disconnect]')?.addEventListener('click', async () => {
  if (!confirm('Disconnect GitHub? Nobody can save or sign in with GitHub until it is connected again, from the setup page. The app stays on GitHub; delete it there if you won\'t reconnect.')) return;
  try { await api('POST', { disconnect: 'github' }); location.assign('/edit/setup'); } catch (e: any) { status('github', e.message, 'bad'); }
});
$('[data-add-passkey]')?.addEventListener('click', async () => {
  try {
    const { options, token } = await api('POST', {}, '/api/editor/auth/passkey-options');
    const response = await startRegistration({ optionsJSON: options });
    await api('POST', { token, response, label: navigator.platform }, '/api/editor/auth/passkey-verify');
    status('github', 'Passkey added. Next time, choose "Sign in with a passkey".', 'good');
  } catch (e: any) { status('github', e?.name === 'NotAllowedError' ? 'Cancelled.' : e.message, 'bad'); }
});

async function loadUpdates(now = false) {
  const line = $('[data-version-line]')!, notes = $('[data-notes]')!, btn = $<HTMLButtonElement>('[data-update]')!;
  notes.replaceChildren(); btn.hidden = true;
  try {
    const u = await api('GET', undefined, `/api/editor/updates?run=1${now ? '&now=1' : ''}`);
    if (u.off) { line.textContent = `This site runs PageStack ${u.current}. Checking for new versions is off.`; return; }
    if (!u.available) line.textContent = `This site runs PageStack ${u.current}, the newest version${u.latest ? '' : ' as far as we know (npm could not be reached)'}.`;
    else line.textContent = `This site runs PageStack ${u.current}. ${u.latest} is available.`;
    for (const n of u.newer) {
      const box = document.createElement('div');
      box.className = `ps-panel${n.breaking ? ' ps-loud' : ''}`;
      const h = document.createElement('strong'); h.textContent = `${n.breaking ? 'Breaking change: ' : ''}${n.version}${n.date ? ` (${n.date})` : ''}`;
      const p = document.createElement('p'); p.textContent = n.summary;
      box.append(h, p);
      if (n.notes?.length) { const ul = document.createElement('ul'); for (const t of n.notes) { const li = document.createElement('li'); li.textContent = t; ul.append(li); } box.append(ul); }
      if (n.migration && /^https:\/\//.test(n.migration)) { const a = document.createElement('a'); a.href = n.migration; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'How to update your site'; box.append(a); }
      notes.append(box);
    }
    if (u.available && u.oneClick) { btn.hidden = false; btn.textContent = `Update to ${u.latest}`; btn.dataset.version = u.latest; }
    else if (u.available) status('updates', 'This update needs changes to the site\'s code, so it can\'t be installed with one click. Follow the steps above, or ask whoever built your site.', 'bad');
    if (u.run) {
      const done = u.run.status === 'completed';
      status('updates', done ? `Last update ${u.run.conclusion === 'success' ? 'finished' : 'failed'} (${new Date(u.run.at).toLocaleString()}). ` : 'An update is running. The site rebuilds when it finishes. ', done && u.run.conclusion !== 'success' ? 'bad' : '');
      const a = document.createElement('a'); a.href = u.run.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Details on GitHub';
      $('[data-status="updates"]')!.append(a);
    }
  } catch (e: any) { line.textContent = e.message; }
}
$<HTMLButtonElement>('[data-update]')!.addEventListener('click', async (e) => {
  const btn = e.currentTarget as HTMLButtonElement;
  if (!confirm(`Update PageStack to ${btn.dataset.version}? The site is built and checked first; nothing changes unless that passes.`)) return;
  btn.disabled = true;
  try { await api('POST', { version: btn.dataset.version }, '/api/editor/updates'); status('updates', 'Update started. It takes a few minutes; the site rebuilds when it passes.', 'good'); }
  catch (err: any) { status('updates', err.message, 'bad'); btn.disabled = false; }
});

api('GET').then(show).catch((e) => status('email', e.message, 'bad'));
void loadUpdates();
root.dataset.ready = '1';

// The list of sections on the left: mark the one being read. That's the last section whose top
// has passed a line near the top of the window, or the last one when the page can't scroll further.
{
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.ps-settings__nav a[data-section]')];
  const panels = links.map((a) => document.getElementById(a.dataset.section!)).filter(Boolean) as HTMLElement[];
  const mark = (id: string) => links.forEach((a) => (a.dataset.section === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  // A section clicked in the list stays marked until the person scrolls themselves (near the end
  // of the page it may not reach the top of the window).
  let picked = links.some((a) => `#${a.dataset.section}` === location.hash) ? location.hash.slice(1) : '';
  const update = () => {
    if (picked) return mark(picked);
    if (!panels.length) return;
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    let current = panels[0];
    for (const p of panels) if (p.getBoundingClientRect().top <= window.innerHeight * 0.3) current = p;
    mark((atEnd ? panels[panels.length - 1] : current).id);
  };
  links.forEach((a) => a.addEventListener('click', () => { picked = a.dataset.section!; mark(picked); }));
  for (const ev of ['wheel', 'touchmove', 'keydown']) addEventListener(ev, () => { picked = ''; }, { passive: true });
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
}

// Ask npm now instead of waiting for the next check (a few times a day), and refresh the bell.
$<HTMLButtonElement>('[data-check-now]')?.addEventListener('click', async (e) => {
  const b = e.currentTarget as HTMLButtonElement;
  b.disabled = true;
  sessionStorage.removeItem('ps-cache:/api/editor/updates');
  await loadUpdates(true);
  b.disabled = false;
});
