import { evaluateTradeOffer } from './ai'
import { appendGameLog } from './gameLog'
import { bundleSize, holdsBundle, isFairShape, listBundle, swapBundles } from './trade'
import { getTradeChatMessage } from './tradeLogFlavor'
import type { Bundle } from './trade'
import type { GameState, PlayerId, TableAnswer, TableOffer } from './types'

/**
 * An offer to the whole table. The player whose turn it is makes it, everyone else says yes or no,
 * and that player picks who to trade with. It is part of the saved game, so online players see it too.
 */

const nameOf = (state: GameState, id: PlayerId) => state.players.find(p => p.id === id)?.name ?? `Player ${id}`

/** The offer that can still be answered or taken up. One from an earlier turn, or for cards since spent, is over. */
export function getOpenOffer(state: GameState): TableOffer | null {
  const offer = state.tableOffer
  const turn = state.players[state.currentPlayerIndex]
  if (!offer || state.phase !== 'playing' || !state.lastDice || turn?.id !== offer.from) return null
  if (!holdsBundle(turn, offer.give) || state.players.some(p => p.victoryPoints >= 10)) return null
  return offer
}

/** Put an offer on the table. The computer players answer at once; people answer when they like. */
export function makeOffer(
  state: GameState,
  from: PlayerId,
  give: Bundle,
  get: Bundle,
  /** Solo games of three or four don't mark their computer seats, so the page names them */
  computers: PlayerId[] = state.players.filter(p => p.isAI).map(p => p.id)
): GameState | null {
  const turn = state.players[state.currentPlayerIndex]
  if (state.phase !== 'playing' || !state.lastDice || state.robberPending || turn?.id !== from) return null
  if (!isFairShape(give, get) || !holdsBundle(turn, give)) return null
  const answers: Partial<Record<PlayerId, TableAnswer>> = {}
  let next = appendGameLog(state, {
    type: 'chat',
    speaker: turn.name,
    message: `I'll give ${listBundle(give)} for ${listBundle(get)}.`,
  })
  for (const p of state.players) {
    if (p.id === from || !computers.includes(p.id)) continue
    const decision = evaluateTradeOffer(state, p.id, from, give, get)
    const message = decision.code === 'REJECT_NO_MATCH'
      ? 'No thanks.'
      : getTradeChatMessage(decision.code, state.aiPersona ?? 'merchant', decision.resource).message
    answers[p.id] = { yes: decision.accepted, message }
    next = appendGameLog(next, { type: 'chat', speaker: p.name, message })
  }
  const id = `${next.gameLog?.length ?? 0}-${Math.random().toString(36).slice(2, 10)}`
  return { ...next, tableOffer: { id, from, give, get, answers } }
}

/** A person's yes or no. Null when that offer is over, was answered already, or needs cards they don't have. */
export function answerOffer(state: GameState, offerId: string, by: PlayerId, yes: boolean): GameState | null {
  const offer = getOpenOffer(state)
  if (!offer || offer.id !== offerId || offer.from === by || offer.answers[by]) return null
  const player = state.players.find(p => p.id === by)
  if (!player || (yes && !holdsBundle(player, offer.get))) return null
  return { ...state, tableOffer: { ...offer, answers: { ...offer.answers, [by]: { yes } } } }
}

/** The same answer again on a newer game. It may be in there already, with only its confirmation lost. */
export const repeatAnswer = (state: GameState, offerId: string, by: PlayerId, yes: boolean): GameState | null =>
  state.tableOffer?.id === offerId && state.tableOffer.answers[by] ? state : answerOffer(state, offerId, by, yes)

/** Take the offer back */
export const closeOffer = (state: GameState): GameState => (state.tableOffer ? { ...state, tableOffer: null } : state)

/** Trade with someone who said yes. Null when the cards or the yes are no longer there. */
export function finishOffer(state: GameState, offerId: string, partner: PlayerId): GameState | null {
  const offer = getOpenOffer(state)
  if (!offer || offer.id !== offerId || !offer.answers[partner]?.yes) return null
  // A computer player may think again if the game has moved on since it said yes
  if (offer.answers[partner]?.message && !evaluateTradeOffer(state, partner, offer.from, offer.give, offer.get).accepted) return null
  const next = swapBundles(state, offer.from, partner, offer.give, offer.get)
  if (!next) return null
  return appendGameLog(
    { ...next, tableOffer: null, lastTrade: { id: offer.id, from: offer.from, to: partner, give: offer.give, get: offer.get } },
    {
      type: 'resources',
      message: `${nameOf(state, offer.from)} traded ${listBundle(offer.give)} with ${nameOf(state, partner)} for ${listBundle(offer.get)}`,
    }
  )
}

/** Who the turn's player can trade with, in seat order, with their answers so far */
export const offerAnswers = (state: GameState, offer: TableOffer): { id: PlayerId; name: string; answer: TableAnswer | null }[] =>
  state.players.filter(p => p.id !== offer.from).map(p => ({ id: p.id, name: p.name, answer: offer.answers[p.id] ?? null }))

/** "You traded 2 Ore for 1 Wheat with Player 3", from the viewer's side */
export function describeTrade(state: GameState, trade: NonNullable<GameState['lastTrade']>, viewer: PlayerId | null): string {
  const { from, to, give, get } = trade
  if (viewer === from) return `You traded ${listBundle(give)} for ${listBundle(get)} with ${nameOf(state, to)}`
  if (viewer === to) return `You traded ${listBundle(get)} for ${listBundle(give)} with ${nameOf(state, from)}`
  return `${nameOf(state, from)} traded with ${nameOf(state, to)}: ${bundleSize(give) + bundleSize(get)} cards changed hands`
}

/** Equal but for gaps: a saved game has null where a fresh one may have nothing at all */
function same(a: unknown, b: unknown): boolean {
  if (a === b || (a == null && b == null)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a == null || b == null) return false
  const x = a as Record<string, unknown>
  const y = b as Record<string, unknown>
  return Array.isArray(a) === Array.isArray(b) && [...new Set([...Object.keys(x), ...Object.keys(y)])].every(k => same(x[k], y[k]))
}

/**
 * Online, an answer can be saved just before a move of the player whose turn it is. That move is still
 * good, because an answer changes nothing else. The move may also have been saved already, with only its
 * confirmation lost and an answer on top. Null when the game really did move on.
 */
export function keepMoveAfterAnswers(mine: GameState, base: GameState, newest: GameState): GameState | null {
  const rest = { ...newest, tableOffer: null }
  if (!same({ ...base, tableOffer: null }, rest) && !same({ ...mine, tableOffer: null }, rest)) return null
  return mine.tableOffer && mine.tableOffer.id === newest.tableOffer?.id ? { ...mine, tableOffer: newest.tableOffer } : mine
}
