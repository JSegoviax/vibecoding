// How the computer rivals think. They see what you see: the board, the odds and today's prices.
// They never look at a die, a card or a bubble check before it happens.
import { makeRng } from '../daily/rng.js';
import { DISTRICTS, inDistrict, LOTS, BURGERS, DRAWS, SPACES } from './board.js';
import { act, actor, bare, isClassic, liftCost, BANK, buildCost, canBuild, fairDeal, hasSet, lotsOf, lowestBid, newGame, popSides, priceOf, rentOf, round5, SEATS, valueOf, ways, worthOf, YOU } from './engine.js';

export const STYLES = {
  // How often each lets a good thing go by, how much cash it keeps, how hard it bargains.
  rookie: { slip: 0.35, keep: 350, margin: 60, spite: 0.1, sellAt: 9, deals: 0 },
  steady: { slip: 0, keep: 200, margin: 25, spite: 0.35, sellAt: 4, deals: 1 },
  sharp: { slip: 0, keep: 130, margin: 15, spite: 0.4, sellAt: 3, deals: 3 },
};
const HIT = 0.022;   // how often one rival lands on one space in a turn, a little under one in forty
// How many more rounds to plan for. Classic has no last round, so it always looks this far ahead.
const left = (s) => (isClassic(s) ? 26 : Math.max(0, s.R.rounds - s.round));
const span = (s) => (isClassic(s) ? 24 : s.R.rounds);
const grownTo = (s) => (isClassic(s) ? 3 : 2);   // how far a side can expect to build a district

// What a side can expect a lot to bring from here on: today's worth, its rents, and what it could grow into.
export function lotWorth(s, i, seat) {
  const sp = SPACES[i], turns = left(s) * (SEATS - 1 - s.out.filter((x) => x !== seat).length) * HIT;
  if (sp.kind === 'burger') { const k = BURGERS.filter((x) => s.owner[x] === seat || x === i).length; return sp.price + turns * k * (s.R.burger[k] - s.R.burger[k - 1]) * 0.8 + turns * s.R.burger[1] * 0.4; }
  if (sp.kind === 'draw') { const k = DRAWS.filter((x) => s.owner[x] === seat || x === i).length; return sp.price + turns * 7 * s.R.draw[k] * (k === 2 ? 1.3 : 1); }
  const mates = inDistrict[sp.d], mine = mates.filter((x) => x !== i && s.owner[x] === seat).length, theirs = mates.filter((x) => x !== i && s.owner[x] !== seat && s.owner[x] !== BANK).length;
  const size = mates.length, mood = s.mood[sp.d], swing = mood === 'boom' ? 0.75 : mood === 'slump' ? 1.35 : 1 + 0.03 * s.heat[sp.d];
  let v = valueOf(s, i) * swing + turns * sp.price * s.R.rent[0];
  // A whole district can be built on. The closer to whole, the more this lot matters.
  const grown = turns * size * sp.price * (s.R.rent[grownTo(s)] - s.R.rent[0]) * 0.55;
  if (mine === size - 1) v += grown;
  else if (mine) v += grown * 0.3;
  else if (!theirs) v += grown * 0.12;
  return v;
}
export const portfolio = (s, seat) => {
  let v = s.cash[seat];
  for (const i of lotsOf(s, seat)) v += SPACES[i].kind === 'hood' && hasSet(s, SPACES[i].d, seat) ? valueOf(s, i) + left(s) * 2 * HIT * SPACES[i].price * (s.R.rent[Math.max(grownTo(s), s.built[i])] - 0) * 0.55 : lotWorth(s, i, seat);
  return v;
};
// Nobody hands over more than this many times the price of what they get, however much they want it.
const DEAREST = 2;
const listed = (s, lots) => lots.reduce((n, i) => n + priceOf(s, i), 0);
// Which of these lots would finish a whole district for one side.
export const finishing = (s, lots, seat) => lots.filter((i) => SPACES[i].kind === 'hood' && inDistrict[SPACES[i].d].every((x) => s.owner[x] === seat || lots.includes(x)));
const mostCash = (s, give, get) => DEAREST * listed(s, get) - listed(s, give);
// What a trade is worth to one side, in dollars, and why.
export function dealGain(s, d, seat, spite = 0.35) {
  const t = { ...s, owner: s.owner.slice(), cash: s.cash.slice() };
  d.give.forEach((i) => { t.owner[i] = d.to; }); d.get.forEach((i) => { t.owner[i] = d.from; });
  t.cash[d.from] -= d.cash; t.cash[d.to] += d.cash;
  const other = seat === d.from ? d.to : d.from, [gives, gets, pays] = seat === d.from ? [d.give, d.get, d.cash] : [d.get, d.give, -d.cash];
  if (pays > 0 && pays > mostCash(s, gives, gets)) return { gain: -1e6, own: -1e6, theirs: 0 };
  const own = portfolio(t, seat) - portfolio(s, seat), theirs = portfolio(t, other) - portfolio(s, other);
  const short = Math.max(0, 80 - t.cash[seat]);
  return { gain: own - spite * Math.max(0, theirs) - short, own, theirs };
}
const styleOf = (s, seat) => STYLES[(s.styles || [])[seat] || 'steady'];
function reserve(s, seat, st) {   // the worst rent within reach, up to what this style keeps
  let worst = 0;
  for (let k = 2; k <= 12; k++) { const i = (s.at[seat] + k) % 40; if (s.owner[i] !== BANK && s.owner[i] !== seat && SPACES[i].price) worst = Math.max(worst, rentOf(s, i, 7)); }
  return Math.min(st.keep + 150, Math.max(st.keep * (left(s) > 3 ? 0.5 : 0.1), worst * 0.7));
}
function step(s, w, seat) {   // how good it is to land there
  const i = w.to, sp = SPACES[i];
  let v = s.at[seat] + w.n >= 40 ? s.R.payday : 0;
  if (sp.price) {
    if (s.owner[i] === BANK) v += s.cash[seat] >= priceOf(s, i) ? Math.max(0, lotWorth(s, i, seat) - priceOf(s, i)) : 0;
    else if (s.owner[i] !== seat) v -= rentOf(s, i, w.n) * (s.cash[seat] < rentOf(s, i, w.n) ? 1.4 : 1);
  } else if (sp.kind === 'fee') v -= sp.fee;
  else if (sp.kind === 'detour') v -= left(s) > 12 ? 90 : 40;
  else if (sp.kind === 'beach') v += 30;
  else if (sp.kind === 'block') v += 12;
  return v;
}
function bestDeal(s, seat, st) {
  let best = null;
  for (let to = 0; to < SEATS; to++) {
    if (to === seat || s.out.includes(to)) continue;
    const mine = lotsOf(s, seat).filter((i) => !s.built[i]), theirs = lotsOf(s, to).filter((i) => !s.built[i]);
    const want = theirs.filter((i) => { const k = inDistrict[SPACES[i].d]; return k ? k.some((x) => s.owner[x] === seat) : SPACES[i].kind === 'burger'; });
    for (const g of want) for (const give of [[], ...mine.filter((x) => SPACES[x].d !== SPACES[g].d || SPACES[g].d === undefined).map((x) => [x])]) {
      const d0 = { from: seat, to, give, get: [g], cash: 0 };
      if (!fairDeal(s, d0)) continue;
      const them = dealGain(s, d0, to, 0.35).gain;
      const ask = (s.nudge || 40) - them;   // cash that leaves the other side a little better off
      // Ask for cash on top only up to the gap in today's prices, unless what you hand over finishes their district.
      const gap = finishing(s, give, to).length ? mostCash(s, [g], give) : listed(s, give) - priceOf(s, g);
      const cash = Math.max(-s.cash[to] + 100, -Math.floor(Math.max(0, Math.min(gap, mostCash(s, [g], give))) / 10) * 10, Math.ceil(ask / 10) * 10);
      const d = { ...d0, cash: cash || 0 };
      if (cash > s.cash[seat] - 60 || !fairDeal(s, d)) continue;
      const me = dealGain(s, d, seat, st.spite).gain;
      if (me > st.margin && dealGain(s, d, to, 0.35).gain > 20 && (!best || me > best.me)) best = { d, me };
    }
  }
  return best && best.d;
}
// The rivals' next move, one decision at a time.
export function think(s) {
  const seat = actor(s), st = styleOf(s, seat);
  const dream = makeRng('mind/' + s.seed + '/' + seat + '/' + s.round + '/' + s.phase + s.asked);
  if (s.deal) return dealGain(s, s.deal, seat, st.spite).gain >= st.margin ? ['yes'] : ['no'];
  if (s.auction && s.auction.open) {
    const i = s.auction.lot, max = Math.min(s.cash[seat] - reserve(s, seat, st) * 0.5, lotWorth(s, i, seat) * (0.8 + 0.1 * dream.next()));
    const bid = s.auction.high ? s.auction.high + 10 : round5(priceOf(s, i) * 0.4);
    return ['bid', bid <= max && bid <= s.cash[seat] ? bid : 0];
  }
  if (s.auction) {
    const i = s.auction.lot, max = Math.min(s.cash[seat] - reserve(s, seat, st) * 0.6, lotWorth(s, i, seat) * (0.72 + 0.1 * dream.next()));
    const bid = round5(max); return ['bid', bid >= lowestBid(s, i) ? bid : 0];
  }
  if (s.phase === 'owe' && isClassic(s)) {
    // Mortgage spare lots first, then sell buildings from the cheapest district, then mortgage the rest.
    const lots = lotsOf(s, seat), spare = (i) => SPACES[i].kind !== 'hood' || !hasSet(s, SPACES[i].d, seat);
    const easy = lots.filter((i) => !s.pawned[i] && bare(s, i)).sort((a, b) => spare(b) - spare(a) || lotWorth(s, a, seat) - lotWorth(s, b, seat));
    if (easy.length && spare(easy[0])) return ['pawn', easy[0]];
    const tall = lots.filter((i) => s.built[i] && inDistrict[SPACES[i].d].every((x) => s.built[x] <= s.built[i])).sort((a, b) => SPACES[a].price - SPACES[b].price);
    return tall.length ? ['raze', tall[0]] : ['pawn', easy[0]];
  }
  if (s.phase === 'owe') {
    const list = lotsOf(s, seat).map((i) => ({ i, v: lotWorth(s, i, seat) - valueOf(s, i) + (SPACES[i].kind === 'hood' && hasSet(s, SPACES[i].d, seat) ? 400 : 0) + 0.15 * valueOf(s, i) }));
    list.sort((a, b) => a.v - b.v); return ['sell', list[0].i];
  }
  if (s.phase === 'buy') {
    const i = s.at[seat], p = priceOf(s, i);
    if (s.cash[seat] < p) return ['pass'];
    const ok = lotWorth(s, i, seat) > p * 1.02 && s.cash[seat] - p >= reserve(s, seat, st) * 0.55;
    return ok && dream.next() >= st.slip ? ['buy'] : ['pass'];
  }
  if (s.phase === 'talk') {
    let best = 0, bv = -1e9;
    DISTRICTS.forEach((_, d) => {
      if (s.mood[d] !== 'steady') return;
      const w = (x) => inDistrict[d].filter((i) => s.owner[i] === x).reduce((n, i) => n + valueOf(s, i), 0);
      const v = (w(seat) - 0.5 * Math.max(...[0, 1, 2].filter((x) => x !== seat).map(w))) * (1 + s.heat[d] / 3);
      if (v > bv) { bv = v; best = d; }
    });
    return ['talk', best];
  }
  // Before the dice and after: cash in on a shaky boom, build, and trade.
  if (s.phase === 'roll' || s.phase === 'done') {
    if (s.R.booms) for (const i of lotsOf(s, seat)) {
      const sp = SPACES[i]; if (sp.kind !== 'hood') continue;
      const risk = popSides(s, sp.d); if (risk < st.sellAt) continue;
      const whole = hasSet(s, sp.d, seat);
      if (whole && left(s) > 2) continue;
      if (s.phase === 'done' || left(s) <= 1) return ['sell', i];
    }
    const can = LOTS.filter((i) => canBuild(s, i, seat)).map((i) => ({ i, v: left(s) * 2 * HIT * SPACES[i].price * (s.R.rent[s.built[i] + 1] - s.R.rent[s.built[i]]) + (s.mood[SPACES[i].d] === 'slump' ? 60 : s.mood[SPACES[i].d] === 'boom' ? -0.35 * buildCost(s, i) : 0) - 5 }))
      .filter((x) => x.v > 0 && s.cash[seat] - buildCost(s, x.i) >= reserve(s, seat, st)).sort((a, b) => b.v - a.v);
    if (can.length && dream.next() >= st.slip) return ['build', can[0].i];
    if (isClassic(s)) {
      const back = lotsOf(s, seat).filter((i) => s.pawned[i] && s.cash[seat] - liftCost(s, i) >= reserve(s, seat, st) + 100).sort((a, b) => lotWorth(s, b, seat) - lotWorth(s, a, seat));
      if (back.length) return ['lift', back[0]];
    }
    if (s.phase === 'done' && !s.snub && s.asked < st.deals && s.round > 2 && left(s) > 2 && (s.round + seat) % (st.deals > 1 ? 1 : 2) === 0) { const d = bestDeal(s, seat, st); if (d) return ['offer', d.to, d.give, d.get, d.cash]; }
    if (s.phase === 'done') return ['end'];
    if (s.jammed[seat] && isClassic(s)) {   // out fast while there is land to buy, slow once the board is dangerous
      const open = LOTS.filter((i) => s.owner[i] === BANK).length;
      return open > 6 ? (s.passes[seat] ? ['side'] : s.cash[seat] > 200 ? ['bail'] : ['try']) : ['try'];
    }
    if (s.jammed[seat]) return left(s) > 10 && s.cash[seat] > 400 ? ['bail'] : ['wait'];
    // A detour is worth saving, so it has to beat the plain roll by more early on.
    const hold = 40 + 160 * (left(s) / span(s)) / s.detours[seat];
    const w = ways(s).map((x) => ({ x, v: step(s, x, seat) - (x.cost ? hold : 0) })).sort((a, b) => b.v - a.v || a.x.cost - b.x.cost);
    return ['go', dream.next() < st.slip ? ways(s)[0].n : w[0].x.n];
  }
  throw new Error('Nothing to do in ' + s.phase);
}
export function playOut(seed, styles, rules, watch) {
  let s = { ...newGame(seed, rules), styles };
  for (let k = 0; !s.over; k++) {
    if (k > 40000) throw new Error('Stuck ' + seed + ' ' + s.phase);
    const m = think(s), t = act(s, m); if (watch) watch(s, m, t); s = t;
  }
  return s;
}
export { YOU, worthOf };
