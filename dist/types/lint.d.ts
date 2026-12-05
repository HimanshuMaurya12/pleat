import { type Pleat } from './parse.js';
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
export declare function checkText(text: string, opts?: {
    budget?: number;
}): CheckResult;
export declare function checkPleat(p: Pleat, source: string, opts?: {
    budget?: number;
}): CheckResult;
export declare function formatIssues(file: string, result: CheckResult): string;
