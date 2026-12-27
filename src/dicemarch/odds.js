// The chances in a battle where dice are compared in pairs, worked out exactly.

// How likely each (best, second best) is when you throw n dice, one of them fixed if you like.
const throws = new Map();
function topTwo(n, fixed = 0) {
  const id = n + '/' + fixed;
  let t = throws.get(id);
  if (!t) {
    let now = new Map([[fixed * 7, 1]]);
    for (let i = fixed ? 1 : 0; i < n; i++) {
      const next = new Map();
      for (const [k, p] of now) for (let d = 1; d <= 6; d++) {
        const hi = Math.floor(k / 7), lo = k % 7, key = d > hi ? d * 7 + hi : hi * 7 + Math.max(lo, d);
        next.set(key, (next.get(key) || 0) + p / 6);
      }
      now = next;
    }
    t = [...now].map(([k, p]) => [Math.floor(k / 7), k % 7, p]);
    throws.set(id, t);
  }
  return t;
}
// One roll: na dice against nd dice, `pairs` of them compared. Returns the chance that the
// attacker loses 0, 1 or 2 (the defender loses the rest).
const rolls = new Map();
function oneRoll(na, nd, pairs, six) {
  const id = [na, nd, pairs, six].join();
  let r = rolls.get(id);
  if (!r) {
    r = [0, 0, 0];
    for (const [a1, a2, p] of topTwo(na, six ? 6 : 0)) for (const [d1, d2, q] of topTwo(nd)) r[(a1 > d1 ? 0 : 1) + (pairs > 1 && a2 <= d2 ? 1 : 0)] += p * q;
    rolls.set(id, r);
  }
  return r;
}
// How many dice each side throws with this many troops able to fight.
export const attackDiceFor = (able, max = 3) => Math.min(max, able);
export const defendDiceFor = (troops, extra, still, base = 2) => Math.max(1, Math.min(base, troops) + extra - (still ? 1 : 0));

// Rolling until it's decided: the chance the land falls, and who would be left either way.
const tables = new Map();
export function siegeOdds(able, troops, extra, six = false, still = false) {
  const id = [extra, six, still].join();
  let t = tables.get(id);
  if (!t) tables.set(id, t = new Map());
  const solve = (A, D) => {
    if (D < 1) return [1, A, 0];
    if (A < 1) return [0, 0, D];
    const key = A * 1000 + D, had = t.get(key);
    if (had) return had;
    const na = attackDiceFor(A), nd = defendDiceFor(D, extra, still), pairs = Math.min(na, nd, D, 2), r = oneRoll(na, nd, pairs, six), out = [0, 0, 0];
    for (let lost = 0; lost <= pairs; lost++) { const [w, l, h] = solve(A - lost, D - pairs + lost); out[0] += r[lost] * w; out[1] += r[lost] * l; out[2] += r[lost] * h; }
    t.set(key, out);
    return out;
  };
  const [win, left, held] = solve(Math.min(able, 400), Math.min(troops, 400));
  return { chance: win, left: win ? left / win : 0, held: win < 1 ? held / (1 - win) : 0 };
}
