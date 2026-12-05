import { type Pleat } from './parse.js';
export interface SectionDiff {
    section: string;
    added: string[];
    removed: string[];
}
export interface PleatDiff {
    meta: {
        key: string;
        before: string;
        after: string;
    }[];
    sections: SectionDiff[];
}
/** Section-aware diff: which lines were added or removed in each section. */
export declare function diffPleats(before: Pleat, after: Pleat): PleatDiff;
export declare function formatDiff(d: PleatDiff): string;
