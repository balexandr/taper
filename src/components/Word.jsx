import { useLayoutEffect, useRef, useState, useEffect } from 'react';
import { pluck as pluckAt } from '../utils/game';
import styles from './Word.module.css';

// Each letter keeps the id of its spot in the start word, so React keeps the
// same tile as letters around it disappear and the tiles can slide (FLIP).
export function letterIds(trail) {
  let ids = [...trail[0]].map((_, i) => i);
  for (let k = 1; k < trail.length; k++) {
    const prev = trail[k - 1];
    let cut = 0;
    while (cut < prev.length && pluckAt(prev, cut) !== trail[k]) cut++;
    ids = ids.filter((_, i) => i !== cut);
  }
  return ids;
}

export default function Word({ trail, hint, stuck, done, lastAction, onPluck, disabled }) {
  const word = trail[trail.length - 1];
  const ids = letterIds(trail);
  const tileRefs = useRef(new Map());
  const prevRects = useRef(new Map());
  const [ghosts, setGhosts] = useState([]);

  // FLIP: tiles that moved since the last render start where they were and
  // glide to their new spot. A tile that vanished leaves a flying ghost.
  useLayoutEffect(() => {
    const now = new Map();
    for (const [id, el] of tileRefs.current) if (el) now.set(id, el.getBoundingClientRect());
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      for (const [id, rect] of now) {
        const before = prevRects.current.get(id);
        if (!before) continue;
        const dx = before.left - rect.left;
        if (Math.abs(dx) < 1) continue;
        const el = tileRefs.current.get(id);
        el.style.transition = 'none';
        el.style.transform = `translateX(${dx}px)`;
        requestAnimationFrame(() => {
          el.style.transition = '';
          el.style.transform = '';
        });
      }
    }
    if (lastAction?.kind === 'pluck' && !reduce) {
      const gone = [...prevRects.current.keys()].filter((id) => !now.has(id));
      if (gone.length === 1) {
        const r = prevRects.current.get(gone[0]);
        setGhosts((g) => [...g, { key: lastAction.n, ch: lastAction.ch, left: r.left, top: r.top, w: r.width, h: r.height }]);
      }
    }
    prevRects.current = now;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word]);

  // Ghosts clean themselves up after the fly-off.
  useEffect(() => {
    if (!ghosts.length) return;
    const t = setTimeout(() => setGhosts((g) => g.slice(1)), 700);
    return () => clearTimeout(t);
  }, [ghosts]);

  const missAt = lastAction?.kind === 'miss' ? lastAction.i : null;

  return (
    <div
      className={`${styles.word} ${stuck ? styles.stuck : ''} ${done ? styles.done : ''}`}
      style={{ '--n': word.length }}
      role="group"
      data-board
      aria-label={`Current word ${word.toUpperCase()}, ${word.length} letters`}
    >
      {[...word].map((ch, i) => (
        <button
          key={ids[i]}
          ref={(el) => { if (el) tileRefs.current.set(ids[i], el); else tileRefs.current.delete(ids[i]); }}
          type="button"
          className={`${styles.tile} ${hint === i ? styles.hint : ''} ${missAt === i ? styles.miss : ''}`}
          style={done ? { animationDelay: `${i * 70}ms` } : undefined}
          onClick={() => onPluck(i)}
          disabled={disabled}
          aria-label={`Pluck ${ch.toUpperCase()}, letter ${i + 1} of ${word.length}`}
        >
          <span key={missAt === i ? lastAction.n : 'k'} className={missAt === i ? styles.wiggle : undefined}>{ch}</span>
        </button>
      ))}
      {ghosts.map((g) => (
        <span
          key={g.key}
          className={styles.ghost}
          aria-hidden="true"
          style={{ left: g.left, top: g.top, width: g.w, height: g.h }}
        >
          {g.ch}
        </span>
      ))}
    </div>
  );
}
