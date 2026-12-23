// Taper's dictionary. Built from SCOWL (npm wordlist-english, tiers 10-35,
// English + American spellings) plus a hand list of 1-2 letter words, minus
// a blocklist (crude or grim) and a cut list (real but odd: abbreviations,
// archaic, jargon). Every word a player can land on comes from here.
import { createRequire } from 'module';
import { readFileSync } from 'fs';

const require = createRequire(import.meta.url);
const w = require('wordlist-english');

const tier = (ts) => new Set(
  ts.flatMap((t) => [...(w['english/' + t] || []), ...(w['english/american/' + t] || [])])
    .filter((x) => /^[a-z]+$/.test(x)),
);

// 1-2 letter words: SCOWL's short words include lots of abbreviations, so
// these are hand picked.
export const SHORT = new Set('a i am an as at be by do go he hi if in is it me my no of oh on or so to up us we'.split(' '));

// Words ruled out anywhere in a puzzle. Everyday words with a second
// meaning (weed, beer, wine, die, dead, bust) stay in: 2026-12-22, a player
// hit WEED blocked while WEEDS worked. Matched as whole words or word
// starts, so CLASS, SHELL, NIGHT, SKILL and GRAPE stay in.
const BLOCK_START = /^(sex|ass$|asses$|hell$|hells$|damn|rape$|raped$|rapes$|rapist|nazi|slut|whore|bitch|crap|piss|dick$|dicks$|cock$|cocks$|tit$|tits$|titty|fag|scrot|genital|anal$|anus|porn|kill|murder|suicid|gun$|guns$|gunned|drug|bomb|corpse|nude|naked|breast|penis|vagin|sperm|semen|cum$|poop|turd|fart|puke|vomit|booze|drunk|cigar|hooker|pimp|fetish|kink|lust$|lusts$|lusty|horny|bra$|bras$|wank|spic$|spics$|coon$|coons$|arse$|arses$|arsed$|barf|frack)/;
const BLOCK_ANY = /(fuck|shit|cunt|nigger|whore|slut|porn|bitch|penis|vagina|dildo|faggot)/;
const blocked = (x) => BLOCK_START.test(x) || BLOCK_ANY.test(x);

const cut = new Set(
  readFileSync(new URL('./words-cut.txt', import.meta.url), 'utf8')
    .split('\n').filter((line) => !line.startsWith('#')).join(' ')
    .split(/\s+/).map((x) => x.trim().toLowerCase()).filter(Boolean),
);

const raw = tier([10, 20, 35, 40, 50, 55]);
export const WORDS = new Set([...raw].filter((x) => x.length >= 3 && !blocked(x) && !cut.has(x)));
for (const s of SHORT) WORDS.add(s);

// Start words: any accepted word (the fair-path rule keeps them friendly).
export const COMMON = tier([10, 20, 35, 40, 50, 55]);

// Fair words: every puzzle must reach its goal using only these (tiers
// <= 50), so nobody needs an obscure word to finish. Rarer words above are
// still accepted when a player lands on one.
export const FAIR = new Set([...tier([10, 20, 35, 40, 50])].filter((x) => WORDS.has(x)));
for (const s of SHORT) FAIR.add(s);
export const isBlocked = (x) => blocked(x) || cut.has(x);
