/**
 * What each game's box on the homepage shelf looks like and says.
 * A game appears on the shelf once it is in GAMES (config/games.ts). Without an entry here
 * it still gets a plain box with its name, description and a Play button.
 *
 * Pictures: public/home/<slug>-400.webp and <slug>-760.webp, 880 by 920 or the same shape.
 */
import { GAMES } from './games'

/** Omenstead's page skips its first menu when a visitor already chose solo play */
export const SOLO_PARAM = 'play'
export const SOLO_VALUE = 'solo'

export interface ShelfAction {
  label: string
  /** Added to the game's own path */
  to: string
}

export interface ShelfBox {
  /** Color of the name plate. White text sits on it, so keep it dark enough. */
  plate: string
  alt?: string
  /** One or two short sentences beside the buttons */
  line: string
  /** The first one is the main button */
  actions: ShelfAction[]
  /** The longer text under the shelf */
  about: string
  /** The page with this game's rules */
  rules?: string
  /** How the search description names it, as in "Omenstead, a Catan-style settling game" */
  pitch: string
}

const BOXES: Record<string, ShelfBox> = {
  omenstead: {
    plate: '#C04528',
    alt: 'The Omenstead board: numbered forests, fields and quarries with roads and towns between them',
    line: 'Settle the trail west. Trade, build and race to 10 points. For 1 to 4 players.',
    actions: [
      { label: 'Play solo', to: `?${SOLO_PARAM}=${SOLO_VALUE}` },
      { label: 'Play with friends', to: '/lobby' },
    ],
    about:
      'A free Catan-style game on the trail west. Gather wood, brick, sheep, wheat and ore, trade, build, and be first to 10 points. Play against one to three computer opponents, or send friends a link.',
    rules: '/how-to-play',
    pitch: 'a Catan-style settling game',
  },
  dicemarch: {
    plate: '#1D66C7',
    alt: 'A Dicemarch island at night, split between blue, red and gold armies',
    line: 'Roll dice, take land, hold the island. A new map every day. For 1 to 3 players.',
    actions: [
      { label: 'Play today’s island', to: '' },
      { label: 'Play with friends', to: '/match' },
    ],
    about:
      'A Risk-style battle for an island, fought with dice. Each day brings a new island, the same one for every player, and eight rounds to outscore two rivals. For a longer fight, play a death match, by Classic rules or by Omen rules, where every card has a power. Or send one or two friends a link and fight each other.',
    rules: '/games/dicemarch/how-to-play',
    pitch: 'a daily Risk-style battle',
  },
  'california-tycoon': {
    plate: '#1F7A55',
    alt: 'The California Tycoon board at night: North OC towers over the coast in a boom while the Bay Area has crashed',
    line: 'Buy, build and trade your way around California. A new match every day. For 1 player.',
    actions: [{ label: 'Play today’s match', to: '' }],
    about:
      'A property trading game around forty California spaces, against two computer rivals. In Boomtown, districts boom and crash and the richest after 24 rounds wins. In Classic, the last one standing wins.',
    rules: '/games/california-tycoon/how-to-play',
    pitch: 'a property trading game around California',
  },
}

const PLAIN_PLATES = ['#6B3FA0', '#1F7A55', '#9A3B6B']

export interface ShelfGame extends ShelfBox {
  slug: string
  name: string
  path: string
  isNew: boolean
  hasPicture: boolean
}

export function getShelf(): ShelfGame[] {
  return GAMES.map((game, i) => {
    const box = BOXES[game.slug]
    return {
      slug: game.slug,
      name: game.name,
      path: game.path,
      isNew: game.isNew,
      hasPicture: Boolean(box),
      ...(box ?? {
        plate: PLAIN_PLATES[i % PLAIN_PLATES.length],
        line: game.description,
        actions: [{ label: 'Play', to: '' }],
        about: game.description,
        pitch: '',
      }),
    }
  })
}

/** The homepage's description in search results, naming whatever is on the shelf */
export function homeDescription(): string {
  const names = getShelf().map((g) => (g.pitch ? `${g.name}, ${g.pitch}` : g.name))
  const list = names.length > 1 ? `${names.slice(0, -1).join('; ')}; and ${names[names.length - 1]}` : names[0]
  return `Bored? Come play a while. Free board games in your browser: ${list}. No ads, no download, no sign-up.`
}
