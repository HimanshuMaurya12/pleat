import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { COMPACTION_RULES, preCompactHook, sessionStartHook } from '../src/hooks.js';
import { installSkill } from '../src/install.js';
import { readMeta } from '../src/parse.js';
import { press } from '../src/press.js';
import { createPleat, displayPath, history, listPleats, readPleat, resolvePleat, resolveStoreDir, savePleat, versionText } from '../src/store.js';

let root: string;
before(() => {
  root = mkdtempSync(join(tmpdir(), 'pleat-test-'));
});
after(() => rmSync(root, { recursive: true, force: true }));

describe('store', () => {
  it('resolves the store: flag, env, local .pleat, then home', () => {
    const cwd = join(root, 'proj');
    assert.equal(resolveStoreDir('x', cwd), join(cwd, 'x'));
    process.env.PLEAT_DIR = join(root, 'env');
    assert.equal(resolveStoreDir(undefined, cwd), join(root, 'env'));
    delete process.env.PLEAT_DIR;
    const repo = join(root, 'repo');
    mkdirSync(join(repo, '.git'), { recursive: true });
    assert.equal(resolveStoreDir(undefined, repo), join(repo, '.pleat'));
    assert.equal(resolveStoreDir(undefined, join(root, 'plain')), join(homedir(), '.pleat'));
    createPleat(join(cwd, '.pleat'), 'Local one');
    assert.equal(resolveStoreDir(undefined, cwd), join(cwd, '.pleat'));
  });

  it('creates, lists, resolves by id, file, slug, title or path, and refuses duplicates', () => {
    const dir = join(root, 'store');
    const path = createPleat(dir, 'Thesis chapter 3', 'Rewrite it');
    const { id } = readMeta(readPleat(path).pleat);
    for (const ref of [id, 'thesis-chapter-3.md', 'thesis-chapter-3', 'Thesis Chapter 3', path]) {
      assert.equal(resolvePleat(dir, ref), path, ref);
    }
    assert.throws(() => createPleat(dir, 'Thesis chapter 3'), /already exists/);
    assert.throws(() => resolvePleat(dir, 'nope'), /Known pleats/);
    assert.equal(listPleats(dir).length, 1);
    assert.equal(listPleats(dir)[0]!.next, 'Press the goal, rules and current state into this pleat.');
  });

  it('keeps history on save and serves old versions', () => {
    const dir = join(root, 'hist');
    const path = createPleat(dir, 'History');
    for (const n of [1, 2]) {
      const cur = readPleat(path);
      press(cur.pleat, `## Facts\n- Run: ${n}\n`, { date: '2026-12-05' });
      savePleat(path, cur.pleat, cur.text);
    }
    assert.deepEqual(history(path).map((h) => h.press), [0, 1]);
    assert.match(versionText(path, 1), /- Run: 1/);
    assert.match(versionText(path, 2), /- Run: 2/);
    assert.throws(() => versionText(path, 7), /No saved version/);
    assert.ok(!listPleats(dir).some((s) => s.path.includes('.history')));
  });

  it('shows paths relative to cwd when inside it', () => {
    assert.equal(displayPath(join(root, 'a', 'b.md'), root), 'a/b.md');
    assert.ok(!displayPath(join(tmpdir(), 'elsewhere-x', 'b.md'), root).startsWith('..'));
  });
});

describe('Claude Code hooks', () => {
  it('session-start is silent without pleats and short with them', () => {
    const empty = join(root, 'empty');
    assert.equal(sessionStartHook({ cwd: empty }), '');
    const proj = join(root, 'hooked');
    createPleat(join(proj, '.pleat'), 'Hooked work');
    const text = sessionStartHook({ cwd: proj });
    assert.match(text, /\.pleat\/hooked-work\.md: "Hooked work"/);
    assert.match(text, /Do not load it unasked/);
    assert.ok(text.length < 1500);
  });

  it('pre-compact always returns rules under the 10,000-character hook cap', () => {
    assert.equal(preCompactHook({ cwd: join(root, 'empty') }), COMPACTION_RULES);
    const withPleat = preCompactHook({ cwd: join(root, 'hooked') });
    assert.match(withPleat, /\.pleat\/hooked-work\.md/);
    assert.ok(withPleat.length < 10_000);
  });
});

describe('install', () => {
  it('copies the skill, is idempotent, and refuses to overwrite a different skill', () => {
    const home = join(root, 'home');
    const first = installSkill('agents', { home });
    assert.equal(first.changed, true);
    const dest = join(home, '.agents', 'skills', 'pleat', 'SKILL.md');
    assert.ok(existsSync(dest));
    assert.ok(existsSync(join(home, '.agents', 'skills', 'pleat', 'references', 'SPEC.md')));
    assert.equal(installSkill('agents', { home }).changed, false);
    writeFileSync(dest, 'changed');
    assert.throws(() => installSkill('agents', { home }), /--force/);
    installSkill('agents', { home, force: true });
    assert.notEqual(readFileSync(dest, 'utf8'), 'changed');
  });

  it('dry run writes nothing', () => {
    const home = join(root, 'dry');
    const r = installSkill('claude', { home, dryRun: true });
    assert.match(r.message, /Would install/);
    assert.match(r.message, /claude mcp add pleat --/);
    assert.ok(!existsSync(join(home, '.claude')));
  });
});
