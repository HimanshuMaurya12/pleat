import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { displayPath, listPleats } from './store.js';

export interface HookInput {
  cwd?: string;
  trigger?: string;
  hook_event_name?: string;
}

const MAX_LISTED = 5;

function projectPleats(cwd: string) {
  const dir = join(cwd, '.pleat');
  return existsSync(dir) ? listPleats(dir) : [];
}

/** Claude Code SessionStart: stdout is added to the session as context. Silent when there is nothing to say. */
export function sessionStartHook(input: HookInput): string {
  const cwd = input.cwd ?? process.cwd();
  const pleats = projectPleats(cwd);
  if (!pleats.length) return '';
  const lines = [`[pleat] This project has ${pleats.length} pleat(s) in .pleat/ holding saved work state:`];
  for (const s of pleats.slice(0, MAX_LISTED)) {
    lines.push(`- ${displayPath(s.path, cwd)}: "${s.title}" (press #${s.presses}, ${s.updated}). NEXT: ${s.next || '(none set)'}`);
  }
  if (pleats.length > MAX_LISTED) lines.push(`- …and ${pleats.length - MAX_LISTED} more (run: pleat list).`);
  lines.push('If the user wants to continue one of these, unfold it with the pleat skill (/pleat:unfold <file>). Do not load it unasked.');
  return lines.join('\n');
}

export const COMPACTION_RULES = `Pleat compaction rules (from the pleat plugin). When you write the summary:
1. Copy these word for word, never paraphrased: every instruction the user gave about how to work; every correction (what the assistant did → what the user wanted instead); every exact value (numbers, names, versions, file paths, URLs, IDs, commands, dates).
2. List decisions with who made them: [user] if the user decided, [accepted] if the assistant proposed it and the user explicitly agreed. Assistant suggestions the user never answered are open questions, not decisions.
3. Keep rejected or replaced ideas as "old → new — reason" so they are not proposed again.
4. Keep files and artifacts with their paths and latest state.
5. End with exactly one concrete NEXT step, then any open questions, then any unresolved conflicts with both versions written out.
6. Never include passwords, API keys, tokens or card numbers; write [secret removed: re-enter it].`;

/** Claude Code PreCompact: stdout becomes instructions for the compaction summary. Never blocks. */
export function preCompactHook(input: HookInput): string {
  const cwd = input.cwd ?? process.cwd();
  const pleats = projectPleats(cwd);
  if (!pleats.length) return COMPACTION_RULES;
  const files = pleats.slice(0, MAX_LISTED).map((s) => displayPath(s.path, cwd)).join(', ');
  return `${COMPACTION_RULES}
7. This project keeps durable state in ${files}. Name these files in the summary, and note that new decisions and values since their last press should be pressed in (/pleat:press) right after this compaction.`;
}
