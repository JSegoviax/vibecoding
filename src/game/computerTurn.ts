import {
  distributeResources,
  getBuildCost,
  getHexIdsThatProducedResources,
  getPlaceableRoadsForVertex,
  giveInitialResources,
  stealResource,
  updateLongestRoad,
  updateOmenHand,
} from './logic'
import {
  applyProductionModifiersAfterRoll,
  consumeCostEffectAfterBuild,
  consumeFreeBuildEffect,
  consumePathfinderEffect,
  drawOmenCard,
  getEffectiveBuildCost,
  isOmensEnabled,
  playOmenCard,
  resetPlayerOmensFlagsForNewTurn,
  roadIgnoresAdjacencyThisTurn,
} from './omens'
import {
  runAIDrawOmen,
  runAIPlayOmen,
  runAIRobberMove,
  runAISelectPlayerToRob,
  runAISetup,
  runAITrade,
  runAITurn,
} from './ai'
import { appendGameLog, applyRollOrderRoll, getFirstPlayerIndex, getNextPlayerIndex, getSetupOrderSequence, seatName } from './state'
import type { GameState, PlayerId, Terrain } from './types'

/**
 * The computer's seats in online games. Each step is worked out from the saved game alone, so any
 * player's browser can take it, and another one can carry on if that browser goes away.
 */

/** Whose move it is, in any phase (player index) */
export function getActingPlayerIndex(state: GameState): number {
  if (state.phase === 'roll_order') {
    return state.orderTiebreak != null
      ? (state.orderTiebreak[state.orderTiebreakRollIndex ?? 0] ?? 0)
      : (state.orderRollIndex ?? 0)
  }
  if (state.phase === 'setup') {
    const sequence = getSetupOrderSequence(state)
    return sequence[Math.min(state.setupPlacements, sequence.length - 1)] ?? 0
  }
  return state.currentPlayerIndex
}

export function isComputersMove(state: GameState): boolean {
  if (state.players.some(p => p.victoryPoints >= 10)) return false
  return state.players[getActingPlayerIndex(state)]?.isAI === true
}

/** Seats that people took are theirs and the computer plays the others, whatever the saved game says */
export function withSeats(state: GameState, humanSeats: number[] | null): GameState {
  if (!humanSeats?.length) return state
  const wrong = state.players.some((p, i) => (p.isAI === true) === humanSeats.includes(i))
  if (!wrong) return state
  return {
    ...state,
    players: state.players.map((p, i) => {
      const isAI = !humanSeats.includes(i)
      return (p.isAI === true) === isAI ? p : { ...p, isAI, name: seatName(p.id, isAI) }
    }),
  }
}

const rollDie = () => 1 + Math.floor(Math.random() * 6)

function pay(state: GameState, id: PlayerId, cost: Partial<Record<Terrain, number>>, change: 'settlement' | 'city' | 'road'): GameState {
  return {
    ...state,
    players: state.players.map(p => {
      if (p.id !== id) return p
      const resources = { ...p.resources }
      for (const [terrain, n] of Object.entries(cost)) {
        if (n) resources[terrain as Terrain] = Math.max(0, (resources[terrain as Terrain] || 0) - n)
      }
      if (change === 'road') return { ...p, resources, roadsLeft: p.roadsLeft - 1 }
      if (change === 'city') return { ...p, resources, settlementsLeft: p.settlementsLeft + 1, citiesLeft: p.citiesLeft - 1, victoryPoints: p.victoryPoints + 1 }
      return { ...p, resources, settlementsLeft: p.settlementsLeft - 1, victoryPoints: p.victoryPoints + 1 }
    }),
  }
}

/** Hand the turn to the next player in the order that was rolled */
export function endTurn(state: GameState): GameState {
  const nextIndex = getNextPlayerIndex(state)
  let next: GameState = { ...state, currentPlayerIndex: nextIndex, lastDice: null, lastResourceFlash: null, robberPending: false }
  if (isOmensEnabled(next)) next = resetPlayerOmensFlagsForNewTurn(next, nextIndex)
  return appendGameLog(next, { type: 'turn', message: `Turn: Player ${nextIndex + 1}'s turn` })
}

/** After the last road of the setup, the first player starts */
export function finishSetupIfDone(state: GameState): void {
  if (state.setupPlacements < 2 * state.players.length) return
  state.phase = 'playing'
  state.currentPlayerIndex = getFirstPlayerIndex(state)
  // The dice still showing are from rolling for turn order; a 7 among them moves no robber
  state.robberPending = false
}

function setupStep(state: GameState, id: PlayerId): GameState {
  const pending = state.setupPendingVertexId
  let vertexId: string
  let edgeId: string
  if (pending) {
    // Someone put a settlement down and left before the road
    const edges = getPlaceableRoadsForVertex(state, pending, id)
    vertexId = pending
    edgeId = edges[Math.floor(Math.random() * edges.length)]
  } else {
    ;({ vertexId, edgeId } = runAISetup(state, id))
    state.vertices[vertexId].structure = { player: id, type: 'settlement' }
    const player = state.players[id - 1]
    player.settlementsLeft -= 1
    player.victoryPoints += 1
    if (state.setupPlacements >= state.players.length) giveInitialResources(state, vertexId)
  }
  if (edgeId) {
    state.edges[edgeId].road = id
    state.players[id - 1].roadsLeft -= 1
  }
  state.setupPendingVertexId = null
  state.setupPlacements = (state.setupPlacements ?? 0) + 1
  finishSetupIfDone(state)
  updateLongestRoad(state)
  return appendGameLog(state, { type: 'setup', message: `Player ${id} placed settlement and road (setup)` })
}

function rollStep(state: GameState, id: PlayerId): GameState {
  const a = rollDie()
  const b = rollDie()
  const sum = a + b
  let next: GameState = { ...state, lastDice: [a, b], lastResourceFlash: null, robberPending: sum === 7, ...noEvents }
  if (sum === 7) {
    next.lastResourceHexIds = []
  } else {
    next.lastResourceFlash = distributeResources(next, sum) || null
    next.lastResourceHexIds = getHexIdsThatProducedResources(next, sum)
    if (isOmensEnabled(next)) next = applyProductionModifiersAfterRoll(next, sum)
  }
  return appendGameLog(next, { type: 'dice', message: `Player ${id} rolled ${a} + ${b} = ${sum}` })
}

/** What the last turn's messages were about. Cleared with every roll, so the same thing can be told again. */
export const noEvents = {
  lastRobbery: null,
  lastOmenDebuffDrawn: null,
  lastOmenBuffPlayed: null,
  lastPantryNegation: null,
} satisfies Partial<GameState>

function robberStep(state: GameState, id: PlayerId): GameState {
  const hexId = runAIRobberMove(state, id)
  const target = runAISelectPlayerToRob(state, hexId, id)
  const next: GameState = { ...state, robberHexId: hexId, robberPending: false, lastRobbery: null }
  const stolen = target != null ? stealResource(next, id, target) : null
  if (stolen) next.lastRobbery = { robbingPlayerId: id, targetPlayerId: target as PlayerId, resource: stolen }
  return appendGameLog(next, {
    type: 'robbery',
    message: stolen ? `Player ${id} stole from Player ${target}` : `Player ${id} moved the robber`,
  })
}

function buildOrEndStep(state: GameState, id: PlayerId): GameState {
  const omens = isOmensEnabled(state)
  if (runAIDrawOmen(state, id)) {
    const next = drawOmenCard(state, id)
    updateOmenHand(next)
    return next
  }
  const card = runAIPlayOmen(state, id)
  if (card && card.cardId !== 'robbers_regret') return playOmenCard(state, id, card.cardId, card.targets)

  const trade = runAITrade(state, id)
  const player = state.players[id - 1]
  if (trade && (player.resources[trade.give] || 0) >= 4) {
    player.resources[trade.give] -= 4
    player.resources[trade.get] = (player.resources[trade.get] || 0) + 1
    return state
  }

  const decision = runAITurn(state, id)
  if (decision.action === 'end') return endTurn(state)
  const cost = omens ? getEffectiveBuildCost(state, id, decision.action) : getBuildCost(decision.action)
  let next = pay(state, id, cost, decision.action)
  if (decision.action === 'road') {
    next.edges[decision.edgeId].road = id
    if (omens) {
      const anywhere = roadIgnoresAdjacencyThisTurn(state, id)
      next = consumeFreeBuildEffect(consumeCostEffectAfterBuild(next, id, 'road'), id, 'road')
      if (anywhere) next = consumePathfinderEffect(next, id)
    }
    updateLongestRoad(next)
    return appendGameLog(next, { type: 'build', message: `Player ${id} built a road` })
  }
  next.vertices[decision.vertexId].structure = { player: id, type: decision.action }
  if (omens && decision.action === 'settlement') next = consumeCostEffectAfterBuild(next, id, 'settlement')
  if (omens) next = consumeFreeBuildEffect(next, id, decision.action)
  return appendGameLog(next, { type: 'build', message: `Player ${id} built a ${decision.action}` })
}

/** The computer's next step: one roll, one build, or the end of its turn. Null when it isn't its move. */
export function computerStep(game: GameState): GameState | null {
  if (!isComputersMove(game)) return null
  // A copy of its own: the rules change players in place, and this step may still be refused
  const state = JSON.parse(JSON.stringify(game)) as GameState
  const index = getActingPlayerIndex(state)
  const id = state.players[index].id
  if (state.phase === 'roll_order') {
    const a = rollDie()
    const b = rollDie()
    const next = appendGameLog(applyRollOrderRoll(state, index, a + b), {
      type: 'roll_order',
      message: `Player ${index + 1} rolled ${a} + ${b} = ${a + b} for turn order`,
    })
    return { ...next, lastDice: [a, b] }
  }
  if (state.phase === 'setup') return setupStep(state, id)
  if (!state.lastDice) return rollStep(state, id)
  // Games saved before robberPending existed: the robber still has to move unless someone was just robbed
  const sevenRolled = state.lastDice[0] + state.lastDice[1] === 7
  if (sevenRolled && (state.robberPending ?? !state.lastRobbery)) return robberStep(state, id)
  try {
    return buildOrEndStep(state, id)
  } catch (error) {
    // Never leave everybody waiting on a move the computer can't work out
    console.error('The computer skipped a move', error)
    return endTurn(JSON.parse(JSON.stringify(game)) as GameState)
  }
}
