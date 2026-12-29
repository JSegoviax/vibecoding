import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BURGERS, DISTRICTS, inDistrict, LOTS, SIZE, SPACES } from '../src/landswell/board.js';
import { act, actor, BANK, canBuild, fairDeal, newGame, popSides, priceOf, rentOf, valueOf, ways, worthOf } from '../src/landswell/engine.js';
import { playOut, think } from '../src/landswell/minds.js';

test('the board has forty spaces, 28 of them for sale, in whole districts', () => {
  const count = (k) => SPACES.filter((s) => s.kind === k).length;
  assert.equal(SIZE, 40); assert.equal(LOTS.length, 28);
  assert.deepEqual(['hood', 'burger', 'draw', 'news', 'block', 'fee'].map(count), [22, 4, 2, 3, 3, 2]);
  assert.deepEqual(inDistrict.map((d) => d.length), [2, 3, 3, 3, 3, 3, 3, 2]);
  assert.equal(new Set(SPACES.filter((s) => s.kind === 'hood').map((s) => s.name)).size, 22);
  assert.deepEqual(BURGERS, [5, 15, 25, 35], 'one burger stand in the middle of each side');
  const dear = { LA: 0, NC: 0, OC: 0 }, cheap = { LA: 999, NC: 999, OC: 999 };
  SPACES.filter((s) => s.kind === 'hood').forEach((s) => { const r = DISTRICTS[s.d].region; dear[r] = Math.max(dear[r], s.price); cheap[r] = Math.min(cheap[r], s.price); });
  assert.ok(dear.LA < cheap.NC && dear.NC < cheap.OC, 'Los Angeles, then Nor Cal, then Orange County');
  assert.equal(DISTRICTS[SPACES.find((s) => s.name === 'Brea').d].region, 'OC');
});
test('the same seed and the same moves always give the same match', () => {
  const moves = [], a = playOut('same', ['sharp', 'steady', 'steady'], {}, (_, m) => moves.push(m));
  let s = { ...newGame('same'), styles: ['sharp', 'steady', 'steady'] };
  for (const m of moves) s = act(s, m);
  assert.deepEqual(s.cash, a.cash); assert.deepEqual(s.owner, a.owner); assert.equal(s.won, a.won);
});
test('money and land stay sound through whole matches', () => {
  for (let g = 0; g < 150; g++) {
    playOut('sound' + g, ['steady', 'sharp', 'rookie'], {}, (a, m, b) => {
      assert.ok(b.cash.every((c) => Number.isFinite(c) && c >= 0), `cash after ${m} in ${g}`);
      LOTS.forEach((i) => {
        assert.ok(!b.built[i] || b.owner[i] !== BANK, 'a building with no owner');
        assert.ok(!b.out.includes(b.owner[i]), 'a side that is out still owns land');
      });
      // Trades and auctions move money and land around but never make any.
      if (m[0] === 'yes') assert.equal(b.cash.reduce((x, y) => x + y), a.cash.reduce((x, y) => x + y));
      assert.ok(b.heat.every((h, d) => h >= 0 && h <= 5 && (b.mood[d] !== 'boom' || h === 5)));
    });
  }
});
test('a match lasts 24 rounds, or ends when one side is left', () => {
  for (let g = 0; g < 60; g++) { const s = playOut('len' + g, ['steady', 'steady', 'steady'], {}); assert.ok(s.over && (s.round === 25 || s.out.length === 2)); assert.ok(!s.out.includes(s.won)); }
});
test('a detour moves one space either way and runs out after three', () => {
  let s = newGame('detour');
  assert.equal(ways(s).length, 3);
  const n = ways(s)[0].n, t = act(s, ['go', n + 1]);
  assert.equal(t.detours[0], 2); assert.equal(s.detours[0], 3, 'the old state is left alone');
  assert.equal(ways({ ...s, detours: [0, 3, 3] }).length, 1);
  assert.throws(() => act({ ...s, detours: [0, 3, 3] }, ['go', n + 1]));
});
test('booms and crashes change prices and rents by the published amounts', () => {
  const s = newGame('market'), i = inDistrict[2][0];
  inDistrict[2].forEach((x) => { s.owner[x] = 0; }); s.built[i] = 2;
  const at = (mood) => { const t = { ...s, mood: s.mood.map((m, d) => (d === 2 ? mood : m)) }; return [priceOf(t, i), rentOf(t, i)]; };
  assert.deepEqual(at('steady'), [190, 340]); assert.deepEqual(at('boom'), [285, 685]); assert.deepEqual(at('slump'), [115, 170]);
  assert.equal(popSides({ ...s, mood: s.mood.map(() => 'boom') }, 2), 1);
});
test('building needs the whole district, evenly', () => {
  const s = newGame('build'), [a, b, c] = inDistrict[4]; s.owner[a] = s.owner[b] = 0; s.owner[c] = 1;
  assert.ok(!canBuild(s, a, 0)); s.owner[c] = 0; assert.ok(canBuild(s, a, 0)); s.built[a] = 1; assert.ok(!canBuild(s, a, 0)); assert.ok(canBuild(s, b, 0));
});
test('nobody can trade what they don’t own, or a district with buildings on it', () => {
  const s = newGame('trade'), [a, b, c] = inDistrict[3]; s.owner[a] = s.owner[b] = s.owner[c] = 0;
  assert.ok(fairDeal(s, { from: 0, to: 1, give: [a], get: [], cash: -100 }));
  assert.ok(!fairDeal(s, { from: 1, to: 0, give: [a], get: [], cash: 0 }));
  assert.ok(!fairDeal(s, { from: 0, to: 1, give: [a], get: [], cash: -99999 }));
  s.built[b] = 1; assert.ok(!fairDeal(s, { from: 0, to: 1, give: [a], get: [], cash: 0 }));
});
test('a side that can’t pay sells, and is out only when everything isn’t enough', () => {
  let s = newGame('broke'); const i = inDistrict[7][1];
  s.owner[i] = 1; s.owner[inDistrict[7][0]] = 1; s.built[i] = 3; s.at[0] = (i - 2 * 1 + 40) % 40; s.dice = [1, 1];
  s.cash[0] = 5; const t = act(s, ['go', 2]);
  assert.ok(t.out.includes(0) && t.phase === 'done' && worthOf(t, 0) === 0);
  const rich = { ...s, owner: s.owner.slice(), cash: [5, 0, 0] }; inDistrict[6].concat(inDistrict[5], inDistrict[4]).forEach((x) => { rich.owner[x] = 0; });
  let u = act(rich, ['go', 2]); assert.equal(u.phase, 'owe');
  while (u.phase === 'owe') { const m = think(u); assert.equal(m[0], 'sell'); u = act(u, m); }
  assert.equal(u.phase, 'done'); assert.ok(u.cash[0] >= 0 && u.cash[1] === rentOf(s, i));
});
test('better play wins more, and no seat is far ahead', () => {
  const wins = (styles, n) => { const w = [0, 0, 0]; for (let g = 0; g < n; g++) w[playOut('fair' + g, styles).won]++; return w.map((x) => x / n); };
  const even = wins(['steady', 'steady', 'steady'], 900);
  assert.ok(even.every((x) => x > 0.27 && x < 0.4), even.join(' '));
  assert.ok(wins(['rookie', 'steady', 'steady'], 500)[0] < 0.27);
  assert.ok(wins(['sharp', 'steady', 'steady'], 500)[0] > 0.33);
});
void actor; void valueOf;
