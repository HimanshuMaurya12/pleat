import { SECRET_PLACEHOLDER } from './spec.js';

export interface SecretHit {
  kind: string;
  /** 1-based line number. */
  line: number;
  /** The matched value with the middle masked, safe to print. */
  preview: string;
  start: number;
  end: number;
}

interface Detector {
  kind: string;
  re: RegExp;
  /** Index of the capture group holding the secret value; 0 = whole match. */
  group?: number;
  accept?: (value: string) => boolean;
}

const hasLetterAndDigit = (v: string) => /[A-Za-z]/.test(v) && /\d/.test(v);

const DETECTORS: Detector[] = [
  { kind: 'private key', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g },
  { kind: 'AWS access key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { kind: 'GitHub token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/g },
  { kind: 'Anthropic API key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}/g },
  { kind: 'OpenAI API key', re: /\bsk-(?!ant-)(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}/g },
  { kind: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { kind: 'Slack token', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}/g },
  { kind: 'Stripe key', re: /\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
  { kind: 'Hugging Face token', re: /\bhf_[A-Za-z0-9]{30,}\b/g },
  { kind: 'npm token', re: /\bnpm_[A-Za-z0-9]{36}\b/g },
  { kind: 'JSON Web Token', re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g },
  {
    kind: 'password or key assignment',
    re: /\b(?:password|passwd|pwd|secret|api[_ -]?key|access[_ -]?key|auth[_ -]?token|token)\s*[:=]\s*["']?([^\s"'`]{8,})/gi,
    group: 1,
    accept: (v) => !v.startsWith('[') && (hasLetterAndDigit(v) || v.length >= 20),
  },
  {
    kind: 'card number',
    re: /\b(?:\d[ -]?){12,18}\d\b/g,
    accept: (v) => luhn(v.replace(/[ -]/g, '')),
  },
];

/** "an OpenAI API key", "a GitHub token". */
export function article(kind: string): string {
  return `${/^[aeiou]/i.test(kind) ? 'an' : 'a'} ${kind}`;
}

export function luhn(digits: string): boolean {
  if (!/^\d{13,19}$/.test(digits) || /^(\d)\1+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

function mask(value: string): string {
  const v = value.replace(/\s+/g, ' ');
  if (v.length <= 8) return '*'.repeat(v.length);
  return `${v.slice(0, 4)}…${v.slice(-2)} (${v.length} chars)`;
}

function lineOf(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

/** Find secret-shaped values. Overlapping hits are reported once (first detector wins). */
export function findSecrets(text: string): SecretHit[] {
  const hits: SecretHit[] = [];
  const taken: [number, number][] = [];
  for (const d of DETECTORS) {
    d.re.lastIndex = 0;
    for (let m = d.re.exec(text); m; m = d.re.exec(text)) {
      const value = d.group ? m[d.group] : m[0];
      if (value === undefined) continue;
      if (d.accept && !d.accept(value)) continue;
      const start = m.index + (d.group ? m[0].indexOf(value) : 0);
      const end = start + value.length;
      if (taken.some(([a, b]) => start < b && end > a)) continue;
      taken.push([start, end]);
      hits.push({ kind: d.kind, line: lineOf(text, start), preview: mask(value), start, end });
      if (m[0].length === 0) d.re.lastIndex++;
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

/** Replace every detected secret with the placeholder. */
export function redactSecrets(text: string): { text: string; hits: SecretHit[] } {
  const hits = findSecrets(text);
  let out = text;
  for (const h of [...hits].sort((a, b) => b.start - a.start)) {
    out = out.slice(0, h.start) + SECRET_PLACEHOLDER + out.slice(h.end);
  }
  return { text: out, hits };
}
