import { type SectionName } from './spec.js';
/** One entry in a section body. Bullets keep their text without the leading "- ". */
export interface Item {
    type: 'bullet' | 'text';
    text: string;
    /** 1-based line number in the source, when parsed from text. */
    line?: number;
}
export interface Section {
    name: string;
    items: Item[];
    line?: number;
}
export interface FrontMatter {
    /** Raw key/value pairs in source order. */
    raw: Map<string, string>;
    /** Line where the closing "---" sits, so body line numbers can be reported. */
    endLine: number;
}
export interface Pleat {
    frontMatter: FrontMatter | null;
    title: string | null;
    /** Non-blank text between the front matter and the first "##" heading, other than the title. */
    preamble: string[];
    sections: Section[];
}
/** Parse pleat (or delta) Markdown. Never throws; structural problems are left for `check`. */
export declare function parsePleat(source: string): Pleat;
export interface Meta {
    pleat: number;
    id: string;
    title: string;
    presses: number;
    sessions: number;
    updated: string;
}
/** Read typed metadata from the front matter, with defaults for missing optional keys. */
export declare function readMeta(p: Pleat): Meta;
export declare function writeMeta(p: Pleat, meta: Partial<Meta>): void;
export declare function getSection(p: Pleat, name: SectionName): Section | undefined;
/** Get a section, creating it in canonical position if it is missing. */
export declare function ensureSection(p: Pleat, name: SectionName): Section;
export declare function isNone(items: Item[]): boolean;
export declare function bullets(section: Section | undefined): Item[];
/** Serialize back to Markdown in canonical layout. */
export declare function serializePleat(p: Pleat): string;
/** Words in the body, excluding front matter and the fixed Resume section. */
export declare function wordCount(p: Pleat): number;
export declare function sectionWords(s: Section): number;
