import { readMeta, type Pleat } from './parse.js';
import { norm } from './press.js';
import { SECTIONS, canonicalSection } from './spec.js';

export interface SectionDiff {
  section: string;
  added: string[];
  removed: string[];
}

export interface PleatDiff {
  meta: { key: string; before: string; after: string }[];
  sections: SectionDiff[];
}

function itemsOf(p: Pleat, name: string): string[] {
  const s = p.sections.find((x) => (canonicalSection(x.name) ?? x.name) === name);
  if (!s) return [];
  return s.items.map((it) => (it.type === 'bullet' ? `- ${it.text}` : it.text)).filter((t) => t.trim() !== 'None.');
}

/** Section-aware diff: which lines were added or removed in each section. */
export function diffPleats(before: Pleat, after: Pleat): PleatDiff {
  const meta: PleatDiff['meta'] = [];
  const a = readMeta(before);
  const b = readMeta(after);
  for (const key of ['title', 'presses', 'sessions', 'updated'] as const) {
    if (String(a[key]) !== String(b[key])) meta.push({ key, before: String(a[key]), after: String(b[key]) });
  }

  const names = new Set<string>(SECTIONS);
  for (const s of [...before.sections, ...after.sections]) names.add(canonicalSection(s.name) ?? s.name);

  const sections: SectionDiff[] = [];
  for (const name of names) {
    const left = itemsOf(before, name);
    const right = itemsOf(after, name);
    const leftSet = new Set(left.map(norm));
    const rightSet = new Set(right.map(norm));
    const added = right.filter((x) => !leftSet.has(norm(x)));
    const removed = left.filter((x) => !rightSet.has(norm(x)));
    if (added.length || removed.length) sections.push({ section: name, added, removed });
  }
  return { meta, sections };
}

export function formatDiff(d: PleatDiff): string {
  if (!d.meta.length && !d.sections.length) return 'No differences.';
  const out: string[] = [];
  for (const m of d.meta) out.push(`${m.key}: ${m.before} → ${m.after}`);
  for (const s of d.sections) {
    out.push('', `## ${s.section}`);
    for (const r of s.removed) out.push(`- ${r.replace(/^- /, '')}`);
    for (const a of s.added) out.push(`+ ${a.replace(/^- /, '')}`);
  }
  return out.join('\n').trim();
}
