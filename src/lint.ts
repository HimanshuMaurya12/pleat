import { bullets, getSection, isNone, parsePleat, readMeta, wordCount, type Pleat } from './parse.js';
import { findSecrets } from './secrets.js';
import { FORMAT_VERSION, SECTIONS, WORD_BUDGET, canonicalSection } from './spec.js';

export type Level = 'error' | 'warning' | 'info';

export interface Issue {
  id: string;
  level: Level;
  message: string;
  line?: number;
}

export interface CheckResult {
  ok: boolean;
  issues: Issue[];
  words: number;
  budget: number;
}

const DANGLING = [
  /\bas (?:discussed|mentioned|noted|said|agreed) (?:above|before|earlier|previously)\b/i,
  /\b(?:see|from|in) (?:above|earlier)\b/i,
  /\bearlier in (?:this|the) (?:chat|conversation|thread)\b/i,
  /\b(?:the|our) (?:previous|last|earlier|old) (?:chat|conversation|session|thread)\b/i,
  /\bthe file from before\b/i,
];

export function checkText(text: string, opts: { budget?: number } = {}): CheckResult {
  return checkPleat(parsePleat(text), text, opts);
}

export function checkPleat(p: Pleat, source: string, opts: { budget?: number } = {}): CheckResult {
  const budget = opts.budget ?? WORD_BUDGET;
  const issues: Issue[] = [];
  const add = (id: string, level: Level, message: string, line?: number) =>
    issues.push(line === undefined ? { id, level, message } : { id, level, message, line });

  // P001 front matter
  if (!p.frontMatter) {
    add('P001', 'error', 'Missing front matter (a block between "---" lines at the top).', 1);
  } else {
    const meta = readMeta(p);
    const raw = p.frontMatter.raw;
    if (meta.pleat !== FORMAT_VERSION) add('P001', 'error', `"pleat" must be ${FORMAT_VERSION}.`, 2);
    if (!/^pl-[0-9a-f]{8}$/.test(meta.id)) add('P001', 'error', '"id" must look like pl-1a2b3c4d.', 2);
    if (!meta.title.trim()) add('P001', 'error', '"title" is required.', 2);
    if (!/^\d+$/.test(raw.get('presses') ?? '')) add('P001', 'error', '"presses" must be a whole number.', 2);
    if (raw.has('sessions') && !/^[1-9]\d*$/.test(raw.get('sessions') ?? ''))
      add('P001', 'error', '"sessions" must be a whole number of 1 or more.', 2);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.updated)) add('P001', 'error', '"updated" must be a date like 2026-12-05.', 2);
  }

  // P002 sections present and ordered; P011 unknown sections
  let lastRank = -1;
  for (const s of p.sections) {
    const c = canonicalSection(s.name);
    if (!c) {
      add('P011', 'info', `Unknown section "## ${s.name}" (kept, but not part of the format).`, s.line);
      continue;
    }
    const rank = SECTIONS.indexOf(c);
    if (rank < lastRank) add('P002', 'error', `Section "${c}" is out of order; expected: ${SECTIONS.join(', ')}.`, s.line);
    lastRank = Math.max(lastRank, rank);
  }
  for (const name of SECTIONS) {
    if (!getSection(p, name)) add('P002', 'error', `Missing section "## ${name}".`);
  }

  // P003 exactly one NEXT
  const next = getSection(p, 'Next');
  if (next) {
    const nexts = bullets(next).filter((b) => /^NEXT:\s*\S/.test(b.text));
    if (nexts.length === 0) add('P003', 'error', 'The Next section needs one "- NEXT: <action>" line.', next.line);
    if (nexts.length > 1) add('P003', 'error', `The Next section has ${nexts.length} NEXT lines; keep exactly one.`, nexts[1]?.line);
    // P010 unresolved
    const unresolved = bullets(next).filter((b) => /^UNRESOLVED:/.test(b.text));
    if (unresolved.length) add('P010', 'info', `${unresolved.length} UNRESOLVED conflict(s) need the user's call.`, unresolved[0]?.line);
  }

  // P004 secrets
  for (const hit of findSecrets(source)) {
    add('P004', 'error', `Looks like a ${hit.kind} (${hit.preview}). Replace it with "[secret removed: re-enter it]" or run: pleat redact.`, hit.line);
  }

  // P005 budget
  const words = wordCount(p);
  if (words > budget) add('P005', 'warning', `${words} words, over the ${budget}-word budget. Compress Log and Goal first (SPEC §2.6).`);

  // P006 decision provenance
  for (const b of bullets(getSection(p, 'Decisions'))) {
    if (!/^\[(user|accepted)\]/i.test(b.text)) {
      add('P006', 'warning', 'Decision has no [user] or [accepted] tag. Unconfirmed suggestions belong in Next as OPEN:.', b.line);
    }
  }

  // P007 dangling references
  for (const s of p.sections) {
    if (canonicalSection(s.name) === 'Resume') continue;
    for (const it of s.items) {
      const hit = DANGLING.find((re) => re.test(it.text));
      if (hit) add('P007', 'warning', `Depends on a past conversation ("${it.text.match(hit)?.[0]}"). Write the actual content instead.`, it.line);
    }
  }

  // P008 empty sections must say None.
  for (const s of p.sections) {
    if (s.items.length === 0) add('P008', 'warning', `Section "${s.name}" is empty; write "None.".`, s.line);
  }

  // P009 arrows
  for (const name of ['Corrections', 'Superseded'] as const) {
    const s = getSection(p, name);
    if (!s || isNone(s.items)) continue;
    for (const b of bullets(s)) {
      if (!/→|->|=>/.test(b.text)) add('P009', 'warning', `${name} entries read "<before> → <after>".`, b.line);
    }
  }

  issues.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  return { ok: !issues.some((i) => i.level === 'error'), issues, words, budget };
}

export function formatIssues(file: string, result: CheckResult): string {
  const lines = result.issues.map((i) => `${file}${i.line ? `:${i.line}` : ''}  ${i.level.padEnd(7)} ${i.id}  ${i.message}`);
  const errors = result.issues.filter((i) => i.level === 'error').length;
  const warnings = result.issues.filter((i) => i.level === 'warning').length;
  lines.push(
    `${file}: ${result.ok ? 'conforms' : 'does not conform'} — ${errors} error(s), ${warnings} warning(s), ${result.words}/${result.budget} words`,
  );
  return lines.join('\n');
}
