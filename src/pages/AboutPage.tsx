import { Link } from 'react-router-dom'
import { INDEPENDENCE_NOTICE } from '../config/games'

export function AboutPage() {
  const sectionStyle = { marginBottom: 28 }
  const h2Style = { margin: '0 0 12px', fontSize: 20, fontWeight: 'bold', color: 'var(--ink)' }
  const pStyle = { margin: 0, lineHeight: 1.6, color: 'var(--ink)', opacity: 0.9 }

  return (
    <div
      className="parchment-page"
      style={{
        minHeight: '100vh',
        background: 'var(--parchment-bg)',
        color: 'var(--ink)',
        padding: 24,
        paddingTop: 80,
      }}
    >
      <div className="paper-section" style={{ margin: '0 auto', maxWidth: 720 }}>
        <Link
          to="/games/omenstead"
          style={{
            display: 'inline-block',
            marginBottom: 24,
            color: 'var(--cta)',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: 14,
          }}
        >
          ← Back to game
        </Link>

        <h1 style={{ margin: '0 0 8px', fontSize: 28, fontWeight: 'bold', color: 'var(--ink)' }}>
          About Omenstead
        </h1>
        <p style={{ margin: '0 0 24px', color: 'var(--ink)', opacity: 0.85, fontSize: 15 }}>
          A free Catan-style board game you can play in your browser, set on the trail west.
        </p>

        <section style={sectionStyle}>
          <h2 style={h2Style}>What you get</h2>
          <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8, color: 'var(--ink)', fontSize: 16 }}>
            <li>Solo games against one, two or three computer opponents who trade with you</li>
            <li>Online games for two to four players, joined by a link</li>
            <li>A new board every game, with 19 hexes and harbors around the coast</li>
            <li>Omen cards, an optional deck of 31 different cards</li>
            <li>No ads, no sign-up and nothing to download</li>
          </ul>
        </section>

        <section style={sectionStyle}>
          <h2 style={h2Style}>How is this different from Catan?</h2>
          <p style={pStyle}>
            If you know Catan, you can start playing right away. You collect the same kinds of resources and race to 10 victory points. These rules are different:
          </p>
          <ul style={{ margin: '8px 0 0', paddingLeft: 20, lineHeight: 1.7, color: 'var(--ink)', opacity: 0.9 }}>
            <li><strong>Omen cards instead of development cards.</strong> There are no knights and no Largest Army. The optional Omens deck has cards that help you and cards that hurt you.</li>
            <li><strong>Omen Hand.</strong> With Omens on, the first player to buy 5 cards takes an award worth 2 victory points.</li>
            <li><strong>Longest Road starts at 6.</strong> You need 6 connected roads to claim it, not 5.</li>
            <li><strong>Nobody discards on a 7.</strong> The robber still moves and steals one resource.</li>
          </ul>
          <p style={{ ...pStyle, marginTop: 8 }}>
            <Link to="/how-to-play" style={{ color: 'var(--cta)' }}>Read the full rules</Link>
          </p>
        </section>

        <section style={sectionStyle}>
          <h2 style={h2Style}>Who makes it?</h2>
          <p style={pStyle}>
            Boredknightly is an independent site for free board games. It used to be called Hexhobbyist, and Omenstead used to be called Settlers of Oregon. Updates are listed in the <Link to="/changelog" style={{ color: 'var(--cta)' }}>changelog</Link>.
          </p>
        </section>

        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--ink)', opacity: 0.8 }}>
          {INDEPENDENCE_NOTICE}
        </p>

        <p style={{ marginTop: 32, color: 'var(--ink)', opacity: 0.8, fontSize: 14 }}>
          <Link to="/games/omenstead" style={{ color: 'var(--cta)', textDecoration: 'none' }}>← Back to game</Link>
        </p>
      </div>
    </div>
  )
}
