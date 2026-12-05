import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { bullets, getSection, parsePleat, readMeta, serializePleat, type Pleat } from './parse.js';
import { newPleatText, slugify } from './template.js';

export interface PleatSummary {
  path: string;
  file: string;
  id: string;
  title: string;
  presses: number;
  sessions: number;
  updated: string;
  next: string;
}

/**
 * Where pleats live: the --dir flag; else $PLEAT_DIR; else ./.pleat when it exists or
 * the current directory is a git repository root; else ~/.pleat.
 */
export function resolveStoreDir(flag?: string, cwd = process.cwd()): string {
  if (flag) return resolve(cwd, flag);
  if (process.env.PLEAT_DIR) return resolve(cwd, process.env.PLEAT_DIR);
  const local = join(cwd, '.pleat');
  if (existsSync(local) && statSync(local).isDirectory()) return local;
  if (existsSync(join(cwd, '.git'))) return local;
  return join(homedir(), '.pleat');
}

function isPleatFile(name: string): boolean {
  return name.endsWith('.md') && !name.startsWith('.');
}

export function summarize(path: string, p: Pleat): PleatSummary {
  const meta = readMeta(p);
  const next = bullets(getSection(p, 'Next')).find((b) => /^NEXT:/.test(b.text));
  return {
    path,
    file: basename(path),
    id: meta.id,
    title: meta.title,
    presses: meta.presses,
    sessions: meta.sessions,
    updated: meta.updated,
    next: next ? next.text.replace(/^NEXT:\s*/, '') : '',
  };
}

export function listPleats(dir: string): PleatSummary[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter(isPleatFile)
    .map((f) => join(dir, f))
    .filter((f) => statSync(f).isFile())
    .map((f) => {
      const p = parsePleat(readFileSync(f, 'utf8'));
      return { path: f, p };
    })
    .filter(({ p }) => p.frontMatter?.raw.has('pleat'))
    .map(({ path, p }) => summarize(path, p))
    .sort((a, b) => b.updated.localeCompare(a.updated) || a.title.localeCompare(b.title));
}

/** Resolve a reference: an existing file path, or an id, file name, slug or title in the store. */
export function resolvePleat(dir: string, ref: string, cwd = process.cwd()): string {
  const asPath = resolve(cwd, ref);
  if (existsSync(asPath) && statSync(asPath).isFile()) return asPath;
  const all = listPleats(dir);
  const wanted = ref.trim().toLowerCase();
  const match =
    all.find((s) => s.id.toLowerCase() === wanted) ??
    all.find((s) => s.file.toLowerCase() === wanted || s.file.toLowerCase() === `${wanted}.md`) ??
    all.find((s) => slugify(s.title) === slugify(ref)) ??
    all.find((s) => s.title.toLowerCase() === wanted);
  if (!match) {
    const known = all.map((s) => `  ${s.file}  (${s.title})`).join('\n');
    throw new Error(`No pleat matches "${ref}" in ${dir}.${known ? `\nKnown pleats:\n${known}` : ' The store is empty.'}`);
  }
  return match.path;
}

/** A path relative to cwd when the file is inside it, with forward slashes, so handoffs work on any OS. */
export function displayPath(path: string, cwd = process.cwd()): string {
  const rel = relative(cwd, path);
  const shown = rel && !rel.startsWith('..') && !isAbsolute(rel) ? rel : path;
  return shown.split(sep).join('/');
}

export function createPleat(dir: string, title: string, goal?: string): string {
  if (!title.trim()) throw new Error('A pleat needs a title.');
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${slugify(title)}.md`);
  if (existsSync(path)) throw new Error(`${path} already exists. Pick another title or press into the existing pleat.`);
  writeFileSync(path, newPleatText(title, goal ? { goal } : {}), 'utf8');
  return path;
}

export function readPleat(path: string): { text: string; pleat: Pleat } {
  const text = readFileSync(path, 'utf8');
  return { text, pleat: parsePleat(text) };
}

function historyDir(path: string, id: string): string {
  return join(dirname(path), '.history', id || basename(path, '.md'));
}

/** Write a pleat, keeping the previous version in .history/<id>/<presses>.md. Atomic on the same filesystem. */
export function savePleat(path: string, pleat: Pleat, previousText?: string): string {
  if (previousText !== undefined) {
    const prev = parsePleat(previousText);
    const meta = readMeta(prev);
    const hdir = historyDir(path, meta.id);
    mkdirSync(hdir, { recursive: true });
    writeFileSync(join(hdir, `${meta.presses}.md`), previousText, 'utf8');
  }
  const text = serializePleat(pleat);
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, text, 'utf8');
  renameSync(tmp, path);
  return text;
}

export interface HistoryEntry {
  press: number;
  path: string;
}

export function history(path: string): HistoryEntry[] {
  const { pleat } = readPleat(path);
  const hdir = historyDir(path, readMeta(pleat).id);
  if (!existsSync(hdir)) return [];
  return readdirSync(hdir)
    .map((f) => /^(\d+)\.md$/.exec(f))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ press: Number(m[1]), path: join(hdir, m[0]) }))
    .sort((a, b) => a.press - b.press);
}

/** Text of a pleat as it was after press n (the current file if n is its press count). */
export function versionText(path: string, n: number): string {
  const current = readPleat(path);
  if (readMeta(current.pleat).presses === n) return current.text;
  const entry = history(path).find((h) => h.press === n);
  if (!entry) throw new Error(`No saved version after press #${n}. Run "pleat log" to see what exists.`);
  return readFileSync(entry.path, 'utf8');
}
