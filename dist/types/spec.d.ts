/** Constants that define the Pleat format, version 1. See docs/SPEC.md. */
export declare const FORMAT_VERSION = 1;
export declare const SECTIONS: readonly ['Resume', 'Goal', 'Rules', 'Corrections', 'Decisions', 'Facts', 'Superseded', 'Artifacts', 'Next', 'Log'];
export type SectionName = (typeof SECTIONS)[number];
export declare const RESUME_TEXT: string;
/** Working size budget for the body, excluding front matter and the fixed Resume text. */
export declare const WORD_BUDGET = 2000;
/** Sections where `Key: value` bullets replace an existing bullet with the same key. */
export declare const KEYED_SECTIONS: readonly SectionName[];
/** Sections whose replaced lines are progress, not a change of mind, so they are not copied into Superseded. */
export declare const NO_SUPERSEDE: readonly SectionName[];
export declare const SECRET_PLACEHOLDER = "[secret removed: re-enter it]";
export declare const NONE = "None.";
export declare function canonicalSection(name: string): SectionName | null;
