import { getTradeRate } from './logic'
import { getEffectiveTradeRate, isOmensEnabled } from './omens'
import type { GameState, PlayerId, Terrain } from './types'

/** How many of a resource the bank asks for one other card: the player's best harbor, then any Omen card */
export function getBankRate(state: GameState, playerId: PlayerId, give: Terrain): number {
  const base = getTradeRate(state, playerId, give)
  return isOmensEnabled(state) ? getEffectiveTradeRate(state, playerId, give, base).rate : base
}

/** Trade with the bank at the player's rate. Null when they don't have the cards. */
export function tradeWithBank(state: GameState, playerId: PlayerId, give: Terrain, get: Terrain): GameState | null {
  const player = state.players.find(p => p.id === playerId)
  const rate = getBankRate(state, playerId, give)
  if (!player || give === get || (player.resources[give] || 0) < rate) return null
  // An Omen card that changed the rate is used up by the trade
  const after = isOmensEnabled(state)
    ? getEffectiveTradeRate(state, playerId, give, getTradeRate(state, playerId, give)).stateAfterTrade
    : undefined
  return {
    ...(after ?? state),
    players: state.players.map(p =>
      p.id === playerId
        ? { ...p, resources: { ...p.resources, [give]: p.resources[give] - rate, [get]: (p.resources[get] || 0) + 1 } }
        : p
    ),
  }
}
