import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Files shipped next to the code (skills/, prompts/). Both src/ and dist/ sit one
 * level below the package root, so the same relative URL works in dev and in the bundle.
 */
export function assetPath(rel: string): string {
  return fileURLToPath(new URL(`../${rel}`, import.meta.url));
}

export function readAsset(rel: string): string {
  return readFileSync(assetPath(rel), 'utf8');
}

declare const __PLEAT_VERSION__: string | undefined;

export function version(): string {
  if (typeof __PLEAT_VERSION__ === 'string') return __PLEAT_VERSION__;
  try {
    return (JSON.parse(readAsset('package.json')) as { version: string }).version;
  } catch {
    return '0.0.0';
  }
}
