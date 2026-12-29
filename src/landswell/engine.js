// How a match is played. The page, the tests and any later score server all run exactly this.
// Money is in thousands of dollars. States are never changed in place: act() returns a new one.
import { makeRng } from '../daily/rng.js';
import { DISTRICTS, DRAWS, inDistrict, JAM, LOTS, BURGERS, SIZE, SPACES } from './board.js';
import { BLOCK, NEWS } from './cards.js';

export const SEATS = 3, YOU = 0, BANK = -1;
export const RULES = {
  v: 1, rounds: 24, cash: 1200, wait: [0, 60, 90], payday: 200, bail: 50, dealt: 2, detours: 3,
  hot: 5,                                   // dots that start a boom
  market: { slump: 0.6, steady: 1, boom: 1.5 },
  rentIn: { slump: 0.5, steady: 1, boom: 2 },
  slump: 4,                                 // rounds a slump lasts
  rent: [0.15, 0.8, 1.8, 3], set: 2,      // of the list price, by how many buildings; a full district doubles bare lots
  burger: [0, 60, 130, 220, 350], draw: [0, 10, 22],
  offers: 3, floor: 0.5,
};
const streams = new Map();
function stream(name, i, make) {
  let s = streams.get(name);
  if (!s) { if (streams.size > 90) streams.clear(); s = { rng: makeRng(name), list: [] }; streams.set(name, s); }
  while (s.list.length <= i) s.list.push(make(s.rng));
  return s.list[i];
}
const six = (r) => 1 + r.int(6);
const deck = (list) => (r) => r.shuffle(list.map((_, i) => i));

export function newGame(seed, rules = {}) {
  const R = { ...RULES, ...rules };
  const s = {
    seed, R, round: 1, seat: 0, turn: 0, phase: 'roll', dice: null, at: [0, 0, 0], cash: R.wait.map((x) => R.cash + x),
    owner: Array(SIZE).fill(BANK), built: Array(SIZE).fill(0), jammed: [false, false, false], passes: [0, 0, 0], detours: Array(SEATS).fill(R.detours),
    heat: DISTRICTS.map(() => 0), mood: DISTRICTS.map(() => 'steady'), since: DISTRICTS.map(() => 0), rush: DISTRICTS.map(() => 0),
    news: 0, block: 0, asked: 0, snub: false, owed: null, auction: null, deal: null, out: [], over: false, won: null, log: [],
  };
  // Each side is dealt the same number of lots, of about the same worth, and pays for none of them.
  if (R.dealt) {
    const r = makeRng('deal/' + seed), hoods = LOTS.filter((i) => SPACES[i].kind === 'hood').sort((a, b) => SPACES[a].price - SPACES[b].price || a - b);
    const bands = [hoods.slice(2, 8), hoods.slice(8, 14), hoods.slice(14, 20)];
    for (let k = 0; k < R.dealt; k++) r.shuffle(bands[k % 3]).slice(0, SEATS).forEach((i, seat) => { s.owner[i] = seat; });
  }
  s.dice = diceFor(s);
  return s;
}
export const diceFor = (s) => stream('dice/' + s.seed + '/' + s.seat, s.round - 1, (r) => [six(r), six(r)]);
// The ways to move: what the dice say, or one space either side of it for one of your detours.
export function ways(s) {
  const n = s.dice[0] + s.dice[1], to = (k) => (s.at[s.seat] + k) % SIZE;
  return [{ n, to: to(n), cost: 0 }].concat(s.detours[s.seat] ? [{ n: n - 1, to: to(n - 1), cost: 1 }, { n: n + 1, to: to(n + 1), cost: 1 }] : []);
}

// ---- What things are worth today ----
export const moodOf = (s, i) => (SPACES[i].kind === 'hood' ? s.mood[SPACES[i].d] : 'steady');
export const round5 = (n) => Math.round(n / 5) * 5;
export const priceOf = (s, i) => round5(SPACES[i].price * s.R.market[moodOf(s, i)]);
export const buildCost = (s, i) => round5((SPACES[i].price / 2) * s.R.market[moodOf(s, i)]);
export const valueOf = (s, i) => priceOf(s, i) + s.built[i] * buildCost(s, i);
export const lotsOf = (s, seat) => LOTS.filter((i) => s.owner[i] === seat);
export const worthOf = (s, seat) => (s.out.includes(seat) ? 0 : s.cash[seat] + lotsOf(s, seat).reduce((n, i) => n + valueOf(s, i), 0));
export const hasSet = (s, d, seat) => inDistrict[d].every((i) => s.owner[i] === seat);
// The rent on a space, with every step that leads to it, so the page can show its working.
export function rentParts(s, i, n = 7, owner = s.owner[i]) {
  const sp = SPACES[i], parts = [];
  if (owner === BANK) return { total: 0, parts };
  if (sp.kind === 'burger') { const k = BURGERS.filter((x) => s.owner[x] === owner).length; return { total: s.R.burger[k], parts: [['stands', k]] }; }
  if (sp.kind === 'draw') { const k = DRAWS.filter((x) => s.owner[x] === owner).length; return { total: s.R.draw[k] * n, parts: [['roll', n], ['each', s.R.draw[k]]] }; }
  let rent = sp.price * s.R.rent[s.built[i]];
  parts.push([s.built[i] ? 'buildings' : 'lot', round5(rent)]);
  if (!s.built[i] && hasSet(s, sp.d, owner)) { rent *= s.R.set; parts.push(['set', s.R.set]); }
  const mood = s.mood[sp.d];
  if (mood !== 'steady') { rent *= s.R.rentIn[mood]; parts.push([mood, s.R.rentIn[mood]]); }
  return { total: round5(rent), parts };
}
export const rentOf = (s, i, n, owner) => rentParts(s, i, n, owner).total;
export const canBuild = (s, i, seat = s.seat) => SPACES[i].kind === 'hood' && s.owner[i] === seat && s.built[i] < 3 && hasSet(s, SPACES[i].d, seat)
  && s.cash[seat] >= buildCost(s, i) && inDistrict[SPACES[i].d].every((x) => s.built[x] >= s.built[i]);
// A booming district is checked at the top of every round. It pops on this many sides of a die.
export const popSides = (s, d) => (s.mood[d] === 'boom' ? Math.min(5, 1 + s.since[d] + s.rush[d]) : 0);

// ---- The market ----
function warm(s, d, dots, why) {
  if (s.mood[d] === 'slump') return;
  if (s.mood[d] === 'boom') return;
  s.heat[d] = Math.max(0, Math.min(s.R.hot, s.heat[d] + dots));
  if (s.heat[d] >= s.R.hot) { s.mood[d] = 'boom'; s.since[d] = 0; s.rush[d] = 0; s.log.push(['boom', d, why]); }
}
function check(s, tag) {
  s.mood.forEach((m, d) => {
    if (m !== 'boom') return;
    const roll = stream('pop/' + s.seed + '/' + tag, d, six), sides = popSides(s, d);
    if (roll <= sides) { s.mood[d] = 'slump'; s.since[d] = 0; s.heat[d] = 0; s.log.push(['pop', d, roll, sides]); }
    else s.log.push(['held', d, roll, sides]);
  });
}
function newRound(s) {
  const tag = 'round/' + s.round;
  check(s, tag);
  s.mood.forEach((m, d) => {
    if (s.log.some((l) => l[0] === 'pop' && l[1] === d)) return;
    if (m === 'steady') return;
    s.since[d]++;
    if (m === 'slump' && s.since[d] >= s.R.slump) { s.mood[d] = 'steady'; s.since[d] = 0; s.log.push(['recovered', d]); }
  });
}

// ---- Money ----
const alive = (s) => [0, 1, 2].filter((x) => !s.out.includes(x));
function settle(s) {   // pays what's owed as soon as there is enough
  const o = s.owed;
  if (!o || s.cash[s.seat] < o.sum) return;
  s.cash[s.seat] -= o.sum;
  if (o.to !== BANK) o.to.forEach((t) => { s.cash[t] += o.sum / o.to.length; });
  s.owed = null; s.phase = o.then;
}
function owe(s, sum, to, then) {
  s.owed = { sum, to: to === BANK ? BANK : [].concat(to), then }; s.phase = 'owe';
  settle(s);
  if (!s.owed) return;
  const all = lotsOf(s, s.seat).reduce((n, i) => n + valueOf(s, i), s.cash[s.seat]);
  if (all >= sum) return;
  // Not enough even after selling everything: what's there is paid, and this side is out.
  if (to !== BANK) s.owed.to.forEach((t) => { s.cash[t] += all / s.owed.to.length; });
  lotsOf(s, s.seat).forEach((i) => { s.owner[i] = BANK; s.built[i] = 0; });
  s.cash[s.seat] = 0; s.out.push(s.seat); s.owed = null; s.phase = 'done'; s.log.push(['out', s.seat]);
  if (alive(s).length === 1) finish(s);
}
function finish(s) {
  s.over = true; s.phase = 'over';
  const order = alive(s).sort((a, b) => worthOf(s, b) - worthOf(s, a));
  s.won = order[0];
}
function land(s, n) {
  const me = s.seat, i = s.at[me], sp = SPACES[i];
  s.phase = 'done';
  if (sp.price) {
    if (s.owner[i] === BANK) { s.phase = 'buy'; return; }
    if (s.owner[i] === me) return;
    const rent = rentOf(s, i, n);
    s.log.push(['rent', me, i, rent, s.owner[i]]);
    if (sp.kind === 'hood') warm(s, sp.d, 1, 'rent');
    owe(s, rent, s.owner[i], 'done');
  } else if (sp.kind === 'fee') { s.log.push(['fee', me, i, sp.fee]); owe(s, sp.fee, BANK, 'done'); }
  else if (sp.kind === 'detour') jam(s);
  else if (sp.kind === 'beach') s.phase = 'talk';
  else if (sp.kind === 'news') {
    const c = NEWS[stream('news/' + s.seed, Math.floor(s.news / NEWS.length), deck(NEWS))[s.news % NEWS.length]]; s.news++;
    s.log.push(['news', me, NEWS.indexOf(c)]);
    if (c.warm) c.warm.forEach(([d, k]) => warm(s, d, k, 'news'));
    if (c.check) check(s, 'news/' + s.news);
  } else if (sp.kind === 'block') {
    const c = BLOCK[stream('block/' + s.seed, Math.floor(s.block / BLOCK.length), deck(BLOCK))[s.block % BLOCK.length]]; s.block++;
    s.log.push(['block', me, BLOCK.indexOf(c)]);
    const others = alive(s).filter((x) => x !== me), mine = lotsOf(s, me).reduce((k, x) => k + s.built[x], 0);
    const cash = (c.cash || 0) + (c.perBuilding || 0) * mine;
    if (c.pass) s.passes[me]++;
    else if (c.to === 0) { s.at[me] = 0; s.cash[me] += s.R.payday; }
    else if (c.each > 0) others.forEach((x) => { const k = Math.min(c.each, s.cash[x]); s.cash[x] -= k; s.cash[me] += k; });
    else if (c.each < 0) owe(s, -c.each * others.length, others, 'done');
    else if (cash >= 0) s.cash[me] += cash;
    else owe(s, -cash, BANK, 'done');
  }
}
function jam(s) {
  const me = s.seat;
  s.at[me] = JAM; s.phase = 'done';
  if (s.passes[me]) { s.passes[me]--; s.log.push(['sidestreet', me]); } else { s.jammed[me] = true; s.log.push(['jam', me]); }
}
function take(s, i, seat, sum) {
  s.cash[seat] -= sum; s.owner[i] = seat; s.log.push(['bought', seat, i, sum]);
  if (SPACES[i].kind === 'hood') warm(s, SPACES[i].d, 1, 'bought');
}
// Who has to decide right now.
export const actor = (s) => (s.deal ? s.deal.to : s.auction ? s.auction.order[s.auction.bids.length] : s.seat);
export const lowestBid = (s, i) => round5(priceOf(s, i) * s.R.floor);

export function fairDeal(s, d) {
  const ok = (seat, list) => list.every((i) => s.owner[i] === seat);
  if (!ok(d.from, d.give) || !ok(d.to, d.get) || d.from === d.to || s.out.includes(d.to)) return false;
  if (!d.give.length && !d.get.length) return false;
  if ([...d.give, ...d.get].some((i) => s.built[i] || (SPACES[i].kind === 'hood' && inDistrict[SPACES[i].d].some((x) => s.built[x])))) return false;
  return d.cash >= 0 ? s.cash[d.from] >= d.cash : s.cash[d.to] >= -d.cash;
}
export function swap(s, d) {
  d.give.forEach((i) => { s.owner[i] = d.to; }); d.get.forEach((i) => { s.owner[i] = d.from; });
  s.cash[d.from] -= d.cash; s.cash[d.to] += d.cash;
}
export function copy(s) {
  return { ...s, at: s.at.slice(), cash: s.cash.slice(), owner: s.owner.slice(), built: s.built.slice(), jammed: s.jammed.slice(), passes: s.passes.slice(), detours: s.detours.slice(),
    heat: s.heat.slice(), mood: s.mood.slice(), since: s.since.slice(), rush: s.rush.slice(), out: s.out.slice(), log: [] };
}
const need = (ok, why) => { if (!ok) throw new Error(why); };

export function act(old, m) {
  const s = copy(old), [verb, a, b, c, e] = m, me = s.seat;
  need(!s.over, 'over');
  if (verb === 'go') {
    need(s.phase === 'roll' && !s.jammed[me], 'not now');
    const w = ways(s).find((x) => x.n === a); need(w, 'dice');
    s.detours[me] -= w.cost;
    const to = s.at[me] + w.n;
    if (to >= SIZE) { s.cash[me] += s.R.payday; s.log.push(['payday', me]); }
    s.at[me] = to % SIZE; s.log.push(['moved', me, s.at[me], w.n]);
    land(s, w.n);
  } else if (verb === 'bail') {
    need(s.phase === 'roll' && s.jammed[me] && s.cash[me] >= s.R.bail, 'not now');
    s.cash[me] -= s.R.bail; s.jammed[me] = false;
  } else if (verb === 'wait') { need(s.phase === 'roll' && s.jammed[me], 'not now'); s.jammed[me] = false; s.phase = 'done'; }
  else if (verb === 'buy') { const i = s.at[me]; need(s.phase === 'buy' && s.cash[me] >= priceOf(s, i), 'not now'); take(s, i, me, priceOf(s, i)); s.phase = 'done'; }
  else if (verb === 'pass') {
    need(s.phase === 'buy', 'not now');
    const order = [1, 2].map((k) => (me + k) % SEATS).filter((x) => !s.out.includes(x));
    s.auction = { lot: s.at[me], order, bids: [] };
  } else if (verb === 'bid') {
    need(s.auction, 'no auction');
    const q = s.auction, who = actor(s); need(a === 0 || (a >= lowestBid(s, q.lot) && a <= s.cash[who]), 'bid');
    const bids = q.bids.concat(a);
    if (bids.length < q.order.length) s.auction = { ...q, bids };
    else {
      const best = Math.max(...bids);
      s.auction = null; s.phase = 'done';
      s.log.push(['auction', q.lot, q.order, bids]);
      if (best > 0) take(s, q.lot, q.order[bids.indexOf(best)], best);
    }
  } else if (verb === 'build') {
    need((s.phase === 'roll' || s.phase === 'done') && canBuild(s, a), 'build');
    s.cash[me] -= buildCost(s, a); s.built[a]++; s.log.push(['built', me, a, s.built[a]]); warm(s, SPACES[a].d, 1, 'built');
  } else if (verb === 'sell') {
    need(['roll', 'done', 'owe', 'buy'].includes(s.phase) && !s.auction && !s.deal && s.owner[a] === me, 'sell');
    const d = SPACES[a].d, sum = valueOf(s, a);
    s.cash[me] += sum; s.owner[a] = BANK; s.built[a] = 0; s.log.push(['sold', me, a, sum]);
    if (SPACES[a].kind === 'hood') {
      if (s.mood[d] === 'boom') s.rush[d]++; else warm(s, d, -1, 'sold');
    }
    settle(s);
  } else if (verb === 'talk') { need(s.phase === 'talk' && DISTRICTS[a], 'talk'); s.log.push(['talk', me, a]); warm(s, a, 2, 'talk'); s.phase = 'done'; }
  else if (verb === 'offer') {
    const d = { from: me, to: a, give: b, get: c, cash: e };
    need((s.phase === 'roll' || s.phase === 'done') && s.asked < s.R.offers && fairDeal(s, d), 'offer');
    s.deal = d; s.asked++;
  } else if (verb === 'yes') { need(s.deal && fairDeal(s, s.deal), 'deal'); swap(s, s.deal); s.log.push(['deal', s.deal]); s.deal = null; }
  else if (verb === 'no') { need(s.deal, 'deal'); s.log.push(['nodeal', s.deal]); s.deal = null; s.snub = true; }
  else if (verb === 'end') {
    need(s.phase === 'done' && !s.deal && !s.auction, 'not now');
    let next = me;
    do { next++; if (next === SEATS) { next = 0; s.round++; if (s.round > s.R.rounds) { check(s, 'last'); finish(s); return s; } newRound(s); } } while (s.out.includes(next));
    s.seat = next; s.phase = 'roll'; s.asked = 0; s.snub = false; s.dice = diceFor(s);
  } else need(false, 'unknown move');
  return s;
}
