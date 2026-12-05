// Bundle the CLI (with its MCP dependencies) into one dependency-free file,
// so the Claude Code plugin and Gemini CLI extension run straight from a git clone.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const common = {
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  legalComments: 'none',
  define: { __PLEAT_VERSION__: JSON.stringify(pkg.version) },
  logLevel: 'warning',
};

rmSync(new URL('../dist', import.meta.url), { recursive: true, force: true });

// The skill ships the spec as a reference; keep it identical to docs/SPEC.md.
mkdirSync('skills/pleat/references', { recursive: true });
copyFileSync('docs/SPEC.md', 'skills/pleat/references/SPEC.md');

await build({
  ...common,
  entryPoints: ['src/bin.ts'],
  outfile: 'dist/pleat.mjs',
  // Some bundled dependencies are CommonJS and call require().
  banner: { js: "import { createRequire as __pleatCreateRequire } from 'node:module';\nconst require = __pleatCreateRequire(import.meta.url);" },
});
chmodSync('dist/pleat.mjs', 0o755);

await build({ ...common, entryPoints: ['src/index.ts'], outfile: 'dist/index.mjs' });

execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json'], { stdio: 'inherit' });
console.log(`Built pleat ${pkg.version}: dist/pleat.mjs, dist/index.mjs, dist/types/`);
