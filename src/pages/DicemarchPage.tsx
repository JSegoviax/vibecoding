import { useEffect, useRef, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DICEMARCH_PATH, OMENSTEAD_PATH } from '../config/games'
import { SITE_URL } from '../config/seo'
import { PAGE } from '../dicemarch/page.js'
import { start } from '../dicemarch/ui.js'
import { trackEvent } from '../utils/analytics'
import '../dicemarch/dicemarch.css'

/**
 * The game draws itself (see src/dicemarch/ui.js), so React only gives it a place to do that
 * and stops it when the visitor leaves. The words under it are for people who are new here.
 */
export function DicemarchPage() {
  const host = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    document.body.classList.add('dm-night')
    const game = start(host.current!, {
      link: `${SITE_URL}${DICEMARCH_PATH}`,
      track: (event, kind, score) => trackEvent(event, 'dicemarch', kind, score),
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
    <main className="dm">
      <div ref={host} onClick={goHome} dangerouslySetInnerHTML={{ __html: PAGE }} />
      <section className="about" aria-label="About Dicemarch">
        <h2>A new island to conquer every day</h2>
        <p>
          Dicemarch is a free strategy game of land and dice. You and two computer rivals each start with three
          lands on an island of 37. Place your troops, pick a border to cross, and roll your dice against theirs.
          The most points after eight rounds wins.
        </p>
        <p>
          If you know Risk, you know the battles: up to three dice against two, and ties go to the defender. Here
          the ground matters too. Hills, keeps and high walls give a defender more dice, and you see your chance
          of winning before you roll.
        </p>
        <h2>The same island for everyone</h2>
        <p>
          Each day has its own island, with the same rivals and the same dice waiting for everyone who plays it.
          Mondays are calm and Sundays are a storm. Your first try of the day is the one that counts, and free
          islands are there whenever you want another.
        </p>
        <h2>Good to know</h2>
        <p>There are no ads, nothing to download and no account to make. It plays on a phone, a tablet or a computer.</p>
        <p>
          Your match, streak and badges are saved in this browser. They don’t follow you to another device, and
          clearing your browsing data erases them.
        </p>
        <div className="links">
          <Link to={`${DICEMARCH_PATH}/how-to-play`}>How to play</Link>
          <Link to={OMENSTEAD_PATH}>Play Omenstead</Link>
          <Link to="/games">All games</Link>
        </div>
        <p className="note">
          Dicemarch is an independent game. It is not affiliated with or endorsed by Hasbro. RISK is a trademark of
          Hasbro.
        </p>
      </section>
    </main>
  )
}
