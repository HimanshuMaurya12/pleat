import { ensureSection, isNone, parsePleat, readMeta, writeMeta, type Item, type Pleat, type Section } from './parse.js';
import { KEYED_SECTIONS, NONE, NO_SUPERSEDE, canonicalSection, type SectionName } from './spec.js';

export interface PressOptions {
  /** Date to stamp, YYYY-MM-DD. Defaults to today (UTC). */
  date?: string;
  /** Which app or agent pressed (claude, chatgpt, codex, …). */
  tool?: string;
  /** One-line summary for the Log. Generated when omitted. */
  note?: string;
  /** Count this press as the first one in a new session. */
  newSession?: boolean;
}

export interface PressReport {
  added: number;
  replaced: number;
  dropped: number;
  superseded: number;
  warnings: string[];
  press: number;
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Normalize for duplicate detection: case, spacing, trailing punctuation. */
export function norm(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[\s"'“‘]+/, '')
    .replace(/[\s.;,!"'”’]+$/, '')
    .trim();
}

const KEYED = /^([A-Za-z][\w .\/()&'-]{0,40}?):\s+(\S.*)$/s;
const REPLACE = /^REPLACE:\s*(.+?)\s*=>\s*(.+)$/s;
const DROP = /^DROP:\s*(.+)$/s;

function stripTags(text: string): string {
  return text.replace(/^\s*\[(user|accepted)\]\s*/i, '');
}

function keyOf(text: string): string | null {
  const m = KEYED.exec(text);
  return m && m[1] ? m[1].trim().toLowerCase() : null;
}

function clearNone(section: Section) {
  if (isNone(section.items)) section.items = [];
}

function findContaining(section: Section, needle: string): number[] {
  const n = norm(needle);
  const out: number[] = [];
  section.items.forEach((it, idx) => {
    if (it.type === 'bullet' && norm(it.text).includes(n)) out.push(idx);
  });
  return out;
}

/**
 * Merge a delta (same section format, no front matter) into a pleat.
 * Mutates and returns the pleat, plus a report of what changed.
 */
export function press(p: Pleat, deltaText: string, opts: PressOptions = {}): PressReport {
  const delta = parsePleat(deltaText);
  const meta = readMeta(p);
  const pressNo = meta.presses + 1;
  const report: PressReport = { added: 0, replaced: 0, dropped: 0, superseded: 0, warnings: [], press: pressNo };
  const supersede: string[] = [];

  if (delta.frontMatter) report.warnings.push('Ignored front matter in the delta; pleat metadata is managed for you.');

  for (const ds of delta.sections) {
    const name = canonicalSection(ds.name);
    if (!name) {
      report.warnings.push(`Ignored unknown section "## ${ds.name}".`);
      continue;
    }
    if (name === 'Resume') {
      report.warnings.push('Ignored "## Resume"; its text is fixed by the format.');
      continue;
    }
    const target = ensureSection(p, name);

    for (const item of ds.items) {
      if (item.type === 'text') {
        if (item.text.trim() === NONE) continue;
        clearNone(target);
        target.items.push({ type: 'text', text: item.text });
        report.added++;
        continue;
      }
      applyBullet(name, target, item, report, supersede);
    }
  }

  if (supersede.length) {
    const sup = ensureSection(p, 'Superseded');
    for (const line of supersede) {
      if (sup.items.some((it) => it.type === 'bullet' && norm(it.text) === norm(line))) continue;
      clearNone(sup);
      sup.items.push({ type: 'bullet', text: line });
      report.superseded++;
    }
  }

  // Sections emptied by DROP read "None."
  for (const s of p.sections) if (s.items.length === 0) s.items.push({ type: 'text', text: NONE });

  const date = opts.date ?? today();
  const summary =
    opts.note?.trim() ||
    [
      report.added && `+${report.added} added`,
      report.replaced && `~${report.replaced} replaced`,
      report.dropped && `-${report.dropped} dropped`,
    ]
      .filter(Boolean)
      .join(', ') ||
    'no changes';
  const log = ensureSection(p, 'Log');
  clearNone(log);
  log.items.push({ type: 'bullet', text: `#${pressNo} ${date} ${opts.tool?.trim() || 'manual'} — ${summary}` });

  writeMeta(p, {
    presses: pressNo,
    updated: date,
    sessions: meta.sessions + (opts.newSession ? 1 : 0),
  });
  return report;
}

function applyBullet(name: SectionName, target: Section, item: Item, report: PressReport, supersede: string[]) {
  const text = item.text.trim();

  const drop = DROP.exec(text);
  if (drop && drop[1]) {
    const hits = findContaining(target, drop[1]);
    if (hits.length === 0) {
      report.warnings.push(`DROP in ${name}: nothing contains "${drop[1]}".`);
      return;
    }
    if (hits.length > 1) report.warnings.push(`DROP in ${name}: "${drop[1]}" matched ${hits.length} lines; removed the first.`);
    target.items.splice(hits[0] as number, 1);
    report.dropped++;
    return;
  }

  const rep = REPLACE.exec(text);
  if (rep && rep[1] && rep[2]) {
    const [, oldText, newText] = rep;
    const hits = findContaining(target, oldText);
    if (hits.length === 0) {
      report.warnings.push(`REPLACE in ${name}: nothing contains "${oldText}"; added the new line instead.`);
      clearNone(target);
      target.items.push({ type: 'bullet', text: newText });
      report.added++;
      return;
    }
    if (hits.length > 1) report.warnings.push(`REPLACE in ${name}: "${oldText}" matched ${hits.length} lines; replaced the first.`);
    const idx = hits[0] as number;
    const before = (target.items[idx] as Item).text;
    target.items[idx] = { type: 'bullet', text: newText };
    report.replaced++;
    // Adding a tag or elaborating the same line is not a change of mind; don't log it as superseded.
    const elaborates = norm(stripTags(newText)).includes(norm(stripTags(before)));
    if (!NO_SUPERSEDE.includes(name) && !elaborates) supersede.push(`${before} → ${newText}`);
    return;
  }

  // Keyed replacement (Goal, Facts, Next). In Next only NEXT: is single-valued.
  const key = keyOf(text);
  if (key && KEYED_SECTIONS.includes(name) && (name !== 'Next' || key === 'next')) {
    const idx = target.items.findIndex((it) => it.type === 'bullet' && keyOf(it.text) === key);
    if (idx !== -1) {
      const before = (target.items[idx] as Item).text;
      if (norm(before) === norm(text)) return;
      target.items[idx] = { type: 'bullet', text };
      report.replaced++;
      if (name === 'Facts') {
        const oldValue = KEYED.exec(before)?.[2] ?? before;
        const newValue = KEYED.exec(text)?.[2] ?? text;
        supersede.push(`${KEYED.exec(text)?.[1]?.trim() ?? key}: ${oldValue} → ${newValue}`);
      }
      return;
    }
  }

  if (target.items.some((it) => it.type === 'bullet' && norm(it.text) === norm(text))) return;
  clearNone(target);
  target.items.push({ type: 'bullet', text });
  report.added++;
}
