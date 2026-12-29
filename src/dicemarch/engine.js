// How a match is played, whichever set of rules it uses (see rulesets.js). No page code in here:
// the page, the tests and a future score server all run exactly this.
import { makeRng } from '../daily/rng.js';
import { attackDiceFor, defendDiceFor, siegeOdds } from './odds.js';
import { CLASSIC } from './rulesets.js';

export const SEATS = 3;
export const YOU = 0;
export const NEUTRAL = -1;
export const POINTS = { land: 2, town: 3, crown: 8, rival: 15, round: 6 };

// Dice are compared in pairs. Good ground gives its defender more dice, and the best two count.
export const DUEL = { attack: 3, defend: 2, hill: 1, keep: 2, high: 1 };

// A card is its kind and the land it names, like 'horse:12'. A wild card names none.
export const kindOf = (card) => card.split(':')[0];
export const landOf = (card) => (card.includes(':') ? +card.split(':')[1] : null);
// Three cards bring more each time anyone trades, as in Risk: 4, 6, 8, 10, 12, 15, then 5 more each time.
export const TRADE = { cards: 3, land: 2 };
export const tradeWorth = (trades) => (trades < 5 ? 4 + 2 * trades : 15 + 5 * (trades - 5));
const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const key = (q, r) => q + ',' + r;
const turn = ([q, r]) => [-q - r, q];   // a third of a full turn around the middle

// ---- Map: one third is drawn from the seed, then turned twice, so all three starts are equal ----
export const SETUP = { lakes: 6, towns: 3, hills: 3, held: 3, guard: [4, 4, 4] };
export function makeMap(seed, level = 3, { rules = CLASSIC, death = false, ...more } = {}) {
  const set = { ...SETUP, ...rules.modes[death ? 'death' : 'rounds'], ...more };
  const rng = makeRng('conquest/2/' + seed);
  const dist = ([q, r]) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
  const corner = ([q, r]) => dist([q, r]) === 4 && [q, r, q + r].includes(0);
  const third = [], seen = new Set(['0,0']);
  for (let q = -4; q <= 4; q++) for (let r = -4; r <= 4; r++) {
    if (dist([q, r]) > 4 || corner([q, r]) || seen.has(key(q, r))) continue;
    const trio = [[q, r], turn([q, r]), turn(turn([q, r]))];
    trio.forEach((c) => seen.add(key(...c)));
    third.push(trio);
  }
  for (let attempt = 0; attempt < 2000; attempt++) {
    const order = rng.shuffle(third);
    const lakeTrios = order.filter((t) => dist(t[0]) > 1).slice(0, set.lakes);
    const lakes = new Set(lakeTrios.flat().map((c) => key(...c)));
    const cells = [[0, 0], ...third.flat()].filter((c) => !lakes.has(key(...c)));
    cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const at = new Map(cells.map((c, i) => [key(...c), i]));
    const id = (c) => at.get(key(...c));
    const near = cells.map(([q, r]) => DIRS.map(([a, b]) => id([q + a, r + b])).filter((i) => i !== undefined));
    if (near.some((n) => n.length < 2)) continue;
    // Seven lands side by side is the most that stays easy to tap on a phone.
    if ([-1, 0, 1].some((r) => cells.filter((c) => c[1] === r).length > 7)) continue;
    const reach = new Set([0]), todo = [0];
    while (todo.length) for (const n of near[todo.pop()]) if (!reach.has(n)) { reach.add(n); todo.push(n); }
    if (reach.size !== cells.length) continue;
    const dry = order.filter((t) => !lakes.has(key(...t[0])));
    const rim = dry.filter((t) => dist(t[0]) >= 3 && near[id(t[0])].length >= 3);
    if (!rim.length) continue;
    const home = rng.pick(rim);
    // Each side also begins with the lands right beside its keep.
    const held = [home];
    for (const t of dry) {
      if (held.length >= set.held) break;
      if (held.includes(t) || dist(t[0]) < 2) continue;
      if (t.some((c) => near[id(home[0])].includes(id(c)))) held.push(t);
    }
    if (held.length < set.held) continue;
    const rest = dry.filter((t) => !held.includes(t));
    const towns = new Set(rest.filter((t) => dist(t[0]) >= 2).slice(0, set.towns).flat().map(id));
    const hills = new Set(rest.filter((t) => !towns.has(id(t[0]))).slice(0, set.hills).flat().map(id));
    const owner = Array(cells.length).fill(NEUTRAL), troops = Array(cells.length).fill(0);
    for (const t of rest) { const n = 1 + (towns.has(id(t[0])) ? 1 : 0) + rng.int(2); t.forEach((c) => { troops[id(c)] = n; }); }
    const crown = id([0, 0]);
    troops[crown] = 5;
    const spots = home.map(id).sort((a, b) => cells[b][1] - cells[a][1] || cells[a][0] - cells[b][0]);
    const start0 = cells[spots[0]];
    const homes = [start0, turn(start0), turn(turn(start0))].map(id);
    homes.forEach((i, s) => { owner[i] = s; troops[i] = set.guard[s]; });
    for (const t of held.slice(1)) {
      const mate = t.find((c) => near[homes[0]].includes(id(c)));
      [mate, turn(mate), turn(turn(mate))].forEach((c, s) => { owner[id(c)] = s; troops[id(c)] = 2; });
    }
    return { rules, death, duel: set.duel || DUEL, seed, level, rounds: set.rounds, marches: set.marches, start: set.start, cells, near, towns, hills, crown, lakes: lakeTrios.flat(), owner, troops, homes };
  }
  throw new Error('No map for ' + seed);
}

// ---- Dice and cards come from the seed, so everyone gets the same luck ----
const streams = new Map();
function stream(name, i, make) {
  let s = streams.get(name);
  if (!s) { if (streams.size > 60) streams.clear(); s = { rng: makeRng(name), list: [] }; streams.set(name, s); }
  while (s.list.length <= i) s.list.push(make(s.rng));
  return s.list[i];
}
// An online match has no such seed, or a player could work out what's coming. Each piece of luck
// is made by the database once a move is in, and `s.luck` holds the latest (see online.js).
const cardAt = ({ map, luck }, seat, i) => {
  if (luck) { const r = makeRng('card/' + luck + '/' + seat + '/' + i), kind = map.rules.deck(r); return kind === 'wild' ? kind : kind + ':' + r.int(map.cells.length); }
  const from = (map.luck || map.seed) + '/' + seat, kind = stream('cards/' + (map.rules.lands ? map.rules.id + '/' : '') + from, i, map.rules.deck);
  return map.rules.lands && kind !== 'wild' ? kind + ':' + stream('lands/' + from, i, (r) => r.int(map.cells.length)) : kind;
};

// Each roll of the game has its own dice, waiting face down. Roll
// number 7 meets the same dice whoever makes it, so a day's scores can be compared.
const throwDice = (r) => { const l = Array.from({ length: 8 }, () => 1 + r.int(6)); return { attack: l.slice(0, 3), defend: l.slice(3) }; };
const rollsAt = ({ map, luck }, i) => (luck ? throwDice(makeRng('duel/' + luck + '/' + i)) : stream('duel/' + (map.luck || map.seed), i, throwDice));

export function newGame(map) {
  const s = {
    map, owner: map.owner.slice(), troops: map.troops.slice(), walls: Array(map.cells.length).fill(-1),
    round: 1, seat: 0, fresh: true, die: 0, six: false, still: false, split: null, siege: null, marches: map.marches, muster: 0, moved: false, took: false,
    hands: [[], [], []], drawn: [0, 0, 0], trades: 0, out: [], beat: [0, 0, 0], over: false, won: null,
  };
  s.muster = income(s, 0);
  return s;
}
export const landsOf = (s, seat) => { const l = []; for (let i = 0; i < s.owner.length; i++) if (s.owner[i] === seat) l.push(i); return l; };
// With this many cards in hand, trading comes before anything else. Nobody is held up mid-turn
// by a full hand they already had: only by cards that come on top of it.
export const mustTrade = (s) => s.hands[s.seat].length >= s.map.rules.hand + (s.fresh ? 0 : 1);
// By Classic rules you trade before your first attack, or when a beaten rival's cards fill your hand.
export const canTrade = (s) => s.fresh || !!s.map.rules.anytime || mustTrade(s);
export function income(s, seat) {
  let lands = 0, extra = 0;
  for (let i = 0; i < s.owner.length; i++) if (s.owner[i] === seat) {
    lands++;
    if (s.map.towns.has(i)) extra++;
    if (i === s.map.crown) extra += 2;
  }
  return lands ? 2 + Math.floor(lands / 3) + extra : 0;
}
// Who stands beside a land: how many troops each other side has there, and whether it touches
// open land, which never attacks. With neither, nobody can reach it.
export function facing(s, i) {
  const rivals = new Map();
  let open = false;
  for (const n of s.map.near[i]) { const o = s.owner[n]; if (o === NEUTRAL) open = true; else if (o !== s.owner[i]) rivals.set(o, (rivals.get(o) || 0) + s.troops[n]); }
  return { open, rivals: [...rivals] };
}
// The dice a land adds to its defense, and why.
export const extraDice = (s, i) => { const d = s.map.duel; return (s.map.hills.has(i) ? d.hill : 0) + (s.map.homes.includes(i) ? d.keep : 0) + (s.walls[i] >= 0 ? d.high : 0); };
// Before an attack: what each side would roll, the chance of taking the land if you keep
// rolling, and who'd be left on average. Reads nothing that a player can't see.
export function forecast(s, from, to) {
  const able = s.troops[from] - 1, troops = s.troops[to], extra = extraDice(s, to);
  return { able, troops, extra, dice: [attackDiceFor(able, s.map.duel.attack), defendDiceFor(troops, extra, s.still, s.map.duel.defend)], ...siegeOdds(able, troops, extra, s.six, s.still) };
}
// One roll, real dice included. Only for playing an attack out, never for planning one.
// Highest meets highest, then second meets second, and each pair costs the loser 1.
export function battle(s, from, to) {
  const { dice: [na, nd] } = forecast(s, from, to), r = rollsAt(s, s.die), down = (l) => l.sort((a, b) => b - a);
  const attackDice = r.attack.slice(0, na), defendDice = down(r.defend.slice(0, nd));
  if (s.six) attackDice[0] = 6;
  down(attackDice);
  const pairs = Array.from({ length: Math.min(na, nd, s.map.duel.defend, s.troops[to]) }, (_, i) => ({ a: attackDice[i], d: defendDice[i], won: attackDice[i] > defendDice[i] }));
  const killed = pairs.filter((p) => p.won).length, lost = pairs.length - killed, held = s.troops[to] - killed;
  return { attackDice, defendDice, pairs, lost, killed, held, left: s.troops[from] - lost, win: held < 1, done: held < 1 || s.troops[from] - lost < 2 };
}
export function joined(s, from, to) {
  const seat = s.owner[from];
  const seen = new Set([from]);
  const todo = [from];
  while (todo.length) for (const n of s.map.near[todo.pop()]) if (s.owner[n] === seat && !seen.has(n)) { if (n === to) return true; seen.add(n); todo.push(n); }
  return false;
}
export function score(s, seat) {
  let lands = 0, towns = 0;
  for (let i = 0; i < s.owner.length; i++) if (s.owner[i] === seat) { lands++; if (s.map.towns.has(i)) towns++; }
  const crown = s.owner[s.map.crown] === seat;
  const early = !s.map.death && s.over && s.won === seat ? Math.max(0, s.map.rounds - s.round) : 0;
  const parts = { start: lands ? s.map.start[seat] : 0, lands: lands * POINTS.land, towns: towns * POINTS.town, crown: crown ? POINTS.crown : 0, rivals: s.beat[seat] * POINTS.rival, early: early * POINTS.round };
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts, lands, townCount: towns, crown };
}

const fail = (why) => { throw new Error(why); };
const copy = (s) => ({ ...s, owner: s.owner.slice(), troops: s.troops.slice(), walls: s.walls.slice(), hands: s.hands.map((h) => h.slice()), drawn: s.drawn.slice(), out: s.out.slice(), beat: s.beat.slice() });
const isLand = (s, i) => Number.isInteger(i) && i >= 0 && i < s.owner.length;

// Moves: ['add', land, n]  ['hit', from, to]  ['in', n]  ['stop']  ['go', from, to, n]  ['card', card, land?]  ['trade', card, card, card]  ['end']
// A 'go' with no number takes everyone but one.
// A move that isn't allowed throws. A score server relies on that.
export function act(old, move) {
  if (old.over) fail('The game is over');
  const s = copy(old);
  s.split = null; // moving on without choosing leaves everyone in the new land
  const me = s.seat;
  const mine = (i) => isLand(s, i) && s.owner[i] === me;
  // Doing anything else ends an attack that's under way, and its cards with it.
  const again = s.siege && move[0] === 'hit' && move[1] === s.siege[0] && move[2] === s.siege[1];
  if (s.siege && !again) { s.siege = null; s.six = false; s.still = false; }
  if (mustTrade(old) && !['trade', 'card', 'in'].includes(move[0])) fail('Trade in three cards first');
  if (move[0] !== 'trade' && move[0] !== 'card' && move[0] !== 'add') s.fresh = false;
  switch (move[0]) {
    case 'add': {
      const [, i, n] = move;
      if (!mine(i) || !Number.isInteger(n) || n < 1 || n > s.muster) fail('Cannot place there');
      s.troops[i] += n; s.muster -= n;
      return s;
    }
    case 'hit': {
      const [, a, b] = move;
      if (s.muster > 0) fail('Place your troops first');
      if (s.marches < 1 && !again) fail('No attacks left this turn');
      if (!mine(a) || !isLand(s, b) || s.owner[b] === me || !s.map.near[a].includes(b)) fail('Cannot attack there');
      if (s.troops[a] < 2) fail('Not enough troops');
      const f = battle(s, a, b);
      s.die += 1;
      if (!again) s.marches -= 1;
      s.siege = f.done ? null : [a, b];
      if (!s.siege) { s.six = false; s.still = false; }
      if (f.win) {
        const was = s.owner[b];
        // Whoever is left can move in, all but one.
        s.troops[a] = 1; s.owner[b] = me; s.troops[b] = f.left - 1; s.walls[b] = -1; s.took = true;
        if (was !== NEUTRAL && !s.owner.includes(was)) {
          s.out.push(was); s.beat[me] += 1;
          for (const c of s.hands[was]) if (s.hands[me].length < (s.map.rules.most || 99)) s.hands[me].push(c);
          s.hands[was] = [];
        }
        if (s.out.length === SEATS - 1) { s.over = true; s.won = me; }
        else if (s.troops[b] > 1) s.split = [a, b];
      } else { s.troops[a] -= f.lost; s.troops[b] -= f.killed; }
      return s;
    }
    case 'stop': { if (!old.siege) fail('No attack to stop'); return s; }
    case 'in': {
      // Right after a win: how many of the attackers hold the new land. The others go back home.
      if (!old.split) fail('Nothing to share out');
      const [a, b] = old.split, n = move[1];
      if (!Number.isInteger(n) || n < 1 || n > s.troops[b]) fail('At least one has to hold it');
      s.troops[a] += s.troops[b] - n; s.troops[b] = n;
      return s;
    }
    case 'go': {
      const [, a, b, n = s.troops[a] - 1] = move;
      if (s.muster > 0) fail('Place your troops first');
      if (s.moved) fail('One move a turn');
      if (!mine(a) || !mine(b) || a === b || s.troops[a] < 2 || !joined(s, a, b)) fail('Cannot move there');
      if (!Number.isInteger(n) || n < 1 || n >= s.troops[a]) fail('Cannot move that many');
      s.troops[b] += n; s.troops[a] -= n; s.moved = true;
      return s;
    }
    case 'card': {
      const [, card, i] = move;
      const at = s.hands[me].indexOf(card), name = kindOf(String(card));
      if (at < 0 || !s.map.rules.powers[name]) fail('No such card');
      if (name === 'levy') s.muster += 3;
      else if (name === 'charm') s.six = true;
      else if (name === 'gust') s.still = true;
      else if (name === 'walls') { if (!mine(i)) fail('Pick your own land'); s.walls[i] = me; }
      s.hands[me].splice(at, 1);
      return s;
    }
    case 'trade': {
      const cards = move.slice(1);
      if (!canTrade(old)) fail('Trade before you attack');
      if (cards.length !== TRADE.cards || !s.map.rules.isSet(cards.map((c) => kindOf(String(c))))) fail('Not a set');
      for (const c of cards) {
        const at = s.hands[me].indexOf(c);
        if (at < 0) fail('No such card');
        s.hands[me].splice(at, 1);
        // A card that names a land of yours sends troops straight there.
        if (mine(landOf(c))) s.troops[landOf(c)] += TRADE.land;
      }
      s.muster += tradeWorth(s.trades); s.trades += 1;
      return s;
    }
    case 'end': {
      if (s.muster > 0) fail('Place your troops first');
      if (s.took && s.hands[me].length < (s.map.rules.most || 99)) { s.hands[me].push(cardAt(s, me, s.drawn[me])); s.drawn[me] += 1; }
      s.took = false; s.moved = false; s.six = false; s.still = false; s.marches = s.map.marches; s.fresh = true;
      do {
        s.seat = (s.seat + 1) % SEATS;
        if (s.seat === 0) s.round += 1;
      } while (s.out.includes(s.seat));
      if (s.round > s.map.rounds || (s.out.includes(YOU) && !s.map.watch)) {
        s.round = Math.min(s.round, s.map.rounds); s.over = true;
        const totals = [0, 1, 2].map((x) => score(s, x).total);
        s.won = totals.indexOf(Math.max(...totals));
        return s;
      }
      for (let i = 0; i < s.walls.length; i++) if (s.walls[i] === s.seat) s.walls[i] = -1;
      s.muster = income(s, s.seat);
      return s;
    }
    default: return fail('Unknown move');
  }
}
