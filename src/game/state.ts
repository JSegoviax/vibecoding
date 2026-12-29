import { createBoard } from './board'
import { buildTopology } from './topology'
import { createHarbors } from './harbors'
import { createOmensDeck } from './omens'
import { randomPersona } from './tradeLogFlavor'
import type { GameState, Player, Vertex, Edge, PlayerId } from './types'
export { appendGameLog } from './gameLog'
export { applyRollOrderRoll } from './turnOrder'

/** Sequence of player indices for setup placements (first round forward, second round reverse). Uses setupOrder when set. */
export function getSetupOrderSequence(state: GameState): number[] {
  const n = state.players.length
  const order = state.setupOrder ?? Array.from({ length: n }, (_, i) => i)
  return [...order, ...order.slice().reverse()]
}

/** Index of the player who goes next (for turn advance). Uses setupOrder when set. */
export function getNextPlayerIndex(state: GameState): number {
  const n = state.players.length
  const order = state.setupOrder ?? Array.from({ length: n }, (_, i) => i)
  const idx = order.indexOf(state.currentPlayerIndex)
  return order[(idx + 1) % n]
}

/** First player to act in playing phase (last placer in setup = first in setup order). */
export function getFirstPlayerIndex(state: GameState): number {
  const n = state.players.length
  const order = state.setupOrder ?? Array.from({ length: n }, (_, i) => i)
  return order[0]
}

import { AVAILABLE_COLORS } from '../components/ColorSelection'

/** What a seat is called, by who plays it */
export function seatName(id: number, isAI: boolean): string {
  return isAI ? `Player ${id} (AI)` : `Player ${id}`
}

function createPlayer(id: PlayerId, colorId: string, isAI: boolean = false): Player {
  const color = AVAILABLE_COLORS.find(c => c.id === colorId) || AVAILABLE_COLORS[0]
  return {
    id,
    name: seatName(id, isAI),
    ...(isAI && { isAI: true }),
    color: color.hexColor,
    colorId: color.id,
    colorImage: color.image,
    resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0, desert: 0 },
    victoryPoints: 0,
    settlementsLeft: 5,
    citiesLeft: 4,
    roadsLeft: 15,
  }
}

export function createInitialState(
  numPlayers: 2 | 3 | 4,
  selectedColors?: string[],
  options?: { multiplayer?: boolean; oregonsOmens?: boolean; humanSeats?: number[] }
): GameState {
  const hexes = createBoard()
  const { vertices, edges } = buildTopology(hexes)

  const verts: Record<string, Vertex> = {}
  for (const v of vertices) {
    verts[v.id] = { id: v.id, hexIds: v.hexIds }
  }
  const edgs: Record<string, Edge> = {}
  for (const e of edges) {
    edgs[e.id] = { id: e.id, v1: e.v1, v2: e.v2 }
  }

  const harbors = createHarbors(hexes)
  console.log('Created harbors:', harbors.length, harbors)

  const players: Player[] = []
  const isMultiplayer = options?.multiplayer === true
  /** Seats (0-based) that people took; the computer plays the rest */
  const humanSeats = isMultiplayer ? options?.humanSeats : undefined

  if (selectedColors && selectedColors.length > 0) {
    for (let i = 0; i < selectedColors.length; i++) {
      const isAI =
        humanSeats != null
          ? !humanSeats.includes(i)
          : !isMultiplayer && numPlayers === 2 && i === 1
      players.push(createPlayer((i + 1) as PlayerId, selectedColors[i], isAI))
    }
    if (players.length < numPlayers) {
      const usedColorIds = new Set(selectedColors)
      const availableForAI = AVAILABLE_COLORS.filter(c => !usedColorIds.has(c.id))
      for (let i = players.length; i < numPlayers; i++) {
        const randomColor = availableForAI[Math.floor(Math.random() * availableForAI.length)]
        if (randomColor) {
          const isAI = humanSeats != null ? !humanSeats.includes(i) : !isMultiplayer
          players.push(createPlayer((i + 1) as PlayerId, randomColor.id, isAI))
          usedColorIds.add(randomColor.id)
        }
      }
    }
  } else {
    // Fallback: use default colors if no selection provided
    const defaultColors = ['teal', 'green', 'pink', 'purple']
    for (let i = 1; i <= numPlayers; i++) {
      const isAI = !isMultiplayer && numPlayers === 2 && i === 2
      players.push(createPlayer(i as PlayerId, defaultColors[i - 1] || 'white', isAI))
    }
  }

  // Find the desert hex for the robber
  const desertHex = hexes.find(h => h.terrain === 'desert')

  const oregonsOmens = options?.oregonsOmens === true
  const playersWithOmens: Player[] = oregonsOmens
    ? players.map(p => ({
        ...p,
        omensHand: [],
        omenCardsPurchased: 0,
        hasDrawnOmenThisTurn: false,
        hasPlayedOmenThisTurn: false,
      }))
    : players

  const n = playersWithOmens.length
  const baseState: GameState = {
    phase: 'roll_order',
    hexes,
    vertices: verts,
    edges: edgs,
    harbors,
    players: playersWithOmens,
    currentPlayerIndex: 0,
    orderRolls: Array(n).fill(-1),
    orderRollIndex: 0,
    orderTiebreak: null,
    orderTiebreakRolls: [],
    orderTiebreakRollIndex: 0,
    setupPlacements: 0,
    setupPendingVertexId: null,
    lastDice: null,
    lastResourceFlash: null,
    lastResourceHexIds: null,
    robberHexId: desertHex?.id ?? null,
    lastRobbery: null,
    longestRoadPlayerId: null,
    gameLog: [],
    ...(numPlayers === 2 && !options?.multiplayer ? { aiPersona: randomPersona() } : {}),
  }

  if (oregonsOmens) {
    return {
      ...baseState,
      omenHandPlayerId: null,
      omensDeck: createOmensDeck(),
      omensDiscardPile: [],
      activeOmensEffects: [],
    }
  }
  return baseState
}
