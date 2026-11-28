// How a collection's list screen orders and labels its items. Pure: the server builds the rows,
// the browser splits Upcoming from Past by its own clock.
import type { CollectionDoc } from '../runtime';

export interface ListRow {
  slug: string;
  title: string;
  /** Local time with no zone, `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM[:SS]`; '' when the item has none. */
  date: string;
  draft: boolean;
  /** Set for an item that comes round again: says how often. `date` is then its next date. */
  repeats?: string;
}

/** The field a collection is listed by: `list.date`, else `date` if declared, else its first date field, else `date`. */
export function listField(c: Pick<CollectionDoc, 'fields' | 'list'>): string {
  if (c.list?.date) return c.list.date;
  if (c.fields.date) return 'date';
  return Object.keys(c.fields).find((k) => c.fields[k].type === 'date') ?? 'date';
}

/** A frontmatter date as stored text. A YAML timestamp (a Date) is read as local time, which is how it was written. */
export function dateText(v: unknown): string {
  if (v instanceof Date) return isNaN(+v) ? '' : v.toISOString().slice(0, 19).replace(/T00:00:00$/, '');
  if (typeof v !== 'string') return '';
  return /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?)?/.test(v) ? v.slice(0, 19).replace(' ', 'T') : '';
}

export function listRow(c: Pick<CollectionDoc, 'fields' | 'list'>, slug: string, data: Record<string, any>, now: Date): ListRow {
  const field = listField(c);
  const row: ListRow = { slug, title: String(data.title ?? slug), date: dateText(data[field]), draft: data.draft === true };
  let r: ReturnType<NonNullable<NonNullable<CollectionDoc['list']>['repeats']>> = null;
  // A broken rule in the site's code must not take the whole list down.
  try { r = c.list?.repeats?.(data, now) ?? null; } catch { r = null; }
  if (r?.label) {
    row.repeats = r.label;
    const next = dateText(r.next);
    if (next) row.date = next;
  }
  return row;
}

/** Newest first; with `upcoming`, soonest first. Items without a date go last, by title. */
export function sortRows(rows: ListRow[], order: 'newest' | 'upcoming' = 'newest'): ListRow[] {
  const dir = order === 'upcoming' ? 1 : -1;
  const byTitle = (a: ListRow, b: ListRow) => a.title.localeCompare(b.title, undefined, { numeric: true }) || a.slug.localeCompare(b.slug);
  return [...rows].sort((a, b) => {
    if (!a.date || !b.date) return (a.date ? -1 : b.date ? 1 : 0) || byTitle(a, b);
    return dir * a.date.localeCompare(b.date) || byTitle(a, b);
  });
}

/** Over: dated before `today` (`YYYY-MM-DD`, the editor's). Something on today stays upcoming all day. Undated items are upcoming. */
export const isPast = (date: string, today: string) => !!date && date.slice(0, 10) < today;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Sat 29 Nov 2026, 7:00 pm", read as written (no time zone). The year is left out when it is `year`; a midnight time too (all-day items are stored so). */
export function formatDate(date: string, year?: number): string {
  const m = date.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return date;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const day = `${DAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()]} ${d} ${MONTHS[mo - 1]}${y === year ? '' : ` ${y}`}`;
  if (m[4] === undefined || (m[4] === '00' && m[5] === '00')) return day;
  const h = +m[4];
  return `${day}, ${h % 12 || 12}:${m[5]} ${h < 12 ? 'am' : 'pm'}`;
}
