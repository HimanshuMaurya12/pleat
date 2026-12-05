export interface HookInput {
    cwd?: string;
    trigger?: string;
    hook_event_name?: string;
}
/** Claude Code SessionStart: stdout is added to the session as context. Silent when there is nothing to say. */
export declare function sessionStartHook(input: HookInput): string;
export declare const COMPACTION_RULES = "Pleat compaction rules (from the pleat plugin). When you write the summary:\n1. Copy these word for word, never paraphrased: every instruction the user gave about how to work; every correction (what the assistant did \u2192 what the user wanted instead); every exact value (numbers, names, versions, file paths, URLs, IDs, commands, dates).\n2. List decisions with who made them: [user] if the user decided, [accepted] if the assistant proposed it and the user explicitly agreed. Assistant suggestions the user never answered are open questions, not decisions.\n3. Keep rejected or replaced ideas as \"old \u2192 new \u2014 reason\" so they are not proposed again.\n4. Keep files and artifacts with their paths and latest state.\n5. End with exactly one concrete NEXT step, then any open questions, then any unresolved conflicts with both versions written out.\n6. Never include passwords, API keys, tokens or card numbers; write [secret removed: re-enter it].";
/** Claude Code PreCompact: stdout becomes instructions for the compaction summary. Never blocks. */
export declare function preCompactHook(input: HookInput): string;
