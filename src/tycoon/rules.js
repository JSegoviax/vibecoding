// How to play, in words. The game's own help and the site's How to play page both read from here,
// and the numbers come from the rules themselves, so none of them can drift apart.
import { SPACES } from './board.js';
import { CLASSIC, RULES } from './engine.js';
import * as L from './look.js';

const at = (kind) => SPACES.find((s) => s.kind === kind);
const ic = (kind) => L.iconSvg(at(kind));
export const usd = (n) => (n < 0 ? '−' : '') + (Math.abs(n) >= 1000 ? '$' + (Math.abs(n) / 1000).toFixed(3).replace(/\.?0+$/, '') + 'M' : '$' + Math.round(Math.abs(n)) + 'K');
const pct = (n) => Math.round(n * 100) + '%';

const SAME = (R) => [
  { icon: L.dieSvg(5, 0), title: 'Roll and move.', text: `Two dice, clockwise around 40 spaces. You get ${usd(R.payday)} each time you reach or pass Payday.` },
  { icon: L.districtSvg(2), title: 'Buy what you land on.', text: 'If it’s for sale you can buy it at the price shown. Pass, and it goes to a bid.' },
  { icon: L.flagSvg(1), title: 'Pay rent.', text: 'Land on somebody else’s place and you pay them. Tap any place to see what it charges and why.' },
  { icon: L.flagSvg(2), title: 'Trade.', text: 'On your turn, offer any mix of places and cash and ask for any mix back. You see the answer before you send it. Rivals talk up their own offers and they bluff, so check the board.' },
];
export function rulesFor(mode) {
  if (mode === 'classic') return [
    { icon: L.flagSvg(0), title: 'Everyone starts even.', text: `${usd(CLASSIC.cash)} each and no land. The highest roll goes first.` }, ...SAME(CLASSIC),
    { icon: L.dieSvg(2, 0), title: 'Doubles go again.', text: 'A third double in a row sends you to the traffic jam.' },
    { icon: L.districtSvg(1), title: 'Own a whole district to build.', text: `Rent on bare lots doubles. Then add up to four houses and a tower to each place, evenly. The bank has ${CLASSIC.small} houses and ${CLASSIC.towers} towers.` },
    { icon: L.districtSvg(4), title: 'Short of cash?', text: 'Sell houses back for half, or mortgage land for half its price. A mortgaged place earns nothing until you pay that back plus 10%.' },
    { icon: ic('burger'), title: 'Quick Cali Burger.', text: `The more stands you own, the more lunch costs: ${CLASSIC.burger.slice(1).map(usd).join(', ')}.` },
    { icon: ic('draw'), title: 'The Backlot and The Pier.', text: `Rent is ${CLASSIC.draw[1]} times the roll with one, ${CLASSIC.draw[2]} times with both.` },
    { icon: ic('jam'), title: 'The traffic jam.', text: `Roll a double, pay ${usd(CLASSIC.bail)} or use a side-street card. After three misses you have to pay. You still collect rent while you wait.` },
    { icon: L.starSvg(true), title: 'Last one standing wins.', text: 'When a side can’t pay, whoever it owes takes everything it has.' },
  ];
  const [slump, steady, boom] = [RULES.market.slump, 1, RULES.market.boom];
  return [
    { icon: L.flagSvg(0), title: 'You start with two places.', text: `They’re free, and so are your rivals’. You also get ${usd(RULES.cash)} in cash.` }, ...SAME(RULES),
    { icon: L.dieSvg(3, 0), title: 'Three detours.', text: 'Spend one after a roll to go one space more or less. You have three for the whole match.' },
    { icon: L.districtSvg(1), title: 'Own a whole district to build.', text: 'Rent on bare lots doubles. Then build up to three times on each place, evenly.' },
    { icon: L.districtSvg(5), title: 'Five dots start a boom.', text: `Every district has five dots under its name. Buying, building or paying rent there each add one, and headlines can too. At five, prices are ${pct(boom / steady)} of normal and rents double.` },
    { icon: L.districtSvg(7), title: 'Every boom ends.', text: `Each round a die decides, and the risk grows. A crash cuts prices to ${pct(slump)} and rents to half for ${RULES.slump} rounds.` },
    { icon: L.districtSvg(4), title: 'Sell any time.', text: 'The bank buys a place back at today’s price. Sell during a boom and you keep the difference.' },
    { icon: ic('burger'), title: 'Quick Cali Burger.', text: `The more stands you own, the more lunch costs: ${RULES.burger.slice(1).map(usd).join(', ')}.` },
    { icon: ic('beach'), title: 'Beach day.', text: 'Talk up any district and it gets two dots.' },
    { icon: L.starSvg(true), title: `After ${RULES.rounds} rounds, the richest wins.`, text: 'Your cash counts, and so does everything you own at today’s prices.' },
  ];
}
export const firstRules = (mode) => (mode === 'classic' ? [
  { icon: L.dieSvg(5, 0), title: 'Roll, and buy what you land on.', text: 'Rivals pay you rent when they stop there.' },
  { icon: L.districtSvg(2), title: 'Trade for a whole district.', text: 'Then you can build, and rents climb fast.' },
  { icon: L.starSvg(true), title: 'Last one standing wins.', text: 'Tap any place for its price and rent.' },
] : [
  { icon: L.dieSvg(5, 0), title: 'Roll, and buy what you land on.', text: 'Rivals pay you rent when they stop there.' },
  { icon: L.districtSvg(2), title: 'Trade for a whole district.', text: 'Then you can build, and rents climb fast.' },
  { icon: L.starSvg(true), title: `The richest after ${RULES.rounds} rounds wins.`, text: 'Tap any place for its price and rent.' },
]);
export const listHtml = (rules) => `<ul class="how">${rules.map((r) => `<li>${r.icon}<p><b>${r.title}</b> ${r.text}</p></li>`).join('')}</ul>`;
export const boomStrip = () => L.boomStrip(RULES);
