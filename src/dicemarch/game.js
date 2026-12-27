// What the conquest game tells the shared system about itself.
import { dayIndex } from '../daily/day.js';
import { act, forecast, landsOf, makeMap, newGame, score, YOU } from './engine.js';
import { LEVELS, playHouse, runRivals } from './minds.js';
import { PICKS } from './picks.js';
import { CLASSIC, RULESETS } from './rulesets.js';

export { LEVELS };
export const NAME = 'Dicemarch';
export const ID = 'dicemarch';
export const FIRST_DAY = '2026-12-26';
export const dayNumber = (day) => dayIndex(day) - dayIndex(FIRST_DAY) + 1;
// The week builds up: Monday is calm, Sunday is a storm. The very first day is calm too.
const WEEK = [5, 1, 2, 2, 3, 3, 4];
export const levelFor = (day) => (day === FIRST_DAY ? 1 : WEEK[(dayIndex(day) + 4) % 7]);
// Some days' first island was too tight for a thumb or hard to read, so that day uses its second
// (or third) try. The tries are worked out ahead of time: see scripts/dicemarch-picks.mjs.
export const tryFor = (day) => +(PICKS[dayNumber(day) - 1] || 0);
// The daily island is always Classic, so everyone who plays it plays the same game.
export const dailyMap = (day, rules = CLASSIC, attempt = tryFor(day)) => makeMap('day/' + day + (attempt ? '/' + attempt : ''), levelFor(day), { rules });
export const freeMap = (n, level, rules = CLASSIC, death = false) => makeMap((death ? 'death/' : 'free/') + n, level, { rules, death });
// Which rules a saved match was played by, or null if they've changed since.
export function rulesOf({ rules = 'first', v }) { const set = RULESETS[rules]; return set && set.v === v ? set : null; }

// Replays your moves. Rivals work out their own turns, so your moves are the whole record.
export function replay(map, moves, watch) {
  let s = newGame(map);
  for (const m of moves) {
    const before = s;
    s = act(s, m);
    if (watch) watch(before, m, s);
    if (!s.over && s.seat !== YOU) s = runRivals(s);
  }
  return s;
}
export function referee(day, moves, v, rules) {
  const set = rulesOf({ rules, v });
  if (!set) throw new Error('Other rules');
  const end = replay(dailyMap(day, set), moves);
  if (!end.over) throw new Error('Not finished');
  return { score: score(end, YOU).total };
}

export const HOUSE = [
  { id: 'pip', name: 'Pip', about: 'still learning', style: 'rookie', think: [0, 0] },
  { id: 'bramble', name: 'Bramble', about: 'solid and careful', style: 'steady', think: [1, 3] },
  { id: 'juniper', name: 'Juniper', about: 'thinks ahead', style: 'steady', think: [5, 14] },
];
export const houseScores = (map) => HOUSE.map((h) => ({ id: h.id, name: h.name, about: h.about, house: true, score: score(playHouse(map, h.id, h.style, h.think).state, YOU).total })).sort((a, b) => a.score - b.score);
export const starsFor = (total, house) => (total > 0 ? house.filter((h) => total >= h.score).length : 0);

export const newStats = () => ({ finished: 0, daily: 0, free: 0, wins: 0, best: 0, crowned: 0, towns: 0, beaten: 0, conquests: 0, comeback: 0, noCards: 0, storm: 0, juniper: 0, longshots: 0, climbs: 0, trades: 0, lastStanding: 0, omens: 0 });
export function addResult(old, map, moves, { daily, beatJuniper }) {
  let longshots = 0, climbs = 0, odds = 1, cards = 0, trades = 0, lastAtFive = false;
  const end = replay(map, moves, (a, m, b) => {
    if (m[0] === 'card' || m[0] === 'trade') cards++;
    if (m[0] === 'trade') trades++;
    if (m[0] === 'hit') {
      // The odds that count are the ones at the start of the attack.
      if (!(a.siege && a.siege[0] === m[1] && a.siege[1] === m[2])) odds = forecast(a, m[1], m[2]).chance;
      if (b.owner[m[2]] !== YOU) return;
      if (odds <= 0.4) longshots++;
      if (map.hills.has(m[2]) || map.homes.includes(m[2])) climbs++;
    }
    if (m[0] === 'end' && a.round === 5) {
      const n = [0, 1, 2].map((x) => landsOf(b, x).length);
      lastAtFive = !b.out.length && n[0] < n[1] && n[0] < n[2];
    }
  });
  const sc = score(end, YOU);
  const won = end.won === YOU, points = !map.death; // a death match has no points, so it leaves those records alone
  return {
    finished: old.finished + 1, daily: old.daily + (daily ? 1 : 0), free: old.free + (daily ? 0 : 1),
    wins: old.wins + (won ? 1 : 0), best: points ? Math.max(old.best, sc.total) : old.best, crowned: old.crowned + (points && sc.crown ? 1 : 0),
    towns: points ? Math.max(old.towns, sc.townCount) : old.towns, beaten: old.beaten + end.beat[YOU],
    conquests: old.conquests + (won && end.out.length === 2 ? 1 : 0),
    longshots: old.longshots + longshots, climbs: old.climbs + climbs,
    comeback: old.comeback + (won && lastAtFive ? 1 : 0), noCards: old.noCards + (won && !cards ? 1 : 0),
    storm: old.storm + (won && map.level === 5 ? 1 : 0), juniper: old.juniper + (beatJuniper ? 1 : 0),
    trades: old.trades + trades, lastStanding: old.lastStanding + (won && map.death ? 1 : 0), omens: old.omens + (won && map.rules.id === 'omen' ? 1 : 0),
  };
}
export const BADGES = [
  { id: 'dicemarch.first', name: 'First march', text: 'Finish a battle.', goal: 1, value: (c) => c.game.finished },
  { id: 'dicemarch.win', name: 'Flag on the hill', text: 'Win an island.', goal: 1, value: (c) => c.game.wins },
  { id: 'dicemarch.win10', name: 'Old hand', text: 'Win 10 islands.', goal: 10, value: (c) => c.game.wins },
  { id: 'dicemarch.crown', name: 'Crowned', text: 'Finish a battle holding the crown.', goal: 1, value: (c) => c.game.crowned },
  { id: 'dicemarch.towns', name: 'Talk of the towns', text: 'Finish holding 4 towns.', goal: 4, value: (c) => c.game.towns },
  { id: 'dicemarch.rival', name: 'One down', text: 'Knock out a rival.', goal: 1, value: (c) => c.game.beaten },
  { id: 'dicemarch.all', name: 'The whole island', text: 'Knock out both rivals.', goal: 1, value: (c) => c.game.conquests },
  { id: 'dicemarch.standing', name: 'Last one standing', text: 'Win a death match.', goal: 1, value: (c) => c.game.lastStanding },
  { id: 'dicemarch.traded', name: 'Cashed in', text: 'Trade in 10 sets of cards.', goal: 10, value: (c) => c.game.trades },
  { id: 'dicemarch.omens', name: 'Good omens', text: 'Win by Omen rules.', goal: 1, value: (c) => c.game.omens },
  { id: 'dicemarch.longshot', name: 'Against the odds', text: 'Win 5 attacks with a 40% chance or less.', goal: 5, value: (c) => c.game.longshots },
  { id: 'dicemarch.climb', name: 'Uphill all the way', text: 'Take 10 hills or keeps.', goal: 10, value: (c) => c.game.climbs },
  { id: 'dicemarch.sixty', name: 'Sixty points', text: 'Score 60 in one battle.', goal: 60, value: (c) => c.game.best },
  { id: 'dicemarch.eighty', name: 'Eighty points', text: 'Score 80 in one battle.', goal: 80, value: (c) => c.game.best },
  { id: 'dicemarch.juniper', name: 'Outfoxed Juniper', text: 'Match or beat Juniper’s score.', goal: 1, value: (c) => c.game.juniper },
  { id: 'dicemarch.comeback', name: 'From behind', text: 'Win after having the least land in round 5.', goal: 1, value: (c) => c.game.comeback },
  { id: 'dicemarch.nocards', name: 'Plain dealing', text: 'Win without using a card.', goal: 1, value: (c) => c.game.noCards },
  { id: 'dicemarch.storm', name: 'Storm rider', text: 'Win on a Storm island.', goal: 1, value: (c) => c.game.storm },
];
