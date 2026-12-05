import { cpSync, existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetPath } from './assets.js';

export const INSTALL_TARGETS = ['agents', 'project', 'claude', 'gemini'] as const;
export type InstallTarget = (typeof INSTALL_TARGETS)[number];

interface TargetInfo {
  dir: string;
  where: string;
  readers: string;
}

export function targetInfo(target: InstallTarget, cwd = process.cwd(), home = homedir()): TargetInfo {
  switch (target) {
    case 'agents':
      return { dir: join(home, '.agents', 'skills'), where: '~/.agents/skills', readers: 'Codex, Gemini CLI and other Agent Skills tools' };
    case 'project':
      return { dir: join(cwd, '.agents', 'skills'), where: '.agents/skills in this project', readers: 'Codex, Gemini CLI and other Agent Skills tools, for everyone who clones the repo' };
    case 'claude':
      return { dir: join(home, '.claude', 'skills'), where: '~/.claude/skills', readers: 'Claude Code' };
    case 'gemini':
      return { dir: join(home, '.gemini', 'skills'), where: '~/.gemini/skills', readers: 'Gemini CLI' };
  }
}

/** The command an MCP client should run to start this server. */
export function mcpLaunch(): { command: string; args: string[] } {
  const self = fileURLToPath(import.meta.url);
  if (/[\\/](_npx|node_modules)[\\/]/.test(self) || !self.endsWith('.mjs')) {
    return { command: 'npx', args: ['-y', 'pleat-cli', 'mcp'] };
  }
  return { command: 'node', args: [self, 'mcp'] };
}

export interface InstallResult {
  dest: string;
  changed: boolean;
  message: string;
}

export function installSkill(target: InstallTarget, opts: { force?: boolean; dryRun?: boolean; cwd?: string; home?: string } = {}): InstallResult {
  const info = targetInfo(target, opts.cwd, opts.home);
  const src = assetPath('skills/pleat');
  const dest = join(info.dir, 'pleat');
  const srcSkill = readFileSync(join(src, 'SKILL.md'), 'utf8');
  const exists = existsSync(join(dest, 'SKILL.md'));
  const same = exists && readFileSync(join(dest, 'SKILL.md'), 'utf8') === srcSkill;

  if (same) return { dest, changed: false, message: `The pleat skill is already up to date in ${info.where}.` };
  if (exists && !opts.force) {
    throw new Error(`${dest} already has a different pleat skill. Re-run with --force to replace it.`);
  }
  if (!opts.dryRun) cpSync(src, dest, { recursive: true, force: true });

  const launch = mcpLaunch();
  const cmd = [launch.command, ...launch.args].map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ');
  const mcpHint =
    target === 'claude'
      ? `Optional, for the pleat_* tools: claude mcp add pleat -- ${cmd}`
      : target === 'gemini'
        ? 'Optional: for the pleat_* tools too, install the extension instead: gemini extensions install https://github.com/HimanshuMaurya12/pleat'
        : `Optional, for the pleat_* tools in Codex: codex mcp add pleat -- ${cmd}`;
  const verb = opts.dryRun ? 'Would install' : 'Installed';
  return {
    dest,
    changed: true,
    message: `${verb} the pleat skill to ${info.where} (${dest}).\nRead by: ${info.readers}.\n${mcpHint}`,
  };
}
