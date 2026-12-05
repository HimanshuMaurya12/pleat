import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs, type ParseArgsConfig } from 'node:util';
import { readAsset, version } from './assets.js';
import { diffPleats, formatDiff } from './diff.js';
import { preCompactHook, sessionStartHook, type HookInput } from './hooks.js';
import { INSTALL_TARGETS, installSkill, type InstallTarget } from './install.js';
import { checkText, formatIssues } from './lint.js';
import { parsePleat, readMeta, sectionWords, serializePleat, wordCount } from './parse.js';
import { renderPass, TARGETS, type Target } from './pass.js';
import { press } from './press.js';
import { article, findSecrets, redactSecrets } from './secrets.js';
import { createPleat, displayPath, history, listPleats, readPleat, resolvePleat, resolveStoreDir, savePleat, versionText } from './store.js';

class UsageError extends Error {}

const HELP = `pleat ${version()} — keep long AI work lossless across chats, apps and agents.

Usage: pleat <command> [options]

Work with pleats
  new <title> [--goal <text>]              Create an empty pleat in the store
  list                                     List pleats, newest first
  show <pleat>                             Print a pleat
  press <pleat> [--delta <file>]           Merge a delta (file or stdin) into a pleat
        [--note <text>] [--tool <name>] [--session] [--dry-run]
  diff <pleat> [--from <n>] [--to <n>]     What changed between saved versions
  log <pleat>                              List saved versions
  pass <pleat> [--to <target>] [--lean]    Handoff for another app or agent
        targets: ${TARGETS.join(', ')}

Quality
  check <file|pleat>... [--budget <n>] [--strict] [--json]
  stats <pleat> [--json]                   Size, sections and next step
  redact <file> [--dry-run]                Replace secrets with a placeholder

Set up
  install <${INSTALL_TARGETS.join('|')}> [--force] [--dry-run]
                                           Copy the skill where an agent finds it
  prompt                                   Print the paste-in prompt for any chat app
  mcp                                      Run the MCP server on stdio
  hook <session-start|pre-compact>         Claude Code hook entry points (JSON on stdin)

Options
  --dir <path>     Pleat store (default: $PLEAT_DIR; else ./.pleat if it exists or
                   this is a git repo root; else ~/.pleat)
  -h, --help       Show help
  -v, --version    Show version

A <pleat> is an id (pl-…), a file name, a title, or a path.
Spec: https://github.com/HimanshuMaurya12/pleat/blob/main/docs/SPEC.md`;

const common = {
  dir: { type: 'string' },
  help: { type: 'boolean', short: 'h' },
} as const satisfies ParseArgsConfig['options'];

function parse<T extends NonNullable<ParseArgsConfig['options']>>(argv: string[], options: T) {
  try {
    return parseArgs({ args: argv, options: { ...common, ...options }, allowPositionals: true, strict: true });
  } catch (err) {
    throw new UsageError(err instanceof Error ? err.message : String(err));
  }
}

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return '';
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

function need(positionals: string[], what: string): string {
  const v = positionals[0];
  if (!v) throw new UsageError(`Missing ${what}. Run "pleat help" for usage.`);
  return v;
}

function int(value: string | undefined, name: string): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new UsageError(`--${name} must be a whole number.`);
  return n;
}

const out = (s: string) => process.stdout.write(s.endsWith('\n') ? s : `${s}\n`);
const err = (s: string) => process.stderr.write(s.endsWith('\n') ? s : `${s}\n`);

export async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (!command || command === 'help' || command === '-h' || command === '--help') {
    out(HELP);
    return 0;
  }
  if (command === '-v' || command === '--version' || command === 'version') {
    out(version());
    return 0;
  }

  switch (command) {
    case 'new': {
      const { values, positionals } = parse(rest, { goal: { type: 'string' } });
      if (values.help) return (out(HELP), 0);
      const title = positionals.join(' ').trim();
      if (!title) throw new UsageError('Usage: pleat new <title> [--goal <text>]');
      const path = createPleat(resolveStoreDir(values.dir), title, values.goal);
      out(`Created ${path}`);
      return 0;
    }

    case 'list': {
      const { values } = parse(rest, { json: { type: 'boolean' } });
      const dir = resolveStoreDir(values.dir);
      const all = listPleats(dir);
      if (values.json) return (out(JSON.stringify(all, null, 2)), 0);
      if (!all.length) return (out(`No pleats in ${dir}. Create one: pleat new "<title>"`), 0);
      for (const s of all) out(`${s.file}  ${s.title}  (press #${s.presses}, ${s.updated})\n    NEXT: ${s.next || '(none set)'}`);
      return 0;
    }

    case 'show': {
      const { values, positionals } = parse(rest, {});
      out(readPleat(resolvePleat(resolveStoreDir(values.dir), need(positionals, '<pleat>'))).text);
      return 0;
    }

    case 'press': {
      const { values, positionals } = parse(rest, {
        delta: { type: 'string' },
        note: { type: 'string' },
        tool: { type: 'string' },
        session: { type: 'boolean' },
        'dry-run': { type: 'boolean' },
      });
      const path = resolvePleat(resolveStoreDir(values.dir), need(positionals, '<pleat>'));
      const delta = values.delta ? readFileSync(values.delta, 'utf8') : await readStdin();
      if (!delta.trim()) throw new UsageError('No delta given. Pass --delta <file> or pipe the delta on stdin.');
      const secrets = findSecrets(delta);
      if (secrets.length) {
        err(`Refused: the delta contains ${secrets.map((s) => `${article(s.kind)} on line ${s.line} (${s.preview})`).join(', ')}.`);
        err('Replace each with "[secret removed: re-enter it]" and press again.');
        return 2;
      }
      const before = readPleat(path);
      const report = press(before.pleat, delta, {
        ...(values.note !== undefined && { note: values.note }),
        ...(values.tool !== undefined && { tool: values.tool }),
        ...(values.session !== undefined && { newSession: values.session }),
      });
      for (const w of report.warnings) err(`warning: ${w}`);
      if (values['dry-run']) {
        out(serializePleat(before.pleat));
        return 0;
      }
      const text = savePleat(path, before.pleat, before.text);
      out(`Pressed #${report.press} into ${path}: +${report.added} added, ~${report.replaced} replaced, -${report.dropped} dropped, ${report.superseded} superseded.`);
      const check = checkText(text);
      if (check.issues.length) err(formatIssues(path, check));
      return 0;
    }

    case 'diff': {
      const { values, positionals } = parse(rest, { from: { type: 'string' }, to: { type: 'string' } });
      const path = resolvePleat(resolveStoreDir(values.dir), need(positionals, '<pleat>'));
      const latest = readMeta(readPleat(path).pleat).presses;
      const to = int(values.to, 'to') ?? latest;
      const from = int(values.from, 'from') ?? Math.max(0, to - 1);
      out(`Press #${from} → #${to}`);
      out(formatDiff(diffPleats(parsePleat(versionText(path, from)), parsePleat(versionText(path, to)))));
      return 0;
    }

    case 'log': {
      const { values, positionals } = parse(rest, {});
      const path = resolvePleat(resolveStoreDir(values.dir), need(positionals, '<pleat>'));
      const meta = readMeta(readPleat(path).pleat);
      const saved = history(path);
      out(`${meta.title} (${meta.id})`);
      for (const h of saved) out(`  #${h.press}  ${h.path}`);
      out(`  #${meta.presses}  ${path}  (current)`);
      return 0;
    }

    case 'pass': {
      const { values, positionals } = parse(rest, { to: { type: 'string' }, lean: { type: 'boolean' } });
      const target = (values.to ?? 'generic') as Target;
      if (!TARGETS.includes(target)) throw new UsageError(`--to must be one of: ${TARGETS.join(', ')}`);
      const path = resolvePleat(resolveStoreDir(values.dir), need(positionals, '<pleat>'));
      out(renderPass(readPleat(path).pleat, target, { path: displayPath(path), ...(values.lean !== undefined && { lean: values.lean }) }));
      return 0;
    }

    case 'check': {
      const { values, positionals } = parse(rest, {
        budget: { type: 'string' },
        strict: { type: 'boolean' },
        json: { type: 'boolean' },
      });
      if (!positionals.length) throw new UsageError('Usage: pleat check <file|pleat>... [--budget <n>] [--strict] [--json]');
      const budget = int(values.budget, 'budget');
      const dir = resolveStoreDir(values.dir);
      let failed = false;
      const results = positionals.map((ref) => {
        const path = resolvePleat(dir, ref);
        const result = checkText(readFileSync(path, 'utf8'), budget === undefined ? {} : { budget });
        const hasWarnings = result.issues.some((i) => i.level === 'warning');
        if (!result.ok || (values.strict && hasWarnings)) failed = true;
        return { path, result };
      });
      if (values.json) out(JSON.stringify(results.map(({ path, result }) => ({ file: path, ...result })), null, 2));
      else for (const { path, result } of results) out(formatIssues(path, result));
      return failed ? 1 : 0;
    }

    case 'stats': {
      const { values, positionals } = parse(rest, { json: { type: 'boolean' } });
      const path = resolvePleat(resolveStoreDir(values.dir), need(positionals, '<pleat>'));
      const { text, pleat } = readPleat(path);
      const meta = readMeta(pleat);
      const sections = pleat.sections.map((s) => ({
        section: s.name,
        words: sectionWords(s),
        lines: s.items.filter((it) => !(it.type === 'text' && it.text.trim() === 'None.')).length,
      }));
      const stats = {
        file: path,
        title: meta.title,
        presses: meta.presses,
        sessions: meta.sessions,
        updated: meta.updated,
        words: wordCount(pleat),
        approxTokens: Math.ceil(text.length / 4),
        sections,
      };
      if (values.json) return (out(JSON.stringify(stats, null, 2)), 0);
      out(`${stats.title} — press #${stats.presses}, ${stats.sessions} session(s), updated ${stats.updated}`);
      out(`${stats.words} words in the body; about ${stats.approxTokens} tokens for the whole file (4 characters per token, a rough estimate).`);
      for (const s of sections) out(`  ${s.section.padEnd(12)} ${String(s.lines).padStart(3)} lines  ${String(s.words).padStart(5)} words`);
      return 0;
    }

    case 'redact': {
      const { values, positionals } = parse(rest, { 'dry-run': { type: 'boolean' } });
      const path = need(positionals, '<file>');
      const { text, hits } = redactSecrets(readFileSync(path, 'utf8'));
      if (!hits.length) return (out(`No secrets found in ${path}.`), 0);
      for (const h of hits) out(`line ${h.line}: ${h.kind} (${h.preview})`);
      if (values['dry-run']) return (out(`${hits.length} secret(s) would be replaced.`), 0);
      writeFileSync(path, text, 'utf8');
      out(`Replaced ${hits.length} secret(s) in ${path}.`);
      return 0;
    }

    case 'install': {
      const { values, positionals } = parse(rest, { force: { type: 'boolean' }, 'dry-run': { type: 'boolean' } });
      const target = need(positionals, `a target (${INSTALL_TARGETS.join(', ')})`) as InstallTarget;
      if (!INSTALL_TARGETS.includes(target)) throw new UsageError(`Target must be one of: ${INSTALL_TARGETS.join(', ')}`);
      out(
        installSkill(target, {
          ...(values.force !== undefined && { force: values.force }),
          ...(values['dry-run'] !== undefined && { dryRun: values['dry-run'] }),
        }).message,
      );
      return 0;
    }

    case 'prompt': {
      out(readAsset('prompts/portable.md'));
      return 0;
    }

    case 'mcp': {
      const { values } = parse(rest, {});
      const { runMcpServer } = await import('./mcp.js');
      await runMcpServer(resolveStoreDir(values.dir));
      return -1; // keep running; the transport owns the process
    }

    case 'hook': {
      const which = rest[0];
      let input: HookInput = {};
      const raw = await readStdin();
      if (raw.trim()) {
        try {
          input = JSON.parse(raw) as HookInput;
        } catch {
          input = {};
        }
      }
      // Hooks must never break the host session: print what we can and exit 0.
      try {
        if (which === 'session-start') {
          const text = sessionStartHook(input);
          if (text) out(text);
          return 0;
        }
        if (which === 'pre-compact') {
          out(preCompactHook(input));
          return 0;
        }
      } catch (e) {
        err(`pleat hook: ${e instanceof Error ? e.message : String(e)}`);
        return 0;
      }
      throw new UsageError('Usage: pleat hook <session-start|pre-compact>');
    }

    default:
      throw new UsageError(`Unknown command "${command}". Run "pleat help".`);
  }
}

export async function run(argv = process.argv.slice(2)): Promise<void> {
  try {
    const code = await main(argv);
    if (code >= 0) process.exitCode = code;
  } catch (e) {
    err(e instanceof Error ? e.message : String(e));
    process.exitCode = e instanceof UsageError ? 2 : 1;
  }
}
