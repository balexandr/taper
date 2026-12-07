import { IconUndo, IconBulb, IconStar } from './Icons';
import Tutorial from './Tutorial';
import styles from './HowToPlay.module.css';

// Card 1: PLANE loses its L and closes up into PANE, on a loop.
function PluckDemo() {
  return (
    <div className={styles.row} aria-hidden="true">
      <span className={`${styles.tile} ${styles.slideP}`}>P</span>
      <span className={`${styles.tile} ${styles.pluckL}`}>L</span>
      <span className={`${styles.tile} ${styles.slideRest}`}>A</span>
      <span className={`${styles.tile} ${styles.slideRest}`}>N</span>
      <span className={`${styles.tile} ${styles.slideRest}`}>E</span>
      <span className={styles.tap} />
    </div>
  );
}

// Card 2: the chain lands word by word down to the goal.
const CHAIN = ['plane', 'pane', 'pan', 'an', 'a'];
function ChainDemo() {
  return (
    <div className={styles.chain} aria-hidden="true">
      {CHAIN.map((w, i) => (
        <span key={w} className={`${styles.chip} ${i === CHAIN.length - 1 ? styles.chipGoal : ''}`} style={{ animationDelay: `${i * 0.45}s` }}>
          {w}
        </span>
      ))}
    </div>
  );
}

// Card 3: a dead end, the put-back and hint buttons, and three stars.
function SlipDemo() {
  return (
    <div className={styles.slip} aria-hidden="true">
      <div className={styles.row}>
        {[...'ease'].map((c, i) => <span key={i} className={`${styles.tile} ${styles.dead}`}>{c}</span>)}
      </div>
      <div className={styles.buttons}>
        <span className={styles.btn}><IconUndo size={14} /></span>
        <span className={`${styles.btn} ${styles.bulb}`}><IconBulb size={14} /></span>
        <span className={styles.stars}>
          {[0, 1, 2].map((i) => <IconStar key={i} size={18} />)}
        </span>
      </div>
    </div>
  );
}

export default function HowToPlay({ onClose }) {
  const cards = [
    { demo: <PluckDemo />, title: 'Pluck a letter', text: "Tap any letter to take it out. The rest stay in order and must still spell a word." },
    { demo: <ChainDemo />, title: 'Taper all the way', text: 'Keep plucking until you reach the goal length shown at the top.' },
    { demo: <SlipDemo />, title: 'Watch for dead ends', text: 'Some words go nowhere. Putting a letter back or taking a hint is a slip. No slips, three stars.' },
  ];
  return <Tutorial cards={cards} onClose={onClose} />;
}
