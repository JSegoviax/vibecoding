// Online matches of Dicemarch: every browser has to get the same match out of the same rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { canTrade, forecast, landsOf, tradeWorth } from '../src/dicemarch/engine.js';
import { bestTrade } from '../src/dicemarch/minds.js';
import { begin, replayRows, take } from '../src/dicemarch/online.js';
import { cleanCode, makeKeys, newKey } from '../src/dicemarch/match.js';
import { makeStore } from '../src/daily/store.js';
import { makeRng } from '../src/daily/rng.js';

const seats = (...list) => list.map((seat) => ({ seat }));
const match = (seed, people, more = {}) => ({ seed: String(seed), rules: 'classic', death: false, people: seats(...people), ...more });
const board = (m) => JSON.stringify([m.s.owner, m.s.troops, m.s.round, m.s.seat, m.s.hands, m.s.walls, m.s.out, m.s.over, m.s.won, m.computer]);

// One row of a person who plays at random but by the rules: a few free moves, then a roll or the end of the turn.
function someRow(s, rng) {
  const me = s.seat, moves = [], near = s.map.near;
  const own = landsOf(s, me), t = canTrade(s) && bestTrade(s);
  if (s.split && rng.int(2)) moves.push(['in', 1 + rng.int(s.troops[s.split[1]])]);
  let troops = s.troops.slice(), muster = s.muster;
  if (moves.length) { const [a, b] = s.split, n = moves[0][1]; troops[a] += troops[b] - n; troops[b] = n; }
  if (t && (rng.int(2) || s.hands[me].length >= 5)) return { moves: [['trade', ...t.cards]], more: true };
  if (muster) { const at = rng.pick(own); moves.push(['add', at, muster]); troops[at] += muster; }
  const hits = own.flatMap((a) => (troops[a] > 1 ? near[a].filter((b) => s.owner[b] !== me).map((b) => ['hit', a, b]) : [])).filter(([, a, b]) => forecast({ ...s, troops }, a, b).chance > 0.3);
  if (s.siege && rng.int(4)) moves.push(['hit', ...s.siege]);
  else if (hits.length && s.marches > 0 && rng.int(6)) moves.push(rng.pick(hits));
  else moves.push(['end']);
  return { moves };
}

for (const [rules, death] of [['classic', false], ['classic', true], ['omen', false], ['omen', true]]) test(`${rules}${death ? ' death' : ''} matches of 2 and 3 people play out the same from the same rows, whoever comes and goes`, () => {
  let finished = 0, covered = 0, quits = 0;
  for (let g = 0; g < 14; g++) {
    const rng = makeRng(rules + death + g), people = g % 2 ? [0, 1, 2] : [[0, 1], [1, 2], [0, 2]][g % 3], info = match(100 + g, people, { rules, death }), rows = [];
    let m = begin(info), n = 0;
    const add = (seat, kind, moves) => { const row = [++n, seat, kind, moves, 'luck' + g + '/' + n]; rows.push(row); const got = take(m, row); m = got.match; return got; };
    while (!m.s.over && n < 2500) {
      const seat = m.s.seat, r = rng.int(60);
      if (m.computer[seat]) { // everyone who's still in is away: the match waits for one of them
        const back = people.filter((i) => !m.gone[i] && !m.s.out.includes(i)); assert.ok(back.length); assert.ok(back.every((i) => m.computer[i])); add(back[0], 'back', []); continue;
      }
      if (r === 0) { const other = people.find((i) => i !== seat); assert.ok(add(other, 'cover', seat).counted || m.gone[other]); covered++; continue; }
      if (r === 1) { const who = people.filter((i) => m.computer[i] && !m.gone[i]); if (who.length) { add(rng.pick(who), 'back', []); continue; } }
      if (r === 2 && n > 12 && !rng.int(2)) { add(rng.pick(people.filter((i) => !m.gone[i])), 'quit', []); quits++; continue; }
      const row = someRow(m.s, rng);
      const got = row.more ? tradeAndEnd(m, row.moves[0], seat, add) : add(seat, 'play', row.moves); assert.ok(got.counted, JSON.stringify([row.moves, seat]));
      assert.ok(m.s.troops.every((x) => Number.isInteger(x) && x >= 1), 'no land is ever empty');
    }
    if (m.s.over) finished++; else assert.ok(death);
    const again = replayRows(info, JSON.parse(JSON.stringify(rows))); assert.equal(board(again), board(m));
    // Coming in halfway changes nothing.
    const half = rows.slice(0, rows.length >> 1); assert.equal(board(rows.slice(half.length).reduce((x, row) => take(x, row).match, replayRows(info, half))), board(m));
  }
  assert.ok(finished >= 12, finished + ' finished'); assert.ok(covered > 3 && quits > 0, covered + ' covered, ' + quits + ' left');
});
// Trades (twice, if a knock-out filled the hand), puts the troops down, then ends the turn.
function tradeAndEnd(m, first, seat, add) {
  const s = m.s, row = [first], hand = s.hands[seat].slice();
  for (const c of first.slice(1)) hand.splice(hand.indexOf(c), 1);
  const left = { ...s, hands: s.hands.map((h, i) => (i === seat ? hand : h)), trades: s.trades + 1 }, more = hand.length >= 5 && bestTrade(left);
  if (more) row.push(['trade', ...more.cards]);
  return add(seat, 'play', row.concat([['add', landsOf(s, seat)[0], s.muster + tradeWorth(s.trades) + (more ? tradeWorth(s.trades + 1) : 0)], ['end']]));
}

test('rows against the rules count for nothing', () => {
  const m = begin(match(7, [0, 1])), s = m.s, a = landsOf(s, 0).find((i) => s.map.near[i].some((j) => s.owner[j] !== 0)), b = s.map.near[a].find((j) => s.owner[j] !== 0), all = ['add', a, s.muster];
  const no = (row) => { const got = take(m, [1, ...row, 'x']); assert.equal(got.counted, false, JSON.stringify(row)); assert.equal(board(got.match), board(m)); assert.equal(got.match.n, 1); };
  no([1, 'play', [all, ['end']]]); no([2, 'play', [['end']]]); no([0, 'play', [['end']]]); no([0, 'play', [all]]); no([0, 'play', []]); no([0, 'play', null]); no([0, 'play', [null]]); no([0, 'play', ['end']]);
  no([0, 'play', [all, ['hit', a, 99]]]); no([0, 'play', [['add', a, -1], ['end']]]); no([0, 'play', [['add', a, 1e9], ['end']]]); no([0, 'play', [all, ['card', 'levy'], ['end']]]);
  no([1, 'cover', 2]); no([0, 'cover', 1]); no([0, 'back', []]); no([5, 'play', [['end']]]); no([-1, 'quit', []]); no([0, 'dance', []]);
  // Nothing may follow a roll in the same row, or a row could be made to count only when the roll is good.
  no([0, 'play', [all, ['hit', a, b], ['hit', a, b]]]); no([0, 'play', [all, ['hit', a, b], ['end']]]);
  assert.ok(take(m, [1, 0, 'play', [all, ['hit', a, b]], 'x']).counted);
});
test('the dice come from the luck alone, and are fair', () => {
  const m = begin(match(7, [0, 1])), s = m.s, a = landsOf(s, 0).find((i) => s.map.near[i].some((j) => s.owner[j] !== 0)), b = s.map.near[a].find((j) => s.owner[j] !== 0), row = (luck) => [1, 0, 'play', [['add', a, s.muster], ['hit', a, b]], luck];
  assert.equal(board(take(m, row('same')).match), board(take(m, row('same')).match));
  const f = forecast({ ...s, troops: s.troops.map((n, i) => (i === a ? n + s.muster : n)) }, a, b); assert.ok(f.dice[0] === 3);
  let won = 0, rolls = 0; for (let i = 0; i < 4000; i++) { let x = take(m, row('try' + i)).match, k = 1; while (x.s.siege) x = take(x, [++k, 0, 'play', [['hit', a, b]], 'try' + i + '/' + k]).match; rolls += k; if (x.s.owner[b] === 0) won++; }
  assert.ok(Math.abs(won / 4000 - f.chance) < 0.03, won / 4000 + ' of ' + f.chance); assert.ok(rolls > 4000);
});
test('codes are read from whatever people paste', () => {
  for (const t of ['abc234', 'ABC234', ' abc234'.trim(), 'https://boredknightly.com/games/dicemarch/match/ABC234', 'https://boredknightly.com/games/dicemarch/match/abc234?x=1', 'boredknightly.com/games/dicemarch/match/ABC234/']) assert.equal(cleanCode(t), 'ABC234', t);
  for (const t of ['', 'nope', 'https://boredknightly.com/', '<b>']) assert.equal(cleanCode(t), null, t);
  assert.equal(new Set(Array.from({ length: 50 }, newKey)).size, 50); assert.match(newKey(), /^[0-9a-f]{32}$/);
});
test('a browser remembers its seats for two weeks', () => {
  let now = 1e12; const k = makeKeys(makeStore(null), () => now); k.put('AAAAAA', 'one', { who: 'Sam' }); now += 5; k.put('BBBBBB', 'two'); k.put('AAAAAA', 'one'); assert.equal(k.get('AAAAAA'), 'one'); assert.deepEqual(k.list().map((m) => m.who), ['Sam', undefined]);
  k.put('BBBBBB', 'two', { over: true }); assert.equal(k.list().length, 1); now += 15 * 864e5; assert.equal(k.get('AAAAAA'), null); assert.equal(k.list().length, 0);
});
