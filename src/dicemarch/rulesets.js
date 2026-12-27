// The sets of rules a match can be played by. Each stands alone, so one can grow without touching another.
//   v       saved with every match. Raise it when a change would make an old match replay differently,
//           and keep the old set for as long as somebody could still have one saved.
//   modes   `rounds` is played to a last round, for points. `death` goes on until one side is left.
//           `marches` is how many attacks a turn, `start` the points each seat begins with: moving
//           last is worth points, because nobody can answer the final turn, and these even it out.
//   deck    what a card can be. Every card also names a land, except a wild one.
//   powers  what a card does when it's played on its own, for sets that have that.
//   isSet   which three cards trade in for troops.
//   hand    with this many cards you have to trade before you place troops.
//   anytime  cards can be traded in all through your turn. Without it, only before your first attack, as in Risk.

export const CLASSIC = {
  id: 'classic', name: 'Classic', v: 6, hand: 5, lands: true,
  about: 'The closest to Risk. Attack as often as you dare, and trade in sets of cards for troops.',
  modes: { rounds: { rounds: 8, marches: Infinity, start: [11, 10, 0] }, death: { rounds: Infinity, marches: Infinity, start: [0, 0, 0] } },
  // Seven of each kind to one wild card, close to a Risk deck.
  deck: (r) => (r.int(22) === 0 ? 'wild' : r.pick(['foot', 'horse', 'cannon'])),
  powers: {},
  cards: { foot: { name: 'Foot soldiers' }, horse: { name: 'Riders' }, cannon: { name: 'Cannon' }, wild: { name: 'Wild card', text: 'Counts as any kind. It names no land.' } },
  // Three of a kind or one of each. A wild card fills any gap.
  isSet(kinds) { const real = kinds.filter((k) => k !== 'wild'), n = new Set(real).size; return n < 2 || n === real.length; },
};

const OMEN_CARDS = {
  levy: { name: 'Levy', text: 'Get 3 more troops to place now.' },
  charm: { name: 'Loaded die', text: 'In your next attack this turn, one of your dice is always a 6.' },
  walls: { name: 'High walls', text: 'One of your lands defends with 1 more die until your next turn.' },
  gust: { name: 'Gust', text: 'In your next attack this turn, the defender rolls 1 die fewer.' },
};
const omens = (r) => r.pick(['levy', 'levy', 'charm', 'walls', 'gust']);

export const OMEN = {
  id: 'omen', name: 'Omen rules', v: 6, hand: 5, lands: true, anytime: true,
  about: 'Every card has a power. Use it now, or keep three to trade in for troops.',
  modes: { rounds: { rounds: 8, marches: 3, start: [10, 7, 0] }, death: { rounds: Infinity, marches: Infinity, start: [0, 0, 0] } },
  deck: omens, powers: OMEN_CARDS, cards: OMEN_CARDS,
  isSet: () => true,
};

// How Dicemarch was played before there were two sets of rules. Only for matches saved back then.
export const FIRST = {
  id: 'first', name: 'First rules', v: 5, hand: Infinity, most: 3, lands: false,
  modes: { rounds: { rounds: 8, marches: 3, start: [11, 7, 0] } },
  deck: omens, powers: OMEN_CARDS, cards: OMEN_CARDS,
  isSet: () => false,
};

export const RULESETS = { classic: CLASSIC, omen: OMEN, first: FIRST };
