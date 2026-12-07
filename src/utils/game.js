// Pure game rules: daily key, numbering, plucking, reachability, stars,
// share text, countdown, saved-state handling. No React, so it is unit
// tested directly.

export const EPOCH = '2026-12-08'; // puzzle #1
export const STORAGE_KEY = 'taper-game-state';

// Everyone gets the same puzzle on the same calendar day, US Eastern.
export function getTodayKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);
}

export function puzzleNumberFor(dateKey) {
  return Math.floor((new Date(dateKey) - new Date(EPOCH)) / 86400000) + 1;
}

export function formatTime(seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

// ── Plucking ──────────────────────────────────────────────

export const pluck = (word, i) => word.slice(0, i) + word.slice(i + 1);

// Every distinct word one pluck away, with the first index that makes it.
export function nextWords(puzzle, word) {
  const words = wordSet(puzzle);
  const out = [];
  for (let i = 0; i < word.length; i++) {
    const w = pluck(word, i);
    if (words.has(w) && !out.some((o) => o.word === w)) out.push({ i, word: w });
  }
  return out;
}

const sets = new WeakMap();
function wordSet(puzzle) {
  if (!sets.has(puzzle)) sets.set(puzzle, new Set(puzzle.words));
  return sets.get(puzzle);
}

const reachMemo = new WeakMap();
// Can `word` still be whittled all the way down to the goal length?
export function canReachGoal(puzzle, word) {
  if (!reachMemo.has(puzzle)) reachMemo.set(puzzle, new Map());
  const memo = reachMemo.get(puzzle);
  if (memo.has(word)) return memo.get(word);
  const ok = word.length === puzzle.goal || nextWords(puzzle, word).some((n) => canReachGoal(puzzle, n.word));
  memo.set(word, ok);
  return ok;
}

// A letter to pluck from `word` that keeps the goal reachable, or null.
// On the stored solution (common words only), hints follow it; elsewhere
// any letter that still reaches the goal.
export function hintIndex(puzzle, word) {
  const k = puzzle.solution ? puzzle.solution.indexOf(word) : -1;
  if (k >= 0 && k < puzzle.solution.length - 1) {
    const next = puzzle.solution[k + 1];
    const i = [...word].findIndex((_, j) => pluck(word, j) === next);
    if (i >= 0) return i;
  }
  const n = nextWords(puzzle, word).find((x) => canReachGoal(puzzle, x.word));
  return n ? n.i : null;
}

// No pluck leaves a word, and the goal isn't reached yet.
export const isStuck = (puzzle, word) => word.length > puzzle.goal && nextWords(puzzle, word).length === 0;

// ── Scoring ───────────────────────────────────────────────

// A slip is a put-back or a hint. Wrong taps that don't leave a word are free.
export const slipsOf = (putBacks, hintsUsed) => putBacks + hintsUsed;

// 3 = clean, 2 = one or two slips, 1 = any finish.
export function starsFor(slips) {
  return slips === 0 ? 3 : slips <= 2 ? 2 : 1;
}

// Spoiler-free: lengths, never the word.
export function buildShareText({ puzzleNumber, startLength, goal, putBacks, hintsUsed, elapsedSeconds }) {
  const stars = starsFor(slipsOf(putBacks, hintsUsed));
  const starRow = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  const bits = [`${startLength} → ${goal} letter${goal === 1 ? '' : 's'}`];
  bits.push(putBacks ? `${putBacks} put-back${putBacks === 1 ? '' : 's'}` : 'clean');
  bits.push(formatTime(elapsedSeconds));
  if (hintsUsed) bits.push(`💡${hintsUsed}`);
  return `Taper #${puzzleNumber} ${starRow}\n${bits.join(' • ')}`;
}

// ── Calendar ──────────────────────────────────────────────

// Calendar arithmetic on YYYY-MM-DD keys (noon UTC dodges DST edges).
export function addDays(dateKey, n) {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Offset of New York wall time from UTC at instant `ms`, in ms (e.g. -5h).
function etOffsetMs(ms) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York', hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    }).formatToParts(new Date(ms)).map((p) => [p.type, Number(p.value)]),
  );
  const wall = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return wall - Math.floor(ms / 1000) * 1000;
}

// Time until the next puzzle: the next midnight in New York, wherever the
// viewer is. DST switches happen at 2am, so midnight is never ambiguous.
export function msUntilNextEtMidnight(now = new Date()) {
  const [y, m, d] = addDays(getTodayKey(now), 1).split('-').map(Number);
  const wallMidnight = Date.UTC(y, m - 1, d);
  let t = wallMidnight - etOffsetMs(wallMidnight);
  t = wallMidnight - etOffsetMs(t);
  return t - now.getTime();
}

// ── Saved state ───────────────────────────────────────────

// A save only carries over if the puzzle content still matches (Mirror's
// stale-save lesson: never trust the date key alone).
export function contentFingerprint(p) {
  return `${p.start}:${p.goal}:${p.words.join(',')}`;
}

const isCount = (v) => Number.isInteger(v) && v >= 0;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// The trail must start at the puzzle's word and every step must be a
// legal pluck.
export function validTrail(trail, puzzle) {
  if (!Array.isArray(trail) || !trail.length || trail[0] !== puzzle.start) return false;
  for (let k = 1; k < trail.length; k++) {
    if (typeof trail[k] !== 'string' || !nextWords(puzzle, trail[k - 1]).some((n) => n.word === trail[k])) return false;
  }
  return true;
}

// Today's save for this exact puzzle, normalized, or null. Anything
// malformed falls back to a fresh game instead of crashing.
export function loadState(dateKey, puzzle) {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { return null; }
  if (!isObject(saved) || saved.dateKey !== dateKey || saved.fingerprint !== contentFingerprint(puzzle)) return null;
  const { trail, putBacks = 0, hintsUsed = 0, elapsedSeconds = 0, gameStatus = 'playing', hint = null, winHandled } = saved;
  if (!validTrail(trail, puzzle)) return null;
  if (![putBacks, hintsUsed, elapsedSeconds].every(isCount)) return null;
  if (gameStatus !== 'playing' && gameStatus !== 'won') return null;
  const word = trail[trail.length - 1];
  if (gameStatus === 'won' && word.length !== puzzle.goal) return null;
  if (gameStatus === 'playing' && word.length === puzzle.goal) return null;
  const hintOk = hint === null || (Number.isInteger(hint) && hint >= 0 && hint < word.length);
  return {
    trail, putBacks, hintsUsed, elapsedSeconds, gameStatus,
    hint: gameStatus === 'playing' && hintOk ? hint : null,
    winHandled: typeof winHandled === 'boolean' ? winHandled : gameStatus === 'won',
  };
}

export function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}
