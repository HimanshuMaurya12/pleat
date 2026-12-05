import { type Pleat } from './parse.js';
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
export declare function today(): string;
/** Normalize for duplicate detection: case, spacing, trailing punctuation. */
export declare function norm(text: string): string;
/**
 * Merge a delta (same section format, no front matter) into a pleat.
 * Mutates and returns the pleat, plus a report of what changed.
 */
export declare function press(p: Pleat, deltaText: string, opts?: PressOptions): PressReport;
