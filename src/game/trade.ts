import { TERRAIN_LABELS } from './terrain'
import type { GameState, Player, PlayerId, Terrain } from './types'

/** Trades between players: some cards of any mix for some cards of any other mix. */

export type Resource = Exclude<Terrain, 'desert'>
/** How many of each resource, like { ore: 2, wheat: 1 } */
export type Bundle = Partial<Record<Resource, number>>

export const RESOURCES: Resource[] = ['wood', 'brick', 'sheep', 'wheat', 'ore']

const count = (bundle: Bundle, resource: Resource) => Math.max(0, Math.floor(bundle[resource] ?? 0))

export const bundleSize = (bundle: Bundle): number => RESOURCES.reduce((sum, r) => sum + count(bundle, r), 0)

/** "2 Ore and 1 Wheat" */
export function listBundle(bundle: Bundle): string {
  const parts = RESOURCES.filter(r => count(bundle, r) > 0).map(r => `${count(bundle, r)} ${TERRAIN_LABELS[r]}`)
  return parts.length < 2 ? (parts[0] ?? 'nothing') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

export const holdsBundle = (player: Pick<Player, 'resources'> | undefined, bundle: Bundle): boolean =>
  player != null && RESOURCES.every(r => (player.resources[r] || 0) >= count(bundle, r))

/** Something from both sides, and never the same resource on both */
export const isFairShape = (give: Bundle, get: Bundle): boolean =>
  bundleSize(give) > 0 && bundleSize(get) > 0 && RESOURCES.every(r => !count(give, r) || !count(get, r))

/** The cards change hands. Null when either side no longer has them, so none can appear or vanish. */
export function swapBundles(state: GameState, from: PlayerId, to: PlayerId, give: Bundle, get: Bundle): GameState | null {
  const giver = state.players.find(p => p.id === from)
  const taker = state.players.find(p => p.id === to)
  if (from === to || !isFairShape(give, get) || !holdsBundle(giver, give) || !holdsBundle(taker, get)) return null
  return {
    ...state,
    players: state.players.map(p => {
      if (p.id !== from && p.id !== to) return p
      const [out, into] = p.id === from ? [give, get] : [get, give]
      const resources = { ...p.resources }
      for (const r of RESOURCES) resources[r] = (resources[r] || 0) - count(out, r) + count(into, r)
      return { ...p, resources }
    }),
  }
}
