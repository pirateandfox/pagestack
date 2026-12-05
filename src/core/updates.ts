// New PageStack versions: which are newer than the one a site runs, what they say about themselves
// and whether one can be installed with a click. Release notes ship in each version's package.json
// ("pagestack": { "releases": [...] }), so the editor reads them from the registry's small
// "latest" document: one request, no server of ours.

export interface ReleaseNote {
  version: string;
  date: string;
  /** One line. */
  summary: string;
  notes?: string[];
  /** The site's own code may need changing: no one-click update, read the migration first. */
  breaking?: boolean;
  /** Where the migration steps are. */
  migration?: string;
}

/** -1, 0, 1. Handles x.y.z and x.y.z-tag.N. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => {
    const [core, pre] = v.replace(/^v/, '').split('-', 2);
    const nums = core.split('.').map((n) => Number(n) || 0);
    const preParts = pre ? pre.split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : null;
    return { nums, pre: preParts };
  };
  const x = parse(a), y = parse(b);
  for (let i = 0; i < 3; i++) if ((x.nums[i] ?? 0) !== (y.nums[i] ?? 0)) return (x.nums[i] ?? 0) < (y.nums[i] ?? 0) ? -1 : 1;
  if (!x.pre && !y.pre) return 0;
  if (!x.pre) return 1; // a release is newer than its pre-releases
  if (!y.pre) return -1;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i], q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    if (p === q) continue;
    if (typeof p === 'number' && typeof q === 'number') return p < q ? -1 : 1;
    return String(p) < String(q) ? -1 : 1;
  }
  return 0;
}

/**
 * A change in the first number that isn't 0 (0.1 -> 0.2, 1.x -> 2.x) may change what a site's
 * code must do: never one click, even if no release says breaking.
 */
export function majorChange(from: string, to: string): boolean {
  const a = from.split(/[.-]/).map(Number), b = to.split(/[.-]/).map(Number);
  if (a[0] !== b[0]) return true;
  return a[0] === 0 && a[1] !== b[1];
}

export interface UpdateInfo {
  current: string;
  latest: string | null;
  /** Releases newer than the current one, newest first. */
  newer: ReleaseNote[];
  available: boolean;
  breaking: boolean;
  /** Can be installed with the Update button. */
  oneClick: boolean;
}

export function updateInfo(current: string, latest: string | null, notes: ReleaseNote[]): UpdateInfo {
  const available = !!latest && compareVersions(latest, current) > 0;
  const newer = available ? notes.filter((n) => compareVersions(n.version, current) > 0 && compareVersions(n.version, latest!) <= 0).sort((a, b) => compareVersions(b.version, a.version)) : [];
  const breaking = available && (newer.some((n) => n.breaking) || majorChange(current, latest!));
  return { current, latest, newer, available, breaking, oneClick: available && !breaking };
}
