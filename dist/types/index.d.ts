/** Library API: everything the CLI and MCP server use, for other tools to build on. */
export * from './spec.js';
export { parsePleat, serializePleat, readMeta, writeMeta, getSection, wordCount, sectionWords } from './parse.js';
export type { Pleat, Section, Item, Meta } from './parse.js';
export { checkText, checkPleat, formatIssues } from './lint.js';
export type { Issue, CheckResult, Level } from './lint.js';
export { press, norm, today } from './press.js';
export type { PressOptions, PressReport } from './press.js';
export { diffPleats, formatDiff } from './diff.js';
export { renderPass, TARGETS } from './pass.js';
export type { Target, PassOptions } from './pass.js';
export { findSecrets, redactSecrets, luhn, article } from './secrets.js';
export type { SecretHit } from './secrets.js';
export { newPleat, newPleatText, newId, slugify } from './template.js';
export { resolveStoreDir, listPleats, resolvePleat, createPleat, readPleat, savePleat, history, versionText, displayPath } from './store.js';
export type { PleatSummary, HistoryEntry } from './store.js';
