// The bell in the top bar: a new PageStack version and what it changes (breaking changes said
// loudly), new form submissions, and the upgrades page. Each item can be dismissed with ×;
// dismissals are kept in this browser only. Everything is shown as text and links: nothing from
// the network is ever inserted as HTML.
const root = document.getElementById('ps-bell');

interface Item { id: string; title: string; detail?: string; href?: string; loud?: boolean }
interface Updates { available: boolean; latest: string | null; current: string; breaking: boolean; oneClick: boolean; newer: { version: string; summary: string; breaking?: boolean; migration?: string }[] }

const KEY = 'ps-bell-dismissed';
const dismissed = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]')); } catch { return new Set(); } };
const dismiss = (id: string) => { const d = dismissed(); d.add(id); localStorage.setItem(KEY, JSON.stringify([...d].slice(-200))); };

// Saved answers are tied to the version the editor runs, so after an update the bell asks again
// instead of still offering the version that's now installed.
const running = root?.dataset.version ?? '';
async function cached<T>(url: string, minutes: number): Promise<T | null> {
  const k = `ps-cache:${url}`;
  try {
    const hit = JSON.parse(sessionStorage.getItem(k) ?? 'null');
    if (hit && hit.v === running && Date.now() - hit.at < minutes * 60_000) return hit.data as T;
  } catch { /* ignore */ }
  try {
    const res = await fetch(url, { headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json() as T;
    sessionStorage.setItem(k, JSON.stringify({ at: Date.now(), v: running, data }));
    return data;
  } catch { return null; }
}

async function items(admin: boolean): Promise<Item[]> {
  const out: Item[] = [];
  const [u, inbox] = await Promise.all([
    cached<Updates>('/api/editor/updates', 30),
    admin ? cached<{ unread: number }>('/api/editor/inbox', 2) : Promise.resolve(null),
  ]);
  if (inbox?.unread) out.push({ id: `inbox:${inbox.unread}`, title: `${inbox.unread} new form ${inbox.unread === 1 ? 'submission' : 'submissions'}`, href: '/edit/inbox' });
  if (u?.available && u.latest) {
    out.push({
      id: `update:${u.latest}`, loud: u.breaking,
      title: u.breaking ? `PageStack ${u.latest} needs changes to your site's code` : `PageStack ${u.latest} is available`,
      detail: u.breaking ? 'Read the migration notes before updating. It can\'t be installed with one click.' : admin ? 'Install it from Settings.' : 'An admin can install it from Settings.',
      href: '/edit/settings#updates',
    });
    for (const n of u.newer) out.push({ id: `note:${n.version}`, loud: !!n.breaking, title: `${n.breaking ? 'Breaking: ' : ''}What's new in ${n.version}`, detail: n.summary, href: n.migration && /^https:\/\//.test(n.migration) ? n.migration : '/edit/settings#updates' });
  }
  if (admin) out.push({ id: 'upgrades:1', title: 'Need more than a website?', detail: 'CRM, email, booking and payments that work with your site.', href: '/edit/upgrades' });
  const gone = dismissed();
  return out.filter((i) => !gone.has(i.id));
}

function render(list: Item[]) {
  const button = root!.querySelector<HTMLButtonElement>('.ps-bell__button')!;
  const count = root!.querySelector<HTMLElement>('.ps-bell__count')!;
  const panel = root!.querySelector<HTMLElement>('.ps-bell__panel')!;
  count.hidden = !list.length;
  count.textContent = String(list.length);
  count.classList.toggle('is-loud', list.some((i) => i.loud));
  panel.replaceChildren();
  if (!list.length) { const p = document.createElement('p'); p.className = 'ps-bell__empty'; p.textContent = 'Nothing new.'; panel.append(p); }
  for (const item of list) {
    const row = document.createElement('div');
    row.className = `ps-bell__item${item.loud ? ' is-loud' : ''}`;
    const body = document.createElement(item.href ? 'a' : 'div');
    if (item.href) (body as HTMLAnchorElement).href = item.href;
    if (item.href?.startsWith('https://')) { (body as HTMLAnchorElement).target = '_blank'; (body as HTMLAnchorElement).rel = 'noopener'; }
    const t = document.createElement('strong'); t.textContent = item.title; body.append(t);
    if (item.detail) { const d = document.createElement('span'); d.textContent = item.detail; body.append(d); }
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'ps-bell__dismiss'; x.setAttribute('aria-label', 'Dismiss'); x.textContent = '×';
    x.addEventListener('click', () => { dismiss(item.id); render(list.filter((i) => i !== item)); });
    row.append(body, x);
    panel.append(row);
  }
  // Admins always have the way to every message, including ones already cleared from here.
  if (root!.dataset.admin === '1') {
    const all = document.createElement('a');
    all.className = 'ps-bell__all';
    all.href = '/edit/inbox';
    all.textContent = 'Open the inbox';
    panel.append(all);
  }
  button.setAttribute('aria-label', list.length ? `Notifications (${list.length})` : 'Notifications');
}

if (root) {
  const button = root.querySelector<HTMLButtonElement>('.ps-bell__button')!;
  const panel = root.querySelector<HTMLElement>('.ps-bell__panel')!;
  button.addEventListener('click', () => { panel.hidden = !panel.hidden; button.setAttribute('aria-expanded', String(!panel.hidden)); });
  document.addEventListener('click', (e) => { if (!root.contains(e.target as Node)) { panel.hidden = true; button.setAttribute('aria-expanded', 'false'); } });
  void items(root.dataset.admin === '1').then(render);
}

export {};
