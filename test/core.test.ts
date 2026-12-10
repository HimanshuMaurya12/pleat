import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkText } from '../src/lint.js';
import { getSection, parsePleat, readMeta, serializePleat, wordCount } from '../src/parse.js';
import { press } from '../src/press.js';
import { findSecrets, luhn, redactSecrets } from '../src/secrets.js';
import { NONE, RESUME_TEXT, SECTIONS } from '../src/spec.js';
import { newPleat, newPleatText, slugify } from '../src/template.js';
import { diffPleats, formatDiff } from '../src/diff.js';
import { renderPass } from '../src/pass.js';

const D = '2026-12-05';
const fresh = (goal?: string) => newPleat('Thesis chapter 3', { date: D, id: 'pl-0000abcd', ...(goal ? { goal } : {}) });
const lines = (p: ReturnType<typeof fresh>, name: (typeof SECTIONS)[number]) =>
  getSection(p, name)!.items.map((i) => (i.type === 'bullet' ? `- ${i.text}` : i.text));

describe('template', () => {
  it('creates a conforming pleat with every section in order', () => {
    const text = newPleatText('My work', { date: D, goal: 'Ship it' });
    const r = checkText(text);
    assert.equal(r.ok, true, JSON.stringify(r.issues));
    assert.equal(r.issues.length, 0);
    assert.deepEqual(
      parsePleat(text).sections.map((s) => s.name),
      [...SECTIONS],
    );
    assert.ok(text.includes(RESUME_TEXT));
  });

  it('slugifies titles safely', () => {
    assert.equal(slugify('Thesis: Chapter 3 — Café rewrite!'), 'thesis-chapter-3-cafe-rewrite');
    assert.equal(slugify('!!!'), 'pleat');
  });
});

describe('parse / serialize', () => {
  it('round-trips a pleat without changing it', () => {
    const text = newPleatText('Round trip', { date: D, id: 'pl-12345678' });
    assert.equal(serializePleat(parsePleat(text)), text);
  });

  it('keeps fenced code intact and does not read headings inside fences', () => {
    const text = `${newPleatText('Fences', { date: D, id: 'pl-12345678' }).replace(
      '## Artifacts\nNone.',
      '## Artifacts\n- build.sh — scripts/build.sh — final\n```bash\n## not a heading\nnpm run build\n```',
    )}`;
    const p = parsePleat(text);
    assert.equal(p.sections.length, SECTIONS.length);
    const art = lines(p, 'Artifacts').join('\n');
    assert.match(art, /## not a heading/);
    assert.equal(serializePleat(p), text);
  });

  it('joins indented continuation lines to their bullet', () => {
    const p = parsePleat('## Facts\n- Command: npm run build\n  --prod\n- Next: x\n');
    assert.equal(getSection(p, 'Facts')!.items[0]!.text, 'Command: npm run build\n  --prod');
  });

  it('quotes front matter values that need it', () => {
    const p = newPleat('Title: with colon', { date: D, id: 'pl-12345678' });
    const text = serializePleat(p);
    assert.match(text, /^title: "Title: with colon"$/m);
    assert.equal(readMeta(parsePleat(text)).title, 'Title: with colon');
  });

  it('does not count the Resume text or None. toward the budget', () => {
    assert.equal(wordCount(fresh()), 'NEXT: Press the goal, rules and current state into this pleat.'.split(' ').length);
  });
});

describe('check', () => {
  const base = () => newPleatText('Check me', { date: D, id: 'pl-12345678' });

  it('P001: missing or invalid front matter', () => {
    assert.ok(checkText(base().replace(/^---[\s\S]*?---\n/, '')).issues.some((i) => i.id === 'P001'));
    assert.ok(checkText(base().replace('id: pl-12345678', 'id: 42')).issues.some((i) => i.id === 'P001' && /id/.test(i.message)));
    assert.ok(checkText(base().replace('updated: 2026-12-05', 'updated: yesterday')).issues.some((i) => i.id === 'P001'));
  });

  it('P002: missing and out-of-order sections', () => {
    const missing = checkText(base().replace('## Corrections\nNone.\n\n', ''));
    assert.ok(missing.issues.some((i) => i.id === 'P002' && /Corrections/.test(i.message)));
    const swapped = base().replace('## Rules', '## TEMP').replace('## Goal', '## Rules').replace('## TEMP', '## Goal');
    assert.ok(checkText(swapped).issues.some((i) => i.id === 'P002' && /out of order/.test(i.message)));
  });

  it('P003: exactly one NEXT line', () => {
    const none = base().replace(/- NEXT:.*\n/, '- OPEN: what now?\n');
    assert.ok(checkText(none).issues.some((i) => i.id === 'P003'));
    const two = base().replace(/(- NEXT:.*\n)/, '$1- NEXT: something else\n');
    assert.ok(checkText(two).issues.some((i) => i.id === 'P003' && /2 NEXT/.test(i.message)));
  });

  it('P004: secrets are errors, with a line number and a masked preview', () => {
    const text = base().replace('## Facts\nNone.', '## Facts\n- Token: ghp_abcdefghijklmnopqrstuvwxyz0123456789');
    const issue = checkText(text).issues.find((i) => i.id === 'P004');
    assert.ok(issue);
    assert.equal(issue.level, 'error');
    assert.ok(issue.line && issue.line > 10);
    assert.doesNotMatch(issue.message, /abcdefghijklmnop/);
  });

  it('P005: word budget is a warning, configurable', () => {
    const r = checkText(base(), { budget: 3 });
    assert.ok(r.issues.some((i) => i.id === 'P005' && i.level === 'warning'));
    assert.equal(r.ok, true);
  });

  it('P006 and P007: untagged decisions and references to past chats', () => {
    const text = base().replace('## Decisions\nNone.', '## Decisions\n- Use Postgres, as discussed above');
    const ids = checkText(text).issues.map((i) => i.id);
    assert.ok(ids.includes('P006'));
    assert.ok(ids.includes('P007'));
  });

  it('P008, P009, P010, P011', () => {
    let text = base()
      .replace('## Corrections\nNone.', '## Corrections\n- Used US spelling')
      .replace('## Artifacts\nNone.', '## Artifacts')
      .replace(/(- NEXT:.*\n)/, '$1- UNRESOLVED: 40 epochs vs 50 epochs\n');
    text += '\n## Scratch\n- extra\n';
    const ids = checkText(text).issues.map((i) => i.id);
    for (const id of ['P008', 'P009', 'P010', 'P011']) assert.ok(ids.includes(id), id);
  });
});

describe('press', () => {
  it('adds lines, skips duplicates, clears None.', () => {
    const p = fresh();
    const r = press(p, '## Rules\n- "Use British spelling."\n- "use british spelling"\n', { date: D, tool: 'claude' });
    assert.equal(r.added, 1);
    assert.deepEqual(lines(p, 'Rules'), ['- "Use British spelling."']);
    const meta = readMeta(p);
    assert.equal(meta.presses, 1);
    assert.equal(meta.updated, D);
    assert.match(lines(p, 'Log').at(-1)!, /^- #1 2026-12-05 claude — \+1 added$/);
  });

  it('replaces keyed Facts and records the old value in Superseded', () => {
    const p = fresh();
    press(p, '## Facts\n- Batch size: 32\n', { date: D });
    const r = press(p, '## Facts\n- Batch size: 64\n', { date: D });
    assert.equal(r.replaced, 1);
    assert.deepEqual(lines(p, 'Facts'), ['- Batch size: 64']);
    assert.deepEqual(lines(p, 'Superseded'), ['- Batch size: 32 → 64']);
  });

  it('a repeated identical fact is not a change', () => {
    const p = fresh();
    press(p, '## Facts\n- Batch size: 32\n', { date: D });
    const r = press(p, '## Facts\n- Batch size: 32\n', { date: D });
    assert.equal(r.added + r.replaced, 0);
    assert.match(lines(p, 'Log').at(-1)!, /no changes/);
  });

  it('keeps exactly one NEXT but many OPEN lines', () => {
    const p = fresh();
    press(p, '## Next\n- NEXT: Draft 3.3\n- OPEN: Log scale?\n', { date: D });
    press(p, '## Next\n- NEXT: Draft 3.4\n- OPEN: Colour palette?\n', { date: D });
    assert.deepEqual(lines(p, 'Next'), ['- NEXT: Draft 3.4', '- OPEN: Log scale?', '- OPEN: Colour palette?']);
    assert.equal(checkText(serializePleat(p)).ok, true);
  });

  it('REPLACE moves real changes to Superseded but not tag upgrades', () => {
    const p = fresh();
    press(p, '## Decisions\n- [user] Use SQLite — simple\n- Merge 3.4 into 3.3\n', { date: D });
    press(
      p,
      '## Decisions\n- REPLACE: Use SQLite => [user] Use Postgres — needs concurrency\n- REPLACE: Merge 3.4 => [accepted] Merge 3.4 into 3.3 — fewer references\n',
      { date: D },
    );
    assert.deepEqual(lines(p, 'Decisions'), ['- [user] Use Postgres — needs concurrency', '- [accepted] Merge 3.4 into 3.3 — fewer references']);
    assert.deepEqual(lines(p, 'Superseded'), ['- [user] Use SQLite — simple → [user] Use Postgres — needs concurrency']);
  });

  it('artifact progress is not logged as superseded', () => {
    const p = fresh();
    press(p, '## Artifacts\n- PR #1 — draft\n', { date: D });
    press(p, '## Artifacts\n- REPLACE: PR #1 => PR #1 — ready for review\n', { date: D });
    assert.deepEqual(lines(p, 'Superseded'), [NONE]);
  });

  it('DROP removes a line and leaves None. when a section empties', () => {
    const p = fresh();
    press(p, '## Artifacts\n- draft.tex — local — v1\n', { date: D });
    const r = press(p, '## Artifacts\n- DROP: draft.tex\n', { date: D });
    assert.equal(r.dropped, 1);
    assert.deepEqual(lines(p, 'Artifacts'), [NONE]);
  });

  it('warns about unknown sections, Resume edits, front matter, and missing targets', () => {
    const p = fresh();
    const r = press(p, '---\npleat: 9\n---\n## Resume\n- hijack\n## Notes\n- x\n## Rules\n- DROP: nothing here\n- REPLACE: absent => present\n', { date: D });
    assert.equal(r.warnings.length, 5, r.warnings.join('\n'));
    assert.ok(getSection(p, 'Resume')!.items[0]!.text === RESUME_TEXT);
    assert.deepEqual(lines(p, 'Rules'), ['- present']);
    assert.equal(readMeta(p).pleat, 1);
  });

  it('counts sessions when asked', () => {
    const p = fresh();
    press(p, '## Rules\n- "a"\n', { date: D, newSession: true });
    assert.equal(readMeta(p).sessions, 2);
  });

  it('result of any press still conforms', () => {
    const p = fresh('Rewrite chapter 3');
    press(p, '## Goal\n- Status: half done\n## Decisions\n- [user] Keep figure 2\n## Next\n- NEXT: Write 3.3\n', { date: D });
    const r = checkText(serializePleat(p));
    assert.equal(r.ok, true, JSON.stringify(r.issues));
  });
});

describe('secrets', () => {
  const samples: [string, string][] = [
    ['AWS access key', 'key AKIAIOSFODNN7EXAMPLE here'],
    ['GitHub token', 'ghp_1234567890abcdefghijABCDEFGHIJ123456'],
    ['Anthropic API key', 'sk-ant-api03-abcdefghijklmnopqrstuvwxyz'],
    ['OpenAI API key', 'sk-proj-abcdefghijklmnopqrstuvwx'],
    // Built at runtime so no key-shaped literal sits in the repo (GitHub secret scanning flagged the old one).
    ['Google API key', 'AIza' + 'X'.repeat(35)],
    ['Slack token', 'xoxb-123456789012-abcdefghij'],
    ['Hugging Face token', 'hf_abcdefghijklmnopqrstuvwxyz123456'],
    ['JSON Web Token', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'],
    ['private key', '-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----'],
    ['password or key assignment', 'password: hunter2isnotsafe9'],
    ['card number', 'Visa 4111 1111 1111 1111'],
  ];
  for (const [kind, text] of samples) {
    it(`finds a ${kind}`, () => {
      assert.deepEqual(findSecrets(text).map((h) => h.kind), [kind]);
    });
  }

  it('does not flag ordinary values', () => {
    const benign = [
      'Deadline: 2027-01-15',
      'Phone: +91 8978880054',
      'Version: 0.1.218',
      'Design No. 452537-001',
      'Token budget: 2000 words',
      'API key: [secret removed: re-enter it]',
      'password: see 1Password vault',
      'Order 1234567812345678 (fails Luhn)',
      'commit 3f2a9c1d8e7b6a5f4e3d2c1b0a9f8e7d6c5b4a39',
    ];
    for (const t of benign) assert.deepEqual(findSecrets(t), [], t);
  });

  it('Luhn', () => {
    assert.equal(luhn('4111111111111111'), true);
    assert.equal(luhn('4111111111111112'), false);
    assert.equal(luhn('0000000000000000'), false);
  });

  it('redacts in place and leaves the rest alone', () => {
    const { text, hits } = redactSecrets('a ghp_1234567890abcdefghijABCDEFGHIJ123456 b\npassword=Sup3rSecretValue c');
    assert.equal(hits.length, 2);
    assert.equal(text, 'a [secret removed: re-enter it] b\npassword=[secret removed: re-enter it] c');
    assert.deepEqual(findSecrets(text), []);
  });
});

describe('diff and pass', () => {
  it('diffs by section', () => {
    const a = fresh();
    const b = fresh();
    press(b, '## Rules\n- "No emojis"\n## Next\n- NEXT: Ship\n', { date: D });
    const d = diffPleats(a, b);
    assert.deepEqual(
      d.sections.map((s) => s.section),
      ['Rules', 'Next', 'Log'],
    );
    assert.match(formatDiff(d), /\+ "No emojis"/);
    assert.equal(formatDiff(diffPleats(a, a)), 'No differences.');
  });

  it('renders handoffs for chat apps and coding agents', () => {
    const p = fresh('Rewrite chapter 3');
    press(p, '## Facts\n- Batch size: 64\n', { date: D });
    const chat = renderPass(p, 'chatgpt');
    assert.match(chat, /<pleat>\n---\npleat: 1/);
    assert.match(chat, /Pleat delta/);
    assert.match(renderPass(p, 'chatgpt', { lean: true }), /## Next/);
    assert.doesNotMatch(renderPass(p, 'chatgpt', { lean: true }), /## Log/);
    assert.equal(renderPass(p, 'claude-code', { path: '.pleat/x.md' }), '/pleat:unfold .pleat/x.md');
    assert.equal(renderPass(p, 'codex', { path: '.pleat/x.md' }), '$pleat unfold .pleat/x.md');
    assert.match(renderPass(p, 'gemini-cli'), /pleat skill to unfold \.pleat\/thesis-chapter-3\.md/);
  });
});
