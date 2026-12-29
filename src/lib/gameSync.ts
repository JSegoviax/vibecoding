import { supabase } from './supabase'
import type { GameState } from '../game/types'

/**
 * Keeps one browser's copy of an online Omenstead game in step with the saved one.
 *
 * The whole game is one row, so two browsers saving at once used to wipe out each other's moves.
 * Now a save only counts when the row still is the one the move was made from: `updated_at` works
 * as its version. A save that comes second is refused, and that browser takes the newer game.
 * Live updates bring other people's moves. A light check now and then covers for them when they drop.
 */

/** A saved game and its version: `updated_at` in microseconds */
export type SavedGame = { state: GameState; version: number }

export type SaveOptions = {
  /** Keep it off the screen until it is safely saved */
  quiet?: boolean
  /**
   * Another save came first: make this move again on the newer game, or null when it no longer counts.
   * `base` is the saved game that the move was made from.
   */
  again?: (newest: GameState, base: GameState) => GameState | null
  /** What to tell the player when the move no longer counts; null for nothing */
  lateMessage?: string | null
}

export type GameSync = {
  /** Save the next state */
  save: (next: GameState, options?: SaveOptions) => void
  /** Look for a newer game now */
  check: () => void
  stop: () => void
}

type Handlers = {
  /** A different game to show. `from` says who made the move. */
  onGame: (state: GameState, from: 'me' | 'others') => void
  /** Whether a save is on its way */
  onSaving: (saving: boolean) => void
  /** Whether the connection is down */
  onOffline: (offline: boolean) => void
  /** A move of mine came too late and was dropped; the newer game follows in onGame */
  onRefused: (message?: string | null) => void
}

const LIVE_CHECK_MS = 12000
const NO_LIVE_CHECK_MS = 3000
const RETRY_MS = [500, 1000, 2000, 4000]
/** A phone that loses its signal can leave a request hanging for minutes */
const GIVE_UP_MS = 10000

const giveUp = () => {
  const stop = new AbortController()
  setTimeout(() => stop.abort(), GIVE_UP_MS)
  return stop.signal
}

/** Read a database time without losing the microseconds that a Date would drop */
export function toVersion(time: string): number {
  const parts = time.match(/^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d:\d\d)(?:\.(\d{1,6})\d*)?(Z|[+-]\d\d(?::?\d\d)?)?$/)
  if (!parts) return Date.parse(time) * 1000
  const [, day, clock, fraction = '', zone = 'Z'] = parts
  const offset = zone === 'Z' ? zone : zone.length === 3 ? `${zone}:00` : zone
  return Date.parse(`${day}T${clock}${offset}`) * 1000 + Number(fraction.padEnd(6, '0'))
}

export function fromVersion(version: number): string {
  const ms = Math.floor(version / 1000)
  return new Date(ms).toISOString().replace('Z', String(version % 1000).padStart(3, '0') + 'Z')
}

const hasWinner = (state: GameState) => state.players.some(p => p.victoryPoints >= 10)

export function startGameSync(gameId: string, first: SavedGame, handlers: Handlers): GameSync {
  let saved = first
  /** Newest state made here that isn't saved yet */
  let waiting: ({ state: GameState } & SaveOptions) | null = null
  let sending = false
  let retries = 0
  let live = false
  let stopped = false
  let reading = false
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let checkTimer: ReturnType<typeof setTimeout> | undefined
  /** Versions already seen or written here, so late echoes of them are ignored */
  const known = new Set<number>([first.version])

  const remember = (version: number) => {
    known.add(version)
    if (known.size > 400) known.delete(known.values().next().value as number)
  }

  const take = (next: SavedGame, from: 'me' | 'others') => {
    saved = next
    remember(next.version)
    if (!stopped) handlers.onGame(next.state, from)
  }

  /** Always later than the version it follows, even when two devices' clocks differ */
  const nextVersion = () => {
    const now = Date.now() * 1000 + Math.floor(Math.random() * 1000)
    return Math.max(now, saved.version + 1 + Math.floor(Math.random() * 1000))
  }

  const read = async (): Promise<SavedGame | null> => {
    const { data, error } = await supabase.from('games').select('state, updated_at').eq('id', gameId).abortSignal(giveUp()).single()
    if (error || !data?.state) return null
    return { state: data.state as GameState, version: toVersion(data.updated_at as string) }
  }

  const tryAgainLater = () => {
    handlers.onOffline(true)
    clearTimeout(retryTimer)
    retryTimer = setTimeout(send, RETRY_MS[Math.min(retries++, RETRY_MS.length - 1)])
  }

  const send = async () => {
    if (stopped || sending || !waiting) return
    clearTimeout(retryTimer)
    sending = true
    const move = waiting
    const version = nextVersion()
    remember(version)
    const { data, error } = await supabase
      .from('games')
      .update({
        state: move.state,
        updated_at: fromVersion(version),
        ...(hasWinner(move.state) ? { phase: 'ended' } : {}),
      })
      .eq('id', gameId)
      .eq('updated_at', fromVersion(saved.version))
      .select('updated_at')
      .abortSignal(giveUp())
    // Refused, or an earlier try did get through and only its answer was lost: the saved game decides
    const newest = !error && !data?.length ? await read() : null
    sending = false
    if (stopped) return
    if (error || (!data?.length && !newest)) return tryAgainLater()
    retries = 0
    handlers.onOffline(false)

    if (!newest) {
      saved = { state: move.state, version: toVersion(data![0].updated_at as string) }
      remember(saved.version)
      if (waiting === move) waiting = null
      if (move.quiet && !waiting) handlers.onGame(move.state, 'me')
    } else if (known.has(newest.version) && newest.version > saved.version) {
      // My own earlier try. Anything I did after it still has to be saved.
      const more = waiting !== move
      if (!more) waiting = null
      saved = newest
      if (!more) handlers.onGame(newest.state, 'me')
    } else {
      const { quiet, again, lateMessage } = waiting ?? move
      const redone = again?.(newest.state, saved.state) ?? null
      if (redone) {
        saved = newest
        remember(newest.version)
        waiting = { state: redone, quiet, again, lateMessage }
        if (!quiet) handlers.onGame(redone, 'me')
      } else {
        waiting = null
        take(newest, 'others')
        if (!quiet) handlers.onRefused(lateMessage)
      }
    }
    if (waiting) send()
    else handlers.onSaving(false)
  }

  const refresh = async () => {
    if (stopped || reading || sending || waiting) return
    reading = true
    const before = saved
    const newest = await read()
    reading = false
    // A move or a live update got in while this was on its way, so the answer may be old
    if (stopped || saved !== before || sending || waiting) return
    if (newest && newest.version !== saved.version) take(newest, 'others')
  }

  const check = async () => {
    if (stopped) return
    clearTimeout(checkTimer)
    if (waiting && !sending) {
      send()
    } else if (!sending) {
      const { data, error } = await supabase.from('games').select('updated_at').eq('id', gameId).abortSignal(giveUp()).single()
      if (stopped) return
      if (!waiting) handlers.onOffline(!!error)
      if (!error && data && !known.has(toVersion(data.updated_at as string))) await refresh()
    }
    if (stopped) return
    clearTimeout(checkTimer)
    checkTimer = setTimeout(check, live ? LIVE_CHECK_MS : NO_LIVE_CHECK_MS)
  }

  const channel = supabase
    .channel(`game:${gameId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${gameId}` },
      payload => {
        const row = payload.new as { state?: GameState | null; updated_at?: string }
        if (!row.updated_at) return void refresh()
        const version = toVersion(row.updated_at)
        if (stopped || known.has(version)) return
        // While a move of mine is unsaved, its own save finds out which one came first
        if (waiting || sending) return void send()
        if (row.state && version > saved.version) take({ state: row.state, version }, 'others')
        else refresh()
      }
    )
    .subscribe(status => {
      const wasLive = live
      live = status === 'SUBSCRIBED'
      if (live !== wasLive) check()
    })

  const onVisible = () => {
    if (document.visibilityState !== 'hidden') check()
  }
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', check)
  checkTimer = setTimeout(check, NO_LIVE_CHECK_MS)

  return {
    save(next, options = {}) {
      if (stopped) return
      waiting = { state: next, ...options }
      if (!options.quiet) handlers.onGame(next, 'me')
      handlers.onSaving(true)
      send()
    },
    check,
    stop() {
      stopped = true
      clearTimeout(retryTimer)
      clearTimeout(checkTimer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', check)
      supabase.removeChannel(channel)
    },
  }
}
