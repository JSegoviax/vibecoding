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

/** Oregon Capitalist is behind a secret — not shown in games list. Unlock via gesture + password. */
export const OREGON_CAPITALIST_STORAGE_KEY = 'oc_unlocked'
export const OREGON_CAPITALIST_PASSWORD =
  import.meta.env?.VITE_OREGON_CAPITALIST_PASSWORD ?? 'frontier'

export const GAMES = [
  {
    slug: 'omenstead',
    name: 'Omenstead',
    description: 'A Catan-style hex board game on the trail west. Play solo against the computer or online with friends.',
    path: '/games/omenstead',
    isNew: false,
    hidden: false,
  },
  {
    slug: 'oregon-capitalist',
    name: 'Oregon Capitalist',
    description: 'Idle clicker game. Build businesses on the frontier and grow your empire.',
    path: '/games/oregon-capitalist',
    isNew: true,
    hidden: true,
  },
] as const

export type GameSlug = (typeof GAMES)[number]['slug']

/** Base path for Omenstead (used for multiplayer game rooms) */
export const OMENSTEAD_PATH = '/games/omenstead'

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

/** Games visible in the main list (excludes hidden/secret games). */
export function getVisibleGames() {
  return GAMES.filter((g) => !('hidden' in g) || !g.hidden)
}
