// Omenstead: rolling for turn order, where players who tie roll again until every place is settled.
import './typescript.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const { applyRollOrderRoll } = await import('../src/game/turnOrder.ts');

const start = (n) => ({ phase: 'roll_order', players: Array.from({ length: n }, (_, i) => ({ id: i + 1 })), currentPlayerIndex: 0, orderRolls: Array(n).fill(-1), orderRollIndex: 0 });
const roller = (s) => (s.orderTiebreak ? s.orderTiebreak[s.orderTiebreakRollIndex] : s.orderRollIndex);
/** Plays the rolls in the order they are thrown and lists who threw each one */
function play(state, rolls) {
  const who = [];
  for (const roll of rolls) {
    assert.equal(state.phase, 'roll_order', 'nobody rolls after the order is settled');
    who.push(roller(state));
    state = applyRollOrderRoll(state, roller(state), roll);
  }
  return { state, who };
}

test('without a tie, the highest roll goes first', () => {
  const { state } = play(start(4), [5, 9, 3, 11]);
  assert.equal(state.phase, 'setup');
  assert.deepEqual(state.setupOrder, [3, 1, 0, 2]);
  assert.equal(state.currentPlayerIndex, 3);
});

test('three tie, two of them tie again, and the third keeps their place', () => {
  const { state, who } = play(start(4), [9, 9, 9, 4, /* again */ 8, 8, 5, /* and again */ 6, 7]);
  assert.deepEqual(who.slice(4), [0, 1, 2, 0, 1]);
  assert.deepEqual(state.setupOrder, [1, 0, 2, 3]);
});

test('three tie and the lower two tie again, so those two roll again', () => {
  const { state, who } = play(start(3), [7, 7, 7, /* again */ 10, 4, 4, /* and again */ 3, 9]);
  assert.deepEqual(who.slice(6), [1, 2]);
  assert.deepEqual(state.setupOrder, [0, 2, 1]);
});

test('two pairs tie, and each pair settles its own places', () => {
  const { state, who } = play(start(4), [9, 4, 9, 4, /* top pair */ 5, 5, 2, 3, /* bottom pair */ 6, 6, 8, 7]);
  assert.deepEqual(who.slice(4), [0, 2, 0, 2, 1, 3, 1, 3]);
  assert.deepEqual(state.setupOrder, [2, 0, 1, 3]);
});

test('a game saved by the earlier version, after it dropped the third player, gets them back', () => {
  const saved = { ...start(4), orderMainGroups: [[0, 1, 2], [3]], orderTiebreak: [0, 1], orderTiebreakRolls: [-1, -1], orderTiebreakRollIndex: 0, orderTiebreakGroupIndex: 0 };
  assert.deepEqual(play(saved, [6, 7]).state.setupOrder, [1, 0, 2, 3]);
});

test('a pair the earlier version had already settled does not roll again', () => {
  const saved = { ...start(4), orderMainGroups: [[1, 0], [2, 3]], orderTiebreak: [2, 3], orderTiebreakRolls: [-1, -1], orderTiebreakRollIndex: 0, orderTiebreakGroupIndex: 1 };
  assert.deepEqual(play(saved, [6, 7]).state.setupOrder, [1, 0, 3, 2]);
});

test('whatever the dice say, everyone ends up in the order exactly once', () => {
  let seed = 7;
  const die = () => { seed = (seed * 48271) % 2147483647; return 1 + (seed % 6); };
  for (const n of [2, 3, 4]) {
    for (let match = 0; match < 5000; match++) {
      let state = start(n);
      // Few different totals, so ties on ties are common
      for (let i = 0; i < 500 && state.phase === 'roll_order'; i++) state = applyRollOrderRoll(state, roller(state), match % 2 ? die() + die() : die() % 3);
      assert.equal(state.phase, 'setup');
      assert.deepEqual([...state.setupOrder].sort(), Array.from({ length: n }, (_, i) => i));
    }
  }
});
