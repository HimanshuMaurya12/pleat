import { type Pleat } from './parse.js';
export declare const TARGETS: readonly ['generic', 'claude', 'chatgpt', 'gemini', 'claude-code', 'codex', 'gemini-cli'];
export type Target = (typeof TARGETS)[number];
export interface PassOptions {
    /** Leave out Log and Superseded to save space in the receiving chat. */
    lean?: boolean;
    /** Path of the pleat file, used by coding-agent targets. */
    path?: string;
}
/** Build what the user pastes (chat apps) or types (coding agents) to continue elsewhere. */
export declare function renderPass(p: Pleat, target: Target, opts?: PassOptions): string;
