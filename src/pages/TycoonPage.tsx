import { useEffect, useRef, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DICEMARCH_PATH, OMENSTEAD_PATH, TYCOON_PATH } from '../config/games'
import { SITE_URL } from '../config/seo'
import { PAGE } from '../tycoon/page.js'
import { start } from '../tycoon/ui.js'
import { trackEvent } from '../utils/analytics'
import '../dicemarch/dicemarch.css'
import '../tycoon/tycoon.css'

/**
 * Like Dicemarch, the game draws itself (see src/tycoon/ui.js). React gives it a place to do
 * that and stops it when the visitor leaves. The words under it are for people who are new here.
 */
export function TycoonPage() {
  const host = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    document.body.classList.add('dm-night')
    const game = start(host.current!, {
      link: `${SITE_URL}${TYCOON_PATH}`,
      track: (event, kind, score) => trackEvent(event, 'california-tycoon', kind, score),
    })
    return () => {
      game.stop()
      document.body.classList.remove('dm-night')
    }
  }, [])

  // The knight in the game's header is a plain link, so it works before the scripts load
  const goHome = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !(e.target as Element).closest('a.home')) return
    e.preventDefault()
    navigate('/')
  }

  return (
    <main className="dm ct">
      <div ref={host} onClick={goHome} dangerouslySetInnerHTML={{ __html: PAGE }} />
      <section className="about" aria-label="About California Tycoon">
        <h2>Buy up California, one roll at a time</h2>
        <p>
          California Tycoon is a free property trading game. You and two computer rivals roll your way around forty
          spaces, from the LA harbor to the Bay Area to the Orange County coast. Buy what you land on, charge rent,
          and trade for the places that finish a district.
        </p>
        <h2>Two ways to play</h2>
        <p>
          In Boomtown, busy districts boom and then crash. Prices and rents move with them, so when you sell matters
          as much as what you buy. After 24 rounds, the richest wins.
        </p>
        <p>
          Classic is the long game: start with cash and no land, build houses and towers, and be the last one
          standing.
        </p>
        <h2>The same match for everyone</h2>
        <p>
          Each day has its own Boomtown match, with the same rivals and the same dice waiting for everyone who plays
          it. Your first try of the day is the one that counts.
        </p>
        <h2>Good to know</h2>
        <p>
          You see what a trade does for you, and the answer you’ll get, before you send it. Tap any place to see its
          rent and what adds to it.
        </p>
        <p>There are no ads, nothing to download and no account to make. It plays on a phone, a tablet or a computer.</p>
        <p>
          Your match, streak and badges are saved in this browser. They don’t follow you to another device, and
          clearing your browsing data erases them.
        </p>
        <div className="links">
          <Link to={`${TYCOON_PATH}/how-to-play`}>How to play</Link>
          <Link to={DICEMARCH_PATH}>Play Dicemarch</Link>
          <Link to={OMENSTEAD_PATH}>Play Omenstead</Link>
          <Link to="/games">All games</Link>
        </div>
        <p className="note">
          California Tycoon is an independent game. It is not affiliated with or endorsed by any other game’s
          publisher or by any place or business named in it.
        </p>
      </section>
    </main>
  )
}
