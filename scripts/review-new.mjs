// Lists words used by puzzles that are uncommon (SCOWL tier 40+) and not yet
// read by hand: not in words-approved.txt or words-cut.txt. Run after
// generating; approve or cut each, regenerate, repeat until it prints 0.
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(import.meta.url);
const w = require('wordlist-english');
const t = (ts) => new Set(ts.flatMap((x) => [...(w['english/' + x] || []), ...(w['english/american/' + x] || [])]));
const common = t([10, 20, 35]);
const read = (f) => new Set(readFileSync(new URL(f, import.meta.url), 'utf8').split('\n').filter((l) => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean));
const cut = read('./words-cut.txt'), ok = read('./words-approved.txt');
const used = readFileSync(new URL('./review-words.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);
const fresh = used.filter((x) => x.length > 2 && !common.has(x) && !ok.has(x) && !cut.has(x));
console.log(fresh.length, fresh.join(' '));
