// A kind streak. Rest days cover missed days by themselves, and the count of
// days played only ever goes up.
import { daysBetween, dayIndex, fromIndex } from './day.js';
export const REST_START = 1;
export const REST_MAX = 3;
export const REST_EVERY = 7;
export const newStreak = () => ({ run: 0, longest: 0, days: 0, rest: REST_START, last: null, played: [], usedRest: 0 });

export function markDay(streak, day) {
  const s = streak;
  if (s.last !== null && daysBetween(s.last, day) <= 0) return { streak: s, counted: false, restUsed: 0, restEarned: false, restarted: false };
  const missed = s.last === null ? 0 : daysBetween(s.last, day) - 1;
  let run = s.run, rest = s.rest, restUsed = 0, restarted = false;
  if (missed > 0) {
    if (missed <= rest) { rest -= missed; restUsed = missed; }
    else { run = 0; restarted = true; }
  }
  run += 1;
  const restEarned = run % REST_EVERY === 0 && rest < REST_MAX;
  if (restEarned) rest += 1;
  return {
    streak: { run, longest: Math.max(s.longest, run), days: s.days + 1, rest, last: day, played: s.played.concat(day).slice(-120), usedRest: s.usedRest + restUsed },
    counted: true, restUsed, restEarned, restarted, gap: missed,
  };
}
// What to show before today's game: a run is only over when rest days can't cover the gap.
export function viewStreak(s, today) {
  if (s.last === null) return { run: 0, playedToday: false, resting: 0 };
  const gap = daysBetween(s.last, today);
  if (gap <= 0) return { run: s.run, playedToday: true, resting: 0 };
  const missed = gap - 1;
  return missed <= s.rest ? { run: s.run, playedToday: false, resting: missed } : { run: 0, playedToday: false, resting: 0 };
}
