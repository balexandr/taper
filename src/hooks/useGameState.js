import { useState, useCallback, useEffect, useRef } from 'react';
import puzzles from '../data/puzzles.json';
import {
  puzzleNumberFor, starsFor, slipsOf, buildShareText, contentFingerprint,
  loadState, saveState, pluck as pluckAt, nextWords, canReachGoal, hintIndex, isStuck,
} from '../utils/game';

// One day's game. App remounts this per dateKey (see useTodayKey), so all
// state below starts fresh for a new day: today's save if there is one,
// otherwise the untouched puzzle.
export function useGameState(dateKey) {
  const puzzle = puzzles[dateKey] || null;
  const puzzleNumber = puzzleNumberFor(dateKey);
  const fingerprint = puzzle ? contentFingerprint(puzzle) : null;
  const [saved] = useState(() => (puzzle ? loadState(dateKey, puzzle) : null));

  const [trail, setTrail] = useState(() => saved?.trail || (puzzle ? [puzzle.start] : []));
  const [putBacks, setPutBacks] = useState(() => saved?.putBacks || 0);
  const [hintsUsed, setHintsUsed] = useState(() => saved?.hintsUsed || 0);
  const [hint, setHint] = useState(() => saved?.hint ?? null); // index in the current word
  const [gameStatus, setGameStatus] = useState(() => saved?.gameStatus || 'playing');
  const [winHandled, setWinHandled] = useState(() => saved?.winHandled || false);
  const [elapsedSeconds, setElapsedSeconds] = useState(() => saved?.elapsedSeconds || 0);
  const [timerRunning, setTimerRunning] = useState(() => !!saved && saved.gameStatus === 'playing' && saved.trail.length > 1);
  // Drives animations: { kind: 'pluck' | 'miss' | 'back' | 'restart' | 'hint', i, ch, n }
  const [lastAction, setLastAction] = useState(null);
  const nRef = useRef(0);
  const act = (a) => { nRef.current += 1; setLastAction({ ...a, n: nRef.current }); };

  const word = trail[trail.length - 1] || '';
  const elapsedRef = useRef(elapsedSeconds);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!puzzle) return;
    saveState({
      dateKey, fingerprint, trail, putBacks, hintsUsed,
      hint: gameStatus === 'playing' ? hint : null, gameStatus, winHandled, elapsedSeconds,
    });
  }, [trail, putBacks, hintsUsed, hint, gameStatus, winHandled, elapsedSeconds, dateKey, fingerprint, puzzle]);

  const markWinHandled = useCallback(() => setWinHandled(true), []);

  // Tap a letter. A pluck that leaves a word moves on; anything else
  // wiggles and costs nothing.
  const pluck = useCallback((i) => {
    if (!puzzle || gameStatus !== 'playing' || i < 0 || i >= word.length) return false;
    const next = pluckAt(word, i);
    if (!nextWords(puzzle, word).some((n) => n.word === next)) {
      act({ kind: 'miss', i, tried: next });
      return false;
    }
    setTrail((t) => [...t, next]);
    setHint(null);
    setTimerRunning(next.length !== puzzle.goal);
    if (next.length === puzzle.goal) setGameStatus('won');
    act({ kind: 'pluck', i, ch: word[i] });
    return true;
  }, [puzzle, gameStatus, word]);

  // Put the last letter back. Counts as a slip.
  const putBack = useCallback(() => {
    if (gameStatus !== 'playing' || trail.length < 2) return;
    setTrail((t) => t.slice(0, -1));
    setPutBacks((p) => p + 1);
    setHint(null);
    act({ kind: 'back' });
  }, [gameStatus, trail.length]);

  // Back to the full word. One slip, however many letters come back.
  const restart = useCallback(() => {
    if (gameStatus !== 'playing' || trail.length < 2) return;
    setTrail([puzzle.start]);
    setPutBacks((p) => p + 1);
    setHint(null);
    act({ kind: 'restart' });
  }, [gameStatus, trail.length, puzzle]);

  // Glow a letter that keeps the goal reachable. On a dead branch it first
  // puts letters back to the last word that can still make it. One slip.
  const requestHint = useCallback(() => {
    if (!puzzle || gameStatus !== 'playing' || hint !== null) return;
    let t = trail;
    while (t.length > 1 && !canReachGoal(puzzle, t[t.length - 1])) t = t.slice(0, -1);
    const i = hintIndex(puzzle, t[t.length - 1]);
    if (i === null) return;
    if (t !== trail) setTrail(t);
    setHint(i);
    setHintsUsed((h) => h + 1);
    setTimerRunning(true);
    act({ kind: 'hint', i, rewound: trail.length - t.length });
  }, [puzzle, gameStatus, hint, trail]);

  const slips = slipsOf(putBacks, hintsUsed);
  const stars = starsFor(slips);

  const generateShareText = useCallback(() => {
    if (!puzzle || gameStatus !== 'won') return '';
    return buildShareText({
      puzzleNumber, startLength: puzzle.start.length, goal: puzzle.goal, putBacks, hintsUsed, elapsedSeconds,
    });
  }, [puzzle, gameStatus, puzzleNumber, putBacks, hintsUsed, elapsedSeconds]);

  return {
    puzzle,
    puzzleNumber,
    word,
    trail,
    pluck,
    putBack,
    restart,
    requestHint,
    hint: gameStatus === 'playing' ? hint : null,
    hintsUsed,
    putBacks,
    slips,
    stars,
    stuck: puzzle && gameStatus === 'playing' ? isStuck(puzzle, word) : false,
    canPutBack: gameStatus === 'playing' && trail.length > 1,
    lastAction,
    gameStatus,
    winHandled,
    markWinHandled,
    elapsedSeconds,
    timerRunning,
    generateShareText,
  };
}
