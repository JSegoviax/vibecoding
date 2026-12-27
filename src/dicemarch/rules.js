// How to play, in words. The game's own help and the site's How to play page both read from here,
// and the numbers come from the rules themselves, so none of them can drift apart.
import { CARDS, DUEL, HAND_MAX, POINTS, SETUP } from './engine.js';
import * as L from './look.js';

const water = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><rect x="-18" y="-18" width="36" height="36" rx="8" fill="#222a3a"/><path d="M4-18C-2-8 8 0 2 18H12C18 2 8-6 14-18Z" fill="#12586b" stroke="#a9e6ea" stroke-width="2"/><path d="M-9-15V16" stroke="#fff" stroke-width="2.6" stroke-dasharray="4.5 3"/></svg>';

export const RULES = [
  { icon: L.flagSvg(0), title: 'Place your troops.', text: 'Each turn you get 2, plus 1 for every 3 lands and 1 for each town you hold. The crown gives 2.' },
  { icon: L.dieSvg(5), title: `Attack up to ${SETUP.marches} times a turn.`, text: `You roll up to ${DUEL.attack} dice and the defender up to ${DUEL.defend}. The highest dice meet, then the second highest. Each pair costs the loser 1 troop, and a tie goes to the defender.` },
  { icon: L.dieSvg(3), title: 'Roll again or stop.', text: 'An attack lasts until the land falls, you stop, or you’re down to 1 troop, which always stays home. With 2 or 3 troops you roll fewer dice, and so does a defender with only 1.' },
  { icon: L.dieSvg(6, 1), title: 'Good ground rolls more dice.', text: `A hill gives its defender ${DUEL.hill} more die, high walls ${DUEL.high} more and a keep ${DUEL.keep} more. The best ${DUEL.defend} count.` },
  { icon: L.flagSvg(0), title: 'Win a land, move in.', text: 'You choose how many go, and at least 1 stays in each land.' },
  { icon: water, title: 'Dotted borders can be crossed.', text: 'Water can’t. Once a turn you can move troops through your own lands.' },
  { icon: L.cardSvg('levy'), title: 'Win a land, draw a card.', text: `You get one card a turn at most, and can hold ${HAND_MAX}.` },
  { icon: L.starSvg(true), title: `Most points after ${SETUP.rounds} rounds wins.`, text: `Lands are ${POINTS.land}, towns ${POINTS.town} more, the crown ${POINTS.crown} more and each rival you knock out ${POINTS.rival}. You move first, which is harder, so you start with ${SETUP.start[0]} points and ${L.SIDES[1].name} with ${SETUP.start[1]}.` },
];
// Enough to start with. The rest is behind the question mark, and the game says what each roll means as it comes.
export const FIRST_RULES = [
  { icon: L.flagSvg(0), title: 'Place your troops', text: 'on your blue lands. More lands and towns bring more troops each turn.' },
  { icon: L.dieSvg(5), title: `Attack up to ${SETUP.marches} times a turn.`, text: 'You see your chance before you roll. The higher die wins each pair, and a tie goes to the defender.' },
  { icon: water, title: 'Dotted borders can be crossed.', text: 'Water can’t.' },
  { icon: L.starSvg(true), title: `Most points after ${SETUP.rounds} rounds wins.`, text: 'Lands, towns and the crown all score.' },
];
export const CARD_RULES = Object.entries(CARDS).map(([id, c]) => ({ icon: L.cardSvg(id), title: c.name + '.', text: c.text }));

export const listHtml = (rules) => `<ul class="how">${rules.map((r) => `<li>${r.icon}<p><b>${r.title}</b> ${r.text}</p></li>`).join('')}</ul>`;
