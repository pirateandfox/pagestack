// The docs (docs/**/*.md) against the code: every option, field type, field setting, schema key,
// runtime export and environment variable is documented, nothing documented is gone, and every
// link between pages lands on a page and heading that exist. Fails when they drift apart.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const docs = (p: string) => read(`docs/${p}`);

/** Every Markdown page under docs/, as paths relative to it. The logo notes in media/ aren't pages. */
function pages(dir = ''): string[] {
  return fs.readdirSync(path.join(root, 'docs', dir), { withFileTypes: true }).flatMap((e) => {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) return rel === 'media' ? [] : pages(rel);
    return e.name.endsWith('.md') ? [rel] : [];
  });
}

/** Heading anchors as GitHub and Starlight make them (github-slugger, for the headings we write). */
function slug(heading: string): string {
  return heading.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
}
const anchors = (md: string) => new Set([...md.replace(/```[\s\S]*?```/g, '').matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => slug(m[1])));

/** The members of a TypeScript interface, read from source: `name?:` at the start of a line. */
function members(file: string, name: string): string[] {
  const src = read(file);
  const start = src.indexOf(`export interface ${name} {`);
  if (start < 0) throw new Error(`no interface ${name} in ${file}`);
  let depth = 0, end = start;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    if (src[i] === '}' && --depth === 0) { end = i; break; }
  }
  const body = src.slice(src.indexOf('{', start) + 1, end);
  // Only the interface's own members: lines at its first level of indentation.
  return [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1]);
}

/** Names listed as `name` in the first column of a Markdown table. */
const tableNames = (md: string) => new Set([...md.matchAll(/^\| (?:\[)?`([\w-]+)`/gm)].map((m) => m[1]));

describe('docs cover the integration options', () => {
  const src = read('index.mjs');
  const typedef = src.slice(src.indexOf('@typedef {object} SectionEditorOptions'), src.indexOf('Runtime environment'));
  const options = [...typedef.matchAll(/@property \{.+?\}\s+\[?(\w+)/g)].map((m) => m[1]);
  const page = docs('reference/options.md');
  const headings = [...page.matchAll(/^## `(\w+)`$/gm)].map((m) => m[1]);

  it('reads the options from the typedef', () => {
    expect(options).toContain('renderer');
    expect(options).toContain('liveRoutes');
  });
  it('every option the code reads is in the typedef', () => {
    const used = new Set([...src.matchAll(/userOptions\.(\w+)|options\.(\w+)/g)].map((m) => m[1] ?? m[2]));
    const internal = new Set(['github']); // read as options.github?.live etc., and documented
    for (const name of used) if (!internal.has(name)) expect(options, `option ${name}`).toContain(name);
  });
  it('every option has its own section in reference/options.md', () => {
    for (const name of options) expect(headings, `## \`${name}\``).toContain(name);
  });
  it('every documented option still exists', () => {
    for (const name of headings) expect(options, `documented option ${name}`).toContain(name);
  });
  it('the summary table lists every option', () => {
    const table = tableNames(page);
    for (const name of options) expect(table.has(name), `table row for ${name}`).toBe(true);
  });
  it('every github key is documented', () => {
    for (const key of ['repo', 'branch', 'live', 'stagingUrl', 'pullRequest']) expect(tableNames(page).has(key), `github.${key}`).toBe(true);
  });
});

describe('docs cover fields and schemas', () => {
  const runtime = read('src/runtime.ts');
  const types = [...runtime.slice(runtime.indexOf('export type FieldType'), runtime.indexOf('export interface ShowIf')).matchAll(/\| '(\w+)'/g)].map((m) => m[1]);
  const fields = docs('build/fields.md');

  it('every field type is in the table on build/fields.md', () => {
    expect(types.length).toBeGreaterThan(10);
    const table = tableNames(fields);
    for (const t of types) expect(table.has(t), `field type ${t}`).toBe(true);
  });
  it('every field option is in the options table on build/fields.md', () => {
    const table = tableNames(fields);
    for (const key of members('src/runtime.ts', 'Field')) {
      const listed = table.has(key) || fields.includes(`| \`${key}\`, `) || fields.includes(`, \`${key}\``);
      expect(listed, `field option ${key}`).toBe(true);
    }
  });
  const covered: [string, string, string][] = [
    ['BlockSchema', 'src/runtime.ts', 'build/blocks.md'],
    ['CollectionDoc', 'src/runtime.ts', 'build/collections.md'],
    ['CollectionList', 'src/runtime.ts', 'build/collections.md'],
    ['GlobalDoc', 'src/runtime.ts', 'build/globals.md'],
    ['PageDoc', 'src/runtime.ts', 'build/pages.md'],
    ['Node', 'src/runtime.ts', 'build/pages.md'],
    ['SampleContent', 'src/core/samples.ts', 'build/sample-content.md'],
  ];
  for (const [name, file, page] of covered) {
    it(`every key of ${name} is on ${page}`, () => {
      const md = docs(page);
      for (const key of members(file, name)) expect(md.includes(`\`${key}\``), `${name}.${key}`).toBe(true);
    });
  }
});

describe('docs cover the public API', () => {
  it('every runtime function has a section in reference/runtime.md', () => {
    const fns = [...read('src/runtime.ts').matchAll(/^export function (\w+)/gm)].map((m) => m[1]);
    const md = docs('reference/runtime.md');
    for (const fn of fns) expect(md.includes(`### \`${fn}\``), `runtime ${fn}`).toBe(true);
  });
  it('every runtime type is in reference/runtime.md', () => {
    const src = read('src/runtime.ts');
    const typesOut = [...src.matchAll(/^export (?:interface|type) (\w+)/gm), ...src.matchAll(/^export type \{ (\w+) \}/gm)].map((m) => m[1]);
    const md = docs('reference/runtime.md');
    for (const t of typesOut) expect(md.includes(`\`${t}\``), `runtime type ${t}`).toBe(true);
  });
  it('every live function has a section in reference/live.md', () => {
    const fns = [...read('live.mjs').matchAll(/^export async function (\w+)/gm)].map((m) => m[1]);
    expect(fns).toEqual(['liveEntries', 'liveGlobal']);
    for (const fn of fns) expect(docs('reference/live.md').includes(`## \`${fn}\``), `live ${fn}`).toBe(true);
  });
  it('every environment variable read is in reference/environment.md', () => {
    const files = ['index.mjs', 'live.mjs', 'bin/invite.mjs', ...walk('src')];
    const names = new Set(files.flatMap((f) => [...read(f).matchAll(/process\.env\.([A-Z_]+)/g)].map((m) => m[1])));
    names.add('EDITOR_SECRET'); // read through secretEnv
    const md = docs('reference/environment.md');
    for (const n of names) expect(md.includes(`\`${n}\``), `env ${n}`).toBe(true);
  });
  it('every flag of pagestack-invite is in reference/cli.md', () => {
    const src = read('bin/invite.mjs');
    const flags = new Set([...src.matchAll(/args\.(\w+)/g)].map((m) => m[1]));
    for (const f of src.match(/const \{ ([^}]+) \} = args/)![1].split(',')) flags.add(f.trim().split(/\s|=/)[0]);
    const md = docs('reference/cli.md');
    for (const f of flags) expect(md.includes(`\`--${f}\``), `--${f}`).toBe(true);
  });
  it('every editor route is in reference/routes.md', () => {
    const md = docs('reference/routes.md');
    const routes = [...read('index.mjs').matchAll(/pattern: '([^']+)'/g)].map((m) => m[1]);
    expect(routes.length).toBeGreaterThan(20);
    const norm = (p: string) => p.replace(/\[\.\.\.slug\]|\[slug\]/g, '<slug>').replace(/\[id\]/g, '<id>').replace(/\[action\]/g, '<action>');
    for (const r of routes) expect(md.includes(`\`${norm(r)}\``), `route ${r}`).toBe(true);
  });
});

describe('links between docs pages', () => {
  const all = pages();
  it('finds the pages', () => expect(all.length).toBeGreaterThan(25));
  for (const page of all) {
    it(`${page}: links land on a page and heading that exist`, () => {
      const md = docs(page).replace(/```[\s\S]*?```/g, '');
      for (const [, target] of md.matchAll(/\]\(([^)\s]+)\)/g)) {
        if (/^(https?:|mailto:)/.test(target)) continue;
        const [file, hash] = target.split('#');
        const dest = file ? path.posix.normalize(path.posix.join(path.posix.dirname(page), file)) : page;
        expect(all, `${page} links to ${target}`).toContain(dest);
        if (hash) expect(anchors(docs(dest)).has(hash), `${page} links to missing #${hash} on ${dest}`).toBe(true);
      }
    });
  }
  it('every page has a title and a description', () => {
    for (const page of all) {
      const front = docs(page).match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
      expect(front, `${page} title`).toMatch(/^title: .+/m);
      expect(front, `${page} description`).toMatch(/^description: .+/m);
    }
  });
});

function walk(dir: string): string[] {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(rel) : /\.(ts|mjs|astro)$/.test(e.name) ? [rel] : [];
  });
}

describe('docs front matter', () => {
  it('parses as YAML on every page (pagestack.dev builds the docs with Starlight, which refuses bad front matter)', async () => {
    const { parse } = await import('yaml');
    const bad = pages().filter((p) => {
      const m = docs(p).match(/^---\n([\s\S]*?)\n---\n/);
      if (!m) return false;
      try { parse(m[1]); return false; } catch { return true; }
    });
    expect(bad).toEqual([]);
  });
});
