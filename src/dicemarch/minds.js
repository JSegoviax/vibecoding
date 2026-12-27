// How the computer players think. They know what you know:
// the board and the odds. They never look at a die before it's rolled.
import { makeRng } from '../daily/rng.js';
import { act, forecast, income, kindOf, landOf, landsOf, canTrade, mustTrade, newGame, NEUTRAL, TRADE, tradeWorth, YOU } from './engine.js';

const worth = (s, i) => 2 + (s.map.towns.has(i) ? 2.5 : 0) + (i === s.map.crown ? 5 : 0) + (s.map.hills.has(i) ? 0.5 : 0);
const rivals = (s, i, me) => s.map.near[i].filter((n) => s.owner[n] !== me && s.owner[n] !== NEUTRAL);

// The chance a land is taken before my next turn, if a rival puts its new troops beside it.
function danger(s, i) {
  let worst = 0;
  for (const n of rivals(s, i, s.owner[i])) {
    const troops = s.troops.slice(); troops[n] += income(s, s.owner[n]);
    if (troops[n] > 1) worst = Math.max(worst, forecast({ ...s, troops, six: false, still: false }, n, i).chance);
  }
  return worst;
}
export function weigh(s, seat) {
  if (s.out.includes(seat)) return -100;
  let v = 0;
  for (let i = 0; i < s.owner.length; i++) {
    const o = s.owner[i];
    if (o === NEUTRAL) continue;
    const w = worth(s, i);
    if (o === seat) v += w * (1 - 0.4 * danger(s, i)) + 0.45 * s.troops[i];
    else v -= 0.35 * w + 0.15 * s.troops[i];
  }
  v += 12 * s.beat[seat] + 1.2 * s.hands[seat].length;
  if (s.over && s.won === seat) v += 40;
  return v;
}

// What an attack is worth on average, counting both how it could go well and badly.
function hope(s, a, b, style, f = forecast(s, a, b)) {
  const me = s.seat, foe = s.owner[b] !== NEUTRAL;
  let win = worth(s, b) - (style.spare || 0.7) * (f.able - f.left) + (foe ? style.fight + (style.grudge || 0.3) * f.troops : 0);
  if (foe && landsOf(s, s.owner[b]).length === 1) win += 14;
  // An attack that goes badly can be called off, so it rarely costs everyone.
  const lose = 0.7 * (-(style.spare || 0.7) * f.able + (foe ? style.grudge || 0.3 : 0.1) * (f.troops - f.held));
  // Leaving one troop behind next to a rival has a cost.
  const open = rivals(s, a, me).filter((n) => n !== b).length ? style.care * worth(s, a) * 0.3 : 0;
  return f.chance * win + (1 - f.chance) * lose - open;
}
function options(s, style, from = landsOf(s, s.seat)) {
  const me = s.seat, out = [];
  for (const a of from) if (s.troops[a] > 1) for (const b of s.map.near[a]) if (s.owner[b] !== me) {
    const f = forecast(s, a, b);
    if (f.chance >= style.nerve) out.push({ a, b, f, v: hope(s, a, b, style, f) });
  }
  return out;
}
const top = (list) => list.reduce((m, h) => Math.max(m, h.v), 0);

// After a win: how many hold the new land, and how many go back to where they marched from.
function moveIn(s, style) {
  const [a, b] = s.split, all = s.troops[b];
  let best = all, bv = -1e9;
  for (const n of all < 5 ? [4, 3, 2, 1].filter((x) => x <= all) : [all, all - 1, Math.ceil(all / 2), 2, 1]) {
    const t = act(s, ['in', n]);
    let v = -style.care * (danger(t, a) * worth(t, a) + danger(t, b) * worth(t, b));
    if (t.marches > 0) v += top(options(t, style, [a, b]));
    if (v > bv + 1e-9) { bv = v; best = n; }
  }
  return best;
}
const find = (s, kind) => s.hands[s.seat].find((c) => kindOf(c) === kind);
// What a card is worth on its own, in troops. Wild cards are worth keeping for a later set.
const WORTH = { levy: 3, charm: 1.2, gust: 1.2, walls: 0.8, wild: 0.5 };
// The best three cards to trade in, and how much better that is than keeping them.
export function bestTrade(s, seat = s.seat) {
  const hand = s.hands[seat], n = hand.length;
  let best = null;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const cards = [hand[i], hand[j], hand[k]];
    if (!s.map.rules.isSet(cards.map(kindOf))) continue;
    const gain = tradeWorth(s.trades) + cards.reduce((m, c) => m + (s.owner[landOf(c)] === seat ? TRADE.land : 0) - (WORTH[kindOf(c)] || 0), 0);
    if (!best || gain > best.gain) best = { cards, gain };
  }
  return best;
}
// What a card with a power is worth as a third of the next trade, if there's still time to make one.
function share(s) {
  const more = TRADE.cards - s.hands[s.seat].length;
  return s.map.rules.lands && s.round + Math.max(0, more) <= s.map.rounds ? (tradeWorth(s.trades) + 2) / TRADE.cards : 0;
}
// Plays one full turn, deciding each step after seeing how the last one went.
function turnOf(start, mood, rng) {
  let s = start;
  // A long death match makes everyone bolder, so it doesn't settle into waiting.
  const late = s.map.death ? Math.max(0, s.round - 8) : 0, style = late ? { ...mood, care: mood.care * Math.max(0.1, 1 - late * 0.1), nerve: Math.max(0.2, mood.nerve - late * 0.02), stop: mood.stop - late * 0.1, grudge: Math.min(0.75, 0.3 + late * 0.06), spare: Math.max(0.15, 0.7 - late * 0.04) } : mood;
  const moves = [], me = s.seat;
  const go = (m) => { s = act(s, m); moves.push(m); };
  const cash = () => {
    for (let t = bestTrade(s); t && canTrade(s) && (t.gain > 0 || mustTrade(s)); t = bestTrade(s)) go(['trade', ...t.cards]);
    while (find(s, 'levy') && share(s) <= WORTH.levy) go(['card', find(s, 'levy')]);
  };
  const place = () => { while (s.muster > 0) {
    // Put troops where they open up the best attack, or shore up the most worried land.
    let best = null, bv = -1e9, need = s.muster;
    for (const a of landsOf(s, me)) {
      const guard = danger(s, a) * worth(s, a) * style.care + rng.next() * style.noise;
      if (guard > bv) { bv = guard; best = a; need = s.muster; }
      const troops = s.troops.slice(); troops[a] += s.muster;
      const more = { ...s, troops };
      for (const b of s.map.near[a]) if (s.owner[b] !== me) {
        const v = hope(more, a, b, style) + 0.1 * s.troops[a] + rng.next() * style.noise;
        if (v > bv) {
          bv = v; best = a; need = s.muster;
          // Stop at enough troops to feel sure of it, and use the others elsewhere.
          for (let n = 1; n < s.muster; n++) { troops[a] = s.troops[a] + n; if (forecast(more, a, b).chance >= style.sure) { need = n; break; } }
          troops[a] = s.troops[a] + s.muster;
        }
      }
    }
    go(['add', best, need]);
  } };
  cash();
  place();
  while (s.marches > 0 && !s.over) {
    let list = options(s, style);
    for (const [card, flag] of [['charm', 'six'], ['gust', 'still']]) if (find(s, card) && !s[flag]) {
      // Worth a card if it makes a big difference to the best attack on offer.
      const lucky = options({ ...s, [flag]: true }, style);
      if (top(lucky) > top(list) + style.thrift + share(s) / 2) { go(['card', find(s, card)]); list = lucky; }
    }
    const best = list.map((h) => ({ ...h, v: h.v + rng.next() * style.noise })).sort((x, y) => y.v - x.v)[0];
    if (!best || best.v < style.stop) break;
    go(['hit', best.a, best.b]);
    // Keep rolling while it's still worth it.
    while (s.siege) { const f = forecast(s, best.a, best.b); if (f.chance < style.nerve * 0.85 || hope(s, best.a, best.b, style, f) < style.stop - 0.5) break; go(['hit', best.a, best.b]); }
    if (s.over) break;
    if (s.split) { const n = moveIn(s, style); if (n < s.troops[s.split[1]]) go(['in', n]); }
    // Knocking a rival out brings their cards. Trade them in now, while there are attacks left.
    if (s.map.rules.lands && s.beat[me] > start.beat[me] && s.hands[me].length >= TRADE.cards && canTrade(s)) { cash(); place(); }
  }
  if (s.over) return { state: s, moves };
  // Bring idle troops to the front.
  const front = (i) => s.map.near[i].some((n) => s.owner[n] !== me);
  const need = (i) => danger(s, i) * worth(s, i);
  if (!s.moved) {
    const idle = landsOf(s, me).filter((i) => !front(i) && s.troops[i] > 1).sort((a, b) => s.troops[b] - s.troops[a])[0];
    if (idle !== undefined) for (const t of landsOf(s, me).filter(front).sort((a, b) => need(b) - need(a))) { try { go(['go', idle, t]); break; } catch { /* not joined */ } }
  }
  if (find(s, 'walls') && share(s) <= WORTH.levy) {
    const t = landsOf(s, me).sort((a, b) => need(b) - need(a))[0];
    if (danger(s, t) > 0.45) go(['card', find(s, 'walls'), t]);
  }
  go(['end']);
  return { state: s, moves };
}

// The week's five strengths, and who your two rivals are on each.
// Tuned by playing thousands of matches against each other.
export const LEVELS = { 1: 'Calm', 2: 'Breezy', 3: 'Choppy', 4: 'Rough', 5: 'Storm' };
export const CREWS = {
  1: [['rookie', [0, 0]], ['rookie', [0, 0]]],
  2: [['steady', [0, 0]], ['rookie', [0, 0]]],
  3: [['steady', [0, 0]], ['bold', [0, 0]]],
  4: [['steady', [2, 4]], ['bold', [2, 4]]],
  5: [['steady', [4, 6]], ['bold', [4, 6]]],
};
export const MINDS = {
  rookie: { fight: 0, care: 0.1, noise: 8, sure: 0.3, nerve: 0.1, stop: -3, thrift: 4 },
  steady: { fight: 1.8, care: 1.15, noise: 0.3, sure: 0.75, nerve: 0.38, stop: 0.05, thrift: 1 },
  bold: { fight: 2.6, care: 0.6, noise: 0.6, sure: 0.65, nerve: 0.33, stop: -0.1, thrift: 0.8 },
};
const mood = (rng) => ({ fight: 0.6 + rng.next() * 2.2, care: 0.4 + rng.next() * 1.1, noise: 0.3 + rng.next() * 0.5, sure: 0.5 + rng.next() * 0.45, nerve: 0.22 + rng.next() * 0.34, stop: rng.next() * 0.9 - 0.3, thrift: 0.5 + rng.next() * 1.7 });

// Thinking ahead: imagine the turn a few times with made-up dice for each mood, then
// play it for real in the mood that went best on average.
function choose(s, base, [tries, dreams], rng, value) {
  if (!tries) return base;
  let best = base, bv = -1e9;
  const luck = 'dream/' + rng.int(1e9) + '/';
  for (let i = 0; i <= tries; i++) {
    const style = i ? mood(rng) : base;
    let v = 0;
    for (let d = 0; d < dreams; d++) {
      const dream = { ...s, luck: null, die: 0, drawn: [0, 0, 0], map: { ...s.map, luck: luck + d } };
      v += value(turnOf(dream, style, rng).state);
    }
    if (v > bv) { bv = v; best = style; }
  }
  return best;
}
// `think` is [how many moods to try, how many times to imagine each].
export function rivalTurn(s, plan) {
  const [style, think] = plan ? [plan.style, plan.think || [0, 0]] : CREWS[s.map.level][s.seat - 1];
  const me = s.seat, rng = makeRng('mind/' + s.map.seed + '/' + s.round + '/' + me);
  return turnOf(s, choose(s, MINDS[style], think, rng, (end) => weigh(end, me)), rng);
}
export function runRivals(s) { while (!s.over && s.seat !== YOU) s = rivalTurn(s).state; return s; }

// A whole game played from your seat by a house player.
export function playHouse(map, name, style, think) {
  const rng = makeRng('house/' + name + '/' + map.seed);
  let s = newGame(map);
  const all = [];
  // While planning, it pictures simple replies from both rivals.
  const reply = (end) => { let t = end; while (!t.over && t.seat !== YOU) t = turnOf(t, MINDS.steady, rng).state; return weigh(t, YOU); };
  while (!s.over) {
    const t = turnOf(s, choose(s, MINDS[style], think, rng, reply), rng);
    all.push(...t.moves);
    s = runRivals(t.state);
  }
  return { state: s, moves: all };
}
