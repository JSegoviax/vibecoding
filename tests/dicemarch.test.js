// Dicemarch's rules, rivals, islands and streaks. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newStreak, markDay, viewStreak } from '../src/daily/streak.js';
import { award, SITE_BADGES } from '../src/daily/achievements.js';
import { checkEntry, makeLocalTable, rank } from '../src/daily/table.js';
import { makeStore } from '../src/daily/store.js';
import { pickName, isTableName, FIRST, SECOND } from '../src/daily/profile.js';
import { fromIndex, dayIndex } from '../src/daily/day.js';
import * as E from '../src/dicemarch/engine.js';
import * as G from '../src/dicemarch/game.js';
import { bestTrade, playHouse, rivalTurn } from '../src/dicemarch/minds.js';
import { CLASSIC, FIRST as FIRST_RULESET, OMEN } from '../src/dicemarch/rulesets.js';
import { fitsThumb, makeShape, narrowest, CHANNEL } from '../src/dicemarch/shape.js';
import { siegeOdds } from '../src/dicemarch/odds.js';
const D = (n) => fromIndex(dayIndex('2026-12-26') + n);
const run = (...days) => days.reduce((s, d) => markDay(s, D(d)).streak, newStreak());

test('streak grows by day and ignores a second game that day', () => {
  assert.equal(run(0, 1, 2).run, 3); assert.equal(run(0, 0, 1).run, 2); assert.equal(run(0, 0).days, 1);
});
test('a rest day covers one missed day, two missed days restart but keep the best', () => {
  const a = markDay(run(0, 1), D(3)); assert.equal(a.streak.run, 3); assert.equal(a.restUsed, 1); assert.equal(a.streak.rest, 0);
  const b = markDay(a.streak, D(6)); assert.equal(b.streak.run, 1); assert.equal(b.streak.longest, 3); assert.equal(b.streak.days, 4); assert.ok(b.restarted);
});
test('seven days earn a rest day, never more than three', () => {
  assert.equal(run(0, 1, 2, 3, 4, 5, 6).rest, 2); assert.equal(run(...Array(40).keys()).rest, 3);
});
test('the shown run survives a covered gap and a clock set backwards does nothing', () => {
  const s = run(0, 1); assert.equal(viewStreak(s, D(3)).run, 2); assert.equal(viewStreak(s, D(4)).run, 0);
  assert.equal(markDay(s, D(0)).counted, false);
});
test('streaks cross months, years and clock changes', () => {
  let s = newStreak(); for (let i = 0; i < 400; i++) s = markDay(s, fromIndex(dayIndex('2027-01-01') + i)).streak; assert.equal(s.run, 400);
});
test('badges are earned once and kept', () => {
  const c = { streak: { days: 1, longest: 1 }, site: {}, game: {} };
  const a = award(SITE_BADGES, c, {}, D(0)); assert.deepEqual(a.fresh.map((b) => b.id), ['site.first']);
  assert.equal(award(SITE_BADGES, c, a.earned, D(1)).fresh.length, 0);
});
test('every badge id is unique', () => { const ids = SITE_BADGES.concat(G.BADGES).map((b) => b.id); assert.equal(new Set(ids).size, ids.length); });
test('names only come from the lists', () => {
  for (let i = 0; i < 200; i++) assert.ok(isTableName(pickName('x' + i)));
  assert.ok(!isTableName('Rude Word')); assert.ok(!isTableName('<b>Mossy</b> Otter')); assert.equal(new Set(FIRST).size * new Set(SECOND).size, 900);
});
const day = '2026-12-26', map = G.dailyMap(day), good = playHouse(map, 't', 'steady', [1, 2]).moves, entry = { name: 'Mossy Otter', day, moves: good, rules: 'classic', v: 6 };
test('the table works out scores itself and refuses bad entries', () => {
  const r = checkEntry({ ...entry, score: 9999 }, G.referee, day); assert.ok(r.ok); assert.ok(r.score < 250);
  const bad = (x) => assert.equal(checkEntry({ ...entry, ...x }, G.referee, day).ok, false);
  bad({ name: 'A Rude' }); bad({ v: 4 }); bad({ rules: 'first' }); bad({ rules: 'omen' }); bad({ rules: 'toString' }); bad({ day: '2026-12-20' }); bad({ moves: good.slice(0, 9) }); bad({ moves: [['hit', 0, 30]] }); bad({ moves: 'x' });
  bad({ moves: [['add', 0, 1e9]] }); bad({ moves: [['add', 0, -5]] }); bad({ moves: good.concat([['end']]) }); bad({ moves: [null] }); bad({ moves: [['card', 'levy']] }); bad({ moves: [['add', 0.5, 1]] });
});
test('only the first try of the day counts', () => {
  const t = makeLocalTable(makeStore(null), 'g', G.referee); assert.ok(t.post(entry, day).first); assert.equal(t.post(entry, day).first, false);
});
test('ranking shares places on ties', () => { assert.deepEqual(rank([{ score: 5 }, { score: 9 }, { score: 5 }, { score: 1 }]).map((r) => r.place), [1, 2, 2, 4]); });
test('a broken or full browser store never stops play', () => {
  const s = makeStore({ getItem() { throw 1; }, setItem() { throw 1; } }); s.write('a', { b: 1 }); assert.deepEqual(s.read('a', 0), { b: 1 }); assert.equal(s.works, false);
});
test('500 days of maps are sound and the three starts are equal', () => {
  for (let i = 0; i < 500; i++) {
    const m = G.dailyMap(D(i));
    assert.ok(m.cells.length === 37); assert.equal(m.homes.length, 3); assert.equal(m.towns.size, 9); assert.equal(m.hills.size, 9);
    const look = (h) => { // rings of troops around each start must match
      const seen = new Map([[h, 0]]), q = [h]; while (q.length) { const c = q.shift(); for (const n of m.near[c]) if (!seen.has(n)) { seen.set(n, seen.get(c) + 1); q.push(n); } }
      return [...seen].map(([c, d]) => d + ':' + m.troops[c] + (m.towns.has(c) ? 't' : '') + (m.hills.has(c) ? 'h' : '')).sort().join();
    };
    assert.equal(look(m.homes[0]), look(m.homes[1])); assert.equal(look(m.homes[1]), look(m.homes[2]));
  }
});
test('same day, same everything', () => { assert.equal(G.referee(day, good, 6, 'classic').score, G.referee(day, good, 6, 'classic').score); assert.deepEqual(G.houseScores(map), G.houseScores(G.dailyMap(day))); });

// ---- Both sides roll ----
test('the stated chance matches how often attacks really win, and every roll follows the rules', () => {
  // Every attack here is rolled until it's decided, because that is what the stated chance is about.
  const bins = Array.from({ length: 10 }, () => [0, 0, 0]); let fights = 0, ties = 0;
  for (let i = 0; i < 220; i++) {
    let s = E.newGame(E.makeMap('fc' + i, 1 + (i % 5), { rules: i % 2 ? OMEN : CLASSIC }));
    while (!s.over) {
      const { moves } = rivalTurn(s, { style: ['bold', 'rookie', 'steady'][s.seat], think: [0, 0] }), seat = s.seat;
      for (const m of moves) {
        if (m[0] === 'hit' && !s.siege) {
          const [, a, b] = m, said = E.forecast(s, a, b).chance; let t = s, last;
          do {
            const f = E.forecast(t, a, b), r = E.battle(t, a, b), u = E.act(t, m); last = r;
            assert.equal(r.attackDice.length, Math.min(3, t.troops[a] - 1)); assert.equal(r.defendDice.length, f.dice[1]); assert.ok(r.attackDice.concat(r.defendDice).every((d) => d >= 1 && d <= 6));
            for (const l of [r.attackDice, r.defendDice]) assert.deepEqual(l, [...l].sort((x, y) => y - x));
            assert.equal(r.pairs.length, Math.min(2, r.attackDice.length, r.defendDice.length, t.troops[b]));
            r.pairs.forEach((p, k) => { assert.deepEqual([p.a, p.d], [r.attackDice[k], r.defendDice[k]]); assert.equal(p.won, p.a > p.d); if (p.a === p.d) ties++; });
            assert.equal(r.lost, r.pairs.filter((p) => !p.won).length); assert.equal(r.killed + r.lost, r.pairs.length);
            assert.equal(t.troops[a] + t.troops[b] - r.pairs.length, u.troops[a] + u.troops[b]); // nobody appears or vanishes
            assert.equal(u.marches, t.siege ? t.marches : t.marches - 1); assert.equal(u.owner[b] === seat, r.win); if (!r.win) assert.deepEqual([u.troops[a], u.troops[b]], [r.left, r.held]);
            t = u;
          } while (!last.done);
          fights++; const k = bins[Math.min(9, said * 10 | 0)]; k[0]++; k[1] += said; k[2] += last.win;
        }
        s = E.act(s, m); assert.ok(s.troops.every((t) => Number.isInteger(t) && t >= 1));
      }
    }
  }
  assert.ok(fights > 9000 && ties > 1000, fights + ' ' + ties); for (const [n, p, w] of bins) if (n > 300) assert.ok(Math.abs(p / n - w / n) < 3.5 * Math.sqrt(0.25 / n), `said ${(p / n).toFixed(3)}, was ${(w / n).toFixed(3)} of ${n}`);
});
test('with no adjustments the odds are the known odds of 3 dice against 2, ties to the defender', () => {
  for (const [a, d, p] of [[1, 1, 15 / 36], [3, 1, 0.9164], [3, 2, 0.6560], [5, 5, 0.5062], [10, 10, 0.5675]]) assert.ok(Math.abs(siegeOdds(a, d, 0).chance - p) < 0.002, `${a} against ${d}: ${siegeOdds(a, d, 0).chance}`);
  for (let a = 1; a < 9; a++) for (let d = 1; d < 9; d++) for (let x = 0; x < 3; x++) { const c = siegeOdds(a, d, x).chance; assert.ok(siegeOdds(a, d, x + 1).chance < c && siegeOdds(a + 1, d, x).chance > c && siegeOdds(a, d, x, true).chance > c && siegeOdds(a, d, x, false, true).chance >= c); }
});
test('hills, keeps, high walls and cards change the dice as they say, for the whole attack', () => {
  const s = E.newGame(map), hill = [...map.hills][0], plain = map.cells.findIndex((_, i) => !map.hills.has(i) && !map.homes.includes(i)), keep = map.homes[1];
  const dice = (b, x = {}, n = 2, k = 6) => { const a = map.near[b][0], t = { ...s, ...x, troops: s.troops.map((y, i) => (i === a ? k : i === b ? n : y)) }; return E.forecast(t, a, b).dice; };
  assert.deepEqual(dice(plain), [3, 2]); assert.deepEqual(dice(hill), [3, 3]); assert.deepEqual(dice(keep), [3, 4]); assert.deepEqual(dice(plain, {}, 1), [3, 1]); assert.deepEqual(dice(plain, {}, 9), [3, 2]);
  assert.deepEqual(dice(plain, {}, 2, 2), [1, 2]); assert.deepEqual(dice(plain, {}, 2, 3), [2, 2]); assert.deepEqual(dice(plain, {}, 2, 4), [3, 2]);
  const walls = [...s.walls]; walls[plain] = 0; assert.deepEqual(dice(plain, { walls }), [3, 3]); assert.deepEqual(dice(hill, { still: true }), [3, 2]); assert.deepEqual(dice(plain, { still: true }, 1), [3, 1]);
  // Both cards last until the attack ends, then they're spent.
  for (let k = 0, long = 0; k < 60 && long < 5; k++) {
    let t = { ...s, muster: 0, die: k, six: true, still: true, troops: s.troops.map((y, i) => (i === map.homes[0] ? 9 : 9)) }; const a = map.homes[0], b = map.near[a].find((n) => t.owner[n] !== 0); if (b === undefined) break; let n = 0;
    do { const r = E.battle(t, a, b); assert.equal(r.attackDice[0], 6); assert.equal(r.defendDice.length, Math.max(1, Math.min(2, t.troops[b]) + (map.hills.has(b) ? 1 : 0) - 1)); t = E.act(t, ['hit', a, b]); n++; } while (t.siege);
    assert.ok(!t.six && !t.still); if (n > 1) long++;
  }
});
test('an attack can be rolled on or stopped, and anything else ends it', () => {
  const a = map.homes[0]; let s = E.newGame(map); s = { ...s, muster: 0, troops: s.troops.map(() => 9) }; const b = map.near[a].find((n) => s.owner[n] !== 0), t = E.act(s, ['hit', a, b]);
  assert.deepEqual(t.siege, [a, b]); assert.equal(t.marches, s.marches - 1); assert.equal(E.act(t, ['hit', a, b]).marches, t.marches);
  const u = E.act(t, ['stop']); assert.equal(u.siege, null); assert.deepEqual(u.troops, t.troops); assert.throws(() => E.act(u, ['stop'])); assert.equal(E.act(u, ['hit', a, b]).marches, t.marches - 1); // coming back is a new attack
  assert.equal(E.act(t, ['end']).siege, null); assert.throws(() => E.act({ ...u, marches: 0 }, ['hit', a, b])); assert.ok(E.act({ ...t, marches: 0 }, ['hit', a, b]));
});
test('roll number 7 meets the same dice whoever makes it, so days can be compared', () => {
  const many = map.troops.map(() => 9), s = { ...E.newGame(map), troops: many, die: 6 }, t = { ...E.newGame(G.dailyMap(day)), troops: many, die: 6, seat: 2 }, [a, b] = [0, map.near[0][0]], [c, d] = [20, map.near[20][0]];
  assert.deepEqual(E.battle(s, a, b).attackDice, E.battle(t, c, d).attackDice); assert.equal(map.hills.has(b) + 2 * map.homes.includes(b), map.hills.has(d) + 2 * map.homes.includes(d)); assert.deepEqual(E.battle(s, a, b).defendDice, E.battle(t, c, d).defendDice);
});
test('rivals and house players never peek: other dice behind the scenes, same decisions', () => {
  let tried = 0;
  for (let i = 0; i < 40; i++) for (const plan of [['steady', 0], ['steady', 5], ['bold', 3], ['rookie', 0]]) {
    let s = E.newGame(E.makeMap('peek' + i, 3)); for (let k = 0; k < i % 7; k++) if (!s.over) s = rivalTurn(s, { style: 'steady', think: [0, 0] }).state;
    if (s.over) continue;
    const turn = (luck) => rivalTurn({ ...s, map: { ...s.map, luck } }, { style: plan[0], think: [plan[1], 4] }).moves, A = turn('one' + i), B = turn('two' + i);
    const first = A.findIndex((m) => m[0] === 'hit'), upTo = first < 0 ? A.length : first + 1; assert.deepEqual(A.slice(0, upTo), B.slice(0, upTo)); tried++;
  }
  assert.ok(tried > 120);
});
test('moving some troops works, moving too many or none doesn’t; no number moves everyone', () => {
  let s = E.newGame(map); const [a, b] = [map.homes[0], map.near[map.homes[0]].find((n) => s.owner[n] === 0)]; s = E.act(s, ['add', a, s.muster]); const n = s.troops[a], m = s.troops[b];
  const t = E.act(s, ['go', a, b, 2]); assert.equal(t.troops[a], n - 2); assert.equal(t.troops[b], m + 2); assert.ok(t.moved);
  for (const bad of [0, -1, n, 1.5, '2', null, NaN]) assert.throws(() => E.act(s, ['go', a, b, bad]));
  assert.equal(E.act(s, ['go', a, b]).troops[a], 1); assert.throws(() => E.act(t, ['go', a, b, 1]));
});
test('sharing out after a win: one at least in each land, only once, only right away', () => {
  let s = E.newGame(map), won = null; s = { ...s, muster: 0, troops: s.troops.map((n, i) => (s.owner[i] === 0 ? 8 : n)) };
  for (let i = 0; i < 40 && !won; i++) { const t = { ...s, die: i }, a = E.landsOf(t, 0).find((x) => map.near[x].some((n) => t.owner[n] !== 0)), b = map.near[a].find((n) => t.owner[n] !== 0); if (a === undefined) continue; let u = t; do u = E.act(u, ['hit', a, b]); while (u.siege); if (u.split) won = { a, b, s: u, left: u.troops[b] }; }
  const { a, b, left } = won, all = won.s.troops[a] + won.s.troops[b]; assert.deepEqual(won.s.split, [a, b]);
  for (let n = 1; n <= left; n++) { const t = E.act(won.s, ['in', n]); assert.equal(t.troops[b], n); assert.equal(t.troops[a], all - n); assert.ok(t.troops[a] >= 1); assert.throws(() => E.act(t, ['in', 1])); }
  for (const bad of [0, left + 1, 1.5, '1', undefined, null, -2]) assert.throws(() => E.act(won.s, ['in', bad]));
  const end = E.act(won.s, ['end']); assert.equal(end.troops[b], left); assert.equal(end.split, null); assert.throws(() => E.act(E.newGame(map), ['in', 1]));
});
test('rivals share out their troops after a win too', () => {
  let n = 0; for (let i = 0; i < 30; i++) { let s = E.newGame(E.makeMap('sh' + i, 3)); while (!s.over) { const t = rivalTurn(s, { style: 'steady' }); n += t.moves.filter((m) => m[0] === 'in').length; s = t.state; } }
  assert.ok(n > 30);
});
test('on 365 daily islands every land fits a thumb and lands that can’t fight have clear water between', () => {
  let short = 99;
  for (let i = 0; i < 365; i++) {
    const m = G.dailyMap(D(i)), sh = makeShape(m); assert.ok(fitsThumb(m, sh), D(i)); assert.ok(narrowest(m, sh) >= CHANNEL, D(i));
    const pairs = sh.borders.filter((b) => b.b >= 0); assert.equal(pairs.length, m.near.flat().length / 2); // one drawn border per pair that can fight, and no others
    for (const b of pairs) { assert.ok(m.near[b.a].includes(b.b)); const p = b.d.slice(1).split('L').map((x) => x.split(' ').map(Number)); short = Math.min(short, p.slice(1).reduce((l, q, k) => l + Math.hypot(q[0] - p[k][0], q[1] - p[k][1]), 0)); }
  }
  assert.ok(short > 14, 'shortest shared border ' + short.toFixed(1));
});

// ---- Two sets of rules, and death matches ----
const give = (s, seat, cards) => ({ ...s, hands: s.hands.map((h, i) => (i === seat ? cards : h)) });
test('matches saved under the first rules still replay exactly', () => {
  for (const m of JSON.parse(readFileSync(new URL('./dicemarch-first-rules.json', import.meta.url)))) {
    const set = G.rulesOf(m); assert.equal(set, FIRST_RULESET); const end = G.replay(G.dailyMap(m.day, set), m.moves);
    assert.equal(end.owner.join(), m.owner); assert.equal(end.troops.join(), m.troops); assert.equal(G.referee(m.day, m.moves, m.v).score, m.score);
  }
  assert.equal(G.rulesOf({ v: 4 }), null); assert.equal(G.rulesOf({ v: 6, rules: 'nope' }), null); assert.equal(G.rulesOf({ v: 6, rules: 'omen' }), OMEN);
});
test('trade-ins grow as in Risk, for everyone at the table', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(E.tradeWorth), [4, 6, 8, 10, 12, 15, 20, 25]);
  const set = ['foot:0', 'foot:1', 'foot:2']; let s = give(E.newGame(map), 0, set), n = s.muster; s = E.act({ ...s, trades: 3 }, ['trade', ...set]); assert.equal(s.muster, n + 10); assert.equal(s.trades, 4); assert.deepEqual(s.hands[0], []);
});
test('a Classic set is three of a kind or one of each, and a wild card fills any gap', () => {
  const ok = (k) => CLASSIC.isSet(k.split(' '));
  for (const k of ['foot foot foot', 'foot horse cannon', 'wild foot foot', 'wild foot horse', 'wild wild cannon', 'wild wild wild']) assert.ok(ok(k), k);
  for (const k of ['foot foot horse', 'cannon horse cannon']) assert.ok(!ok(k), k);
  const s = give(E.newGame(map), 0, ['foot:1', 'foot:2', 'horse:3', 'foot:4']); assert.throws(() => E.act(s, ['trade', 'foot:1', 'foot:2', 'horse:3'])); assert.throws(() => E.act(s, ['trade', 'foot:1', 'foot:1', 'foot:2'])); assert.throws(() => E.act(s, ['trade', 'foot:1', 'foot:2'])); assert.throws(() => E.act(s, ['trade', 'foot:1', 'foot:2', 'foot:9'])); assert.throws(() => E.act(s, ['card', 'foot:1']));
  assert.deepEqual(bestTrade(s).cards, ['foot:1', 'foot:2', 'foot:4']);
});
test('a card you trade in puts two troops on its land only if you own it', () => {
  for (const rules of [CLASSIC, OMEN]) {
    const m = E.makeMap('own', 3, { rules }), k = Object.keys(rules.cards)[0], s0 = E.newGame(m), [a, b] = E.landsOf(s0, 0), c = E.landsOf(s0, 1)[0], cards = [a, c, a].map((l) => k + ':' + l), s = E.act(give(s0, 0, cards.concat(k + ':' + b)), ['trade', ...cards]);
    assert.equal(s.troops[a], s0.troops[a] + 4); assert.equal(s.troops[b], s0.troops[b]); assert.equal(s.troops[c], s0.troops[c]); assert.equal(s.muster, s0.muster + 4);
  }
});
test('Classic trades come before the first attack, Omen trades any time, and five cards have to be traded', () => {
  for (const rules of [CLASSIC, OMEN]) {
    const m = E.makeMap('when', 3, { rules }), k = Object.keys(rules.cards)[0], cards = [1, 2, 3].map((l) => k + ':' + l), a = m.homes[0], base = E.newGame(m), b = m.near[a].find((n) => base.owner[n] !== 0);
    let s = give({ ...base, muster: 0, troops: base.troops.map((n, i) => (i === a ? 9 : n)) }, 0, cards); s = E.act(s, ['hit', a, b]); while (s.siege) s = E.act(s, ['hit', a, b]);
    if (rules === OMEN) assert.equal(E.act(s, ['trade', ...cards]).hands[0].length, 0); else assert.throws(() => E.act(s, ['trade', ...cards]), /before you attack/);
    const full = give(base, 0, cards.concat(cards.slice(0, 2))); assert.throws(() => E.act(full, ['add', a, 1]), /Trade in/); assert.equal(E.act(E.act(full, ['trade', ...cards]), ['add', a, 1]).troops[a], base.troops[a] + 1);
  }
});
test('knocking a rival out brings their cards, and too many are traded at once', () => {
  const base = E.newGame(map), a = map.homes[0], b = map.near[a].find((n) => map.owner[n] !== 0);
  let s = { ...base, muster: 0, owner: base.owner.map((o, i) => (i === b ? 1 : o === 1 ? 2 : o)), troops: base.troops.map((n, i) => (i === a ? 40 : i === b ? 1 : n)), hands: [['foot:1', 'foot:2', 'foot:3'], ['foot:4', 'horse:5', 'foot:6'], []] };
  do s = E.act(s, ['hit', a, b]); while (s.siege); assert.deepEqual(s.out, [1]); assert.equal(s.hands[0].length, 6); assert.deepEqual(s.hands[1], []); assert.ok(E.mustTrade(s)); s = E.act(s, ['in', 5]);
  assert.throws(() => E.act(s, ['end'])); s = E.act(s, ['trade', 'foot:1', 'foot:2', 'foot:3']); assert.equal(s.muster, 4); assert.ok(!E.mustTrade(s));
});
test('death matches end with one side standing, and nobody ever holds up a turn with a full hand', () => {
  const rounds = []; let trades = 0;
  for (let i = 0; i < 80; i++) {
    const m = E.makeMap('dm' + i, 3, { rules: i % 2 ? OMEN : CLASSIC, death: true }); m.watch = true; let s = E.newGame(m);
    while (!s.over) { const seat = s.seat, t = rivalTurn(s, { style: ['steady', 'bold'][(i + seat) % 2], think: [0, 0] }); trades += t.moves.filter((x) => x[0] === 'trade').length; s = t.state; assert.ok(s.round < 100, 'island ' + i); assert.ok(s.over || s.hands[seat].length <= 6); }
    assert.equal(s.out.length, 2); assert.equal(new Set(s.owner.filter((o) => o !== E.NEUTRAL)).size, 1); assert.equal(s.owner.find((o) => o !== E.NEUTRAL), s.won); rounds.push(s.round);
  }
  rounds.sort((x, y) => x - y); assert.ok(rounds[40] < 16, 'half end by round ' + rounds[40]); assert.ok(trades > 150);
});
test('a death match is over for you when your last land falls', () => {
  let lost = 0; for (let i = 0; i < 12; i++) { const end = playHouse(G.freeMap(i, 5, CLASSIC, true), 'pip', 'rookie', [0, 0]).state; if (end.out.includes(0)) { lost++; assert.ok(end.over); assert.notEqual(end.won, 0); } } assert.ok(lost > 3);
});
test('an attack only ever comes from a side the border marks show', () => {
  let hits = 0, safe = 0;
  for (const rules of [CLASSIC, OMEN]) for (let n = 0; n < 6; n++) {
    let s = E.newGame(G.freeMap(n, 3, rules, n % 2 > 0));
    for (let t = 0; t < 45 && !s.over; t++) for (const m of rivalTurn(s, { style: 'steady' }).moves) {
      if (m[0] === 'hit') {
        const { open, rivals } = E.facing(s, m[2]);
        if (s.owner[m[2]] >= 0) { hits++; assert.ok(rivals.some(([o, troops]) => o === s.seat && troops >= s.troops[m[1]])); }
        assert.ok(E.facing(s, m[1]).open || E.facing(s, m[1]).rivals.length);
        if (!open && !rivals.length) safe++;
      }
      s = E.act(s, m);
      if (s.over) break;
    }
  }
  assert.ok(hits > 100); assert.equal(safe, 0);
});
