import { describe, expect, it } from 'vitest';
import { dateText, formatDate, isPast, listField, listRow, sortRows, type ListRow } from '../src/core/listing';
import type { CollectionDoc, Field } from '../src/runtime';

const now = new Date('2026-11-28T12:00:00Z');
const posts = { fields: { title: { type: 'text' }, date: { type: 'date' } } as Record<string, Field> };
const events = { fields: { title: { type: 'text' }, start: { type: 'date' }, end: { type: 'date' } } as Record<string, Field> };
const row = (slug: string, date: string, extra: Partial<ListRow> = {}): ListRow => ({ slug, title: slug, date, draft: false, ...extra });

describe('listField', () => {
  it('uses list.date, then date, then the first date field', () => {
    expect(listField({ ...events, list: { date: 'end' } })).toBe('end');
    expect(listField(posts)).toBe('date');
    expect(listField(events)).toBe('start');
    expect(listField({ fields: { title: { type: 'text' } } })).toBe('date');
  });
});

describe('dateText', () => {
  it('keeps local dates as written and reads YAML timestamps as local', () => {
    expect(dateText('2026-11-29T19:00:00')).toBe('2026-11-29T19:00:00');
    expect(dateText('2026-11-29 19:00')).toBe('2026-11-29T19:00');
    expect(dateText('2026-11-29')).toBe('2026-11-29');
    expect(dateText(new Date('2026-11-29T19:00:00Z'))).toBe('2026-11-29T19:00:00');
    expect(dateText(new Date('2026-11-29T00:00:00Z'))).toBe('2026-11-29');
    expect(dateText('soon')).toBe('');
    expect(dateText(undefined)).toBe('');
  });
});

describe('listRow', () => {
  it('lists an event by its start, not by a date field it does not have', () => {
    expect(listRow(events, 'a', { title: 'A', start: '2026-12-01T18:00:00' }, now)).toEqual({ slug: 'a', title: 'A', date: '2026-12-01T18:00:00', draft: false });
  });
  it('marks a repeating item and lists it by its next date', () => {
    const c: Pick<CollectionDoc, 'fields' | 'list'> = { ...events, list: { repeats: (d, n) => (d.repeat === 'weekly' ? { label: 'Every week', next: n.toISOString().slice(0, 10) } : null) } };
    expect(listRow(c, 'r', { title: 'R', start: '2025-01-04T10:00:00', repeat: 'weekly' }, now)).toMatchObject({ date: '2026-11-28', repeats: 'Every week' });
    expect(listRow(c, 'o', { title: 'O', start: '2025-01-04T10:00:00', repeat: 'none' }, now)).not.toHaveProperty('repeats');
  });
  it('keeps the stored date when the site gives no next one, and survives a site rule that throws', () => {
    const none = { ...events, list: { repeats: () => ({ label: 'Every week', next: null }) } };
    expect(listRow(none, 'r', { start: '2025-01-04' }, now)).toMatchObject({ date: '2025-01-04', repeats: 'Every week' });
    const broken = { ...events, list: { repeats: () => { throw new Error('bad rule'); } } };
    expect(listRow(broken, 'r', { start: '2025-01-04' }, now)).toEqual({ slug: 'r', title: 'r', date: '2025-01-04', draft: false });
  });
});

describe('sortRows', () => {
  const rows = [row('b', '2026-12-05'), row('none', ''), row('a', '2026-11-01'), row('c', '2026-12-05T09:00')];
  it('newest first by default, undated last', () => {
    expect(sortRows(rows).map((r) => r.slug)).toEqual(['c', 'b', 'a', 'none']);
  });
  it('soonest first for upcoming', () => {
    expect(sortRows(rows, 'upcoming').map((r) => r.slug)).toEqual(['a', 'b', 'c', 'none']);
  });
});

describe('isPast', () => {
  it('counts anything today as still upcoming', () => {
    expect(isPast('2026-11-27T23:00', '2026-11-28')).toBe(true);
    expect(isPast('2026-11-28T08:00', '2026-11-28')).toBe(false);
    expect(isPast('2026-11-28', '2026-11-28')).toBe(false);
    expect(isPast('', '2026-11-28')).toBe(false);
  });
});

describe('formatDate', () => {
  it('reads the date as written, with the weekday, and drops this year', () => {
    expect(formatDate('2026-11-29T19:00:00', 2026)).toBe('Sun 29 Nov, 7:00 pm');
    expect(formatDate('2027-01-04T00:30', 2026)).toBe('Mon 4 Jan 2027, 12:30 am');
    expect(formatDate('2026-11-28', 2026)).toBe('Sat 28 Nov');
    expect(formatDate('2026-12-17T00:00', 2026)).toBe('Thu 17 Dec');
  });
});
