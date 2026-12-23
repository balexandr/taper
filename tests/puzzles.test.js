// Every stored puzzle, re-checked from scratch with code written separately
// from the generator: the goal is truly the shortest reachable length, the
// word list is exactly what's reachable, the solution is legal, and every
// word is in Taper's dictionary.
import { describe, it, expect } from 'vitest';
import puzzles from '../src/data/puzzles.json';
import { EPOCH, addDays } from '../src/utils/game';
import { WORDS, FAIR, isBlocked } from '../scripts/words.mjs';

const entries = Object.entries(puzzles);

function explore(start) {
  // Breadth-first over plucks using the full dictionary.
  const seen = new Set([start]);
  let frontier = [start];
  let shortest = start.length;
  while (frontier.length) {
    const next = [];
    for (const w of frontier) {
      for (let i = 0; i < w.length; i++) {
        const y = w.slice(0, i) + w.slice(i + 1);
        if (WORDS.has(y) && !seen.has(y)) { seen.add(y); next.push(y); shortest = Math.min(shortest, y.length); }
      }
    }
    frontier = next;
  }
  return { seen, shortest };
}

describe('puzzle calendar', () => {
  it('starts at the epoch and has no gaps', () => {
    expect(entries[0][0]).toBe(EPOCH);
    entries.forEach(([d], k) => expect(d).toBe(addDays(EPOCH, k)));
  });

  it('runs through 2028-03-31, the same end date as every NoodleGame', () => {
    expect(entries.at(-1)[0]).toBe('2028-03-31');
  });

  it('only repeats a start word after about a year (350+ days)', () => {
    const last = new Map();
    for (const [d, p] of entries) {
      if (last.has(p.start)) {
        const gap = (new Date(d) - new Date(last.get(p.start))) / 86400000;
        expect(gap).toBeGreaterThanOrEqual(350);
      }
      last.set(p.start, d);
    }
  });
});

// Days already live when the dictionary changed keep their word list (a save
// only loads when the list matches, so editing a live day resets everyone).
// Each entry: words the current dictionary allows that the day doesn't have.
const FROZEN = { '2026-12-22': ['weed'] };

describe.each(entries)('%s', (date, p) => {
  it('is a well-formed puzzle', () => {
    expect(p.start).toMatch(/^[a-z]{6,10}$/);
    expect(['easy', 'medium', 'hard', 'brutal']).toContain(p.band);
    expect(p.start.length - p.goal).toBeGreaterThanOrEqual(3);
  });

  it('has the true shortest goal and exactly the reachable words', () => {
    const { seen, shortest } = explore(p.start);
    expect(p.goal).toBe(shortest);
    const expected = [...seen].filter((w) => !(FROZEN[date] || []).includes(w));
    expect(expected.sort()).toEqual([...p.words].sort());
  });

  it('has a legal solution that reaches the goal', () => {
    const s = p.solution;
    expect(s[0]).toBe(p.start);
    expect(s.at(-1).length).toBe(p.goal);
    for (let k = 1; k < s.length; k++) {
      expect(s[k].length).toBe(s[k - 1].length - 1);
      const ok = [...s[k - 1]].some((_, i) => s[k - 1].slice(0, i) + s[k - 1].slice(i + 1) === s[k]);
      expect(ok).toBe(true);
      expect(p.words).toContain(s[k]);
    }
  });

  it('can be finished with common words only (the stored solution)', () => {
    expect(FAIR.has(p.start)).toBe(true);
    for (const w of p.solution) expect(FAIR.has(w)).toBe(true);
  });

  it('uses only clean dictionary words', () => {
    for (const w of p.words) {
      expect(WORDS.has(w)).toBe(true);
      expect(isBlocked(w)).toBe(false);
    }
  });
});
