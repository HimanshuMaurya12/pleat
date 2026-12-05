/**
 * Files shipped next to the code (skills/, prompts/). Both src/ and dist/ sit one
 * level below the package root, so the same relative URL works in dev and in the bundle.
 */
export declare function assetPath(rel: string): string;
export declare function readAsset(rel: string): string;
export declare function version(): string;
