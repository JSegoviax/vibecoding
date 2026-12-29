import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { DICEMARCH_MATCH_PATH, DICEMARCH_PATH } from '../config/games'
import { cardRules, listHtml, ONLINE_RULES, rulesFor, WAYS } from '../dicemarch/rules.js'
import { CLASSIC, OMEN } from '../dicemarch/rulesets.js'
import '../dicemarch/dicemarch.css'

// What Omen rules change. The rest is the same as Classic.
const OMEN_RULES = rulesFor(OMEN).filter((r) => !rulesFor(CLASSIC).some((c) => c.title === r.title && c.text === r.text))

export function DicemarchHowToPlayPage() {
  // Arriving from the link under the game would otherwise start halfway down
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <main className="dm" style={{ minHeight: '100vh' }}>
      <article className="about" style={{ minHeight: '100vh', borderTop: 0 }}>
        <Link to={DICEMARCH_PATH}>← Back to the game</Link>
        <h1 style={{ marginTop: 22 }}>How to play Dicemarch</h1>
        <p>
          You fight two rivals for an island, the computer or your friends. Play eight rounds for points, or a death match until one side
          is left. The daily island is eight rounds by Classic rules, so start with those.
        </p>
        <img
          className="shot"
          src="/dicemarch-board.png"
          width={1200}
          height={900}
          alt="A Dicemarch island at night. Blue, red and gold troops face each other across dotted borders."
        />

        <h2>Classic rules</h2>
        <div dangerouslySetInnerHTML={{ __html: listHtml(rulesFor(CLASSIC)) }} />

        <h2>One roll, step by step</h2>
        <p>
          You attack a hill. You roll 6, 4 and 2. Its defender rolls three dice instead of two and gets 5, 4 and 3,
          but only the best two count.
        </p>
        <p>
          Your 6 meets their 5, so they lose a troop. Your 4 meets their 4, and ties go to the defender, so you lose
          one. Now you choose whether to roll again or stop.
        </p>

        <h2>Omen rules</h2>
        <p>Everything works as in Classic, except for this.</p>
        <div dangerouslySetInnerHTML={{ __html: listHtml(OMEN_RULES) }} />
        <h2>The Omen cards</h2>
        <div dangerouslySetInnerHTML={{ __html: listHtml(cardRules(OMEN)) }} />

        <h2>Ways to play</h2>
        <p>Tap the line under the game’s name to choose one. Today’s island keeps your place while you’re away.</p>
        <div dangerouslySetInnerHTML={{ __html: listHtml(WAYS) }} />

        <h2>Playing with friends</h2>
        <p>
          <Link to={DICEMARCH_MATCH_PATH}>Set up a match</Link> and send the link to one or two people. Each of you plays on
          your own screen, by the same rules as above.
        </p>
        <div dangerouslySetInnerHTML={{ __html: listHtml(ONLINE_RULES) }} />

        <h2>Days, streaks and scores</h2>
        <p>
          Everyone gets the same island each day. Your first try goes on your score table, next to three house
          players who took your seat on the same island. They are the computer, and each one you match or beat is
          worth a star.
        </p>
        <p>
          Finish a daily island on days in a row to build a streak. If you miss a day, a rest day covers it by
          itself. You start with one, and every seven days in a row earns another, up to three.
        </p>

        <h2>Three things worth knowing early</h2>
        <p>
          <strong>The crown pays twice.</strong> It brings two more troops each turn, and it’s worth ten points at
          the end.
        </p>
        <p>
          <strong>Stopping is a move.</strong> When an attack goes badly, keep the troops you have left and use them
          to hold your ground.
        </p>
        <p>
          <strong>Troops behind the lines do nothing.</strong> Use your one move each turn to bring
          them to a land with a bright edge.
        </p>
        <Link className="play-now" to={DICEMARCH_PATH}>
          Play today’s island
        </Link>
      </article>
    </main>
  )
}
