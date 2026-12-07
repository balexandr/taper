# Taper: Design Doc

**Status**: shipped 2026-12-07. Puzzle #1 = 2026-12-08 (user chose to open the day after launch).

## How we got here (2026-12-07)

User wanted a new game that makes you think before each move (liked
Tumble's par). Ruled out in brainstorm: math (friends dislike it),
golf/arcade ("too game, less puzzle"), color logic (Realm covers it).
Prototypes built and rejected the same day: Puzzle Box, One Stroke, Rewind,
Grow ("didn't really like it but on the right track"). Grow's word-building
tension without the anagramming became Pluck, which the user liked.

Name: Pluck was the working name; user picked Whittle, but a live daily
game already uses that name for a near-identical idea (playwhittle.com,
trim letters from a phrase), and Dwindle is taken too. User chose **Taper**
(no conflicting game found). The GitHub repo was created as `whittle`
before the rename.

## Core mechanic

- A 6-9 letter start word. Tap a letter to pluck it; the letters left, in
  the same order, must still be a word.
- Goal: the shortest length actually reachable from today's word, found by
  search and shown up front ("Taper down to 1 letter").
- Wrong taps (the rest isn't a word) wiggle the letter and cost nothing.
- Dead ends are the puzzle: words with no pluck left above the goal (WIG
  from SNOWING > SOWING > OWING > WING). Tiles go dusky red with a note.
- Put back (undo one) and Start over each cost one slip. A hint costs one
  slip; on a dead branch it first puts letters back to the last word that
  can still make it, then glows a letter.
- Stars: 3 = no slips, 2 = 1-2 slips, 1 = any finish. No fail state.
- Keyboard: type a letter to pluck it (the first copy that leaves a word),
  Backspace/Z put back, H hint (when the word has no H).

## Scoring, share, leaderboard

- Share is spoiler-free: `Taper #5 ⭐⭐⭐` then
  `7 → 3 letters • clean • 01:23` (or `2 put-backs`, plus `💡1` for hints).
- Leaderboard row: `taper`, score = slips asc, tiebreak = seconds asc.
  Display `Clean · 01:23` or `2 slips · 01:23` (the hub profile parses it).
- Stats: played, clean %, streak, best streak, star breakdown.

## Puzzles (scripts/generate-puzzles.mjs)

- Dictionary (scripts/words.mjs): SCOWL via npm `wordlist-english`
  (tiers 10-55, English + American), hand list of 1-2 letter words, a
  whole-word blocklist (crude, slurs, grim, alcohol) and a hand-read cut
  list (scripts/words-cut.txt). Every tier 40+ word a puzzle uses is read
  by hand: kept in scripts/words-approved.txt or cut. `node
  scripts/review-new.mjs` lists any not yet read; it must print 0.
- Fair words = tiers 10-50. Every start word is fair, and every puzzle's
  goal is reachable through fair words only; the stored solution (which
  hints follow) uses fair words only. Rarer words are still accepted when a
  player lands on one.
- Start words: 6-10 letters, at least 3 plucks to the goal, 7+ reachable
  words, at least one dead end, and a random never-undo player succeeds at
  most 85% of the time.
- Difficulty by weekday from that random-success rate, rank-based so every
  band has supply: Mon/Tue easy, Wed/Thu medium, Fri/Sat hard, Sun "tough".
  If a band runs out it borrows the nearest band.
- Near-twins are skipped: two fresh puzzles may share at most 70% of their
  4+ letter words.
- Runs to 2028-03-31 like every NoodleGame (user ask 2026-12-07). Unique
  puzzles run out around 2027-11-30, so after that a start word may come
  back once it's 350+ days old (user picked "repeat after a year"; 350 not
  365 so the first weeks of the overlap can be filled). 480 days, ~123 of
  them repeats.
- Append-only, contiguous: never rewrites a date; stops at the first date
  it can't fill. (The whole calendar was regenerated once on 2026-12-07,
  before puzzle #1 was ever played, when the dictionary widened.)
- tests/puzzles.test.js re-explores every puzzle with separate code: goal
  is the true minimum, the stored word list is exactly what's reachable,
  the solution is legal and fair, every word is in the dictionary, repeats
  are 350+ days apart, and the calendar ends 2028-03-31.

## As built

- Tiles keep an id per original letter, so plucking slides the rest
  together (FLIP) and the plucked letter flies off.
- Saved state: trail, put-backs, hints, hint index, time, `winHandled`.
  Content fingerprint (start + goal + words) guards against stale saves;
  every trail step is re-validated on load.
- Accent green #4ade80 (no live game uses it). Icon: rows of tiles
  narrowing to one, faded where letters were plucked.
- axe-core clean on tutorial, main, dead end and stats (2026-12-07).

## Launch checklist

- GitHub repo: rename `whittle` to `taper`, push, enable Pages with custom
  domain taper.noodlegames.co (public/CNAME).
- Supabase: `insert into leaderboard_games (game_id, sort_direction,
  tiebreak_direction) values ('taper', 'asc', 'asc');`
- Hub: games.js entry, TaperIcon, shareAll roster, profile bestResults
  parser for "Clean · mm:ss" / "N slips · mm:ss".
- Every other game's src/utils/shareAll.js roster gets Taper (11 games).
