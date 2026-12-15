import { useState, useEffect, useRef } from 'react';
import { useGameState } from './hooks/useGameState';
import { useStats } from './hooks/useStats';
import { useTodayKey } from './hooks/useTodayKey';
import Word from './components/Word';
import WinScreen from './components/WinScreen';
import HowToPlay from './components/HowToPlay';
import StatsScreen from './components/StatsScreen';
import LeaderboardPanel from './components/LeaderboardPanel';
import styles from './App.module.css';
import { GameLogo } from './components/GameLogo';
import { NoodleLogoIcon } from './components/NoodleLogo';
import { recordTodayShare, getCompletedTodayCount, buildShareAllText, TOTAL_GAMES } from './utils/shareAll';
import { toLeaderboardScore } from './utils/leaderboardScore';
import { fetchTodayBoard, findMyRow, wouldQualify } from './utils/leaderboard';
import { IconCheckmark, IconShare, IconLeaderboard, IconUndo, IconReset, IconBulb } from './components/Icons';
import { recordHistory } from './lib/history';
import { formatTime } from './utils/game';
import { shareOrCopy } from './utils/share';
import Presence from './components/Presence';
import { haptic } from './utils/haptics';
import BugReport from './components/BugReport';
import { useShareAllCard } from './utils/useShareAllCard';

const HOW_TO_PLAY_KEY = 'taper-how-to-play-seen';
const WIN_SHEET_DELAY = 1100; // let the tiles pop before the card covers them
const BAND_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard', brutal: 'Tough' };

// Keyed by date: at midnight ET (tab left open) the whole game remounts on
// the new day's puzzle instead of carrying over yesterday's word.
export default function App() {
  const dateKey = useTodayKey();
  return <Game key={dateKey} dateKey={dateKey} />;
}

function Game({ dateKey }) {
  const {
    puzzle, puzzleNumber, word, trail, pluck, putBack, restart, requestHint,
    hint, hintsUsed, putBacks, slips, stars, stuck, canPutBack, lastAction,
    gameStatus, winHandled, markWinHandled, elapsedSeconds, timerRunning, generateShareText,
  } = useGameState(dateKey);

  const { stats, cleanPct, recordGame } = useStats(dateKey);

  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [winDismissed, setWinDismissed] = useState(false);
  const [winReady, setWinReady] = useState(false);
  useEffect(() => {
    if (gameStatus !== 'won') return;
    const t = setTimeout(() => setWinReady(true), lastAction ? WIN_SHEET_DELAY : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameStatus]);
  const [shareAllCount, setShareAllCount] = useState(0);
  const [shareAllCopied, setShareAllCopied] = useState(false);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    try {
      if (!localStorage.getItem(HOW_TO_PLAY_KEY)) setShowHowToPlay(true);
    } catch {}
  }, []);

  const dismissHowToPlay = () => {
    setShowHowToPlay(false);
    try { localStorage.setItem(HOW_TO_PLAY_KEY, '1'); } catch {}
  };

  // Light tap on a good pluck, error buzz on a miss or a dead end.
  useEffect(() => {
    if (!lastAction) return;
    if (lastAction.kind === 'pluck' && gameStatus === 'playing') haptic('light');
    if (lastAction.kind === 'miss') haptic('error');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastAction?.n]);
  useEffect(() => { if (stuck) haptic('error'); }, [stuck]);

  // Win side effects run once per day: winHandled is persisted with the
  // game, so reloading a finished game doesn't re-record history, re-set
  // the share cookie or re-open the leaderboard. The ref covers StrictMode's
  // double effect run.
  const [autoOpenLeaderboard, setAutoOpenLeaderboard] = useState(false);
  const winFired = useRef(false);
  useEffect(() => {
    if (gameStatus !== 'won' || winHandled || winFired.current) return;
    winFired.current = true;
    markWinHandled();
    recordGame(dateKey, { slips, seconds: elapsedSeconds });
    recordTodayShare('taper', dateKey, generateShareText());
    recordHistory('taper', 'won', toLeaderboardScore(slips, elapsedSeconds).scoreDisplay);
    haptic('success');
    setAutoOpenLeaderboard(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameStatus, winHandled]);

  // Auto-opens the leaderboard (initials prompt included) a beat after a
  // qualifying win.
  useEffect(() => {
    if (!autoOpenLeaderboard) return;
    const t = setTimeout(() => {
      const pending = toLeaderboardScore(slips, elapsedSeconds);
      fetchTodayBoard('taper', dateKey).then((board) => {
        if (!board.config) return;
        if (findMyRow('taper', board.rows)) return;
        if (wouldQualify(pending.score, board.rows, board.config)) setShowLeaderboard(true);
      });
    }, 3200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenLeaderboard]);

  // Keyboard: type a letter to pluck it (the first one that leaves a word),
  // Backspace/Z puts back, H hints. Ignored while a modal is open.
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (showHowToPlay || showStats || showLeaderboard || gameStatus !== 'playing') return;
      if (e.target instanceof HTMLInputElement) return;
      const k = e.key.toLowerCase();
      if (k === 'backspace' || k === 'z') { e.preventDefault(); putBack(); return; }
      if (k === 'h' && !word.includes('h')) { requestHint(); return; }
      if (k.length === 1 && /[a-z]/.test(k) && word.includes(k)) {
        e.preventDefault();
        const spots = [...word].map((c, i) => (c === k ? i : -1)).filter((i) => i >= 0);
        const good = spots.find((i) => puzzle.words.includes(word.slice(0, i) + word.slice(i + 1)));
        pluck(good ?? spots[0]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [word, puzzle, pluck, putBack, requestHint, gameStatus, showHowToPlay, showStats, showLeaderboard]);

  useEffect(() => {
    setShareAllCount(getCompletedTodayCount(dateKey));
  }, [gameStatus, dateKey]);

  const shareAllCard = useShareAllCard(dateKey, shareAllCount);
  const handleShareAll = async () => {
    if (await shareAllCard.share()) return;
    const text = buildShareAllText(dateKey);
    if (!text || !(await shareOrCopy(text))) return;
    setShareAllCopied(true);
    setTimeout(() => setShareAllCopied(false), 2500);
  };

  const footer = (
    <footer className={styles.footer}>
      <a href="https://noodlegames.co" target="_blank" rel="noopener noreferrer" className={styles.footerLogo}>
        <NoodleLogoIcon size={18} /> NoodleGames
      </a>
      {shareAllCount > 0 && (
        <button
          className={`${styles.footerShareAll} ${shareAllCopied ? styles.copied : ''}`}
          onClick={handleShareAll}
        >
          {shareAllCopied
            ? <><IconCheckmark size={13} /> Copied</>
            : <><IconShare size={13} /> Share all completed ({shareAllCount}/{TOTAL_GAMES})</>}
        </button>
      )}
      <BugReport game="Taper" />
      <a href="https://noodlegames.co/privacy" target="_blank" rel="noopener noreferrer" className={styles.footerPrivacy}>Privacy Policy</a>
      <span className={styles.footerCopy}>© {currentYear} NoodleGames.co</span>
    </footer>
  );

  if (!puzzle) {
    return (
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.headerLeft}><Logo /></div>
        </header>
        <div className={styles.noPuzzle}>
          <span className={styles.noPuzzleEmoji}><GameLogo size={44} /></span>
          <p>No puzzle for today yet.</p>
          <p className={styles.muted}>Check back tomorrow!</p>
        </div>
        {footer}
      </div>
    );
  }

  const won = gameStatus === 'won';
  let note;
  if (won) note = null;
  else if (stuck) note = <span className={styles.noteBad}>Nothing left to pluck from {word.toUpperCase()}. Put a letter back.</span>;
  else if (lastAction?.kind === 'miss') note = <span className={styles.noteBad}>{lastAction.tried ? `${lastAction.tried.toUpperCase()} isn't a word.` : ''}</span>;
  else if (hint !== null) note = lastAction?.kind === 'hint' && lastAction.rewound
    ? `That branch was a dead end, so ${lastAction.rewound === 1 ? 'a letter went' : `${lastAction.rewound} letters went`} back. Pluck the glowing letter.`
    : 'Pluck the glowing letter.';
  else if (trail.length === 1) note = 'Tap a letter to pluck it. What\'s left must still be a word.';
  else note = `${word.length - puzzle.goal} more to go.`;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <Logo />
          {puzzleNumber > 0 && <span className={styles.puzzleNumber}>#{puzzleNumber}</span>}
        </div>
        <div className={styles.headerRight}>
          <button className={styles.iconButton} onClick={() => setShowLeaderboard(true)} aria-label="Leaderboard">
            <IconLeaderboard size={20} />
          </button>
          <button className={styles.iconButton} onClick={() => setShowStats(true)} aria-label="Statistics">
            <svg className={styles.statsIcon} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M4 20H20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <rect x="6" y="11" width="2.8" height="7" rx="1" fill="currentColor" />
              <rect x="10.6" y="7" width="2.8" height="11" rx="1" fill="currentColor" opacity="0.9" />
              <rect x="15.2" y="4" width="2.8" height="14" rx="1" fill="currentColor" opacity="0.8" />
            </svg>
          </button>
          <button className={styles.iconButton} onClick={() => setShowHowToPlay(true)} aria-label="How to play">?</button>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.goal}>
          <span className={styles.goalText}>
            Taper down to <strong>{puzzle.goal} letter{puzzle.goal === 1 ? '' : 's'}</strong>
          </span>
          <span className={styles.band}>{BAND_LABEL[puzzle.band] || ''}</span>
        </div>
        <div className={styles.meter} aria-hidden="true">
          {Array.from({ length: puzzle.start.length }, (_, k) => {
            const len = puzzle.start.length - k;
            const cls = len <= word.length ? styles.meterOn : len === puzzle.goal ? styles.meterGoal : '';
            return <i key={k} className={`${styles.meterBar} ${cls}`} />;
          })}
        </div>

        <div className={styles.statusBar}>
          <div className={styles.stat}>
            <span className={styles.statLabel}>Slips</span>
            <span className={`${styles.statValue} ${styles.slipsValue} ${slips ? styles.slipped : ''}`} key={slips}>{slips}</span>
          </div>
          <div className={`${styles.stat} ${styles.statDivided}`}>
            <span className={styles.statLabel}>Time</span>
            <span className={`${styles.statValue} ${styles.timeValue} ${!timerRunning && !won && trail.length > 1 ? styles.timerPaused : ''}`}>
              {formatTime(elapsedSeconds)}
            </span>
          </div>
          <div className={styles.actions}>
            <button type="button" className={`${styles.actionButton} ${styles.hintButton}`} onClick={requestHint} disabled={won || hint !== null} aria-label="Hint (counts as a slip)" title="Hint (+1 slip)">
              <IconBulb size={16} />
            </button>
            <button type="button" className={styles.actionButton} onClick={putBack} disabled={!canPutBack} aria-label="Put the last letter back (counts as a slip)" title="Put back (+1 slip)">
              <IconUndo size={15} />
            </button>
            <button type="button" className={styles.actionButton} onClick={restart} disabled={!canPutBack} aria-label="Start over (counts as a slip)" title="Start over (+1 slip)">
              <IconReset size={15} />
            </button>
          </div>
        </div>

        <div className={styles.stage}>
          <Word
            trail={trail}
            hint={hint}
            stuck={stuck}
            done={won}
            lastAction={lastAction}
            onPluck={pluck}
            disabled={won}
          />
          <p className={styles.note} aria-live="polite">{note}</p>
        </div>

        <ol className={styles.trail} aria-label="Your path so far">
          {trail.map((w, k) => (
            <li key={k} className={`${styles.trailWord} ${k === trail.length - 1 ? styles.trailCurrent : ''}`}>{w}</li>
          ))}
        </ol>

        {won && winDismissed && (
          <button type="button" className={styles.reopenButton} onClick={() => setWinDismissed(false)}>
            See your result
          </button>
        )}
      </main>

      <Presence show={won && winReady && !winDismissed}>{() => (
        <WinScreen
          puzzle={puzzle}
          puzzleNumber={puzzleNumber}
          trail={trail}
          slips={slips}
          stars={stars}
          hintsUsed={hintsUsed}
          elapsedSeconds={elapsedSeconds}
          generateShareText={generateShareText}
          stats={stats}
          cleanPct={cleanPct}
          onDismiss={() => setWinDismissed(true)}
          onViewLeaderboard={() => setShowLeaderboard(true)}
        />
      )}</Presence>

      <Presence show={showHowToPlay}>{() => <HowToPlay onClose={dismissHowToPlay} />}</Presence>
      <Presence show={showStats}>{() => <StatsScreen stats={stats} cleanPct={cleanPct} onClose={() => setShowStats(false)} />}</Presence>
      <Presence show={showLeaderboard}>{() => (
        <LeaderboardPanel
          dateKey={dateKey}
          pendingScore={won ? toLeaderboardScore(slips, elapsedSeconds) : null}
          onClose={() => setShowLeaderboard(false)}
        />
      )}</Presence>

      {footer}
    </div>
  );
}

function Logo() {
  return (
    <h1 className={styles.logo}>
      <GameLogo />
      <span className={styles.logoText}>Taper</span>
    </h1>
  );
}
