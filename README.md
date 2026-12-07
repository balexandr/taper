# Taper

**[taper.noodlegames.co](https://taper.noodlegames.co)** · part of [NoodleGames](https://noodlegames.co)

A daily shrinking word puzzle. React 19 + Vite, CSS Modules, no backend
beyond the shared Supabase leaderboard.

## How to play

- Tap a letter to pluck it. The letters left, in order, must still be a word.
- Keep going down to the goal length shown at the top.
- Some words are dead ends. Putting a letter back, starting over, or taking
  a hint is a slip. No slips earns three stars.
- New puzzle at midnight US Eastern, harder as the week goes on.

## Commands

```
npm install
npm run dev          # local dev server
npm test             # unit, app and puzzle data tests (Vitest)
npm run generate -- --to=YYYY-MM-DD   # append puzzles (never rewrites a date)
npm run build        # production build to dist/
npm run deploy       # build + publish dist/ to gh-pages
```

Design notes and history: [GAME_DESIGN.md](GAME_DESIGN.md).
