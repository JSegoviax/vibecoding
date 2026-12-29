// Omenstead: trades of several cards between players, what the computer players say to them, and offers in online games.
import './typescript.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const { RESOURCES, listBundle, swapBundles } = await import('../src/game/trade.ts');
const { answerOffer, closeOffer, finishOffer, getOpenOffer, keepMoveAfterAnswers, makeOffer, repeatAnswer } = await import('../src/game/tableOffer.ts');
const { evaluateTradeOffer } = await import('../src/game/ai.ts');

const hand = (cards = {}) => ({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0, desert: 0, ...cards });
/** A turn after the dice, on a board where everyone has one settlement and nowhere to build another */
function game(hands, { computers = [], points = [] } = {}) {
  const vertices = Object.fromEntries(hands.map((_, i) => [`v${i}`, { id: `v${i}`, hexIds: [], structure: { player: i + 1, type: 'settlement' } }]));
  return { phase: 'playing', hexes: [], edges: {}, harbors: [], vertices, currentPlayerIndex: 0, lastDice: [3, 5], gameLog: [], players: hands.map((h, i) => ({ id: i + 1, name: `Player ${i + 1}`, isAI: computers.includes(i + 1), resources: hand(h), victoryPoints: points[i] ?? 2, settlementsLeft: 3, citiesLeft: 4, roadsLeft: 13 })) };
}
const cards = (s) => RESOURCES.map((r) => s.players.reduce((n, p) => n + p.resources[r], 0));
const copy = (s) => JSON.parse(JSON.stringify(s));

test('any mix changes hands, and no card appears or disappears', () => {
  const s = game([{ ore: 3, wheat: 1 }, { wood: 2, brick: 1 }, { sheep: 5 }]);
  const next = swapBundles(s, 1, 2, { ore: 2, wheat: 1 }, { wood: 2, brick: 1 });
  assert.deepEqual(next.players[0].resources, hand({ ore: 1, wood: 2, brick: 1 })); assert.deepEqual(next.players[1].resources, hand({ ore: 2, wheat: 1 }));
  assert.deepEqual(cards(next), cards(s)); assert.deepEqual(next.players[2], s.players[2]); assert.equal(s.players[0].resources.ore, 3);
  assert.equal(listBundle({ ore: 2, wheat: 1, sheep: 0 }), '1 Wheat and 2 Ore'); assert.equal(listBundle({ wood: 1, brick: 1, ore: 3 }), '1 Wood, 1 Brick and 3 Ore');
});
test('nobody gives more than they hold, gives cards away or swaps a resource for itself', () => {
  const s = game([{ ore: 2 }, { wood: 1, ore: 2 }]);
  for (const [give, get] of [[{ ore: 3 }, { wood: 1 }], [{ ore: 1 }, { wood: 2 }], [{ ore: 1 }, {}], [{}, { wood: 1 }], [{ ore: 1 }, { ore: 1 }], [{ ore: 1 }, { wood: 1, ore: 1 }]]) {
    assert.equal(swapBundles(s, 1, 2, give, get), null, JSON.stringify([give, get]));
    if (give.ore !== 1 || get.wood !== 2) assert.equal(makeOffer(s, 1, give, get), null);
  }
  assert.equal(swapBundles(s, 1, 1, { ore: 1 }, { wood: 1 }), null);
});
test('the computer takes what brings its building closer, and more spare cards for fewer', () => {
  const yes = (mine, theirs, give, want, more) => evaluateTradeOffer(game([mine, theirs], more), 2, 1, give, want).accepted;
  assert.ok(yes({ ore: 2, sheep: 0 }, { ore: 1, wheat: 2, sheep: 4 }, { ore: 2 }, { sheep: 3 })); // its last ore for a city
  assert.ok(yes({ ore: 1 }, { ore: 2, wheat: 2, sheep: 2 }, { ore: 1 }, { sheep: 2 }));
  assert.ok(yes({ sheep: 2 }, { wood: 3 }, { sheep: 2 }, { wood: 1 }));
  assert.ok(!yes({ sheep: 4 }, { ore: 3, wheat: 2 }, { sheep: 2 }, { ore: 1 })); // breaks up its city
});
test('the computer never gives more than two cards for one, helps nobody close to winning, and asks more to finish your building', () => {
  const ask = (hands, give, want, more) => evaluateTradeOffer(game(hands, more), 2, 1, give, want).code;
  assert.equal(ask([{ ore: 1 }, { ore: 2, wheat: 2, sheep: 9 }], { ore: 1 }, { sheep: 3 }), 'REJECT_TOO_LITTLE');
  assert.equal(ask([{ ore: 2 }, { ore: 1, wheat: 2, sheep: 4 }], { ore: 2 }, { sheep: 1 }, { points: [8, 2] }), 'REJECT_KINGMAKING');
  assert.equal(ask([{ ore: 2 }, { sheep: 4 }], { ore: 2 }, { wood: 1 }), 'REJECT_NO_MATCH');
  const nearCity = { ore: 3, wheat: 1, sheep: 2, wood: 4 }, spare = { wheat: 3, sheep: 1 };
  assert.equal(ask([{ ...nearCity }, spare], { sheep: 1, wood: 1 }, { wheat: 1 }), 'REJECT_HELPS_YOU');
  assert.equal(ask([{ ...nearCity }, spare], { sheep: 1, wood: 3 }, { wheat: 1 }), 'ACCEPT_TRADE');
});
test('no chain of offers drains the computer: a cheap trade back is never on', () => {
  let rounds = 0, n = 7; const rand = (k) => (n = (n * 48271) % 2147483647) % k;
  for (let g = 0; g < 300; g++) {
    let s = game([0, 1].map(() => Object.fromEntries(RESOURCES.map((r) => [r, rand(5)])))), start = JSON.stringify(s.players[1].resources), seen = new Set([start]);
    for (let k = 0; k < 40; k++) {
      const some = () => Object.fromEntries(RESOURCES.map((r) => [r, rand(3) ? 0 : 1 + rand(2)]));
      const give = some(), want = some(), next = evaluateTradeOffer(s, 2, 1, give, want).accepted && swapBundles(s, 1, 2, give, want);
      if (!next) continue;
      s = next; rounds++; const h = JSON.stringify(s.players[1].resources); assert.ok(!seen.has(h), 'back to a hand it already traded away'); seen.add(h);
    }
  }
  assert.ok(rounds > 300);
});
test('an offer collects one answer from each player and ends with the one that was picked', () => {
  let s = makeOffer(game([{ ore: 2 }, { sheep: 1 }, { sheep: 2 }, { wood: 1 }], { computers: [4] }), 1, { ore: 2 }, { sheep: 1 });
  const id = s.tableOffer.id; assert.deepEqual(s.tableOffer.answers, { 4: { yes: false, message: 'No thanks.' } });
  assert.equal(answerOffer(s, 'other', 2, true), null); assert.equal(answerOffer(s, id, 1, true), null); assert.equal(answerOffer(s, id, 4, true), null); assert.equal(finishOffer(s, id, 2), null);
  s = answerOffer(answerOffer(s, id, 2, true), id, 3, true); assert.equal(answerOffer(s, id, 2, false), null);
  const done = finishOffer(s, id, 3); assert.deepEqual(done.players[2].resources, hand({ ore: 2, sheep: 1 })); assert.deepEqual(cards(done), cards(s)); assert.equal(getOpenOffer(done), null); assert.equal(finishOffer(done, id, 2), null);
});
test('an offer is over when the turn ends, when its cards are spent or when it is taken back', () => {
  const s = makeOffer(game([{ ore: 2 }, { sheep: 1 }]), 1, { ore: 2 }, { sheep: 1 }), id = s.tableOffer.id; assert.ok(getOpenOffer(s));
  const spent = copy(s); spent.players[0].resources.ore = 1;
  for (const over of [{ ...s, currentPlayerIndex: 1 }, { ...s, lastDice: null }, spent, closeOffer(s)]) { assert.equal(getOpenOffer(over), null); assert.equal(answerOffer(over, id, 2, true), null); }
  const poor = game([{ ore: 2 }, {}]), asked = makeOffer(poor, 1, { ore: 1 }, { sheep: 1 }); assert.equal(answerOffer(asked, asked.tableOffer.id, 2, true), null); assert.ok(answerOffer(asked, asked.tableOffer.id, 2, false));
  assert.equal(makeOffer({ ...poor, robberPending: true }, 1, { ore: 1 }, { sheep: 1 }), null); assert.equal(makeOffer(poor, 2, { ore: 1 }, { sheep: 1 }), null);
});
test('online, answers and moves saved at the same moment all count, once', () => {
  const base = makeOffer(game([{ ore: 2, wood: 1 }, { sheep: 1 }, { sheep: 1 }]), 1, { ore: 1 }, { sheep: 1 }), id = base.tableOffer.id;
  const two = copy(answerOffer(base, id, 2, true)); // saved first, and read back from the database
  assert.deepEqual(Object.keys(repeatAnswer(two, id, 3, true).tableOffer.answers), ['2', '3']); // two answers at once
  assert.equal(repeatAnswer(two, id, 2, true), two); // it had arrived after all
  const built = copy(base); built.players[0].resources.wood = 0; // the turn's player did something else meanwhile
  const both = keepMoveAfterAnswers(built, base, two); assert.equal(both.players[0].resources.wood, 0); assert.ok(both.tableOffer.answers[2].yes);
  assert.equal(keepMoveAfterAnswers(closeOffer(base), base, two).tableOffer, null); // took it back
  const landed = copy(answerOffer(built, id, 2, true)); assert.ok(keepMoveAfterAnswers(built, base, landed).tableOffer.answers[2].yes); // saved, but only the confirmation was lost
  const traded = finishOffer(two, id, 2); const late = copy(answerOffer(two, id, 3, true));
  const kept = keepMoveAfterAnswers(traded, two, late); assert.equal(kept.tableOffer, null); assert.deepEqual(cards(kept), cards(base)); assert.equal(repeatAnswer(kept, id, 3, true), null);
  const moved = copy(two); moved.currentPlayerIndex = 1; assert.equal(keepMoveAfterAnswers(built, base, moved), null);
});
