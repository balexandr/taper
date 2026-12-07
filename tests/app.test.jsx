// @vitest-environment jsdom
// Full-app checks: plucking through the UI, free misses, slips, the win
// firing its side effects once, reloads restoring state, corrupt saves, and
// midnight rollover.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act, fireEvent, cleanup } from '@testing-library/react';
import puzzles from '../src/data/puzzles.json';
import { STORAGE_KEY, pluck } from '../src/utils/game';

vi.mock('../src/lib/history', () => ({ recordHistory: vi.fn() }));
vi.mock('../src/utils/leaderboard', async (orig) => ({
  ...(await orig()),
  fetchTodayBoard: vi.fn(() => Promise.resolve({ rows: [], config: null })),
}));
vi.mock('../src/utils/shareAll', async (orig) => ({ ...(await orig()), recordTodayShare: vi.fn() }));

const { default: App } = await import('../src/App');
const { recordHistory } = await import('../src/lib/history');
const { recordTodayShare } = await import('../src/utils/shareAll');

const DAY = '2026-12-10';
const NEXT = '2026-12-11';
const P = puzzles[DAY];
const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY));
const statValue = (label) => screen.getByText(label, { selector: 'span' }).nextSibling.textContent;
const tiles = () => screen.getAllByRole('button', { name: /^Pluck / });
const currentWord = () => tiles().map((b) => b.textContent).join('');

// Index in `from` whose removal gives `to`.
const cutIndex = (from, to) => [...from].findIndex((_, i) => pluck(from, i) === to);

function playSolution(count = P.solution.length - 1) {
  for (let k = 1; k <= count; k++) {
    const i = cutIndex(P.solution[k - 1], P.solution[k]);
    act(() => { fireEvent.click(tiles()[i]); });
  }
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('taper-how-to-play-seen', '1');
  vi.useFakeTimers({ shouldAdvanceTime: false });
  vi.setSystemTime(new Date(`${DAY}T15:00:00Z`));
  window.matchMedia ||= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  vi.clearAllMocks();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('Taper app', () => {
  it('shows today\'s word and goal', () => {
    render(<App />);
    expect(currentWord()).toBe(P.start);
    expect(screen.getByText(new RegExp(`${P.goal} letter`))).toBeTruthy();
  });

  it('a pluck that leaves no word is free; a put-back is a slip', () => {
    render(<App />);
    const bad = [...P.start].findIndex((_, i) => !P.words.includes(pluck(P.start, i)));
    if (bad >= 0) {
      act(() => { fireEvent.click(tiles()[bad]); });
      expect(currentWord()).toBe(P.start);
      expect(statValue('Slips')).toBe('0');
      expect(screen.getByText(/isn't a word/)).toBeTruthy();
    }
    playSolution(1);
    expect(currentWord()).toBe(P.solution[1]);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Put the last letter back/ })); });
    expect(currentWord()).toBe(P.start);
    expect(statValue('Slips')).toBe('1');
  });

  it('wins on reaching the goal and fires win effects once, even after reload', () => {
    const { unmount } = render(<App />);
    playSolution();
    expect(currentWord()).toBe(P.solution.at(-1));
    expect(saved().gameStatus).toBe('won');
    act(() => { vi.advanceTimersByTime(1500); });
    expect(screen.getByText('Clean cut')).toBeTruthy();
    expect(recordHistory).toHaveBeenCalledTimes(1);
    expect(recordHistory).toHaveBeenCalledWith('taper', 'won', expect.stringMatching(/^Clean · /));
    expect(recordTodayShare).toHaveBeenCalledTimes(1);
    expect(recordTodayShare.mock.calls[0][2]).toMatch(/^Taper #3 ⭐⭐⭐/);

    unmount();
    render(<App />);
    expect(currentWord()).toBe(P.solution.at(-1));
    expect(recordHistory).toHaveBeenCalledTimes(1);
    expect(recordTodayShare).toHaveBeenCalledTimes(1);
  });

  it('restores a game in progress after reload', () => {
    const { unmount } = render(<App />);
    playSolution(2);
    unmount();
    render(<App />);
    expect(currentWord()).toBe(P.solution[2]);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(P.solution.slice(0, 3));
  });

  it('falls back to a fresh game on a corrupt or illegal save', () => {
    localStorage.setItem(STORAGE_KEY, '{oops');
    const { unmount } = render(<App />);
    expect(currentWord()).toBe(P.start);
    unmount();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved(), trail: [P.start, 'zzz'] }));
    render(<App />);
    expect(currentWord()).toBe(P.start);
  });

  it('hint glows a letter on a winning branch and counts as a slip', () => {
    render(<App />);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /^Hint/ })); });
    expect(statValue('Slips')).toBe('1');
    expect(screen.getByText(/Pluck the glowing letter/)).toBeTruthy();
  });

  it('rolls over to the next puzzle at midnight ET', () => {
    render(<App />);
    playSolution(1);
    act(() => {
      vi.setSystemTime(new Date(`${NEXT}T05:00:30Z`));
      vi.advanceTimersByTime(30000);
    });
    expect(currentWord()).toBe(puzzles[NEXT].start);
  });
});
