import { NONE, SECTIONS, canonicalSection, type SectionName } from './spec.js';

/** One entry in a section body. Bullets keep their text without the leading "- ". */
export interface Item {
  type: 'bullet' | 'text';
  text: string;
  /** 1-based line number in the source, when parsed from text. */
  line?: number;
}

export interface Section {
  name: string;
  items: Item[];
  line?: number;
}

export interface FrontMatter {
  /** Raw key/value pairs in source order. */
  raw: Map<string, string>;
  /** Line where the closing "---" sits, so body line numbers can be reported. */
  endLine: number;
}

export interface Pleat {
  frontMatter: FrontMatter | null;
  title: string | null;
  /** Non-blank text between the front matter and the first "##" heading, other than the title. */
  preamble: string[];
  sections: Section[];
}

const FENCE = /^\s*(```|~~~)/;
const BULLET = /^\s{0,3}[-*+]\s+(.*)$/;
const H2 = /^##\s+(.+?)\s*#*\s*$/;
const H1 = /^#\s+(.+?)\s*#*\s*$/;

function unquote(value: string): string {
  const v = value.trim();
  if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
    return v.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  return v;
}

function quoteIfNeeded(value: string): string {
  if (value === '' || /[:#"'\n]|^\s|\s$|^[-?!&*[\]{}>|%@`]/.test(value)) {
    return '"' + value.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
  }
  return value;
}

/** Parse pleat (or delta) Markdown. Never throws; structural problems are left for `check`. */
export function parsePleat(source: string): Pleat {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let i = 0;
  let frontMatter: FrontMatter | null = null;

  if (lines[0]?.trim() === '---') {
    const raw = new Map<string, string>();
    let j = 1;
    for (; j < lines.length; j++) {
      const line = lines[j] ?? '';
      if (line.trim() === '---') break;
      const m = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
      if (m && m[1] !== undefined && m[2] !== undefined) raw.set(m[1], unquote(m[2]));
    }
    if (j < lines.length) {
      frontMatter = { raw, endLine: j + 1 };
      i = j + 1;
    }
  }

  let title: string | null = null;
  const preamble: string[] = [];
  const sections: Section[] = [];
  let current: Section | null = null;
  let inFence = false;
  let fenceBuffer: string[] = [];
  let fenceStart = 0;

  const pushItem = (item: Item) => {
    if (current) current.items.push(item);
    else if (item.text.trim()) preamble.push(item.type === 'bullet' ? `- ${item.text}` : item.text);
  };

  for (; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const lineNo = i + 1;

    if (inFence) {
      fenceBuffer.push(line);
      if (FENCE.test(line)) {
        inFence = false;
        pushItem({ type: 'text', text: fenceBuffer.join('\n'), line: fenceStart });
        fenceBuffer = [];
      }
      continue;
    }
    if (FENCE.test(line)) {
      inFence = true;
      fenceBuffer = [line];
      fenceStart = lineNo;
      continue;
    }

    const h2 = H2.exec(line);
    if (h2 && h2[1] !== undefined) {
      current = { name: h2[1].trim(), items: [], line: lineNo };
      sections.push(current);
      continue;
    }
    if (!current && title === null) {
      const h1 = H1.exec(line);
      if (h1 && h1[1] !== undefined) {
        title = h1[1].trim();
        continue;
      }
    }

    const bullet = BULLET.exec(line);
    if (bullet && bullet[1] !== undefined) {
      pushItem({ type: 'bullet', text: bullet[1].trimEnd(), line: lineNo });
      continue;
    }

    if (line.trim() === '') continue;

    // An indented line right after a bullet continues that bullet.
    const last = current?.items[current.items.length - 1];
    if (current && last && last.type === 'bullet' && /^\s{2,}\S/.test(line)) {
      last.text += '\n' + line;
      continue;
    }
    pushItem({ type: 'text', text: line.trimEnd(), line: lineNo });
  }

  if (inFence && fenceBuffer.length) pushItem({ type: 'text', text: fenceBuffer.join('\n'), line: fenceStart });

  return { frontMatter, title, preamble, sections };
}

export interface Meta {
  pleat: number;
  id: string;
  title: string;
  presses: number;
  sessions: number;
  updated: string;
}

/** Read typed metadata from the front matter, with defaults for missing optional keys. */
export function readMeta(p: Pleat): Meta {
  const raw = p.frontMatter?.raw ?? new Map<string, string>();
  const int = (k: string, d: number) => {
    const n = Number.parseInt(raw.get(k) ?? '', 10);
    return Number.isFinite(n) ? n : d;
  };
  return {
    pleat: int('pleat', 0),
    id: raw.get('id') ?? '',
    title: raw.get('title') ?? p.title ?? '',
    presses: int('presses', 0),
    sessions: int('sessions', 1),
    updated: raw.get('updated') ?? '',
  };
}

export function writeMeta(p: Pleat, meta: Partial<Meta>): void {
  if (!p.frontMatter) p.frontMatter = { raw: new Map(), endLine: 0 };
  const order: (keyof Meta)[] = ['pleat', 'id', 'title', 'presses', 'sessions', 'updated'];
  const next = new Map<string, string>();
  for (const k of order) {
    const v = meta[k] ?? p.frontMatter.raw.get(k);
    if (v !== undefined) next.set(k, String(v));
  }
  for (const [k, v] of p.frontMatter.raw) if (!next.has(k)) next.set(k, v);
  p.frontMatter.raw = next;
  if (meta.title !== undefined) p.title = meta.title;
}

export function getSection(p: Pleat, name: SectionName): Section | undefined {
  return p.sections.find((s) => canonicalSection(s.name) === name);
}

/** Get a section, creating it in canonical position if it is missing. */
export function ensureSection(p: Pleat, name: SectionName): Section {
  const found = getSection(p, name);
  if (found) return found;
  const section: Section = { name, items: [] };
  const rank = SECTIONS.indexOf(name);
  const at = p.sections.findIndex((s) => {
    const c = canonicalSection(s.name);
    return c !== null && SECTIONS.indexOf(c) > rank;
  });
  if (at === -1) p.sections.push(section);
  else p.sections.splice(at, 0, section);
  return section;
}

export function isNone(items: Item[]): boolean {
  return items.length === 0 || (items.length === 1 && items[0]?.type === 'text' && items[0].text.trim() === NONE);
}

export function bullets(section: Section | undefined): Item[] {
  return section ? section.items.filter((it) => it.type === 'bullet') : [];
}

/** Serialize back to Markdown in canonical layout. */
export function serializePleat(p: Pleat): string {
  const out: string[] = [];
  if (p.frontMatter) {
    out.push('---');
    for (const [k, v] of p.frontMatter.raw) out.push(`${k}: ${quoteIfNeeded(v)}`);
    out.push('---', '');
  }
  const meta = readMeta(p);
  const title = meta.title || p.title;
  if (title) out.push(`# ${title}`, '');
  for (const line of p.preamble) out.push(line);
  if (p.preamble.length) out.push('');
  for (const section of p.sections) {
    out.push(`## ${section.name}`);
    if (section.items.length === 0) out.push(NONE);
    for (const item of section.items) out.push(item.type === 'bullet' ? `- ${item.text}` : item.text);
    out.push('');
  }
  return out.join('\n').replace(/\n+$/, '\n');
}

/** Words in the body, excluding front matter and the fixed Resume section. */
export function wordCount(p: Pleat): number {
  let n = 0;
  for (const s of p.sections) {
    if (canonicalSection(s.name) === 'Resume') continue;
    n += sectionWords(s);
  }
  return n;
}

export function sectionWords(s: Section): number {
  if (canonicalSection(s.name) === 'Resume' || isNone(s.items)) return 0;
  return s.items.reduce((n, it) => n + it.text.split(/\s+/).filter(Boolean).length, 0);
}
