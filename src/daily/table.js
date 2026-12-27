// The leaderboard. It never takes a score from a player: it takes their moves,
// replays them from the day's seed and works the score out itself.
import { isTableName } from './profile.js';
import { daysBetween } from './day.js';

// `referee(day, moves, v, rules)` belongs to the game: it returns { score } or throws.
// `rules` and `v` say which set of rules, and which version of it, the game was played under.
export function checkEntry(entry, referee, today) {
  if (!entry || !isTableName(entry.name)) return { ok: false, why: 'name' };
  if (!/^\d{4}-\d\d-\d\d$/.test(entry.day) || Math.abs(daysBetween(entry.day, today)) > 1) return { ok: false, why: 'day' };
  if (!Array.isArray(entry.moves) || entry.moves.length > 2000) return { ok: false, why: 'moves' };
  try { return { ok: true, score: referee(entry.day, entry.moves, entry.v, entry.rules).score }; }
  catch { return { ok: false, why: 'moves' }; }
}
export function rank(rows) {
  const sorted = rows.slice().sort((a, b) => b.score - a.score || (b.you ? 1 : 0) - (a.you ? 1 : 0));
  let place = 0;
  return sorted.map((r, i) => { if (!i || r.score !== sorted[i - 1].score) place = i + 1; return { ...r, place }; });
}
// Keeps the table on this device. A shared table needs the same three calls
// answered by a server: post, day, history.
export function makeLocalTable(store, game, referee) {
  const name = game + ':table';
  const all = () => store.read(name, {});
  return {
    shared: false,
    post(entry, today) {
      const check = checkEntry(entry, referee, today);
      if (!check.ok) return check;
      const days = all();
      if (days[entry.day]) return { ok: true, score: days[entry.day].score, first: false };
      days[entry.day] = { name: entry.name, score: check.score, moves: entry.moves, v: entry.v, rules: entry.rules };
      store.write(name, days);
      return { ok: true, score: check.score, first: true };
    },
    day: (day) => all()[day] || null,
    history: () => Object.entries(all()).map(([day, r]) => ({ day, score: r.score })).sort((a, b) => (a.day < b.day ? 1 : -1)),
  };
}
