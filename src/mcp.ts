import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import { version } from './assets.js';
import { diffPleats, formatDiff } from './diff.js';
import { checkText, formatIssues } from './lint.js';
import { parsePleat, readMeta } from './parse.js';
import { renderPass, TARGETS } from './pass.js';
import { press } from './press.js';
import { article, findSecrets } from './secrets.js';
import { createPleat, displayPath, listPleats, readPleat, resolvePleat, savePleat, versionText } from './store.js';

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean };

const ok = (text: string): ToolResult => ({ content: [{ type: 'text', text }] });
const fail = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true });

async function guard(fn: () => ToolResult | Promise<ToolResult>): Promise<ToolResult> {
  try {
    return await fn();
  } catch (err) {
    return fail(err instanceof Error ? err.message : String(err));
  }
}

const PLEAT_REF = z
  .string()
  .min(1)
  .describe('Which pleat: its id (pl-…), file name, title, or a path to the file.');

export function buildServer(storeDir: string): McpServer {
  const server = new McpServer({ name: 'pleat', version: version() });

  server.registerTool(
    'pleat_list',
    {
      title: 'List pleats',
      description: 'List the saved pleats (work-state files) in the store, newest first, with each one’s NEXT step.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    () =>
      guard(() => {
        const all = listPleats(storeDir);
        if (!all.length) return ok(`No pleats in ${storeDir} yet. Create one with pleat_new.`);
        return ok(
          all
            .map((s) => `${s.file} — "${s.title}" (${s.id}, press #${s.presses}, ${s.updated})\n  NEXT: ${s.next || '(none set)'}`)
            .join('\n'),
        );
      }),
  );

  server.registerTool(
    'pleat_read',
    {
      title: 'Read a pleat',
      description: 'Return the full text of a pleat. Use this to unfold one: read it, follow its Resume section, then continue from NEXT.',
      inputSchema: z.object({ pleat: PLEAT_REF }),
      annotations: { readOnlyHint: true },
    },
    ({ pleat }) => guard(() => ok(readPleat(resolvePleat(storeDir, pleat)).text)),
  );

  server.registerTool(
    'pleat_new',
    {
      title: 'Create a pleat',
      description: 'Create an empty pleat for a new thread of work. Then press the first state into it with pleat_press.',
      inputSchema: z.object({
        title: z.string().min(1).describe('Short name for the thread of work.'),
        goal: z.string().optional().describe('One line: what the work is for.'),
      }),
    },
    ({ title, goal }) =>
      guard(() => {
        const path = createPleat(storeDir, title, goal);
        return ok(`Created ${path}\n\n${readPleat(path).text}`);
      }),
  );

  server.registerTool(
    'pleat_press',
    {
      title: 'Press a delta into a pleat',
      description:
        'Merge what changed since the last press into a pleat. The delta uses the pleat section headings (## Goal, ## Rules, ## Corrections, ## Decisions, ## Facts, ## Artifacts, ## Next, ## Log) with "- " bullets, and only the changed lines. ' +
        'Copy rules, corrections and exact values word for word. Tag decisions [user] or [accepted]. "- Key: value" replaces the same key in Goal, Facts and Next. ' +
        '"- REPLACE: old => new" replaces a line; "- DROP: text" removes one. Never include secrets; the press is refused if the delta contains one.',
      inputSchema: z.object({
        pleat: PLEAT_REF,
        delta: z.string().min(1).describe('Markdown delta with ## section headings and only the changed bullets.'),
        note: z.string().optional().describe('One-line summary for the Log.'),
        tool: z.string().optional().describe('Which app or agent is pressing, e.g. claude-code, codex, gemini-cli.'),
        new_session: z.boolean().optional().describe('True on the first press of a new chat or session.'),
      }),
    },
    ({ pleat, delta, note, tool, new_session }) =>
      guard(() => {
        const secrets = findSecrets(delta);
        if (secrets.length) {
          return fail(
            `Refused: the delta contains ${secrets.map((s) => `${article(s.kind)} (${s.preview})`).join(', ')}. ` +
              'Replace each with "[secret removed: re-enter it]" and press again.',
          );
        }
        const path = resolvePleat(storeDir, pleat);
        const before = readPleat(path);
        const report = press(before.pleat, delta, {
          ...(note !== undefined && { note }),
          ...(tool !== undefined && { tool }),
          ...(new_session !== undefined && { newSession: new_session }),
        });
        const text = savePleat(path, before.pleat, before.text);
        const check = checkText(text);
        const summary = `Pressed #${report.press} into ${path}: +${report.added} added, ~${report.replaced} replaced, -${report.dropped} dropped, ${report.superseded} superseded.`;
        const warnings = report.warnings.length ? `\nWarnings:\n${report.warnings.map((w) => `- ${w}`).join('\n')}` : '';
        const issues = check.issues.length ? `\nCheck:\n${formatIssues(path, check)}` : `\nCheck: conforms (${check.words}/${check.budget} words).`;
        return ok(summary + warnings + issues);
      }),
  );

  server.registerTool(
    'pleat_check',
    {
      title: 'Check a pleat',
      description: 'Validate a pleat against the format: required sections, one NEXT line, decision tags, word budget, secrets, and references to past chats.',
      inputSchema: z.object({ pleat: PLEAT_REF }),
      annotations: { readOnlyHint: true },
    },
    ({ pleat }) =>
      guard(() => {
        const path = resolvePleat(storeDir, pleat);
        return ok(formatIssues(path, checkText(readPleat(path).text)));
      }),
  );

  server.registerTool(
    'pleat_diff',
    {
      title: 'Diff pleat versions',
      description: 'Show what changed between two saved versions of a pleat, section by section. Defaults to the last press.',
      inputSchema: z.object({
        pleat: PLEAT_REF,
        from: z.number().int().min(0).optional().describe('Press number to compare from. Default: the press before the latest.'),
        to: z.number().int().min(0).optional().describe('Press number to compare to. Default: the latest.'),
      }),
      annotations: { readOnlyHint: true },
    },
    ({ pleat, from, to }) =>
      guard(() => {
        const path = resolvePleat(storeDir, pleat);
        const latest = readMeta(readPleat(path).pleat).presses;
        const b = to ?? latest;
        const a = from ?? Math.max(0, b - 1);
        const d = diffPleats(parsePleat(versionText(path, a)), parsePleat(versionText(path, b)));
        return ok(`Press #${a} → #${b}\n${formatDiff(d)}`);
      }),
  );

  server.registerTool(
    'pleat_pass',
    {
      title: 'Hand a pleat to another app',
      description:
        'Produce the handoff for continuing elsewhere: for chat apps (claude, chatgpt, gemini, generic) a ready-to-paste first message containing the pleat; for coding agents (claude-code, codex, gemini-cli) the command to type.',
      inputSchema: z.object({
        pleat: PLEAT_REF,
        target: z.enum(TARGETS).describe('Where the work continues.'),
        lean: z.boolean().optional().describe('Leave out Log and Superseded to save space.'),
      }),
      annotations: { readOnlyHint: true },
    },
    ({ pleat, target, lean }) =>
      guard(() => {
        const path = resolvePleat(storeDir, pleat);
        return ok(renderPass(readPleat(path).pleat, target, { path: displayPath(path), ...(lean !== undefined && { lean }) }));
      }),
  );

  return server;
}

export async function runMcpServer(storeDir: string): Promise<void> {
  const server = buildServer(storeDir);
  await server.connect(new StdioServerTransport());
}
