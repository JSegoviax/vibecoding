// What a rival says to get you to take a trade. It talks up what you'd get, and those facts are true.
// It never says that the trade finishes one of its own districts: it bluffs about that, the way people
// do at a table. The board and the deal box always show the real places, prices and cash.
import { BURGERS, DISTRICTS, inDistrict, SPACES } from './board.js';
import { finishing } from './minds.js';

const BLUFFS = {
  1: [(y) => `${y}? I just like the name.`, (y) => `Don’t overthink ${y}. It’s one little lot.`, () => 'I’m losing money on this one, but I like you.', (y) => `${y} does nothing for me. I’m only tidying up.`],
  2: [() => 'Honestly, you’re getting the better end of this.', (y) => `I have no plans for ${y}. None at all.`, (y) => `My cousin wants to live in ${y}. That’s all it is.`, () => 'My accountant says I shouldn’t, so let’s be quick.'],
};
const CLOSERS = {
  1: ['Take it before I change my mind.', 'You won’t see a better one today.', 'Come on, live a little.', 'I’d jump on it.'],
  2: ['Think it over, but not for long.', 'I don’t offer this to just anyone.', 'It’s a good deal for both of us.', 'You’d thank me later.'],
};
const YESES = {
  1: ['Deal, before you change your mind.', 'Sure, why not?', 'You drive a hard bargain.'],
  2: ['I can live with that.', 'Fine by me.', 'If that’s what you want.'],
};
// The same trade always gets the same line, so it doesn't change while you look at it.
function pickBy(key, list) { let h = 7; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return list[(h >>> 4) % list.length]; }
const nameOf = (i) => (SPACES[i].kind === 'burger' ? 'that burger stand' : SPACES[i].name);
const keyOf = (s, d) => [s.seed, s.round, d.from, d.give, d.get].join('/');

// The best true thing about what the other side would get.
function hook(s, gets, seat, key) {
  const hoods = gets.filter((i) => SPACES[i].kind === 'hood'), say = (list) => pickBy(key + 'hook', list);
  const [whole] = finishing(s, gets, seat);
  if (whole !== undefined) return say([`${nameOf(whole)} finishes ${DISTRICTS[SPACES[whole].d].name} for you.`, `You’d own all of ${DISTRICTS[SPACES[whole].d].name}. Who says no to that?`]);
  const hot = hoods.find((i) => s.mood[SPACES[i].d] === 'boom');
  if (hot !== undefined) return `${DISTRICTS[SPACES[hot].d].name} is booming, and I’m handing you a piece of it.`;
  for (const i of hoods) {
    const mate = inDistrict[SPACES[i].d].find((x) => x !== i && s.owner[x] === seat);
    if (mate !== undefined) return say([`${nameOf(i)} goes with your ${nameOf(mate)}.`, `You already have ${nameOf(mate)}. ${nameOf(i)} belongs with it.`]);
  }
  const near = hoods.find((i) => s.R.booms && s.mood[SPACES[i].d] === 'steady' && s.heat[SPACES[i].d] === s.R.hot - 1);
  if (near !== undefined) return `${DISTRICTS[SPACES[near].d].name} is one dot from a boom.`;
  if (hoods.length) return say([`${nameOf(hoods[0])} is a great address.`, `I’m going to miss ${nameOf(hoods[0])}.`, `${nameOf(hoods[0])} looks like your kind of place.`, `Everybody wants ${nameOf(hoods[0])}. I’m asking you first.`]);
  if (gets.some((i) => BURGERS.includes(i))) return 'Everybody stops for burgers. They could stop at yours.';
  if (gets.length) return `Big roll, big rent. That’s ${nameOf(gets[0])}.`;
  return 'Cash today beats rent someday.';
}
// What seat k says about a trade it is offering.
export function pitch(s, d, k) {
  const [mine, yours, you] = k === d.from ? [d.get, d.give, d.to] : [d.give, d.get, d.from], key = keyOf(s, d);
  const [lot] = finishing(s, mine, k);
  return hook(s, yours, you, key) + ' ' + (lot !== undefined ? pickBy(key, BLUFFS[k])(nameOf(lot)) : pickBy(key, CLOSERS[k]));
}
// What seat k says when it would take a trade of yours. It never says why.
export const agree = (s, d, k) => pickBy(keyOf(s, d), YESES[k]);
