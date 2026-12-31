// What a drawn card really does, in plain words: who pays, who gets paid, and how much.
// Every number comes from the match itself, so a card can't say one thing and do another.
import { DISTRICTS, inDistrict, SPACES } from './board.js';
import { isClassic, lotsOf, popSides, priceOf, YOU } from './engine.js';
import { usd } from './rules.js';

const NAMES = ['You', 'Rust', 'Gold'];
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
// “Beach cities” is one district with a name that reads as many.
const verb = (ds, many, one) => (ds.length > 1 || DISTRICTS[ds[0]].name.endsWith('cities') ? many : one);
const count = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');

// was: the match before this move. next: after it. k: where the card is in next.log. me: who drew it.
// Gives { say: sentences, the outcome first, brief: what the panel says while a card is still moving you, tone: 'good' | 'bad' | '' for you, cash: what the card itself changes for each side }.
export function effect(card, was, next, k, me) {
  const mine = me === YOU, who = NAMES[me], v = (many, one) => who + ' ' + (mine ? many : one), R = was.R;
  const cash = [0, 0, 0], others = [0, 1, 2].filter((x) => x !== me && !was.out.includes(x));
  // Money a side can't cover yet is owed: it has to sell or mortgage something first, or it's out.
  const pay = () => (next.owed || (next.out.includes(me) && !was.out.includes(me)) ? v('owe', 'owes') : v('pay', 'pays'));
  const tone = () => (cash[YOU] > 0 ? 'good' : cash[YOU] < 0 ? 'bad' : '');
  const done = (say, t = tone(), brief = say.join(' ')) => ({ say, tone: t, cash, brief });

  if (card.check) {
    const hot = DISTRICTS.map((_, d) => d).filter((d) => was.mood[d] === 'boom');
    if (!hot.length) return done(['Every booming district rolls to see if it crashes. Nothing is booming, so nothing happens.']);
    return done([`Each boom rolls a die now. ${list(hot.map((d) => `${DISTRICTS[d].name} ${verb([d], 'crash', 'crashes')} on a 1${['', '', ' or 2'][popSides(was, d)] ?? ' to ' + popSides(was, d)}`))}.`, `In a crash, prices fall to ${Math.round(R.market.slump * 100)}% and rents are cut in half.`]);
  }
  if (card.warm) return warming(card.warm, was, next, done);

  if (card.pass) return done([`${v('keep', 'keeps')} this side-street card. ` + (isClassic(was) ? `It gets ${mine ? 'you' : 'them'} out of the traffic jam once, for free.` : `The next time something sends ${mine ? 'you' : 'them'} to the traffic jam, ${mine ? 'you don’t' : 'they don’t'} get stuck.`)], mine ? 'good' : '');
  if (card.jam) return done([`${v('go', 'goes')} to the traffic jam and ${mine ? 'get' : 'gets'} stuck.`].concat(mine ? [`To get out, roll a double${was.passes[me] ? ', use your side-street card' : ''} or pay ${usd(R.bail)}.`] : []), mine ? 'bad' : '', `${v('go', 'goes')} to the traffic jam.`);
  if (card.to !== undefined || card.near || card.back) return moving(card, was, next, k, me, { v, mine, who, done, cash });

  if (card.each > 0) {
    others.forEach((x) => { const n = Math.min(card.each, was.cash[x]); cash[x] = -n; cash[me] += n; });
    const broke = others.filter((x) => !cash[x]), able = others.filter((x) => cash[x]);
    if (broke.length) return done([`${list(broke.map((x) => NAMES[x]))} ${broke.length > 1 || broke[0] === YOU ? 'have' : 'has'} no cash to give.`, able.length ? `${NAMES[able[0]]} ${able[0] === YOU ? 'pay' : 'pays'} ${mine ? 'you' : who} ${usd(cash[me])}.` : `${v('get', 'gets')} nothing.`]);
    const same = others.every((x) => cash[x] === cash[others[0]]), all = others.length > 1 ? `, ${usd(cash[me])} in all` : '';
    if (!same) return done([list(others.map((x) => `${NAMES[x]} ${x === YOU ? 'pay' : 'pays'} ${usd(-cash[x])}`)) + ` to ${mine ? 'you' : who}, ${usd(cash[me])} in all.`]);
    return done([`${list(others.map((x) => NAMES[x]))} ${others.length > 1 ? 'each pay' : others[0] === YOU ? 'pay' : 'pays'} ${mine ? 'you' : who} ${usd(-cash[others[0]])}${all}.`]);
  }
  if (card.each < 0) {
    others.forEach((x) => { cash[x] = -card.each; cash[me] += card.each; });
    const names = list(others.map((x) => (x === YOU ? 'you' : NAMES[x])));
    return done([`${pay()} ${names} ${usd(-card.each)}${others.length > 1 ? ` each, ${usd(-cash[me])} in all` : ''}.`]);
  }
  if (card.perBuilding) {
    const lots = lotsOf(was, me), towers = lots.filter((i) => was.built[i] === R.top).length, houses = lots.reduce((n, i) => n + (was.built[i] === R.top ? 0 : was.built[i]), 0);
    const each = Math.abs(card.perBuilding), tower = each * (isClassic(was) ? 4 : R.top), sum = each * houses + tower * towers, up = card.perBuilding > 0;
    cash[me] = up ? sum : -sum;
    const rate = `${usd(each)} for each house and ${usd(tower)} for each tower`, they = mine ? 'you' : 'they';
    const have = list([houses ? count(houses, 'house') : '', towers ? count(towers, 'tower') : ''].filter(Boolean));
    if (!sum) return done([`${up ? v('get', 'gets') : v('pay', 'pays')} nothing.`, `It ${up ? 'pays' : 'costs'} ${rate}, and ${they} have none.`]);
    return done([`${up ? v('get', 'gets') : pay()} ${usd(sum)}.`, `That’s ${rate}. ${v('have', 'has')} ${have}.`]);
  }
  cash[me] = card.cash;
  return done([card.cash > 0 ? `${v('get', 'gets')} ${usd(card.cash)} from the bank.` : `${pay()} the bank ${usd(-card.cash)}.`]);
}

// Dots: which districts get or lose them, and what that means.
function warming(warm, was, next, done) {
  const top = was.R.hot, name = (d) => DISTRICTS[d].name, dots = (n) => count(Math.abs(n), 'dot');
  const yours = (ds) => ds.some((d) => inDistrict[d].some((i) => was.owner[i] === YOU));
  const booms = warm.map(([d]) => d).filter((d) => was.mood[d] === 'steady' && next.mood[d] === 'boom');
  const moved = warm.map(([d]) => [d, next.heat[d] - was.heat[d]]).filter(([d, n]) => n && was.mood[d] === 'steady' && !booms.includes(d));
  const say = [], up = warm[0][1] > 0, tone = yours(booms.concat(moved.map(([d]) => d))) ? (up ? 'good' : 'bad') : '';
  if (booms.length) say.push(`${list(booms.map(name))} ${verb(booms, 'reach', 'reaches')} ${top} dots and ${verb(booms, 'boom', 'booms')}: prices up by half, rents double.`);
  if (moved.length === 1 && warm.length === 1) {
    const [d, n] = moved[0], own = inDistrict[d].filter((i) => was.owner[i] === YOU).map((i) => SPACES[i].name);
    say.push(`${name(d)} ${n > 0 ? verb([d], 'get', 'gets') : verb([d], 'lose', 'loses')} ${dots(n)}, now ${next.heat[d]} of ${top}.`, `At ${top}, the district booms and rents double.${own.length ? ` You own ${list(own)} there.` : ''}`);
  } else if (moved.length) {
    const n = moved[0][1];
    say.push(`${list(moved.map(([d]) => name(d)))} ${n > 0 ? verb(moved.map(([d]) => d), 'get', 'gets') : verb(moved.map(([d]) => d), 'lose', 'loses')} ${dots(n)}${moved.length > 1 ? ' each' : ''}.`);
    if (!booms.length) say.push(n > 0 ? `At ${top} dots a district booms and rents double.` : 'Fewer dots means a boom is further off.');
  }
  if (!say.length) {
    const d = warm[0][0];
    say.push(warm.length > 1 ? `${list(warm.map(([x]) => name(x)))} would ${up ? 'get' : 'lose'} a dot each, but none of them can right now. Nothing changes.`
      : `${name(d)} ${verb([d], 'are', 'is')} ${was.mood[d] === 'boom' ? 'already booming' : 'still down from the last crash'}, so no dots this time. Nothing changes.`);
  }
  return done(say, tone);
}

// Cards that send you somewhere: where, Payday on the way, and what waits when you get there.
function moving(card, was, next, k, me, { v, mine, done, cash }) {
  const rest = []; for (const l of next.log.slice(k + 1)) { if (l[0] === 'news' || l[0] === 'block') break; rest.push(l); }
  const to = rest.find((l) => l[0] === 'moved')[2], sp = SPACES[to], paid = rest.some((l) => l[0] === 'payday'), say = [];
  if (paid) cash[me] = was.R.payday;
  if (to === 0) return done([`${v('go', 'goes')} to Payday and ${mine ? 'get' : 'gets'} ${usd(was.R.payday)}.`], mine ? 'good' : '', `${v('go', 'goes')} to Payday.`);
  const place = card.near ? 'the next Quick Cali Burger' : sp.name;
  const rent = rest.find((l) => l[0] === 'rent'), owner = was.owner[to], fee = sp.kind === 'fee';
  const goes = card.back ? `${v('go', 'goes')} back ${card.back} spaces to ${place}` : `${v('go', 'goes')} to ${place}`, cost = mine ? 'pay' : 'pays';
  say.push(goes + (rent ? ` and ${cost} ${owner === YOU ? 'you' : NAMES[owner]} ${usd(rent[3])}` : fee ? ` and ${cost} ${usd(sp.fee)}` : '') + '.');
  if (rent && card.near) say.push('That’s double the usual price.');
  if (paid) say.push(`${v('pass', 'passes')} Payday and ${mine ? 'get' : 'gets'} ${usd(was.R.payday)}.`);
  let good = paid && mine, bad = false;
  if (rent) { if (owner === YOU) good = true; if (mine) bad = true; }
  else if (fee) bad = mine;
  else if (sp.kind === 'news' || sp.kind === 'block') say.push(`${v('draw', 'draws')} another card there.`);
  else if (owner === me) say.push(mine ? 'It’s yours, so you pay nothing.' : 'It’s theirs, so they pay nothing.');
  else if (owner >= 0) say.push('It’s mortgaged, so there’s no rent.');
  else if (sp.price) say.push(`Nobody owns it, so it’s for sale at ${usd(priceOf(was, to))}.`);
  return done(say, good && !bad ? 'good' : bad && !good ? 'bad' : '', goes + '.');
}
