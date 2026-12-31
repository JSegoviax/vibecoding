import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BURGERS, DISTRICTS, inDistrict, LOTS, SIZE, SPACES } from '../src/tycoon/board.js';
import { act, actor, BANK, canBuild, CLASSIC, fairDeal, newGame, popSides, priceOf, rentOf, valueOf, ways, worthOf } from '../src/tycoon/engine.js';
import { finishing, playOut, think } from '../src/tycoon/minds.js';
import { BLOCK, CLASSIC_NEWS, NEWS } from '../src/tycoon/cards.js';
import { effect } from '../src/tycoon/effects.js';
import { pitch } from '../src/tycoon/talk.js';
import { begin, dailySetup, freeSetup, referee, replay, score, theirs, versionOf } from '../src/tycoon/game.js';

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
// ---------- Classic ----------
const classic = (seed) => newGame(seed, CLASSIC);
const mine = (s, d, seat = 0) => { inDistrict[d].forEach((i) => { s.owner[i] = seat; }); return s; };
const first = (seed, ok) => { for (let g = 0; ; g++) { const s = classic(seed + g); if (ok(s)) return s; } };
test('Classic starts with cash and no land, and never booms', () => {
  const s = classic('start');
  assert.deepEqual(s.cash, [1500, 1500, 1500]); assert.ok(s.owner.every((o) => o === BANK)); assert.equal(ways(s).length, 1);
  playOut('calm', ['steady', 'steady', 'steady'], CLASSIC, (a, m, b) => assert.ok(b.mood.every((x) => x === 'steady') && b.heat.every((h) => h === 0)));
});
test('a Classic match ends only when one side is left', () => {
  for (let g = 0; g < 80; g++) { const s = playOut('last' + g, ['steady', 'sharp', 'steady'], CLASSIC); assert.ok(s.over); assert.equal(s.out.length, 2); assert.ok(!s.out.includes(s.won)); }
});
test('money and land stay sound through whole Classic matches', () => {
  for (let g = 0; g < 60; g++) playOut('csound' + g, ['steady', 'sharp', 'rookie'], CLASSIC, (a, m, b) => {
    assert.ok(b.cash.every((c) => Number.isFinite(c) && c >= 0), `cash after ${m}`);
    LOTS.forEach((i) => {
      assert.ok(!b.built[i] || (b.owner[i] !== BANK && !b.pawned[i]), 'a building on bank or mortgaged land');
      assert.ok(!b.pawned[i] || b.owner[i] !== BANK); assert.ok(!b.out.includes(b.owner[i]));
    });
    inDistrict.forEach((d) => { const n = d.map((i) => b.built[i]); assert.ok(Math.max(...n) - Math.min(...n) <= 1, 'uneven building'); });
    assert.ok(b.built.filter((x) => x === 5).length <= CLASSIC.towers);
    assert.ok(b.built.reduce((n, x) => n + (x < 5 ? x : 0), 0) <= CLASSIC.small + 3);
  });
});
test('doubles roll again, and a third double goes to the traffic jam', () => {
  let s = first('dbl', (x) => x.dice[0] === x.dice[1] && SPACES[x.dice[0] * 2].kind === 'jam' ), me = s.seat;
  s = act(act(s, ['go', s.dice[0] + s.dice[1]]), ['end']); assert.equal(s.seat, me); assert.equal(s.phase, 'roll');
  s = { ...s, doubles: 2, dice: [3, 3] }; s = act(s, ['go', 6]);
  assert.equal(s.at[me], 10); assert.ok(s.jammed[me]); assert.notEqual(act(s, ['end']).seat, me);
});
test('out of the jam by doubles, or by paying on the third try', () => {
  const s = classic('jam'), me = s.seat; s.at[me] = 10; s.jammed[me] = true;
  const hit = act({ ...s, dice: [5, 5] }, ['try']); assert.ok(!hit.jammed[me]); assert.equal(hit.at[me], 20); assert.equal(hit.doubles, 0);
  const miss = act({ ...s, dice: [1, 2] }, ['try']); assert.ok(miss.jammed[me]); assert.equal(miss.phase, 'done');
  const paid = act({ ...s, tries: [2, 2, 2], dice: [4, 6] }, ['try']); assert.ok(!paid.jammed[me]); assert.equal(paid.cash[me], 1450); assert.equal(paid.at[me], 20);
  assert.equal(act(s, ['bail']).cash[me], 1450);
});
test('a pass opens the bidding to everyone, and the highest bid pays', () => {
  let s = classic('bid'); const me = s.seat; s.at[me] = 26; s.phase = 'buy'; s = act(s, ['pass']);
  const a = actor(s); s = act(s, ['bid', 50]); assert.throws(() => act(s, ['bid', 52])); s = act(s, ['bid', 0]);
  assert.equal(actor(s), me, 'whoever passed may still bid'); s = act(s, ['bid', 60]); assert.equal(actor(s), a); s = act(s, ['bid', 0]);
  assert.equal(s.owner[26], me); assert.equal(s.cash[me], 1440); assert.equal(s.auction, null);
});
test('mortgages pay half, stop the rent, and cost ten percent more to lift', () => {
  let s = classic('pawn'); const me = s.seat; mine(s, 2, me);
  s = act(s, ['pawn', 11]); assert.equal(s.cash[me], 1595); assert.equal(rentOf(s, 11), 0); assert.ok(!canBuild(s, 13, me), 'no building beside a mortgage');
  s = act(s, ['lift', 11]); assert.equal(s.cash[me], 1595 - 105); assert.ok(canBuild(s, 13, me));
  s = act(s, ['build', 13]); assert.throws(() => act(s, ['pawn', 11]), 'sell buildings first'); const c = s.cash[me];
  s = act(s, ['raze', 13]); assert.equal(s.cash[me], c + 50); assert.throws(() => act(s, ['sell', 11]));
});
test('whoever bankrupts a side gets everything it had', () => {
  let s = classic('broke'); const me = s.seat, him = (me + 1) % 3; mine(s, 2, him); s.built[11] = s.built[13] = s.built[14] = 5;
  s.cash[me] = 100; s.owner[26] = me; s.pawned[26] = true; s.at[me] = 4; s.dice = [3, 4]; s = act(s, ['go', 7]);
  assert.deepEqual(s.out, [me]); assert.equal(s.owner[26], him); assert.ok(s.pawned[26]); assert.equal(s.cash[him], 1600);
});
test('equal rivals win Classic about equally often from every seat', () => {
  const w = [0, 0, 0]; for (let g = 0; g < 900; g++) w[playOut('seat' + g, ['steady', 'steady', 'steady'], CLASSIC).won]++;
  assert.ok(w.every((x) => x > 240 && x < 360), String(w));
});

// Your seat, played by the computer, with only your own moves written down.
const played = (setup) => {
  const moves = []; let s = begin(setup);
  for (let i = 0; i < 20000 && !s.over; i++) { const m = think(s); if (!theirs(s)) moves.push(m); s = act(s, m); }
  return { moves, end: s };
};
test('your moves alone replay a whole match, in both modes', () => {
  for (const setup of [dailySetup('2027-01-04'), freeSetup(3, 'boom', 3), freeSetup(1, 'classic', 2)]) {
    const { moves, end } = played(setup), again = replay(setup, moves);
    assert.ok(end.over); assert.deepEqual(again.cash, end.cash); assert.deepEqual(again.owner, end.owner); assert.equal(again.won, end.won);
  }
});
test('the referee scores a finished daily match and nothing else', () => {
  const day = '2027-01-05', { moves, end } = played(dailySetup(day)), v = versionOf('boom');
  assert.equal(referee(day, moves, v, 'boom').score, score(end));
  assert.throws(() => referee(day, moves.slice(0, -3), v, 'boom'));
  assert.throws(() => referee(day, moves, v, 'classic'));
  assert.throws(() => referee(day, moves, v + 1, 'boom'));
});
test('an offer can be answered with one of your own, once', () => {
  let s = null;
  for (let n = 0; n < 40 && !(s && s.deal && s.deal.to === 0); n++) {
    s = begin(freeSetup(n, 'boom', 2));
    for (let i = 0; i < 900 && !s.over && !(s.deal && s.deal.to === 0); i++) s = act(s, think(s));
  }
  const d = s.deal, next = act(s, ['counter', d.get, d.give, -d.cash]);
  assert.equal(next.deal.from, 0); assert.equal(next.deal.to, d.from);
  assert.throws(() => act(next, ['counter', d.give, d.get, d.cash]), 'only one counter');
  const answer = act(next, think(next));
  assert.ok(!answer.deal, 'the other side says yes or no');
});
test('when cash changes hands, nobody pays more than twice today’s price of what they get', () => {
  const listed = (s, l) => l.reduce((sum, i) => sum + priceOf(s, i), 0);
  for (let g = 0; g < 120; g++) playOut('cap' + g, ['steady', 'sharp', 'steady'], g % 2 ? CLASSIC : {}, (a, m, b) => {
    for (const l of b.log) if (l[0] === 'deal' && l[1].cash) { const d = l[1], pays = d.cash > 0 ? listed(a, d.give) + d.cash : listed(a, d.get) - d.cash; assert.ok(pays <= 2 * listed(a, d.cash > 0 ? d.get : d.give) + 5, JSON.stringify(d)); }
  });
});
test('a rival never says a trade finishes a district for it, and never leaves you nearly broke for handing it one', () => {
  let finished = 0, seen = 0; const said = new Set();
  for (let g = 0; g < 150; g++) playOut('talk' + g, ['steady', 'sharp', 'steady'], g % 2 ? CLASSIC : {}, (a, m) => {
    if (m[0] !== 'offer' || m[1] !== 0) return;
    const d = { from: a.seat, to: m[1], give: m[2], get: m[3], cash: m[4] }, text = pitch(a, d, d.from), whole = finishing(a, d.get, d.from);
    seen++; said.add(text); assert.equal(text, pitch(a, d, d.from), 'the same trade gets the same line');
    assert.doesNotMatch(text, /undefined|give me all|I’d own|would give me|finishes [^.]* for me/);
    for (const i of whole) { finished++; assert.ok(!text.includes(DISTRICTS[SPACES[i].d].name), text); }
    const listed = (l) => l.reduce((n, i) => n + priceOf(a, i), 0);
    if (d.cash < 0 && !finishing(a, d.give, 0).length) assert.ok(-d.cash <= Math.max(0, listed(d.give) - listed(d.get)) + 60, JSON.stringify(d));
  });
  assert.ok(seen > 100 && finished > 20 && said.size > 40, `${seen} ${finished} ${said.size}`);
});
test('every move a piece makes is told to the page, so the board never falls behind', () => {
  for (let g = 0; g < 60; g++) playOut('told' + g, ['steady', 'sharp', 'rookie'], g % 2 ? CLASSIC : {}, (a, m, b) => {
    [0, 1, 2].forEach((k) => { if (a.at[k] !== b.at[k]) { const told = b.log.filter((l) => (['moved', 'jam', 'sidestreet'].includes(l[0])) && l[1] === k).pop(); assert.ok(told, `seat ${k} moved in silence after ${m}`); assert.equal(told[0] === 'moved' ? told[2] : 10, b.at[k]); } });
  });
});
// Puts every card in front of every side, in matches at many stages, and checks its words against the money.
test('every card says what it does, and does what it says', () => {
  const seen = new Map();
  for (const rules of [{}, CLASSIC]) for (let g = 0; g < 14; g++) {
    const at = [];
    playOut('cards' + g, ['steady', 'sharp', 'steady'], rules, (a) => { if (a.phase === 'roll' && !a.deal && !a.auction && !a.jammed[a.seat]) at.push(a); });
    for (let j = 0; j < at.length; j += Math.max(1, Math.floor(at.length / 25))) for (const [kind, key] of [['news', 'news'], ['block', 'block']]) for (let n = 0; n < 12; n++) {
      const spots = SPACES.map((x, i) => (x.kind === kind ? i : -1)).filter((i) => i >= 0), from = at[j], me = from.seat, roll = from.dice[0] + from.dice[1];
      const was = { ...from, doubles: 0, [key]: n, at: from.at.map((x, k) => (k === me ? (spots[n % 3] - roll + SIZE) % SIZE : x)) }, next = act(was, ['go', roll]);
      const sums = [0, 0, 0];
      let deep = 0;
      next.log.forEach((l, k) => {
        if (l[0] === 'rent') { sums[l[1]] -= l[3]; sums[l[4]] += l[3]; }
        if (l[0] === 'fee') sums[l[1]] -= l[3];
        if (l[0] === 'payday' && !deep) sums[l[1]] += from.R.payday;   // Payday on the way to the card; after it, the card says so
        if (l[0] !== 'news' && l[0] !== 'block') return;
        deep++;
        const card = (l[0] === 'block' ? BLOCK : rules === CLASSIC ? CLASSIC_NEWS : NEWS)[l[2]], does = effect(card, was, next, k, me), text = does.say.join(' ');
        does.cash.forEach((c, x) => { sums[x] += c; });
        seen.set((rules === CLASSIC ? 'c' : 'b') + l[0] + card.text, text);
        assert.ok(text.length > 15 && text.length < 230 && !/undefined|NaN|null/.test(text), card.text + ' ' + text);
        const mine = Math.abs(does.cash[me]);
        if (mine) assert.ok(text.includes(mine >= 1000 ? 'M' : '$' + mine + 'K'), `${card.text} ${text} should name ${mine}`);
        if (card.warm) card.warm.forEach(([d]) => { if (next.heat[d] !== was.heat[d]) assert.ok(text.includes(DISTRICTS[d].name), text); });
        if (card.to || card.near || card.back) assert.ok(text.includes(SPACES[next.log.slice(k + 1).find((x) => x[0] === 'moved')[2]].name), text);
      });
      assert.ok(deep, 'no card');
      if (!next.owed && !next.out.some((x) => !was.out.includes(x))) assert.deepEqual(next.cash.map((c, x) => c - was.cash[x]), sums, JSON.stringify(next.log));
    }
  }
  assert.equal(seen.size, NEWS.length + CLASSIC_NEWS.length + BLOCK.length * 2, 'every card came up in both modes');
});
