// Omenstead: what the bank asks for one card, by the harbors a player holds and the Omen cards in play.
import './typescript.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const { getTradeRate } = await import('../src/game/logic.ts');
const { getBankRate, tradeWithBank } = await import('../src/game/bank.ts');
const { runAITrade } = await import('../src/game/ai.ts');

const RESOURCES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
const hand = (cards = {}) => ({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0, desert: 0, ...cards });
const player = (id, cards) => ({ id, name: `Player ${id}`, resources: hand(cards), victoryPoints: 2, settlementsLeft: 3, citiesLeft: 4, roadsLeft: 13 });

/** Player 1 holds a settlement at each of `mine`; player 2 at each of `theirs` */
function game({ mine = [], theirs = [], cards = {}, omens } = {}) {
  const harbors = [...mine.map((type) => [type, 1]), ...theirs.map((type) => [type, 2])].map(([type, owner], i) => ({ type, owner, id: `h${i}`, edgeId: `e${i}`, vertexIds: [`a${i}`, `b${i}`] }));
  const vertices = {};
  harbors.forEach((h, i) => {
    vertices[`a${i}`] = { id: `a${i}`, hexIds: [] };
    vertices[`b${i}`] = { id: `b${i}`, hexIds: [], structure: { player: h.owner, type: i % 2 ? 'city' : 'settlement' } };
  });
  return { phase: 'playing', hexes: [], edges: {}, vertices, harbors, players: [player(1, cards), player(2, cards)], currentPlayerIndex: 0, ...(omens && { omensDeck: ['famine'], activeOmensEffects: omens }) };
}
const orders = (list) => (list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest])));

test('a 2:1 harbor counts whatever the order of the harbors, next to one 3:1 harbor or several', () => {
  for (const mine of [...orders(['generic', 'sheep']), ...orders(['generic', 'generic', 'sheep']), ...orders(['generic', 'ore', 'sheep'])]) {
    const s = game({ mine });
    for (const r of RESOURCES) assert.equal(getTradeRate(s, 1, r), mine.includes(r) ? 2 : 3, `${r} with ${mine}`);
  }
});
test('without a harbor it is 4:1, a 2:1 harbor only helps its own resource, and other players’ harbors never help', () => {
  for (const r of RESOURCES) {
    assert.equal(getTradeRate(game(), 1, r), 4);
    assert.equal(getTradeRate(game({ mine: ['sheep'] }), 1, r), r === 'sheep' ? 2 : 4);
    assert.equal(getTradeRate(game({ theirs: ['generic', r] }), 1, r), 4);
  }
});
test('Omen cards change that rate for as many trades as they say', () => {
  const poor = [{ cardId: 'poor_trade_season', playerId: 1, appliedEffect: { type: 'trade_worse', tradesLeft: 2 } }];
  let s = game({ mine: ['generic', 'sheep'], cards: { sheep: 9 }, omens: poor });
  const paid = [];
  while (s) { const before = s.players[0].resources.sheep; s = tradeWithBank(s, 1, 'sheep', 'wheat'); if (s) paid.push(before - s.players[0].resources.sheep); }
  assert.deepEqual(paid, [3, 3, 2]);
  const caravan = [{ cardId: 'friendly_trade_caravan', playerId: 1, appliedEffect: { type: 'one_time_2_1' } }];
  s = tradeWithBank(game({ cards: { wood: 6 }, omens: caravan }), 1, 'wood', 'ore');
  assert.deepEqual([s.players[0].resources.wood, s.players[0].resources.ore, getBankRate(s, 1, 'wood')], [4, 1, 4]);
});
test('nobody trades cards they do not have, and only the trader’s hand changes', () => {
  const s = game({ mine: ['sheep'], cards: { sheep: 2 } });
  const next = tradeWithBank(s, 1, 'sheep', 'ore');
  assert.deepEqual(next.players[0].resources, hand({ ore: 1 })); assert.deepEqual(next.players[1], s.players[1]); assert.equal(s.players[0].resources.sheep, 2);
  assert.equal(tradeWithBank(s, 2, 'sheep', 'ore'), null); assert.equal(tradeWithBank(next, 1, 'sheep', 'ore'), null);
});
test('whatever the computer wants to trade, it can: it never waits on a trade it cannot pay for', () => {
  let trades = 0;
  const omens = [undefined, [], [{ cardId: 'poor_trade_season', playerId: 1, appliedEffect: { type: 'trade_worse', tradesLeft: 1 } }]];
  for (const mine of [[], ['generic'], ['sheep'], ['generic', 'sheep'], ['ore', 'generic', 'wood']]) for (const o of omens) for (let n = 0; n < 4 ** 5; n++) {
    const cards = Object.fromEntries(RESOURCES.map((r, i) => [r, Math.floor(n / 4 ** i) % 4 + (n % 7 === 0 ? 1 : 0)]));
    const s = game({ mine, cards, omens: o }), t = runAITrade(s, 1);
    if (!t) continue;
    trades++; assert.ok(tradeWithBank(s, 1, t.give, t.get), JSON.stringify([mine, o, cards, t]));
  }
  assert.ok(trades > 1000);
});
