import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { omensteadRoomUrl, OMENSTEAD_PATH } from '../config/games'
import { toVersion } from '../lib/gameSync'
import { createInitialState } from '../game/state'
import { MultiplayerGame } from './MultiplayerGame'
import { trackEvent } from '../utils/analytics'
import type { GameState } from '../game/types'

const STORAGE_KEY = (gameId: string) => `supabase_game_${gameId}`
const HOST_KEY = (gameId: string) => `supabase_host_${gameId}`

function getInitialPlayerIndex(gameId: string): number | null {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  if (params.get('host') === '1') return 0
  if (sessionStorage.getItem(HOST_KEY(gameId))) return 0
  try {
    const raw = localStorage.getItem(STORAGE_KEY(gameId))
    if (!raw) return null
    const data = JSON.parse(raw) as { playerIndex: number }
    return typeof data.playerIndex === 'number' ? data.playerIndex : null
  } catch {
    return null
  }
}

type GameRow = {
  id: string
  num_players: number
  phase: 'lobby' | 'setup' | 'playing' | 'ended'
  state: GameState | null
  oregons_omens?: boolean
  created_at: string
  updated_at: string
}

type GamePlayerRow = {
  id: string
  game_id: string
  player_index: number
  nickname: string | null
  joined_at: string
}

const defaultColors = ['teal', 'green', 'pink', 'purple'] as const

export function GameRoom({ gameId }: { gameId: string }) {
  const [game, setGame] = useState<GameRow | null>(null)
  const [players, setPlayers] = useState<GamePlayerRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [myPlayerIndex, setMyPlayerIndex] = useState<number | null>(() => getInitialPlayerIndex(gameId))
  const [joining, setJoining] = useState(false)
  const [starting, setStarting] = useState(false)
  const [joinNickname, setJoinNickname] = useState('')
  const gameRef = useRef<GameRow | null>(null)
  /** The list of players was read again after the start, so it is complete */
  const [playersComplete, setPlayersComplete] = useState(false)
  /** No such game, so there is no point in asking again */
  const [missing, setMissing] = useState(false)

  // SEO: set document title for multiplayer /game/:id route
  useEffect(() => {
    const prev = document.title
    document.title = game?.phase === 'lobby' ? 'Omenstead – Game Lobby' : 'Omenstead – Game'
    return () => { document.title = prev }
  }, [game?.phase])

  const fetchGame = async () => {
    const { data, error: e } = await supabase
      .from('games')
      .select('*')
      .eq('id', gameId)
      .single()
    if (e) {
      // A dropped connection keeps the game that is already on screen
      if (!gameRef.current) {
        setError(e.message)
        setMissing(e.code === 'PGRST116' || e.code === '22P02')
      }
      return
    }
    gameRef.current = data as GameRow
    setGame(data as GameRow)
    setError(null)
  }

  const fetchPlayers = async (): Promise<GamePlayerRow[] | null> => {
    const { data, error: e } = await supabase
      .from('game_players')
      .select('*')
      .eq('game_id', gameId)
      .order('player_index')
    if (e) return null
    const rows = (data as GamePlayerRow[]) ?? []
    setPlayers(rows)
    return rows
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      await fetchGame()
      if (!cancelled) await fetchPlayers()
      setLoading(false)
    })()
    return () => { cancelled = true }
  }, [gameId])

  // When URL has ?host=1, mark this tab as host (sessionStorage) and clean URL so share link stays clean
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('host') !== '1') return
    sessionStorage.setItem(HOST_KEY(gameId), '1')
    localStorage.setItem(STORAGE_KEY(gameId), JSON.stringify({ playerIndex: 0 }))
    const url = new URL(window.location.href)
    url.searchParams.delete('host')
    const clean = url.pathname + (url.search || '') + url.hash
    window.history.replaceState(null, '', clean)
  }, [gameId])

  // In lobby: if we have 2+ players and we think we're Player 1 but this tab has no host sessionStorage, we may be a second tab that stole localStorage. Then clear, so we show "Join as: Player 2". Ask first whether the host's own tab is open: if it isn't, this is the host coming back through the link, and losing the seat would leave everyone waiting for Player 1.
  const twoPlayersAndWeClaimZero = players.length >= 2 && myPlayerIndex === 0
  useEffect(() => {
    if (!game || game.phase !== 'lobby' || !twoPlayersAndWeClaimZero) return
    if (typeof window !== 'undefined' && sessionStorage.getItem(HOST_KEY(gameId))) return
    if (typeof BroadcastChannel === 'undefined') return
    const line = new BroadcastChannel(HOST_KEY(gameId))
    const keepSeat = setTimeout(() => sessionStorage.setItem(HOST_KEY(gameId), '1'), 1000)
    line.onmessage = e => {
      if (e.data !== 'host-here') return
      clearTimeout(keepSeat)
      setMyPlayerIndex(null)
      localStorage.removeItem(STORAGE_KEY(gameId))
    }
    line.postMessage('host?')
    return () => {
      clearTimeout(keepSeat)
      line.close()
    }
  }, [game?.phase, gameId, twoPlayersAndWeClaimZero])

  // The host's own tab answers other tabs of this browser
  useEffect(() => {
    if (myPlayerIndex !== 0 || typeof BroadcastChannel === 'undefined') return
    const line = new BroadcastChannel(HOST_KEY(gameId))
    line.onmessage = e => {
      if (e.data === 'host?' && sessionStorage.getItem(HOST_KEY(gameId))) line.postMessage('host-here')
    }
    return () => line.close()
  }, [gameId, myPlayerIndex])

  // Realtime: when another player joins (or game starts), refresh so host sees updates
  useEffect(() => {
    const channel = supabase
      .channel(`lobby:${gameId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'game_players',
          filter: `game_id=eq.${gameId}`,
        },
        () => {
          fetchPlayers()
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'games',
          filter: `id=eq.${gameId}`,
        },
        () => {
          // Once it has started, MultiplayerGame keeps the game itself up to date
          if (gameRef.current?.phase === 'lobby') fetchGame()
        }
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [gameId])

  // Polling fallback: refresh player list every 3s while in lobby (in case Realtime isn't enabled), or until the game has loaded
  useEffect(() => {
    if (missing || (game && game.phase !== 'lobby')) return
    const interval = setInterval(() => {
      fetchPlayers()
      fetchGame()
    }, 3000)
    return () => clearInterval(interval)
  }, [gameId, game?.phase, missing])

  // Once the game has started: who took a seat, asked again until there is an answer
  const started = game != null && game.phase !== 'lobby'
  useEffect(() => {
    if (!started) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false
    const ask = async () => {
      const rows = await fetchPlayers()
      if (stopped) return
      if (rows) setPlayersComplete(true)
      else timer = setTimeout(ask, 3000)
    }
    ask()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [gameId, started])

  const joinSeat = async (playerIndex: number) => {
    setJoining(true)
    setError(null)
    const { data: now } = await supabase.from('games').select('phase').eq('id', gameId).single()
    if (now && now.phase !== 'lobby') {
      setJoining(false)
      await fetchGame()
      return
    }
    const { error: e } = await supabase.from('game_players').insert({
      game_id: gameId,
      player_index: playerIndex,
      nickname: joinNickname.trim() || `Player ${playerIndex + 1}`,
    })
    setJoining(false)
    if (e) {
      setError(e.code === '23505' ? 'Someone just took that seat. Pick another one.' : e.message)
      await fetchPlayers()
      return
    }
    localStorage.setItem(STORAGE_KEY(gameId), JSON.stringify({ playerIndex }))
    setMyPlayerIndex(playerIndex)
    trackEvent('multiplayer_player_joined', 'multiplayer', `seat_${playerIndex}`)
    await fetchPlayers()
  }

  const startGame = async () => {
    if (!game || game.phase !== 'lobby' || players.length < 1) return
    setStarting(true)
    const numPlayers = game.num_players as 2 | 3 | 4
    const colors = defaultColors.slice(0, numPlayers)
    // Someone may have sat down since the list on screen was read
    const seated = (await fetchPlayers()) ?? players
    const state = createInitialState(numPlayers, [...colors], {
      multiplayer: true,
      oregonsOmens: game.oregons_omens ?? false,
      humanSeats: seated.map(p => p.player_index),
    })
    const { error: e } = await supabase
      .from('games')
      .update({
        phase: 'setup',
        state,
        updated_at: new Date().toISOString(),
      })
      .eq('id', gameId)
      // Two people can press Start at the same time; only the first one counts
      .eq('phase', 'lobby')
    setStarting(false)
    if (e) {
      setError(e.message)
      return
    }
    trackEvent('game_started', 'multiplayer', `players_${numPlayers}`)
    await fetchGame()
  }

  const shareUrl = omensteadRoomUrl(gameId)

  const copyLink = () => {
    trackEvent('multiplayer_link_copied', 'multiplayer', 'share_link')
    navigator.clipboard.writeText(shareUrl)
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(180deg, rgb(26, 31, 46) 0%, rgb(45, 55, 72) 100%)', color: 'var(--text)' }}>
        Loading game…
      </div>
    )
  }

  if (error && !game) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, background: 'linear-gradient(180deg, rgb(26, 31, 46) 0%, rgb(45, 55, 72) 100%)', color: 'var(--text)' }}>
        <h1 style={{ margin: 0, fontSize: 24 }}>Game not found</h1>
        <p style={{ color: 'var(--muted)', margin: 0 }}>{error}</p>
        <a href={OMENSTEAD_PATH} style={{ color: 'var(--accent)', fontWeight: 'bold' }}>Back to game</a>
      </div>
    )
  }

  if (!game) return null

  if (game.phase !== 'lobby' && game.state) {
    return (
      <MultiplayerGame
        gameId={gameId}
        myPlayerIndex={myPlayerIndex ?? -1}
        initialState={{ ...game.state, setupPendingVertexId: game.state.setupPendingVertexId ?? null }}
        initialVersion={toVersion(game.updated_at)}
        humanSeats={playersComplete ? players.map(p => p.player_index) : null}
      />
    )
  }

  const takenSeats = new Set(players.map(p => p.player_index))
  const emptySeats = Array.from({ length: game.num_players }, (_, i) => i).filter(i => !takenSeats.has(i))
  const canStart = myPlayerIndex !== null && players.length >= 1

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        padding: 24,
        background: 'linear-gradient(180deg, rgb(26, 31, 46) 0%, rgb(45, 55, 72) 100%)',
        color: 'var(--text)',
      }}
    >
      <h1 style={{ margin: 0, fontSize: 28 }}>Game lobby</h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <span style={{ color: 'var(--muted)', fontSize: 14 }}>Share link:</span>
        <code style={{ background: 'var(--surface)', padding: '8px 12px', borderRadius: 8, fontSize: 14 }}>{shareUrl}</code>
        <button
          type="button"
          onClick={copyLink}
          style={{ padding: '8px 16px', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 'bold' }}
        >
          Copy
        </button>
      </div>

      <div style={{ background: 'var(--surface)', borderRadius: 12, padding: 20, minWidth: 280 }}>
        {game.oregons_omens && <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>Omen cards: Yes</div>}
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: 'var(--text)' }}>Players ({players.length}/{game.num_players})</div>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          {players.map(p => (
            <li key={p.id} style={{ marginBottom: 6 }}>
              {p.nickname || `Player ${p.player_index + 1}`}
              {myPlayerIndex === p.player_index && <span style={{ marginLeft: 8, color: 'var(--accent)', fontSize: 12 }}>(you)</span>}
            </li>
          ))}
        </ul>
        {emptySeats.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <input
              type="text"
              placeholder="Your name (optional)"
              value={joinNickname}
              onChange={e => setJoinNickname(e.target.value)}
              maxLength={32}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '8px 12px',
                marginBottom: 8,
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(0,0,0,0.2)',
                color: 'var(--text)',
                fontSize: 14,
              }}
            />
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>Join as:</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {emptySeats.map(i => (
                <button
                  key={i}
                  type="button"
                  disabled={joining}
                  onClick={() => joinSeat(i)}
                  style={{ padding: '8px 16px', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 8, cursor: joining ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}
                >
                  Player {i + 1}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {canStart && (
        <button
          type="button"
          disabled={starting}
          onClick={startGame}
          style={{ padding: '14px 28px', fontSize: 18, fontWeight: 'bold', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 12, cursor: starting ? 'not-allowed' : 'pointer' }}
        >
          {starting ? 'Starting…' : 'Start game'}
        </button>
      )}

      {error && <p style={{ color: '#fca5a5', margin: 0, fontSize: 14 }}>{error}</p>}

      <a href="/" style={{ color: 'var(--muted)', fontSize: 14 }}>Back to home</a>
    </div>
  )
}
