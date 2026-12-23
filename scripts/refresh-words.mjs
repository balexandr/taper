// Recomputes each FUTURE puzzle's accepted-word list after a dictionary
// change. If a newly allowed word lets the start go shorter, the goal and
// the stored solution (common words only, what hints follow) move with it. Today and earlier are
// left alone: a save only loads when the word list matches, so editing a
// live day would reset everyone's game. Run: node scripts/refresh-words.mjs
import { readFileSync, writeFileSync } from 'fs';
import { WORDS, FAIR } from './words.mjs';

const file = new URL('../src/data/puzzles.json', import.meta.url);
const puzzles = JSON.parse(readFileSync(file, 'utf8'));
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

const kids = (x) => { const out = []; for (let i = 0; i < x.length; i++) { const y = x.slice(0, i) + x.slice(i + 1); if (WORDS.has(y) && !out.includes(y)) out.push(y); } return out; };
const fairMemo = new Map();
const fairBest = (x) => { if (fairMemo.has(x)) return fairMemo.get(x); const k = kids(x).filter((y) => FAIR.has(y)); const r = k.length ? Math.min(...k.map(fairBest)) : x.length; fairMemo.set(x, r); return r; };
const memo = new Map();
const best = (x) => { if (memo.has(x)) return memo.get(x); const k = kids(x); const r = k.length ? Math.min(...k.map(best)) : x.length; memo.set(x, r); return r; };

let changed = 0; const goalShifts = [];
for (const [date, p] of Object.entries(puzzles)) {
  if (date <= today) continue;
  const reach = new Set([p.start]); const st = [p.start];
  while (st.length) { const x = st.pop(); for (const y of kids(x)) if (!reach.has(y)) { reach.add(y); st.push(y); } }
  if (best(p.start) !== p.goal) {
    const goal = best(p.start);
    if (fairBest(p.start) !== goal) throw new Error(`${date} ${p.start}: goal ${goal} needs a rare word`);
    const solution = [p.start];
    while (solution.at(-1).length > goal) solution.push(kids(solution.at(-1)).find((y) => FAIR.has(y) && fairBest(y) === goal));
    goalShifts.push(`${date} ${p.start}: goal ${p.goal} -> ${goal}, ${solution.join(' > ')}`);
    p.goal = goal; p.solution = solution;
  }
  const lost = p.words.filter((w) => !reach.has(w));
  if (lost.length) throw new Error(`${date} would lose ${lost}`);
  const words = [...reach].sort();
  if (words.join() !== p.words.join()) { changed++; console.log(date, p.start, '+', words.filter((w) => !p.words.includes(w)).join(' ')); p.words = words; }
}
if (goalShifts.length) console.log('goal changes:\n' + goalShifts.join('\n'));
writeFileSync(file, JSON.stringify(puzzles, null, 1) + '\n');
console.log(`updated ${changed} future puzzles`);
