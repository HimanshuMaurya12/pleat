/** Constants that define the Pleat format, version 1. See docs/SPEC.md. */

export const FORMAT_VERSION = 1;

export const SECTIONS = [
  'Resume',
  'Goal',
  'Rules',
  'Corrections',
  'Decisions',
  'Facts',
  'Superseded',
  'Artifacts',
  'Next',
  'Log',
] as const;

export type SectionName = (typeof SECTIONS)[number];

export const RESUME_TEXT =
  'This pleat is the complete, current state of this work; the earlier conversations are not available. ' +
  'Read all of it before replying. Follow **Rules** and **Corrections** in every reply. ' +
  'Use **Facts** exactly as written; never round or "correct" them. ' +
  "Don't propose anything in **Superseded** again unless the user brings it up. " +
  'Start from **Next**. Keep pressing new state into this same pleat as the work continues.';

/** Working size budget for the body, excluding front matter and the fixed Resume text. */
export const WORD_BUDGET = 2000;

/** Sections where `Key: value` bullets replace an existing bullet with the same key. */
export const KEYED_SECTIONS: readonly SectionName[] = ['Goal', 'Facts', 'Next'];

/** Sections whose replaced lines are progress, not a change of mind, so they are not copied into Superseded. */
export const NO_SUPERSEDE: readonly SectionName[] = ['Goal', 'Artifacts', 'Next', 'Log', 'Superseded'];

export const SECRET_PLACEHOLDER = '[secret removed: re-enter it]';

export const NONE = 'None.';

export function canonicalSection(name: string): SectionName | null {
  const wanted = name.trim().toLowerCase();
  return SECTIONS.find((s) => s.toLowerCase() === wanted) ?? null;
}
