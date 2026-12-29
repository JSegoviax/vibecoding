// How a match is played. The page, the tests and any later score server all run exactly this.
// Money is in thousands of dollars. States are never changed in place: act() returns a new one.
import { makeRng } from '../daily/rng.js';
import { DISTRICTS, DRAWS, inDistrict, JAM, LOTS, BURGERS, SIZE, SPACES } from './board.js';
import { BLOCK, CLASSIC_NEWS, NEWS } from './cards.js';

export const SEATS = 3, YOU = 0, BANK = -1;
export const RULES = {
  id: 'boom', v: 1, booms: true, top: 3, rounds: 24, cash: 1200, wait: [0, 60, 90], payday: 200, bail: 50, dealt: 2, detours: 3,
  hot: 5,                                   // dots that start a boom
  market: { slump: 0.6, steady: 1, boom: 1.5 },
  rentIn: { slump: 0.5, steady: 1, boom: 2 },
  slump: 4,                                 // rounds a slump lasts
  rent: [0.15, 0.8, 1.8, 3], set: 2,      // of the list price, by how many buildings; a full district doubles bare lots
  burger: [0, 60, 130, 220, 350], draw: [0, 10, 22],
  offers: 3, floor: 0.5,
};
// The familiar rules: nothing is dealt, doubles roll again, anyone may bid in the open, five steps of
// building, half back for a building or a mortgage, and the match goes on until one side is left.
export const CLASSIC = {
  ...RULES, id: 'classic', booms: false, top: 5, rounds: Infinity, cash: 1500, wait: [0, 0, 0], dealt: 0, detours: 0,
  rent: [0.09, 0.45, 1.3, 3.3, 4.2, 5], burger: [0, 30, 60, 120, 240], draw: [0, 5, 11],
  small: 32, towers: 12,                    // how many small buildings and towers there are to go around
};
export const RULESETS = { boom: RULES, classic: CLASSIC };
export const isClassic = (s) => s.R.id === 'classic';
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
    pawned: Array(SIZE).fill(false), rolls: [0, 0, 0], doubles: 0, tries: [0, 0, 0], news: 0, block: 0, asked: 0, snub: false, first: 0, owed: null, auction: null, deal: null, out: [], over: false, won: null, log: [],
  };
  // Classic: the highest roll goes first. A round is over when play comes back around to that seat.
  if (R.id === 'classic') { const r = makeRng('first/' + seed); s.first = s.seat = r.shuffle([0, 1, 2])[0]; }
  // Each side is dealt the same number of lots, of about the same worth, and pays for none of them.
  if (R.dealt) {
    const r = makeRng('deal/' + seed), hoods = LOTS.filter((i) => SPACES[i].kind === 'hood').sort((a, b) => SPACES[a].price - SPACES[b].price || a - b);
    const bands = [hoods.slice(2, 8), hoods.slice(8, 14), hoods.slice(14, 20)];
    for (let k = 0; k < R.dealt; k++) r.shuffle(bands[k % 3]).slice(0, SEATS).forEach((i, seat) => { s.owner[i] = seat; });
  }
  s.dice = diceFor(s);
  return s;
}
export const diceFor = (s) => stream('dice/' + s.seed + '/' + s.seat, isClassic(s) ? s.rolls[s.seat] : s.round - 1, (r) => [six(r), six(r)]);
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
export const valueOf = (s, i) => (s.pawned[i] ? half(s, i) : priceOf(s, i)) + s.built[i] * buildCost(s, i);
export const lotsOf = (s, seat) => LOTS.filter((i) => s.owner[i] === seat);
// Classic only: what a lot's owner can raise on it, and what it costs to lift a mortgage.
export const half = (s, i) => round5(SPACES[i].price / 2);
export const liftCost = (s, i) => Math.ceil(SPACES[i].price * 0.55);
export const raise = (s, i) => s.built[i] * round5(buildCost(s, i) / 2) + (s.pawned[i] ? 0 : half(s, i));
export const bare = (s, i) => !s.built[i] && (SPACES[i].kind !== 'hood' || inDistrict[SPACES[i].d].every((x) => !s.built[x]));
export const worthOf = (s, seat) => (s.out.includes(seat) ? 0 : s.cash[seat] + lotsOf(s, seat).reduce((n, i) => n + valueOf(s, i), 0));
export const hasSet = (s, d, seat) => inDistrict[d].every((i) => s.owner[i] === seat);
// The rent on a space, with every step that leads to it, so the page can show its working.
export function rentParts(s, i, n = 7, owner = s.owner[i]) {
  const sp = SPACES[i], parts = [];
  if (owner === BANK) return { total: 0, parts };
  if (s.pawned[i]) return { total: 0, parts: [['mortgaged', 0]] };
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
export const canBuild = (s, i, seat = s.seat) => SPACES[i].kind === 'hood' && s.owner[i] === seat && s.built[i] < s.R.top && hasSet(s, SPACES[i].d, seat) && inDistrict[SPACES[i].d].every((x) => !s.pawned[x]) && stock(s, i)
  && s.cash[seat] >= buildCost(s, i) && inDistrict[SPACES[i].d].every((x) => s.built[x] >= s.built[i]);
// Classic has only so many buildings. A tower takes one tower and gives four small ones back.
const stock = (s, i) => !isClassic(s) || (s.built[i] === 4 ? s.built.filter((b) => b === 5).length < s.R.towers : s.built.reduce((n, b) => n + (b < 5 ? b : 0), 0) < s.R.small);
// A booming district is checked at the top of every round. It pops on this many sides of a die.
export const popSides = (s, d) => (s.mood[d] === 'boom' ? Math.min(5, 1 + s.since[d] + s.rush[d]) : 0);

// ---- The market ----
function warm(s, d, dots, why) {
  if (!s.R.booms) return;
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
  const mine = lotsOf(s, s.seat), all = mine.reduce((n, i) => n + (isClassic(s) ? raise(s, i) : valueOf(s, i)), s.cash[s.seat]);
  if (all >= sum) return;
  if (isClassic(s) && to !== BANK && s.owed.to.length === 1) {   // everything goes to the one who is owed
    s.cash[to] += s.cash[s.seat] + mine.reduce((n, i) => n + s.built[i] * round5(buildCost(s, i) / 2), 0);
    mine.forEach((i) => { s.owner[i] = to; s.built[i] = 0; });
    leave(s); return;
  }
  // Not enough even after selling everything: what's there is paid, and this side is out.
  if (to !== BANK) s.owed.to.forEach((t) => { s.cash[t] += all / s.owed.to.length; });
  mine.forEach((i) => { s.owner[i] = BANK; s.built[i] = 0; s.pawned[i] = false; });
  leave(s);
}
function leave(s) {
  s.cash[s.seat] = 0; s.out.push(s.seat); s.owed = null; s.phase = 'done'; s.doubles = 0; s.log.push(['out', s.seat]);
  if (alive(s).length === 1) finish(s);
}
function finish(s) {
  s.over = true; s.phase = 'over';
  const order = alive(s).sort((a, b) => worthOf(s, b) - worthOf(s, a));
  s.won = order[0];
}
function land(s, n, times = 1) {
  const me = s.seat, i = s.at[me], sp = SPACES[i];
  s.phase = 'done';
  if (sp.price) {
    if (s.owner[i] === BANK) { s.phase = 'buy'; return; }
    if (s.owner[i] === me) return;
    const rent = rentOf(s, i, n) * times;
    if (!rent) return;
    s.log.push(['rent', me, i, rent, s.owner[i]]);
    if (sp.kind === 'hood') warm(s, sp.d, 1, 'rent');
    owe(s, rent, s.owner[i], 'done');
  } else if (sp.kind === 'fee') { s.log.push(['fee', me, i, sp.fee]); owe(s, sp.fee, BANK, 'done'); }
  else if (sp.kind === 'detour') jam(s);
  else if (sp.kind === 'beach') s.phase = s.R.booms ? 'talk' : 'done';
  else if (sp.kind === 'news' && isClassic(s)) card(s, CLASSIC_NEWS, 'news', n);
  else if (sp.kind === 'news') {
    const c = NEWS[stream('news/' + s.seed, Math.floor(s.news / NEWS.length), deck(NEWS))[s.news % NEWS.length]]; s.news++;
    s.log.push(['news', me, NEWS.indexOf(c)]);
    if (c.warm) c.warm.forEach(([d, k]) => warm(s, d, k, 'news'));
    if (c.check) check(s, 'news/' + s.news);
  } else if (sp.kind === 'block') card(s, BLOCK, 'block', n);
}
function forward(s, to) {   // drives on to a space, past Payday if that is on the way
  const me = s.seat;
  if (to <= s.at[me]) { s.cash[me] += s.R.payday; s.log.push(['payday', me]); }
  s.at[me] = to; s.log.push(['moved', me, to, 0]);
}
function card(s, list, name, n) {
  const me = s.seat, c = list[stream(name + '/' + s.seed, Math.floor(s[name] / list.length), deck(list))[s[name] % list.length]]; s[name]++;
  s.log.push([name, me, list.indexOf(c)]);
  const others = alive(s).filter((x) => x !== me), mine = lotsOf(s, me);
  const small = mine.reduce((k, x) => k + (isClassic(s) && s.built[x] === 5 ? 0 : s.built[x]), 0), tall = isClassic(s) ? mine.filter((x) => s.built[x] === 5).length : 0;
  const cash = (c.cash || 0) + (c.perBuilding || 0) * small + (c.perBuilding || 0) * 4 * tall;
  if (c.pass) s.passes[me]++;
  else if (c.jam) jam(s);
  else if (c.to === 0) { s.at[me] = 0; s.cash[me] += s.R.payday; }
  else if (c.to) { forward(s, c.to); land(s, n); }
  else if (c.near) { forward(s, BURGERS.find((x) => x > s.at[me]) ?? BURGERS[0]); land(s, n, 2); }
  else if (c.back) { s.at[me] -= c.back; s.log.push(['moved', me, s.at[me], -c.back]); land(s, n); }
  else if (c.each > 0) others.forEach((x) => { const k = Math.min(c.each, s.cash[x]); s.cash[x] -= k; s.cash[me] += k; });
  else if (c.each < 0) owe(s, -c.each * others.length, others, 'done');
  else if (cash >= 0) s.cash[me] += cash;
  else owe(s, -cash, BANK, 'done');
}
function jam(s) {
  const me = s.seat;
  s.at[me] = JAM; s.phase = 'done'; s.doubles = 0; s.tries[me] = 0;
  if (!isClassic(s) && s.passes[me]) { s.passes[me]--; s.log.push(['sidestreet', me]); } else { s.jammed[me] = true; s.log.push(['jam', me]); }
}
function take(s, i, seat, sum) {
  s.cash[seat] -= sum; s.owner[i] = seat; s.log.push(['bought', seat, i, sum]);
  if (SPACES[i].kind === 'hood') warm(s, SPACES[i].d, 1, 'bought');
}
// Who has to decide right now.
export const actor = (s) => (s.deal ? s.deal.to : s.auction ? (s.auction.open ? s.auction.order[0] : s.auction.order[s.auction.bids.length]) : s.seat);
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
    heat: s.heat.slice(), pawned: s.pawned.slice(), rolls: s.rolls.slice(), tries: s.tries.slice(), mood: s.mood.slice(), since: s.since.slice(), rush: s.rush.slice(), out: s.out.slice(), log: [] };
}
const need = (ok, why) => { if (!ok) throw new Error(why); };

export function act(old, m) {
  const s = copy(old), [verb, a, b, c, e] = m, me = s.seat;
  need(!s.over, 'over');
  if (verb === 'go') {
    need(s.phase === 'roll' && !s.jammed[me], 'not now');
    const w = ways(s).find((x) => x.n === a); need(w, 'dice');
    s.detours[me] -= w.cost;
    if (isClassic(s)) {
      s.rolls[me]++; s.doubles = s.dice[0] === s.dice[1] ? s.doubles + 1 : 0;
      if (s.doubles === 3) { s.log.push(['doubles', me]); jam(s); return s; }
    }
    const to = s.at[me] + w.n;
    if (to >= SIZE) { s.cash[me] += s.R.payday; s.log.push(['payday', me]); }
    s.at[me] = to % SIZE; s.log.push(['moved', me, s.at[me], w.n]);
    land(s, w.n);
  } else if (verb === 'bail') {
    need(s.phase === 'roll' && s.jammed[me] && s.cash[me] >= s.R.bail, 'not now');
    s.cash[me] -= s.R.bail; s.jammed[me] = false;
  } else if (verb === 'side') { need(s.phase === 'roll' && s.jammed[me] && s.passes[me], 'not now'); s.passes[me]--; s.jammed[me] = false; s.log.push(['sidestreet', me]); }
  else if (verb === 'try') {   // Classic: roll doubles to get out of the jam, or pay on the third try
    need(isClassic(s) && s.phase === 'roll' && s.jammed[me], 'not now');
    const n = s.dice[0] + s.dice[1], out = s.dice[0] === s.dice[1];
    s.rolls[me]++; s.tries[me]++; s.log.push(['try', me, out]);
    if (!out && s.tries[me] < 3) { s.phase = 'done'; return s; }
    s.jammed[me] = false;
    if (!out) { owe(s, s.R.bail, BANK, 'moving'); if (s.phase !== 'moving') { if (s.owed) s.owed.then = 'done'; return s; } }
    s.at[me] += n; s.log.push(['moved', me, s.at[me], n]); land(s, n);
  } else if (verb === 'wait') { need(!isClassic(s) && s.phase === 'roll' && s.jammed[me], 'not now'); s.jammed[me] = false; s.phase = 'done'; }
  else if (verb === 'buy') { const i = s.at[me]; need(s.phase === 'buy' && s.cash[me] >= priceOf(s, i), 'not now'); take(s, i, me, priceOf(s, i)); s.phase = 'done'; }
  else if (verb === 'pass') {
    need(s.phase === 'buy', 'not now');
    const order = [1, 2].map((k) => (me + k) % SEATS).filter((x) => !s.out.includes(x));
    s.auction = isClassic(s) ? { open: true, lot: s.at[me], order: [...order, me], high: 0, by: BANK } : { lot: s.at[me], order, bids: [] };
  } else if (verb === 'bid') {
    need(s.auction, 'no auction');
    const q = s.auction, who = actor(s);
    if (q.open) {   // in the open: go higher or drop out, until nobody is left to answer
      need(a === 0 || (a >= q.high + 5 && a <= s.cash[who]), 'bid');
      const rest = q.order.slice(1), n = a ? { ...q, high: a, by: who, order: [...rest, who] } : { ...q, order: rest };
      s.log.push(['bid', who, a]);
      if (n.order.length > (n.by === BANK ? 0 : 1)) { s.auction = n; return s; }
      s.auction = null; s.phase = 'done'; s.log.push(['auction', n.lot, [n.by], [n.high]]);
      if (n.by !== BANK) take(s, n.lot, n.by, n.high);
      return s;
    }
    need(a === 0 || (a >= lowestBid(s, q.lot) && a <= s.cash[who]), 'bid');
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
  } else if (verb === 'pawn') {
    need(isClassic(s) && ['roll', 'done', 'owe', 'buy'].includes(s.phase) && !s.deal && !s.auction && s.owner[a] === me && !s.pawned[a] && bare(s, a), 'mortgage');
    s.pawned[a] = true; s.cash[me] += half(s, a); s.log.push(['pawned', me, a, half(s, a)]); settle(s);
  } else if (verb === 'lift') {
    need(isClassic(s) && ['roll', 'done'].includes(s.phase) && s.owner[a] === me && s.pawned[a] && s.cash[me] >= liftCost(s, a), 'lift');
    s.pawned[a] = false; s.cash[me] -= liftCost(s, a); s.log.push(['lifted', me, a, liftCost(s, a)]);
  } else if (verb === 'raze') {   // back to the bank for half, evenly across the district
    need(isClassic(s) && ['roll', 'done', 'owe', 'buy'].includes(s.phase) && !s.deal && !s.auction && s.owner[a] === me && s.built[a] && inDistrict[SPACES[a].d].every((x) => s.built[x] <= s.built[a]), 'sell');
    const sum = round5(buildCost(s, a) / 2); s.built[a]--; s.cash[me] += sum; s.log.push(['razed', me, a, sum]); settle(s);
  } else if (verb === 'sell') {
    need(!isClassic(s) && ['roll', 'done', 'owe', 'buy'].includes(s.phase) && !s.auction && !s.deal && s.owner[a] === me, 'sell');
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
  } else if (verb === 'counter') {   // answer an offer with one of your own: the other side gets one yes or no
    need(s.deal && !s.deal.again, 'counter');
    const d = { from: s.deal.to, to: s.deal.from, give: a, get: b, cash: c, again: true };
    need(fairDeal(s, d), 'offer'); s.log.push(['counter', d]); s.deal = d;
  } else if (verb === 'yes') { need(s.deal && fairDeal(s, s.deal), 'deal'); swap(s, s.deal); s.log.push(['deal', s.deal]); s.deal = null; }
  else if (verb === 'no') { need(s.deal, 'deal'); s.log.push(['nodeal', s.deal]); s.deal = null; s.snub = true; }
  else if (verb === 'end') {
    need(s.phase === 'done' && !s.deal && !s.auction, 'not now');
    if (isClassic(s) && s.doubles && !s.out.includes(me) && !s.jammed[me]) { s.phase = 'roll'; s.dice = diceFor(s); return s; }
    s.doubles = 0;
    let next = me;
    do { next = (next + 1) % SEATS; if (next === s.first) { s.round++; if (s.round > s.R.rounds) { check(s, 'last'); finish(s); return s; } newRound(s); } } while (s.out.includes(next));
    s.seat = next; s.phase = 'roll'; s.asked = 0; s.snub = false; s.dice = diceFor(s);
  } else need(false, 'unknown move');
  return s;
}
