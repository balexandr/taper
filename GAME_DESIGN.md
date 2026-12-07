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
  (tiers 10-35, English + American), hand list of 1-2 letter words, a
  whole-word blocklist (crude, grim, alcohol) and a hand-read cut list
  (scripts/words-cut.txt: abbreviations, archaic, jargon).
- Start words: tiers 10-35, 6-9 letters, at least 4 plucks to the goal,
  7+ reachable words, at least one dead end, and a random never-undo player
  succeeds at most 75% of the time.
- Difficulty by weekday from that random-success rate, rank-based so every
  band has supply: Mon/Tue easy, Wed/Thu medium, Fri/Sat hard, Sun "tough".
  If a band runs out it borrows the nearest band.
- Near-twins (PLEASED/PLEASES) are skipped: two puzzles may share at most
  half of their 4+ letter words.
- Append-only, contiguous: never rewrites a date; stops at the first date
  it can't fill.
- Supply: 185 puzzles, 2026-12-08 to 2027-06-10. The common-word pool is
  the limit. To extend: hand-approve words from tier 40/50 into the
  dictionary, then re-run with --to.
- tests/puzzles.test.js re-explores every puzzle with separate code: goal
  is the true minimum, the stored word list is exactly what's reachable,
  the solution is legal, every word is in the dictionary.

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
