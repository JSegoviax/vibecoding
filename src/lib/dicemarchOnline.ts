/**
 * How Dicemarch's online matches reach the database. The game itself knows nothing about Supabase:
 * it gets `call`, to run one of the functions in docs/migrations/002_dicemarch_online.sql, and
 * `line`, for browsers in the same match to tell each other there is something new to read.
 */
import type { RealtimeChannel } from '@supabase/supabase-js'

// Loaded on first use, so the page can still say what's wrong if it fails
const client = () => import('./supabase').then((m) => m.supabase)

/** Longer than this and the call counts as failed. Trying again is always safe. */
const PATIENCE = 12000

export async function call(name: string, args: Record<string, unknown>): Promise<unknown> {
  const supabase = await client()
  const stop = new AbortController()
  const clock = setTimeout(() => stop.abort(), PATIENCE)
  try {
    const { data, error } = await supabase.rpc(name, args).abortSignal(stop.signal)
    if (error) throw new Error(error.message)
    return data
  } finally {
    clearTimeout(clock)
  }
}

interface Line {
  ears: Set<() => void>
  up: boolean
  channel?: RealtimeChannel
  closing?: ReturnType<typeof setTimeout>
}
const lines = new Map<string, Line>()

/** Without it a match still works, a little slower: everyone also looks for news every few seconds. */
export function line(code: string, onNews: () => void) {
  let entry = lines.get(code)
  if (entry) {
    clearTimeout(entry.closing)
  } else {
    const made: Line = { ears: new Set(), up: false }
    entry = made
    lines.set(code, made)
    client()
      .then((supabase) => {
        if (lines.get(code) !== made) return
        made.channel = supabase
          .channel(`dicemarch:${code}`)
          .on('broadcast', { event: 'news' }, () => made.ears.forEach((ear) => ear()))
          .subscribe((status) => {
            made.up = status === 'SUBSCRIBED'
          })
      })
      .catch(() => {})
  }
  const mine = entry
  mine.ears.add(onNews)
  return {
    up: () => mine.up,
    send: () => {
      if (mine.up) void mine.channel?.send({ type: 'broadcast', event: 'news', payload: {} })
    },
    stop: () => {
      mine.ears.delete(onNews)
      if (mine.ears.size) return
      // The lobby hands over to the match, so keep the line open a moment in case it's wanted again
      clearTimeout(mine.closing)
      mine.closing = setTimeout(() => {
        lines.delete(code)
        const { channel } = mine
        if (channel) void client().then((supabase) => supabase.removeChannel(channel))
      }, 1500)
    },
  }
}
