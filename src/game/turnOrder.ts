import type { GameState } from './types'

/** Players from highest roll to lowest, with everyone who rolled the same in one group */
function groupByRoll(players: number[], rolls: number[]): number[][] {
  const groups = new Map<number, number[]>()
  players.forEach((pi, i) => {
    const roll = rolls[i] ?? -1
    groups.set(roll, [...(groups.get(roll) ?? []), pi])
  })
  return [...groups.entries()].sort(([a], [b]) => b - a).map(([, group]) => group)
}

/** Apply a roll in roll_order phase; returns next state (may transition to setup or another tiebreak). */
export function applyRollOrderRoll(state: GameState, playerIndex: number, diceSum: number): GameState {
  const n = state.players.length
  const next = { ...state, lastDice: null }
  if (state.orderTiebreak != null) {
    const tie = state.orderTiebreak
    const rolls = (state.orderTiebreakRolls ?? []).slice()
    const rollIndex = tie.indexOf(playerIndex)
    if (rollIndex < 0) return state
    rolls[rollIndex] = diceSum
    const nextTiebreakRollIndex = (state.orderTiebreakRollIndex ?? 0) + 1
    if (nextTiebreakRollIndex < tie.length) {
      return { ...next, orderTiebreakRolls: rolls, orderTiebreakRollIndex: nextTiebreakRollIndex }
    }
    // Everyone who tied keeps a place: the group splits by the new rolls, and only players who tied again roll again
    const groupIdx = state.orderTiebreakGroupIndex ?? 0
    const groups = (state.orderMainGroups ?? []).slice()
    // A game saved by an earlier version can be partway through a tie that some of the group had dropped out of
    const droppedOut = (groups[groupIdx] ?? []).filter(pi => !tie.includes(pi))
    groups.splice(groupIdx, 1, ...groupByRoll(tie, rolls), ...(droppedOut.length > 0 ? [droppedOut] : []))
    const nextGroupWithTie = groups.findIndex((g, idx) => idx >= groupIdx && g.length > 1)
    if (nextGroupWithTie >= 0) {
      return {
        ...next,
        orderMainGroups: groups,
        orderTiebreak: groups[nextGroupWithTie],
        orderTiebreakRolls: groups[nextGroupWithTie].map(() => -1),
        orderTiebreakRollIndex: 0,
        orderTiebreakGroupIndex: nextGroupWithTie,
      }
    }
    const setupOrder = groups.flat()
    return {
      ...next,
      phase: 'setup',
      setupOrder,
      orderMainGroups: undefined,
      orderTiebreak: null,
      orderTiebreakRolls: [],
      orderTiebreakRollIndex: 0,
      orderTiebreakGroupIndex: undefined,
      currentPlayerIndex: setupOrder[0],
    }
  }
  const rolls = (state.orderRolls ?? Array(n).fill(-1)).slice()
  rolls[playerIndex] = diceSum
  const nextRollIndex = (state.orderRollIndex ?? 0) + 1
  if (nextRollIndex < n) {
    return { ...next, orderRolls: rolls, orderRollIndex: nextRollIndex }
  }
  const groups = groupByRoll(state.players.map((_, i) => i), rolls)
  const firstTie = groups.findIndex(g => g.length > 1)
  if (firstTie < 0) {
    const setupOrder = groups.flat()
    return {
      ...next,
      phase: 'setup',
      setupOrder,
      orderRolls: undefined,
      orderRollIndex: undefined,
      orderMainGroups: undefined,
      currentPlayerIndex: setupOrder[0],
    }
  }
  return {
    ...next,
    orderRolls: rolls,
    orderRollIndex: nextRollIndex,
    orderMainGroups: groups,
    orderTiebreak: groups[firstTie],
    orderTiebreakRolls: groups[firstTie].map(() => -1),
    orderTiebreakRollIndex: 0,
    orderTiebreakGroupIndex: firstTie,
  }
}
