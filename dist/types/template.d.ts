import { type Pleat } from './parse.js';
export declare function newId(): string;
export interface NewPleatOptions {
    goal?: string;
    date?: string;
    id?: string;
}
/** A fresh, conforming pleat with zero presses. */
export declare function newPleat(title: string, opts?: NewPleatOptions): Pleat;
export declare function newPleatText(title: string, opts?: NewPleatOptions): string;
export declare function slugify(title: string): string;
