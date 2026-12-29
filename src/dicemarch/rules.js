// How to play, in words. The game's own help and the site's How to play page both read from here,
// and the numbers come from the rules themselves, so none of them can drift apart.
import { DUEL, POINTS, TRADE, tradeWorth } from './engine.js';
import { CLASSIC, OMEN } from './rulesets.js';
import * as L from './look.js';

const water = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><rect x="-18" y="-18" width="36" height="36" rx="8" fill="#222a3a"/><path d="M4-18C-2-8 8 0 2 18H12C18 2 8-6 14-18Z" fill="#12586b" stroke="#a9e6ea" stroke-width="2"/><path d="M-9-15V16" stroke="#fff" stroke-width="2.6" stroke-dasharray="4.5 3"/></svg>';
const edge = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><rect x="-18" y="-18" width="36" height="36" rx="8" fill="#222a3a"/><path d="M-18-1H18V10a8 8 0 0 1-8 8H-10a8 8 0 0 1-8-8Z" fill="#2765a8"/><path d="M-18 2.2H18" stroke="#b9deff" stroke-width="6.5"/><path d="M-3.4-15V-5H-8.5L0 7 8.5-5H3.4V-15Z" fill="#f4512f" stroke="#080c15" stroke-width="2.2" stroke-linejoin="round"/></svg>';
const sets = [0, 1, 2, 3, 4, 5].map(tradeWorth);
const often = (n) => (n === Infinity ? 'Attack as often as you like.' : `Attack up to ${n} times a turn.`);

// The rules of one kind of match.
export function rulesFor(set = CLASSIC, death = false) {
  const m = set.modes[death ? 'death' : 'rounds'], [one, two] = m.start;
  const cards = !set.lands ? [{ icon: L.cardSvg('levy'), title: 'Win a land, draw a card.', text: `You get one card a turn at most, and can hold ${set.most}.` }] : [
    { icon: L.cardSvg(set === OMEN ? 'levy' : 'horse'), title: 'Win a land, draw a card.', text: `One card a turn at most, at the end of it. Each card ${set === OMEN ? 'has a power and names a land' : 'shows a kind of army and names a land'}.` },
    { icon: L.cardSvg(set === OMEN ? 'gust' : 'cannon'), title: 'Trade in three cards for troops.', text: `${set === OMEN ? 'Any three will do, at any point in your turn' : 'They have to be three of a kind or one of each, and you trade before your first attack'}. With ${set.hand} cards you have to. The first set anyone trades brings ${sets[0]} troops, then ${sets.slice(1).join(', ')} and ${tradeWorth(7) - tradeWorth(6)} more each time.` },
    { icon: L.flagSvg(0), title: 'Own the land on a card?', text: `Trade it in and ${TRADE.land} more troops go straight to that land.` },
    { icon: L.flagSvg(1), title: 'Knock out a rival, take their cards.', text: 'A side is out when its last land falls.' },
  ];
  const end = death ? { icon: L.starSvg(true), title: 'Last one standing wins.', text: 'There’s no round limit and no points. Take every land your rivals hold.' }
    : { icon: L.starSvg(true), title: `Most points after ${m.rounds} rounds wins.`, text: `Lands are ${POINTS.land}, towns ${POINTS.town} more, the crown ${POINTS.crown} more and each rival you knock out ${POINTS.rival}. Moving last is an advantage, so you start with ${one} points and ${L.SIDES[1].name} with ${two}.` };
  return [
    { icon: L.flagSvg(0), title: 'Place your troops.', text: 'Each turn you get 2, plus 1 for every 3 lands and 1 for each town you hold. The crown gives 2.' },
    { icon: edge, title: 'Bright edges are your border.', text: 'That’s where troops count. An arrow points in wherever a rival can attack. Your darker lands touch only your own lands and water, so they’re safe for now. Open land never attacks.' },
    { icon: L.dieSvg(5), title: often(m.marches), text: `You roll up to ${DUEL.attack} dice and the defender up to ${DUEL.defend}. The highest dice meet, then the second highest. Each pair costs the loser 1 troop, and a tie goes to the defender.` },
    { icon: L.dieSvg(3), title: 'Roll again or stop.', text: 'An attack lasts until the land falls, you stop, or you’re down to 1 troop, which always stays home. With 2 or 3 troops you roll fewer dice, and so does a defender with only 1.' },
    { icon: L.dieSvg(6, 1), title: 'Good ground rolls more dice.', text: `A hill gives its defender ${DUEL.hill} more die${set.powers.walls ? `, high walls ${DUEL.high} more` : ''} and a keep ${DUEL.keep} more. The best ${DUEL.defend} count.` },
    { icon: L.flagSvg(0), title: 'Win a land, move in.', text: 'You choose how many go, and at least 1 stays in each land.' },
    { icon: water, title: 'Dotted borders can be crossed.', text: 'Water can’t. Once a turn you can move troops through your own lands.' },
    ...cards, end,
  ];
}
// Enough to start with. The rest is behind the question mark, and the game says what each roll means as it comes.
export const firstRules = (seat = 0, color = 'blue ', death = false) => [
  { icon: L.flagSvg(seat < 3 ? seat : 0), title: 'Place your troops', text: `on your ${color}lands. They count most on your border, the bright edge. More lands and towns bring more each turn.` },
  { icon: L.dieSvg(5), title: often(CLASSIC.modes.rounds.marches), text: 'You see your chance before you roll. The higher die wins each pair, and a tie goes to the defender.' },
  { icon: L.cardSvg('horse'), title: 'Win a land, draw a card.', text: 'Trade in three for more troops.' },
  death ? { icon: L.starSvg(true), title: 'Last one standing wins.', text: 'There’s no round limit. Take every land.' } : { icon: L.starSvg(true), title: `Most points after ${CLASSIC.modes.rounds.rounds} rounds wins.`, text: 'Lands, towns and the crown all score.' },
];
export const ONLINE_RULES = [
  { icon: L.flagSvg(1), title: '2 or 3 people.', text: 'With two, the computer takes the third side. Who goes first is drawn by lot.' },
  { icon: L.dieSvg(4), title: 'Nobody can fix the dice.', text: 'Every roll is made on the server, after the attack is sent.' },
  { icon: L.flagSvg(2), title: 'There’s no clock.', text: 'Play in one sitting or over a few days. If someone’s gone for a minute or more on their turn, the others can let the computer play until they’re back.' },
];
export const cardRules = (set) => Object.entries(set.cards).map(([id, c]) => ({ icon: L.cardSvg(id), title: c.name + '.', text: c.text || '' }));
// The two sets of rules, and the two ways to end a match.
export const WAYS = [
  { icon: L.cardSvg('cannon'), title: 'Classic rules.', text: 'The closest to Risk. Cards are for trading in, and you attack as often as you dare.' },
  { icon: L.cardSvg('charm'), title: 'Omen rules.', text: `Every card also has a power you can use instead of saving it. In a match of ${OMEN.modes.rounds.rounds} rounds you attack up to ${OMEN.modes.rounds.marches} times a turn.` },
  { icon: L.starSvg(true), title: `${CLASSIC.modes.rounds.rounds} rounds.`, text: 'The most points at the end wins. The daily island is one of these, by Classic rules.' },
  { icon: L.flagSvg(2), title: 'Death match.', text: 'No round limit and no points. The last one standing wins.' },
];

export const listHtml = (rules) => `<ul class="how">${rules.map((r) => `<li>${r.icon}<p><b>${r.title}</b> ${r.text}</p></li>`).join('')}</ul>`;
