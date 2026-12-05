// /edit/inbox: lists submissions a page at a time; marks them read when opened; resend; delete.
const list = document.getElementById('ps-inbox')!;
const more = document.getElementById('ps-inbox-more') as HTMLButtonElement;
const empty = document.getElementById('ps-inbox-empty')!;
let before: number | undefined;

const call = async (method: string, body?: unknown, query = '') => {
  const res = await fetch(`/api/editor/inbox${query}`, { method, headers: { 'content-type': 'application/json', accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed (${res.status})`);
  return data;
};
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };

function emailNote(s: string) {
  if (s === 'sent') return 'Emailed';
  if (s === 'pending') return 'Being sent';
  if (s.startsWith('off')) return 'Not emailed (email is off)';
  return `Email failed: ${s.replace(/^failed: /, '')}`;
}

function row(s: any) {
  const li = el('li'); if (!s.read) li.classList.add('is-unread');
  const meta = el('div', undefined, 'ps-inbox__meta');
  const where = (() => { try { return new URL(s.page).pathname; } catch { return s.page; } })();
  meta.append(el('strong', s.form), el('span', `${new Date(s.created).toLocaleString()} · ${where}`));
  const dl = el('dl');
  for (const [k, v] of Object.entries(s.data as Record<string, string>)) { if (!v) continue; dl.append(el('dt', s.labels?.[k] || k), el('dd', v)); }
  const foot = el('div', undefined, 'ps-inbox__meta');
  const note = el('span', emailNote(s.email), s.email.startsWith('failed') ? 'ps-status is-bad' : '');
  const actions = el('span');
  const reply = s.reply ? Object.assign(el('a', 'Reply', 'ps-btn ps-btn--small ps-btn--ghost'), { href: `mailto:${encodeURIComponent(s.reply).replace(/%40/g, '@')}` }) : null;
  const resend = el('button', 'Email again', 'ps-btn ps-btn--small ps-btn--ghost'); resend.type = 'button';
  resend.addEventListener('click', async () => { resend.disabled = true; try { const r = await call('POST', { id: s.id, resend: true }); note.textContent = emailNote(r.email); } catch (e: any) { note.textContent = e.message; } resend.disabled = false; });
  const del = el('button', 'Delete', 'ps-btn ps-btn--small ps-btn--ghost ps-btn--danger'); del.type = 'button';
  del.addEventListener('click', async () => { if (!confirm('Delete this message? It can\'t be brought back.')) return; try { await call('DELETE', { id: s.id }); li.remove(); } catch (e: any) { alert(e.message); } });
  if (reply) actions.append(reply);
  actions.append(resend, del);
  foot.append(note, actions);
  li.append(meta, dl, foot);
  if (!s.read) {
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      setTimeout(() => { void call('PATCH', { id: s.id, read: true }).then(() => li.classList.remove('is-unread')).catch(() => {}); }, 1500);
    });
    seen.observe(li);
  }
  return li;
}

async function load() {
  more.disabled = true;
  try {
    const data = await call('GET', undefined, before ? `?before=${before}` : '');
    for (const s of data.items) list.append(row(s));
    if (data.items.length) before = data.items[data.items.length - 1].created;
    more.hidden = !data.more;
    empty.hidden = list.children.length > 0;
    sessionStorage.removeItem('ps-cache:/api/editor/inbox');
  } catch (e: any) { empty.hidden = false; empty.textContent = e.message; }
  more.disabled = false;
}
more.addEventListener('click', () => void load());
void load();
