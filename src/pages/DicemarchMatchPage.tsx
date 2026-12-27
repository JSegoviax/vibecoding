import { useEffect, useRef, type MouseEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { DICEMARCH_MATCH_PATH, DICEMARCH_PATH } from '../config/games'
import { startOnline } from '../dicemarch/lobby.js'
import { call, line } from '../lib/dicemarchOnline'
import { trackEvent } from '../utils/analytics'
import '../dicemarch/dicemarch.css'

/** Dicemarch with friends: setting up a match, and the match behind a link. Draws itself, like DicemarchPage. */
export function DicemarchMatchPage() {
  const host = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { code } = useParams<{ code: string }>()

  useEffect(() => {
    document.body.classList.add('dm-night')
    window.scrollTo(0, 0)
    const page = startOnline(host.current!, {
      call,
      line,
      code: code ?? null,
      link: (c) => `${window.location.origin}${DICEMARCH_MATCH_PATH}/${c}`,
      open: (c) => navigate(c ? `${DICEMARCH_MATCH_PATH}/${c}` : DICEMARCH_MATCH_PATH),
      solo: () => navigate(DICEMARCH_PATH),
      title: (text) => {
        document.title = `${text} | Dicemarch`
      },
      track: (event, kind) => trackEvent(event, 'dicemarch', kind),
    })
    return () => {
      page.stop()
      document.body.classList.remove('dm-night')
    }
  }, [code, navigate])

  const goHome = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !(e.target as Element).closest('a.home')) return
    e.preventDefault()
    navigate('/')
  }

  return (
    <main className="dm">
      <div ref={host} onClick={goHome} />
    </main>
  )
}
