import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { TYCOON_PATH } from '../config/games'
import { boomStrip, listHtml, rulesFor } from '../tycoon/rules.js'
import '../dicemarch/dicemarch.css'
import '../tycoon/tycoon.css'

export function TycoonHowToPlayPage() {
  // Arriving from the link under the game would otherwise start halfway down
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <main className="dm ct" style={{ minHeight: '100vh' }}>
      <article className="about" style={{ minHeight: '100vh', borderTop: 0 }}>
        <Link to={TYCOON_PATH}>← Back to the game</Link>
        <h1 style={{ marginTop: 22 }}>How to play California Tycoon</h1>
        <p>
          You and two computer rivals buy, build and trade your way around California. There are two sets of rules.
          The daily match is Boomtown, so start with that one.
        </p>
        <img
          className="shot"
          src="/california-tycoon-board.png"
          width={1200}
          height={1200}
          alt="The California Tycoon board at night: forty spaces around eight districts, one in a boom and one in a crash"
        />

        <h2>Boomtown</h2>
        <div dangerouslySetInnerHTML={{ __html: listHtml(rulesFor('boom')) }} />

        <h3>How a boom works</h3>
        <div dangerouslySetInnerHTML={{ __html: boomStrip() }} />

        <h2>Classic</h2>
        <div dangerouslySetInnerHTML={{ __html: listHtml(rulesFor('classic')) }} />

        <h2>Days, streaks and scores</h2>
        <p>
          Everyone gets the same Boomtown match each day. Your first try goes on your score table, next to three
          house players who took your seat in the same match. They are the computer, and each one you match or beat
          is worth a star.
        </p>
        <p>
          Finish a daily match on days in a row to build a streak. If you miss a day, a rest day covers it by itself.
          You start with one, and every seven days in a row earns another, up to three.
        </p>

        <h2>Three things worth knowing early</h2>
        <p>
          <strong>A district beats a scatter.</strong> Places apart earn a little. Own every place in one
          district and their rents double, and you can build.
        </p>
        <p>
          <strong>Keep some cash.</strong> A bad stop in somebody’s boom can cost more than a new place would have.
        </p>
        <p>
          <strong>Look at what a trade gives them.</strong> A deal that finishes your rival’s district can cost you
          more than it pays.
        </p>
        <Link className="play-now" to={TYCOON_PATH}>
          Play today’s match
        </Link>
      </article>
    </main>
  )
}
