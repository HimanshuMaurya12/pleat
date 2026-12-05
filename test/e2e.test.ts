// End-to-end tests against the built bundle (run `npm run build` first):
// the CLI as users run it, and the MCP server through a real MCP client.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const BIN = join(import.meta.dirname, '..', 'dist', 'pleat.mjs');
const built = existsSync(BIN);
let dir: string;

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'pleat-e2e-'));
});
after(() => rmSync(dir, { recursive: true, force: true }));

function pleat(args: string[], input?: string) {
  // A relative --dir keeps paths consistent where tmp is a symlink (macOS /var → /private/var).
  const r = spawnSync(process.execPath, [BIN, ...args, '--dir', 'store'], {
    cwd: dir,
    encoding: 'utf8',
    ...(input !== undefined && { input }),
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

describe('CLI', { skip: !built && 'run npm run build first' }, () => {
  it('new → press (stdin) → check → diff → pass → stats', () => {
    assert.equal(pleat(['new', 'E2E work', '--goal', 'Prove it works']).code, 0);
    const pressed = pleat(['press', 'e2e-work', '--tool', 'cli'], '## Facts\n- Port: 8080\n## Next\n- NEXT: Write the README\n');
    assert.equal(pressed.code, 0, pressed.err);
    assert.match(pressed.out, /Pressed #1/);
    assert.equal(pleat(['check', 'e2e-work']).code, 0);
    pleat(['press', 'e2e-work'], '## Facts\n- Port: 9090\n');
    assert.match(pleat(['diff', 'e2e-work']).out, /\+ Port: 9090/);
    assert.match(pleat(['pass', 'e2e-work', '--to', 'claude-code']).out, /^\/pleat:unfold store\/e2e-work\.md/);
    assert.match(pleat(['stats', 'e2e-work']).out, /press #2/);
  });

  it('refuses a delta with a secret (exit 2) and redacts files', () => {
    const r = pleat(['press', 'e2e-work'], '## Facts\n- token=ghp_1234567890abcdefghijABCDEFGHIJ123456\n');
    assert.equal(r.code, 2);
    assert.match(r.err, /a GitHub token/);
    const leaky = join(dir, 'leaky.md');
    writeFileSync(leaky, 'key: sk-ant-api03-abcdefghijklmnopqrstuvwxyz\n');
    assert.equal(pleat(['redact', leaky]).code, 0);
    assert.equal(readFileSync(leaky, 'utf8'), 'key: [secret removed: re-enter it]\n');
  });

  it('check fails on errors (exit 1) and on warnings with --strict', () => {
    const bad = join(dir, 'bad.md');
    writeFileSync(bad, '# no front matter\n');
    assert.equal(pleat(['check', bad]).code, 1);
    const warn = join(dir, 'warn.md');
    const ok = readFileSync(join(dir, 'store', 'e2e-work.md'), 'utf8');
    writeFileSync(warn, ok.replace('## Decisions\nNone.', '## Decisions\n- Untagged decision'));
    assert.equal(pleat(['check', warn]).code, 0);
    assert.equal(pleat(['check', warn, '--strict']).code, 1);
    const json = JSON.parse(pleat(['check', warn, '--json']).out);
    assert.equal(json[0].issues[0].id, 'P006');
  });

  it('usage errors exit 2 with a message', () => {
    const r = pleat(['frobnicate']);
    assert.equal(r.code, 2);
    assert.match(r.err, /Unknown command/);
    assert.equal(pleat(['pass', 'e2e-work', '--to', 'nowhere']).code, 2);
  });

  it('hooks never fail, even on bad input', () => {
    const r = spawnSync(process.execPath, [BIN, 'hook', 'pre-compact'], { input: 'not json', encoding: 'utf8' });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Pleat compaction rules/);
  });

  it('prints the portable prompt', () => {
    assert.match(pleat(['prompt']).out, /^# Pleat — portable instructions/);
  });
});

describe('MCP server', { skip: !built && 'run npm run build first' }, () => {
  it('lists tools and runs a full pleat lifecycle', async () => {
    const client = new Client({ name: 'pleat-test', version: '1.0.0' });
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [BIN, 'mcp', '--dir', join(dir, 'mcp')] }));
    try {
      const { tools } = await client.listTools();
      assert.deepEqual(
        tools.map((t) => t.name).sort(),
        ['pleat_check', 'pleat_diff', 'pleat_list', 'pleat_new', 'pleat_pass', 'pleat_press', 'pleat_read'],
      );
      const text = async (name: string, args: Record<string, unknown>) => {
        const r = await client.callTool({ name, arguments: args });
        const block = (r.content as { type: string; text: string }[])[0]!;
        return { text: block.text, isError: r.isError === true };
      };

      assert.match((await text('pleat_new', { title: 'MCP work', goal: 'Test the server' })).text, /Created/);
      const pressed = await text('pleat_press', {
        pleat: 'mcp-work',
        delta: '## Decisions\n- [user] Ship on Friday — demo day\n## Next\n- NEXT: Tag the release\n',
        tool: 'test-client',
      });
      assert.equal(pressed.isError, false, pressed.text);
      assert.match(pressed.text, /Pressed #1.*\n?.*conforms/s);
      assert.match((await text('pleat_list', {})).text, /NEXT: Tag the release/);
      assert.match((await text('pleat_read', { pleat: 'MCP work' })).text, /\[user\] Ship on Friday/);
      assert.match((await text('pleat_diff', { pleat: 'mcp-work' })).text, /\+ \[user\] Ship on Friday/);
      assert.match((await text('pleat_check', { pleat: 'mcp-work' })).text, /conforms/);
      assert.match((await text('pleat_pass', { pleat: 'mcp-work', target: 'gemini' })).text, /<pleat>/);

      const refused = await text('pleat_press', { pleat: 'mcp-work', delta: '## Facts\n- AKIAIOSFODNN7EXAMPLE\n' });
      assert.equal(refused.isError, true);
      assert.match(refused.text, /an AWS access key/);

      const missing = await text('pleat_read', { pleat: 'does-not-exist' });
      assert.equal(missing.isError, true);
    } finally {
      await client.close();
    }
  });
});
