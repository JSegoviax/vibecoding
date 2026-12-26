import { Link } from 'react-router-dom'

const FAQ: { q: string; a: string }[] = [
  { q: 'What is Settlers of Oregon?', a: 'A free Catan-style strategy board game you play in your browser. Collect resources, trade, and build roads, settlements, and cities. The first player to 10 victory points wins.' },
  { q: 'Is it free?', a: 'Yes. The whole game is free and has no ads.' },
  { q: 'Do I need an account?', a: 'No. You can play solo or online without signing up. Online games ask for a name, and you can leave it blank.' },
  { q: 'How many people can play?', a: 'One to four. A solo game has you and one, two, or three computer opponents. An online game has two, three, or four seats, and the computer fills any seat left empty.' },
  { q: 'How do I play against the computer?', a: 'Choose "Play vs AI", then the number of opponents and your color. You can turn on Oregon\'s Omens on the same screen. You and the computer players take turns rolling, building, and trading.' },
  { q: 'How do I play with friends?', a: 'Choose "Multiplayer", create a game, and send your friends the link. Any player can start the game once everyone who is coming has joined.' },
  { q: "What is Oregon's Omens?", a: "An optional deck of 31 different cards. Spend 1 wheat, 1 sheep, and 1 ore to draw one. Some help you and some hurt you, and buying at least 5 can earn you 2 victory points." },
  { q: 'What do I need to play?', a: 'A modern browser with JavaScript (Chrome, Firefox, Safari, or Edge), on a computer, tablet, or phone. There is nothing to download.' },
  { q: 'Does it save my game?', a: 'Yes, for solo games. If you close the page and come back in the same browser, you can pick up where you left off.' },
]

export function FAQPage() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  }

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
      <div className="paper-section" style={{ margin: '0 auto' }}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
        <Link
          to="/games/settlers-of-oregon"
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
        <h1 style={{ margin: '0 0 8px', fontSize: 28, fontWeight: 'bold' }}>Settlers of Oregon FAQ</h1>
        <p style={{ margin: '0 0 32px', color: 'var(--ink)', opacity: 0.85, fontSize: 15 }}>
          Players, computer opponents, online games and accounts
        </p>
        <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 24 }}>
          {FAQ.map((item, i) => (
            <div key={i}>
              <dt style={{ margin: 0, fontWeight: 'bold', fontSize: 16, color: 'var(--ink)' }}>
                {item.q}
              </dt>
              <dd style={{ margin: '8px 0 0', paddingLeft: 0, lineHeight: 1.6, color: 'var(--ink)', opacity: 0.9 }}>
                {item.a}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
