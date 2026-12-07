import { formatTime } from './game'

// Taper's own definition of winning: fewest slips (put-backs + hints), then
// fastest time (matches 'asc' / 'asc' for 'taper' in leaderboard_games).
// Display text is parsed by the hub's profile (noodle_games bestResults.js).
export function toLeaderboardScore(slips, elapsedSeconds) {
  const label = slips === 0 ? 'Clean' : `${slips} slip${slips === 1 ? '' : 's'}`
  return { score: slips, tiebreak: elapsedSeconds, scoreDisplay: `${label} · ${formatTime(elapsedSeconds)}` }
}
