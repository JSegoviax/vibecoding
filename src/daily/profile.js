// Table names are picked from these lists and never typed, so there is nothing
// rude to moderate and no real name to collect.
import { hashSeed, makeRng } from './rng.js';
export const FIRST = ['Mossy', 'Amber', 'Brisk', 'Cedar', 'Copper', 'Dapper', 'Dusky', 'Early', 'Fern', 'Gentle', 'Golden', 'Hazel', 'Humble', 'Jolly', 'Kindly', 'Lively', 'Lucky', 'Maple', 'Merry', 'Misty', 'Nimble', 'Pebble', 'Quiet', 'Rustic', 'Silver', 'Sleepy', 'Sunny', 'Tidal', 'Velvet', 'Windy'];
export const SECOND = ['Otter', 'Badger', 'Heron', 'Fox', 'Hedgehog', 'Marten', 'Owl', 'Rabbit', 'Salmon', 'Sparrow', 'Beaver', 'Bison', 'Cricket', 'Finch', 'Goose', 'Hare', 'Lynx', 'Moose', 'Newt', 'Osprey', 'Puffin', 'Quail', 'Raven', 'Robin', 'Squirrel', 'Swift', 'Toad', 'Trout', 'Vole', 'Wren'];
export const isTableName = (n) => { const [a, b, x] = String(n).split(' '); return x === undefined && FIRST.includes(a) && SECOND.includes(b); };
export const pickName = (seed = String(Math.random())) => { const r = makeRng('name/' + seed); return r.pick(FIRST) + ' ' + r.pick(SECOND); };
export function loadProfile(store) {
  const p = store.read('profile', null);
  if (p && isTableName(p.name)) return p;
  const fresh = { name: pickName(), sound: true };
  store.write('profile', fresh);
  return fresh;
}
