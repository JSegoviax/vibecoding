/**
 * Boredknightly.com games config.
 * Central source for slugs, paths, and metadata.
 */

export const SITE_NAME = 'Boredknightly'

/** The site was called this until the rename; kept so people who knew it can still find it */
export const FORMER_SITE_NAME = 'Hexhobbyist'
/** Omenstead was called this until the rename */
export const FORMER_GAME_NAME = 'Settlers of Oregon'

/** Shown wherever a page compares the game with Catan at length */
export const INDEPENDENCE_NOTICE =
  'Omenstead is an independent game. It is not affiliated with or endorsed by Catan GmbH or Catan Studio. CATAN is a trademark of Catan GmbH.'

export const GAMES = [
  {
    slug: 'omenstead',
    name: 'Omenstead',
    description: 'A Catan-style hex board game on the trail west. Play solo against the computer or online with friends.',
    path: '/games/omenstead',
    isNew: false,
  },
  {
    slug: 'dicemarch',
    name: 'Dicemarch',
    description: 'A Risk-style battle for an island, with a new one every day. Play solo against two computer rivals or online with friends.',
    path: '/games/dicemarch',
    isNew: false,
  },
  {
    slug: 'california-tycoon',
    name: 'California Tycoon',
    description: 'A property trading game around California, with a new match every day. Buy, build and trade against two computer rivals.',
    path: '/games/california-tycoon',
    isNew: true,
  },
] as const

export type GameSlug = (typeof GAMES)[number]['slug']

/** Base path for Omenstead (used for multiplayer game rooms) */
export const OMENSTEAD_PATH = '/games/omenstead'

/** Base path for Dicemarch, the daily conquest game */
export const DICEMARCH_PATH = '/games/dicemarch'

/** Where friends set up a match, and the start of every match's own address */
export const DICEMARCH_MATCH_PATH = `${DICEMARCH_PATH}/match`

/** Base path for California Tycoon, the property trading game */
export const TYCOON_PATH = '/games/california-tycoon'

/** Where the game lived before the rename. Old links and shared room links must keep working. */
export const FORMER_GAME_PATH = '/games/settlers-of-oregon'

/** Full URL for an Omenstead multiplayer game room */
export function omensteadRoomUrl(gameId: string, host = false): string {
  const base = typeof window !== 'undefined' ? window.location.origin : ''
  return `${base}${OMENSTEAD_PATH}/game/${gameId}${host ? '?host=1' : ''}`
}

export function getGameBySlug(slug: string) {
  return GAMES.find((g) => g.slug === slug)
}

/** Every public game. Unlisted ones are never in GAMES (see __UNLISTED_GAMES__ in vite.config.ts). */
export function getVisibleGames() {
  return GAMES
}
