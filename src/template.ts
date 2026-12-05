import { randomBytes } from 'node:crypto';
import { serializePleat, type Pleat } from './parse.js';
import { FORMAT_VERSION, NONE, RESUME_TEXT, SECTIONS } from './spec.js';
import { today } from './press.js';

export function newId(): string {
  return `pl-${randomBytes(4).toString('hex')}`;
}

export interface NewPleatOptions {
  goal?: string;
  date?: string;
  id?: string;
}

/** A fresh, conforming pleat with zero presses. */
export function newPleat(title: string, opts: NewPleatOptions = {}): Pleat {
  const raw = new Map<string, string>([
    ['pleat', String(FORMAT_VERSION)],
    ['id', opts.id ?? newId()],
    ['title', title.trim()],
    ['presses', '0'],
    ['sessions', '1'],
    ['updated', opts.date ?? today()],
  ]);
  return {
    frontMatter: { raw, endLine: 0 },
    title: title.trim(),
    preamble: [],
    sections: SECTIONS.map((name) => {
      if (name === 'Resume') return { name, items: [{ type: 'text' as const, text: RESUME_TEXT }] };
      if (name === 'Goal' && opts.goal?.trim())
        return { name, items: [{ type: 'bullet' as const, text: `Goal: ${opts.goal.trim()}` }] };
      if (name === 'Next')
        return { name, items: [{ type: 'bullet' as const, text: 'NEXT: Press the goal, rules and current state into this pleat.' }] };
      return { name, items: [{ type: 'text' as const, text: NONE }] };
    }),
  };
}

export function newPleatText(title: string, opts: NewPleatOptions = {}): string {
  return serializePleat(newPleat(title, opts));
}

export function slugify(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return slug || 'pleat';
}
