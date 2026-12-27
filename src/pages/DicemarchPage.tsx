import { useEffect, useRef, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DICEMARCH_MATCH_PATH, DICEMARCH_PATH, OMENSTEAD_PATH } from '../config/games'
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
      friends: () => navigate(DICEMARCH_MATCH_PATH),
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
        <h2>Play with friends</h2>
        <p>
          Send a link to one or two people and fight for the same island, each on your own screen. With two of you, the
          computer takes the third side. There’s no clock, so finish in one sitting or over a few days.
        </p>
        <Link className="play-now" to={DICEMARCH_MATCH_PATH}>
          Set up a match
        </Link>
        <h2>A new island to conquer every day</h2>
        <p>
          Dicemarch is a free strategy game of land and dice. You and two computer rivals each start with three
          lands on an island of 37. Place your troops, pick a border to cross, and roll your dice against theirs.
          Take a land and you draw a card, and three cards trade in for more troops.
        </p>
        <p>
          If you know Risk, you know the battles: up to three dice against two, and ties go to the defender. Here
          the ground matters too. Hills and keeps give a defender more dice, and you see your chance of winning
          before you roll.
        </p>
        <h2>Eight rounds or a fight to the end</h2>
        <p>
          A match of eight rounds goes to whoever has the most points. A death match has no round limit and no
          points: the last one standing wins.
        </p>
        <p>
          You can play either one by two sets of rules. Classic is the closest to Risk. In Omen rules every card
          also has a power, so you choose between using it now and saving it for troops.
        </p>
        <h2>The same island for everyone</h2>
        <p>
          Each day has its own island, with the same rivals and the same dice waiting for everyone who plays it.
          Mondays are calm and Sundays are a storm. It’s eight rounds of Classic, and your first try of the day is the
          one that counts.
        </p>
        <h2>Good to know</h2>
        <p>There are no ads, nothing to download and no account to make. It plays on a phone, a tablet or a computer.</p>
        <p>Matches with friends don’t count toward your streak or badges. The server makes every roll, so nobody can fix the dice.</p>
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
