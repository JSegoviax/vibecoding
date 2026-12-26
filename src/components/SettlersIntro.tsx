import { Link } from 'react-router-dom'
import { INDEPENDENCE_NOTICE } from '../config/games'

const h2Style = { margin: '0 0 8px', fontSize: 18 }
const pStyle = { margin: '0 0 20px', fontSize: 15, lineHeight: 1.6 }
const linkStyle = { textDecoration: 'underline' }

/** Short description of the game, shown under the Play buttons before a game starts */
export function SettlersIntro() {
  return (
    <section aria-label="About the game" className="paper-section" style={{ maxWidth: 640, margin: 0 }}>
      <h2 style={h2Style}>What is it?</h2>
      <p style={pStyle}>
        Settlers of Oregon is a free Catan-style board game for one to four players. Collect wood, brick, sheep,
        wheat and ore from the hexes around your settlements, then build roads, settlements and cities. The first
        player to 10 victory points wins.
      </p>
      <h2 style={h2Style}>Ways to play</h2>
      <p style={pStyle}>
        Play solo against one, two or three computer opponents, who also trade with you. Or play online with
        friends: create a game, send the link, and let the computer fill any empty seats.
      </p>
      <h2 style={h2Style}>Oregon&apos;s Omens</h2>
      <p style={{ ...pStyle, marginBottom: 0 }}>
        Turn on this optional deck for cards that help you, like Gold Rush, and cards that hurt, like Dust Storm.{' '}
        <Link to="/how-to-play" style={linkStyle}>See every card and the full rules</Link>.
      </p>
      <p style={{ margin: '20px 0 0', fontSize: 12, lineHeight: 1.5, opacity: 0.75 }}>{INDEPENDENCE_NOTICE}</p>
    </section>
  )
}
