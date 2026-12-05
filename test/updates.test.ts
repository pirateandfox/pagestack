import { describe, expect, it } from 'vitest';
import { compareVersions, majorChange, updateInfo } from '../src/core/updates';

describe('versions', () => {
  it('orders releases and pre-releases', () => {
    expect(compareVersions('0.1.0-beta.10', '0.1.0-beta.9')).toBe(1);
    expect(compareVersions('0.1.0', '0.1.0-beta.30')).toBe(1);
    expect(compareVersions('0.2.0-beta.1', '0.1.0-beta.30')).toBe(1);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
    expect(compareVersions('1.0.0', '1.0.1')).toBe(-1);
  });

  it('treats 0.1 -> 0.2 and 1 -> 2 as major', () => {
    expect(majorChange('0.1.0-beta.25', '0.1.0-beta.26')).toBe(false);
    expect(majorChange('0.1.0-beta.25', '0.2.0-beta.1')).toBe(true);
    expect(majorChange('1.2.0', '1.9.0')).toBe(false);
    expect(majorChange('1.2.0', '2.0.0')).toBe(true);
  });
});

describe('what the bell says', () => {
  const notes = [
    { version: '0.2.0-beta.3', date: '', summary: 'c' },
    { version: '0.2.0-beta.2', date: '', summary: 'b', breaking: true, migration: 'https://x' },
    { version: '0.2.0-beta.1', date: '', summary: 'a' },
  ];
  it('lists only the newer releases, newest first, and one-click only without a breaking one', () => {
    expect(updateInfo('0.2.0-beta.2', '0.2.0-beta.3', notes)).toMatchObject({ available: true, breaking: false, oneClick: true, newer: [{ version: '0.2.0-beta.3' }] });
    const across = updateInfo('0.2.0-beta.1', '0.2.0-beta.3', notes);
    expect(across.newer.map((n) => n.version)).toEqual(['0.2.0-beta.3', '0.2.0-beta.2']);
    expect(across).toMatchObject({ breaking: true, oneClick: false });
    expect(updateInfo('0.1.0-beta.25', '0.2.0-beta.3', notes)).toMatchObject({ breaking: true, oneClick: false });
  });
  it('says nothing when up to date or offline', () => {
    expect(updateInfo('0.2.0-beta.3', '0.2.0-beta.3', notes)).toMatchObject({ available: false, newer: [] });
    expect(updateInfo('0.2.0-beta.3', null, notes)).toMatchObject({ available: false, oneClick: false });
  });
});
