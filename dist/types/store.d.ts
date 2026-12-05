import { type Pleat } from './parse.js';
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
export declare function resolveStoreDir(flag?: string, cwd?: string): string;
export declare function summarize(path: string, p: Pleat): PleatSummary;
export declare function listPleats(dir: string): PleatSummary[];
/** Resolve a reference: an existing file path, or an id, file name, slug or title in the store. */
export declare function resolvePleat(dir: string, ref: string, cwd?: string): string;
/** A path relative to cwd when the file is inside it, with forward slashes, so handoffs work on any OS. */
export declare function displayPath(path: string, cwd?: string): string;
export declare function createPleat(dir: string, title: string, goal?: string): string;
export declare function readPleat(path: string): {
    text: string;
    pleat: Pleat;
};
/** Write a pleat, keeping the previous version in .history/<id>/<presses>.md. Atomic on the same filesystem. */
export declare function savePleat(path: string, pleat: Pleat, previousText?: string): string;
export interface HistoryEntry {
    press: number;
    path: string;
}
export declare function history(path: string): HistoryEntry[];
/** Text of a pleat as it was after press n (the current file if n is its press count). */
export declare function versionText(path: string, n: number): string;
