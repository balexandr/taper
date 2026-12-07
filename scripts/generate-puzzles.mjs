// Taper puzzle generator.
//
//   node scripts/generate-puzzles.mjs --to=2028-03-31            append new dates
//   node scripts/generate-puzzles.mjs --stats                    supply by band only
//
// A puzzle is a start word (7-8 letters). A move removes one letter, order
// kept, and must leave a word. The goal is the shortest length reachable
// (computed here, never hand-asserted). Difficulty is how often a random
// player who never undoes reaches the goal, measured by simulation.
//
// Append-only: dates already in src/data/puzzles.json are never rewritten
// (a played date must not change, see Sequence CONTENT.md).
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { WORDS, COMMON, FAIR, isBlocked } from './words.mjs';

const OUT = new URL('../src/data/puzzles.json', import.meta.url);
const REVIEW = new URL('./review-words.txt', import.meta.url);
export const EPOCH = '2026-12-08';
const REPEAT_AFTER = 350; // days before a start word may come back (about a year)

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));

// Difficulty by weekday (0 = Sunday), from the share of random players who
// reach the goal without undoing. Bands are rank-based: the whole pool is
// sorted by that rate and split to match the week (2 easy, 2 medium, 2 hard,
// 1 brutal), so every band has supply in proportion to its days.
const BAND_SHARE = [['brutal', 1], ['hard', 2], ['medium', 2], ['easy', 2]];
const FALLBACK = {
  brutal: ['brutal', 'hard', 'medium', 'easy'],
  hard: ['hard', 'brutal', 'medium', 'easy'],
  medium: ['medium', 'hard', 'easy', 'brutal'],
  easy: ['easy', 'medium', 'hard', 'brutal'],
};
const DAY_BAND = ['brutal', 'easy', 'easy', 'medium', 'medium', 'hard', 'hard'];

export function kids(x) {
  const out = [];
  for (let i = 0; i < x.length; i++) {
    const y = x.slice(0, i) + x.slice(i + 1);
    if (WORDS.has(y) && !out.includes(y)) out.push(y);
  }
  return out;
}

// Shortest length reachable using only fair (common) words.
const fairMemo = new Map();
function fairBest(x) {
  if (fairMemo.has(x)) return fairMemo.get(x);
  const k = kids(x).filter((y) => FAIR.has(y));
  const r = k.length ? Math.min(...k.map(fairBest)) : x.length;
  fairMemo.set(x, r);
  return r;
}

const memo = new Map();
export function best(x) {
  if (memo.has(x)) return memo.get(x);
  const k = kids(x);
  const r = k.length ? Math.min(...k.map(best)) : x.length;
  memo.set(x, r);
  return r;
}

function rng(seedStr) {
  let s = 0; for (const c of seedStr) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

function analyze(start) {
  const goal = best(start);
  const reach = new Set([start]); const st = [start];
  while (st.length) { const x = st.pop(); for (const y of kids(x)) if (!reach.has(y)) { reach.add(y); st.push(y); } }
  const rnd = rng(start); let wins = 0; const T = 600;
  for (let t = 0; t < T; t++) { let x = start; for (;;) { const k = kids(x); if (!k.length) break; x = k[Math.floor(rnd() * k.length)]; } if (x.length === goal) wins++; }
  // The stored solution (also what hints follow) uses common words only.
  const solution = [start];
  while (solution.at(-1).length > goal) solution.push(kids(solution.at(-1)).find((y) => FAIR.has(y) && fairBest(y) === goal));
  const deadEnds = [...reach].filter((x) => x.length > goal && !kids(x).length).length;
  return { start, goal, rate: wins / T, words: [...reach].sort(), solution, deadEnds };
}

function candidates() {
  const out = [];
  for (const s of COMMON) {
    if ((s.length < 6 || s.length > 10) || isBlocked(s) || !WORDS.has(s)) continue;
    const goal = best(s);
    if (s.length - goal < 3) continue; // at least 3 plucks
    // The start word is common, and the goal is reachable with common words.
    if (!FAIR.has(s) || fairBest(s) !== goal) continue;
    const a = analyze(s);
    if (a.words.length < 7 || a.deadEnds < 1 || a.rate > 0.85) continue; // >85% random success is no puzzle
    out.push(a);
  }
  return out;
}

function assignBands(list) {
  const byRate = [...list].sort((a, b) => a.rate - b.rate || a.start.localeCompare(b.start));
  let i = 0;
  for (const [band, share] of BAND_SHARE) {
    const n = Math.round((byRate.length * share) / 7);
    for (const a of byRate.slice(i, i + n)) a.band = band;
    i += n;
  }
  for (const a of byRate.slice(i)) a.band = 'easy';
}
const bandOf = (a) => [a.band];

function addDays(key, n) { const d = new Date(`${key}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const weekday = (key) => new Date(`${key}T12:00:00Z`).getUTCDay();

// Near-twins (PLEASED / PLEASES) share most of their reachable words. Short
// tail words (WIN, IN, I) are shared by lots of unrelated puzzles, so only
// words of 4+ letters count.
function overlap(a, b) {
  const long = (p) => p.words.filter((x) => x.length >= 4);
  const A = long(a), B = new Set(long(b));
  if (!A.length || !B.size) return 0;
  return A.filter((x) => B.has(x)).length / Math.min(A.length, B.size);
}

const pool = candidates();
assignBands(pool);
if (args.stats) {
  const counts = {};
  for (const a of pool) for (const b of bandOf(a)) counts[b] = (counts[b] || 0) + 1;
  const r = (b) => { const xs = pool.filter((a) => a.band === b).map((a) => a.rate); return xs.length ? `${Math.min(...xs).toFixed(3)}-${Math.max(...xs).toFixed(3)}` : '-'; };
  console.log('candidates', pool.length, counts, Object.fromEntries(BAND_SHARE.map(([b]) => [b, r(b)])));
  process.exit(0);
}

const existing = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const to = args.to || '2028-03-31';
const used = Object.entries(existing).map(([date, p]) => ({ date, start: p.start, words: p.words, band: p.band, goal: p.goal, solution: p.solution }));
const rnd = rng('taper');
const shuffled = [...pool].sort((a, b) => a.start.localeCompare(b.start)).sort(() => rnd() - 0.5);

let added = 0, missing = [];
for (let d = EPOCH; d <= to; d = addDays(d, 1)) {
  if (existing[d]) continue;
  const want = DAY_BAND[weekday(d)];
  // If today's band is used up, borrow from the nearest band.
  let pick = FALLBACK[want].map((band) => shuffled.find((a) => a.band === band
    && !used.some((u) => u.start === a.start || overlap(a, u) > 0.7))).find(Boolean);
  // Fresh puzzles used up: replay one first played at least REPEAT_AFTER
  // days ago (oldest first), unless it's nearly the same as anything in the
  // last 30 days. User call 2026-12-07: repeats after a year are fine.
  if (!pick) {
    const recent = used.filter((u) => u.date > addDays(d, -30));
    const lastPlayed = new Map(used.map((u) => [u.start, u.date]));
    const old = [...lastPlayed].filter(([, date]) => date <= addDays(d, -REPEAT_AFTER)).sort((a, b) => a[1].localeCompare(b[1]));
    for (const band of FALLBACK[want]) {
      const hit = old.map(([start]) => used.find((u) => u.start === start)).find((u) => u.band === band && !recent.some((r) => overlap(u, r) > 0.8));
      if (hit) { pick = hit; break; }
    }
  }
  if (!pick) { missing.push(d); break; } // keep dates contiguous: stop here
  used.push({ ...pick, date: d });
  existing[d] = { start: pick.start, goal: pick.goal, band: pick.band, words: pick.words, solution: pick.solution };
  added++;
}

const sorted = Object.fromEntries(Object.entries(existing).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(OUT, JSON.stringify(sorted, null, 1) + '\n');
const allWords = new Set(Object.values(sorted).flatMap((p) => p.words));
writeFileSync(REVIEW, [...allWords].sort((a, b) => a.length - b.length || a.localeCompare(b)).join('\n') + '\n');
console.log(`added ${added}, total ${Object.keys(sorted).length}, distinct words ${allWords.size}`);
if (missing.length) console.log(`ran out of puzzles at ${missing[0]}; last date ${Object.keys(sorted).at(-1)}`);
