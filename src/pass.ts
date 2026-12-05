import { readMeta, serializePleat, type Pleat } from './parse.js';
import { canonicalSection } from './spec.js';
import { slugify } from './template.js';

export const TARGETS = ['generic', 'claude', 'chatgpt', 'gemini', 'claude-code', 'codex', 'gemini-cli'] as const;
export type Target = (typeof TARGETS)[number];

export interface PassOptions {
  /** Leave out Log and Superseded to save space in the receiving chat. */
  lean?: boolean;
  /** Path of the pleat file, used by coding-agent targets. */
  path?: string;
}

const CHAT_LEAD =
  "I'm continuing a piece of work from another session. Below is its pleat: the complete, current state of the work. " +
  'Read all of it and follow its Resume section. Reply first with at most four lines: the goal, the NEXT step, any files I need to re-attach, and any UNRESOLVED item. Then start on NEXT.\n\n' +
  'As we work, keep the pleat current. Whenever something is decided, finished, corrected or changed, end your reply with a short "Pleat delta" block: only the changed lines, under the same ## section headings ' +
  '(use "- REPLACE: old => new" to change a line and "- DROP: text" to remove one). Never put passwords, keys or tokens in it.';

/** Build what the user pastes (chat apps) or types (coding agents) to continue elsewhere. */
export function renderPass(p: Pleat, target: Target, opts: PassOptions = {}): string {
  const meta = readMeta(p);
  const file = opts.path ?? `.pleat/${slugify(meta.title)}.md`;

  if (target === 'claude-code') return `/pleat:unfold ${file}`;
  if (target === 'codex') return `$pleat unfold ${file}`;
  if (target === 'gemini-cli') return `Use the pleat skill to unfold ${file} and continue from its NEXT step.`;

  const body = opts.lean ? leanCopy(p) : p;
  const pleatText = serializePleat(body).trim();
  const skillHint =
    target === 'claude'
      ? 'If the pleat skill is installed, use it: this is an unfold.\n\n'
      : target === 'chatgpt'
        ? 'If a pleat skill is available in this workspace, use it: this is an unfold.\n\n'
        : '';
  return `${skillHint}${CHAT_LEAD}\n\n<pleat>\n${pleatText}\n</pleat>\n`;
}

function leanCopy(p: Pleat): Pleat {
  return {
    ...p,
    sections: p.sections.filter((s) => {
      const c = canonicalSection(s.name);
      return c !== 'Log' && c !== 'Superseded';
    }),
  };
}
