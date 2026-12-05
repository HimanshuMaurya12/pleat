// Consistency checks for everything that is not TypeScript: the skill, the portable prompt,
// the spec copy, the examples, and the plugin/extension manifests. Run after `npm run build`.
import { readdirSync, readFileSync } from 'node:fs';
import { checkText, parsePleat, RESUME_TEXT } from '../dist/index.mjs';

const failures = [];
const fail = (msg) => failures.push(msg);
const read = (p) => readFileSync(p, 'utf8');
const pkg = JSON.parse(read('package.json'));

// 1. Skill front matter: claude.ai allows 200-character descriptions; the Agent Skills spec allows 1024.
const skill = read('skills/pleat/SKILL.md');
const fm = /^---\n([\s\S]*?)\n---\n/.exec(skill)?.[1] ?? '';
const field = (k) => new RegExp(`^${k}:\\s*(.+)$`, 'm').exec(fm)?.[1]?.trim() ?? '';
if (field('name') !== 'pleat') fail('SKILL.md: name must be "pleat" (it must match the folder name).');
const desc = field('description');
if (!desc) fail('SKILL.md: description is missing.');
if (desc.length > 200) fail(`SKILL.md: description is ${desc.length} characters; claude.ai allows 200.`);
if (/[<>]/.test(desc)) fail('SKILL.md: description must not contain angle brackets.');

// 2. The fixed Resume text must be identical everywhere it is written out.
for (const file of ['skills/pleat/SKILL.md', 'prompts/portable.md', 'docs/SPEC.md']) {
  const text = read(file).replace(/^> /gm, '');
  if (!text.includes(RESUME_TEXT)) fail(`${file}: Resume text differs from src/spec.ts RESUME_TEXT.`);
}

// 3. Custom GPT instructions are capped at 8,000 characters; keep a margin.
const portable = read('prompts/portable.md');
if (portable.length > 7500) fail(`prompts/portable.md is ${portable.length} characters; keep it under 7,500.`);

// 4. The skill's spec copy must match docs/SPEC.md.
if (read('skills/pleat/references/SPEC.md') !== read('docs/SPEC.md')) fail('skills/pleat/references/SPEC.md is stale; run npm run build.');

// 5. Every example pleat conforms.
for (const f of readdirSync('examples').filter((f) => f.endsWith('.md'))) {
  const text = read(`examples/${f}`);
  if (!parsePleat(text).frontMatter?.raw.has('pleat')) continue; // deltas and notes
  const r = checkText(text);
  if (!r.ok) fail(`examples/${f} does not conform: ${r.issues.filter((i) => i.level === 'error').map((i) => i.id).join(', ')}`);
}

// 6. Manifests agree with package.json.
const plugin = JSON.parse(read('.claude-plugin/plugin.json'));
const market = JSON.parse(read('.claude-plugin/marketplace.json'));
const gemini = JSON.parse(read('gemini-extension.json'));
if (plugin.version !== pkg.version) fail(`.claude-plugin/plugin.json version ${plugin.version} ≠ package.json ${pkg.version}`);
if (gemini.version !== pkg.version) fail(`gemini-extension.json version ${gemini.version} ≠ package.json ${pkg.version}`);
if (!market.plugins?.some((p) => p.name === plugin.name && p.source === './'))
  fail('.claude-plugin/marketplace.json needs an entry named like plugin.json with source "./".');

console.log(`skill description: ${desc.length}/200 characters; portable prompt: ${portable.length}/7500 characters`);
if (failures.length) {
  console.error(failures.map((f) => `✗ ${f}`).join('\n'));
  process.exit(1);
}
console.log('✓ assets consistent');
