export interface SecretHit {
    kind: string;
    /** 1-based line number. */
    line: number;
    /** The matched value with the middle masked, safe to print. */
    preview: string;
    start: number;
    end: number;
}
/** "an OpenAI API key", "a GitHub token". */
export declare function article(kind: string): string;
export declare function luhn(digits: string): boolean;
/** Find secret-shaped values. Overlapping hits are reported once (first detector wins). */
export declare function findSecrets(text: string): SecretHit[];
/** Replace every detected secret with the placeholder. */
export declare function redactSecrets(text: string): {
    text: string;
    hits: SecretHit[];
};
