// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  pluck, nextWords, canReachGoal, hintIndex, isStuck, starsFor, slipsOf, buildShareText,
  puzzleNumberFor, EPOCH, contentFingerprint, loadState, saveState, STORAGE_KEY, validTrail,
} from '../src/utils/game';
import { letterIds } from '../src/components/Word';

// PLEASED from the prototype: one path reaches A, LEASED > LEASE > EASE dead-ends.
const P = {
  start: 'pleased', goal: 1, band: 'hard',
  words: 'a as ease eased lease leased pas pea peas plea pleas please pleased'.split(' '),
  solution: ['pleased', 'please', 'pleas', 'peas', 'pas', 'as', 'a'],
};

describe('plucking', () => {
  it('removes one letter and keeps order', () => {
    expect(pluck('pleased', 0)).toBe('leased');
    expect(pluck('pleased', 6)).toBe('please');
  });

  it('lists each distinct next word once, with the first index that makes it', () => {
    expect(nextWords(P, 'pleased')).toEqual([{ i: 0, word: 'leased' }, { i: 6, word: 'please' }]);
    // EASED: dropping either E... only "ease" (index 4) is a word
    expect(nextWords(P, 'eased')).toEqual([{ i: 4, word: 'ease' }]);
  });

  it('knows which words can still reach the goal', () => {
    expect(canReachGoal(P, 'pleased')).toBe(true);
    expect(canReachGoal(P, 'please')).toBe(true);
    expect(canReachGoal(P, 'leased')).toBe(false);
    expect(canReachGoal(P, 'ease')).toBe(false);
    expect(canReachGoal(P, 'a')).toBe(true);
  });

  it('hints a letter on a winning branch, none on a dead one', () => {
    expect(hintIndex(P, 'pleased')).toBe(6);
    expect(hintIndex(P, 'leased')).toBe(null);
  });

  it('is stuck only with no pluck left above the goal', () => {
    expect(isStuck(P, 'ease')).toBe(true);
    expect(isStuck(P, 'leased')).toBe(false); // can still pluck, just not to the goal
    expect(isStuck(P, 'a')).toBe(false);
  });

  it('validates a trail step by step', () => {
    expect(validTrail(P.solution, P)).toBe(true);
    expect(validTrail(['pleased', 'leased', 'lease'], P)).toBe(true);
    expect(validTrail(['pleased', 'pleas'], P)).toBe(false); // two letters at once
    expect(validTrail(['please'], P)).toBe(false); // must start at the start word
    expect(validTrail([], P)).toBe(false);
  });
});

describe('letter ids', () => {
  it('keeps each letter its original spot id as others are plucked', () => {
    expect(letterIds(['pleased'])).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(letterIds(['pleased', 'please', 'pleas'])).toEqual([0, 1, 2, 3, 4]);
    expect(letterIds(['pleased', 'please', 'pleas', 'peas'])).toEqual([0, 2, 3, 4]);
  });
});

describe('scoring and share', () => {
  it('stars by slips', () => {
    expect(starsFor(0)).toBe(3);
    expect(starsFor(1)).toBe(2);
    expect(starsFor(2)).toBe(2);
    expect(starsFor(3)).toBe(1);
    expect(slipsOf(2, 1)).toBe(3);
  });

  it('builds spoiler-free share text', () => {
    const clean = buildShareText({ puzzleNumber: 4, startLength: 7, goal: 1, putBacks: 0, hintsUsed: 0, elapsedSeconds: 83 });
    expect(clean).toBe('Taper #4 ⭐⭐⭐\n7 → 1 letter • clean • 01:23');
    const messy = buildShareText({ puzzleNumber: 9, startLength: 8, goal: 3, putBacks: 2, hintsUsed: 1, elapsedSeconds: 5 });
    expect(messy).toBe('Taper #9 ⭐☆☆\n8 → 3 letters • 2 put-backs • 00:05 • 💡1');
    expect(clean + messy).not.toMatch(/pleas/i);
  });

  it('numbers puzzles from the epoch', () => {
    expect(puzzleNumberFor(EPOCH)).toBe(1);
    expect(puzzleNumberFor('2026-12-09')).toBe(2);
  });
});

describe('saved state', () => {
  const DAY = '2026-12-20';
  const base = { dateKey: DAY, fingerprint: contentFingerprint(P), trail: ['pleased', 'please'], putBacks: 1, hintsUsed: 0, elapsedSeconds: 12, gameStatus: 'playing', hint: null, winHandled: false };
  beforeEach(() => localStorage.clear());

  it('round-trips a valid save', () => {
    saveState(base);
    expect(loadState(DAY, P)).toMatchObject({ trail: ['pleased', 'please'], putBacks: 1, elapsedSeconds: 12 });
  });

  it('rejects another day, another puzzle, or an illegal trail', () => {
    saveState(base);
    expect(loadState('2026-12-21', P)).toBe(null);
    expect(loadState(DAY, { ...P, words: [...P.words, 'pled'] })).toBe(null);
    saveState({ ...base, trail: ['pleased', 'plead'] });
    expect(loadState(DAY, P)).toBe(null);
  });

  it('rejects a win that never reached the goal, and junk', () => {
    saveState({ ...base, gameStatus: 'won' });
    expect(loadState(DAY, P)).toBe(null);
    saveState({ ...base, putBacks: -1 });
    expect(loadState(DAY, P)).toBe(null);
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadState(DAY, P)).toBe(null);
  });

  it('drops a hint index that no longer fits the word', () => {
    saveState({ ...base, hint: 9 });
    expect(loadState(DAY, P).hint).toBe(null);
  });
});
