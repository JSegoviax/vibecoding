// What California Tycoon tells the shared system about itself.
import { dayIndex } from '../daily/day.js';
import { LOTS, SPACES } from './board.js';
import { act, actor, hasSet, newGame, RULESETS, worthOf, YOU } from './engine.js';
import { playOut, think } from './minds.js';

export const NAME = 'California Tycoon';
export const ID = 'tycoon';
export const FIRST_DAY = '2026-12-29';
export const dayNumber = (day) => dayIndex(day) - dayIndex(FIRST_DAY) + 1;
export const MODES = {
  boom: { name: 'Boomtown', end: '24 rounds, the richest wins', about: 'You start with two places. Prices boom and crash, and the richest after 24 rounds wins.' },
  classic: { name: 'Classic', end: 'The last one standing wins', about: 'The rules you know. Everyone starts with cash and no land, and it ends when one of you is left.' },
};
export const LEVELS = { 1: 'Easy', 2: 'Fair', 3: 'Tough' };
const RIVALS = { 1: ['rookie', 'rookie'], 2: ['steady', 'steady'], 3: ['sharp', 'sharp'] };
// The week builds up: Monday's rivals are still learning, Sunday's both drive a hard bargain.
const WEEK = [['sharp', 'sharp'], ['rookie', 'steady'], ['steady', 'steady'], ['steady', 'steady'], ['steady', 'steady'], ['steady', 'sharp'], ['sharp', 'steady']];
export const rivalsFor = (day) => WEEK[(dayIndex(day) + 4) % 7];
// A match is its seed, its mode and its two rivals. Everything else follows from your moves.
export const dailySetup = (day) => ({ seed: 'day/' + day, mode: 'boom', rivals: rivalsFor(day) });
export const freeSetup = (n, mode, level) => ({ seed: mode + '/' + n, mode, rivals: RIVALS[level] });
export const begin = (setup) => ({ ...newGame(setup.seed, RULESETS[setup.mode]), styles: ['steady', ...setup.rivals] });
// Whether it's the computer's move: a rival's turn, or anybody's once you're out.
export const theirs = (s) => !s.over && (s.out.includes(YOU) || actor(s) !== YOU);
export const versionOf = (mode) => (RULESETS[mode] ? RULESETS[mode].v : null);

// Replays your moves. Rivals work out their own, so yours are the whole record.
export function replay(setup, moves, watch) {
  let s = begin(setup);
  const step = (m) => { const before = s; s = act(s, m); if (watch) watch(before, m, s); };
  const rest = () => { while (theirs(s)) step(think(s)); };
  rest();
  for (const m of moves) { if (s.over) throw new Error('Past the end'); step(m); rest(); }
  return s;
}
export const score = (s) => (s.out.includes(YOU) ? 0 : Math.round(worthOf(s, YOU)));
export function referee(day, moves, v, mode) {
  if (mode !== 'boom' || v !== versionOf(mode)) throw new Error('Other rules');
  const end = replay(dailySetup(day), moves);
  if (!end.over) throw new Error('Not finished');
  return { score: score(end) };
}
export const HOUSE = [
  { id: 'pip', name: 'Pip', about: 'still learning', style: 'rookie' },
  { id: 'bramble', name: 'Bramble', about: 'solid and careful', style: 'steady' },
  { id: 'juniper', name: 'Juniper', about: 'thinks ahead', style: 'sharp' },
];
export const houseScores = (setup) => HOUSE.map((h) => ({ id: h.id, name: h.name, about: h.about, house: true, score: score(playOut(setup.seed, [h.style, ...setup.rivals], RULESETS[setup.mode])) })).sort((a, b) => a.score - b.score);
export const starsFor = (total, house) => (total > 0 ? house.filter((h) => total >= h.score).length : 0);

export const newStats = () => ({ finished: 0, daily: 0, wins: 0, boomWins: 0, classicWins: 0, best: 0, deals: 0, sets: 0, towers: 0, bigRent: 0, burgers: 0, cashedIn: 0, beaten: 0, comeback: 0, juniper: 0, tough: 0 });
export function addResult(old, setup, moves, { daily, beatJuniper }) {
  const top = RULESETS[setup.mode].top, held = new Set();
  let deals = 0, towers = 0, bigRent = 0, burgers = 0, cashedIn = 0, half = null;
  const end = replay(setup, moves, (a, m, b) => {
    for (const l of b.log) {
      if (l[0] === 'deal' && (l[1].from === YOU || l[1].to === YOU)) deals++;
      if (l[0] === 'built' && l[1] === YOU && l[3] === top) towers++;
      if (l[0] === 'rent' && l[4] === YOU) bigRent = Math.max(bigRent, l[3]);
      if (l[0] === 'sold' && l[1] === YOU && SPACES[l[2]].kind === 'hood' && a.mood[SPACES[l[2]].d] === 'boom') cashedIn++;
    }
    burgers = Math.max(burgers, LOTS.filter((i) => SPACES[i].kind === 'burger' && b.owner[i] === YOU).length);
    for (let d = 0; d < 8; d++) if (hasSet(b, d, YOU)) held.add(d);
    if (!half && b.round === 12) half = [0, 1, 2].map((x) => worthOf(b, x));
  });
  const won = end.won === YOU, boom = setup.mode === 'boom', total = score(end);
  return {
    finished: old.finished + 1, daily: old.daily + (daily ? 1 : 0), wins: old.wins + (won ? 1 : 0), boomWins: old.boomWins + (won && boom ? 1 : 0), classicWins: old.classicWins + (won && !boom ? 1 : 0),
    best: boom ? Math.max(old.best, total) : old.best, deals: old.deals + deals, sets: Math.max(old.sets, held.size), towers: old.towers + towers, bigRent: Math.max(old.bigRent, bigRent), burgers: Math.max(old.burgers, burgers),
    cashedIn: old.cashedIn + cashedIn, beaten: old.beaten + end.out.filter((x) => x !== YOU).length, comeback: old.comeback + (won && half && half[0] < half[1] && half[0] < half[2] ? 1 : 0),
    juniper: old.juniper + (beatJuniper ? 1 : 0), tough: old.tough + (won && setup.rivals.every((r) => r === 'sharp') ? 1 : 0),
  };
}
const badge = (id, name, text, goal, value) => ({ id: 'tycoon.' + id, name, text, goal, value: (c) => c.game[value] });
export const BADGES = [
  badge('first', 'Moving in', 'Finish a match.', 1, 'finished'),
  badge('win', 'Local legend', 'Win a match.', 1, 'wins'),
  badge('win10', 'Tycoon', 'Win 10 matches.', 10, 'wins'),
  badge('classic', 'Last one standing', 'Win a Classic match.', 1, 'classicWins'),
  badge('boom', 'Boomtown mayor', 'Win a Boomtown match.', 1, 'boomWins'),
  badge('set', 'The whole block', 'Own every place in a district.', 1, 'sets'),
  badge('sets3', 'Three blocks', 'Own three whole districts in one match.', 3, 'sets'),
  badge('burgers', 'Secret sauce', 'Own all four Quick Cali Burgers.', 4, 'burgers'),
  badge('tower', 'Room with a view', 'Build 10 towers.', 10, 'towers'),
  badge('deals', 'Let’s make a deal', 'Close 25 trades.', 25, 'deals'),
  badge('rent', 'Rent is due', 'Collect $1M in one rent.', 1000, 'bigRent'),
  badge('sold', 'Sold at the top', 'Sell 5 places during a boom.', 5, 'cashedIn'),
  badge('three', 'Three million', 'Finish Boomtown worth $3M.', 3000, 'best'),
  badge('five', 'Five million', 'Finish Boomtown worth $5M.', 5000, 'best'),
  badge('out', 'Closing time', 'See 5 rivals go broke.', 5, 'beaten'),
  badge('comeback', 'From behind', 'Win after being last in round 12.', 1, 'comeback'),
  badge('juniper', 'Outfoxed Juniper', 'Match or beat Juniper’s daily score.', 1, 'juniper'),
  badge('tough', 'Tough crowd', 'Win against two tough rivals.', 1, 'tough'),
];
