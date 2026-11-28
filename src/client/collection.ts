// The list of a collection: add, delete, search.
import { slugify, uniqueSlug } from '../core/pages';
import { isPast } from '../core/listing';
import { missingFields } from '../core/required';
import type { Field } from '../runtime';
import { renderForm, showMissing } from './form';
import { pickImage } from './picker';
import { confirmDialog, dialog, promptDialog, toast } from './ui';

const boot = (window as any).__PS_COLLECTION__ as { id: string; singular: string; slugs: string[]; reserved: string[]; ask: Record<string, Field>; upcoming: boolean };
const api = `/api/editor/collection/${boot.id}`;

document.getElementById('ps-add-item')?.addEventListener('click', async () => {
  const add = `Add ${boot.singular}`;
  const asked = Object.keys(boot.ask).length > 0;
  const title = asked ? null : await promptDialog({ title: add, label: 'Title', submit: add });
  if (title) await create(title);
  else if (asked) askAll(add);
});

/** The title, and the required fields nothing else answers: without them the new file would break the site's build. */
function askAll(add: string) {
  const data: Record<string, unknown> = {};
  const box = document.createElement('div'); box.className = 'ps-newpage';
  const head = document.createElement('div');
  renderForm(head, { label: boot.singular, fields: { title: { type: 'text', label: 'Title', required: true } } }, {}, { pickImage, onChange: () => {} });
  const form = document.createElement('div');
  renderForm(form, { label: boot.singular, fields: boot.ask }, data, { pickImage, onChange: (name, value) => { data[name] = value; } });
  box.append(head, form);
  dialog(add, box, [{ label: 'Cancel' }, {
    label: add, kind: 'primary', run: async () => {
      const title = head.querySelector('input')!.value.trim();
      const missing = missingFields(boot.ask, data);
      showMissing(form, missing);
      showMissing(head, title ? [] : [{ path: ['title'], label: 'Title' }]);
      return missing.length || !title ? false : create(title, data);
    },
  }]);
}

/** This computer's time, with no zone: what a date field shows and stores. */
function localNow() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

/** False when it failed, which it has said. */
async function create(title: string, data?: Record<string, unknown>): Promise<false | void> {
  const slug = uniqueSlug(slugify(title) || boot.singular, [...boot.slugs, ...boot.reserved]);
  const res = await fetch(api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title, slug, data, now: localNow() }) });
  const d = await res.json();
  if (!res.ok) { toast(d.error || 'That did not work.', 'error'); return false; }
  location.href = `/edit/collection/${boot.id}/${d.slug}`;
}

document.getElementById('ps-pagelist')!.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-delete]');
  if (!b) return;
  const row = b.closest('li')!;
  const name = row.querySelector('strong')!.textContent;
  if (!await confirmDialog(`Delete ${boot.singular}`, `Delete "${name}"? It stays in the site's git history, so it can be recovered by a developer.`, 'Delete', 'danger')) return;
  const res = await fetch(`${api}/${b.dataset.delete}`, { method: 'DELETE' });
  const data = await res.json();
  if (!res.ok) { toast(data.error || 'Delete failed', 'error'); return; }
  row.remove();
  filter();
  toast(`Deleted ${name}.`, 'ok');
});

const list = document.getElementById('ps-pagelist')!;
const rows = () => [...list.querySelectorAll<HTMLElement>(':scope > li')];
const search = document.getElementById('ps-page-search') as HTMLInputElement;
let tab: 'upcoming' | 'past' | null = null;

// Upcoming / Past, by this computer's date. The server sends rows soonest first; Past shows the most recent first.
if (boot.upcoming) {
  const today = localNow().slice(0, 10);
  const past = rows().filter((li) => isPast(li.dataset.date!, today));
  for (const li of past) { li.dataset.past = ''; const w = li.querySelector('[data-when]'); if (w) w.textContent = 'Last '; }
  for (const li of past.reverse()) list.append(li);
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-tab]')];
  const show = (t: 'upcoming' | 'past') => {
    tab = t;
    for (const b of tabs) b.setAttribute('aria-selected', String(b.dataset.tab === t));
    history.replaceState(null, '', t === 'past' ? '#past' : location.pathname + location.search);
    filter();
  };
  tabs.forEach((b) => b.addEventListener('click', () => show(b.dataset.tab as 'upcoming' | 'past')));
  show(location.hash === '#past' ? 'past' : 'upcoming');
}

function filter() {
  const q = search.value.trim().toLowerCase();
  let shown = 0, inTab = 0;
  const counts = { upcoming: 0, past: 0 };
  for (const li of rows()) {
    const t = li.dataset.past !== undefined ? 'past' : 'upcoming';
    counts[t]++;
    const mine = !tab || t === tab;
    if (mine) inTab++;
    const on = mine && li.dataset.search!.includes(q);
    li.hidden = !on;
    if (on) shown++;
  }
  document.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => { b.querySelector('[data-count]')!.textContent = String(counts[b.dataset.tab as 'upcoming' | 'past']); });
  const empty = document.getElementById('ps-tab-empty');
  if (empty) { empty.hidden = inTab > 0; empty.textContent = tab === 'past' ? 'Nothing in the past.' : 'Nothing coming up.'; }
  document.getElementById('ps-no-match')!.hidden = shown > 0 || inTab === 0;
}
search.addEventListener('input', filter);
