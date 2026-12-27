import { useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { getVisibleGames, SITE_NAME } from '../config/games'
import { LATEST_CHANGELOG_LABEL } from '../data/changelog'

const SECRET_CLICKS = 5

export function HomePage() {
  const [secretRevealed, setSecretRevealed] = useState(false)
  const [clickCount, setClickCount] = useState(0)

  const handleTitleClick = () => {
    const next = clickCount + 1
    setClickCount(next)
    if (next >= SECRET_CLICKS) {
      setSecretRevealed(true)
    }
  }

  const visibleGames = getVisibleGames()

  return (
    <div
      className="home-page parchment-page"
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 32,
        padding: 24,
        background: 'var(--parchment-bg)',
        color: 'var(--ink)',
      }}
    >
      <main
        aria-label="Boredknightly – Free board games"
        className="paper-section"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          maxWidth: 640,
        }}
      >
        <img
          src="/bored-knight.svg"
          alt="A bored knight resting its head on one hand"
          width={176}
          height={165}
          style={{ marginBottom: 12 }}
        />
        <h1 style={{ margin: 0, fontSize: 'clamp(18px, 5.6vw, 36px)', color: 'var(--ink)' }}>
          <span
            {...(__UNLISTED_GAMES__ && {
              style: { cursor: 'pointer', userSelect: 'none' },
              onClick: handleTitleClick,
              role: 'button',
              tabIndex: 0,
              onKeyDown: (e: KeyboardEvent) => e.key === 'Enter' && handleTitleClick(),
            })}
          >
            {SITE_NAME.slice(0, 5)}
            <span style={{ color: '#A65F3D' }}>{SITE_NAME.slice(5)}</span>
          </span>
        </h1>
        <p style={{ margin: '8px 0 24px', color: 'var(--ink)', opacity: 0.9, fontSize: 18 }}>
          Bored? Come play a while. Free board games in your browser.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%', maxWidth: 360 }}>
          {visibleGames.map((game) => (
            <Link
              key={game.slug}
              to={game.path}
              className="home-cta"
              style={{
                display: 'block',
                padding: '16px 24px',
                color: '#fff',
                fontWeight: 600,
                borderRadius: 12,
                textDecoration: 'none',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              }}
            >
              {game.name}
              {game.isNew && (
                <span style={{ marginLeft: 8, fontSize: 12, opacity: 0.9 }}>New</span>
              )}
            </Link>
          ))}
          {__UNLISTED_GAMES__ && secretRevealed && (
            <Link
              to="/games/oregon-capitalist"
              className="home-cta"
              style={{
                display: 'block',
                padding: '16px 24px',
                fontWeight: 600,
                borderRadius: 12,
                textDecoration: 'none',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              }}
            >
              Oregon Capitalist
            </Link>
          )}
        </div>
        <p style={{ margin: '24px 0 0', maxWidth: 440, fontSize: 15, lineHeight: 1.6, color: 'var(--ink)', opacity: 0.9 }}>
          Omenstead is a free Catan-style board game set on the trail west. Play against one to
          three computer opponents, or send friends a link and play together. There are no ads, nothing to
          download and no account to make.
        </p>
        <p style={{ marginTop: 20, fontSize: 14, color: 'var(--ink)', opacity: 0.8 }}>
          <Link to="/games" style={{ color: 'var(--cta)', textDecoration: 'none' }}>
            View all games →
          </Link>
          {' · '}
          <Link to="/how-to-play" style={{ color: 'var(--cta)', textDecoration: 'none' }}>
            How to play
          </Link>
          {' · '}
          <Link to="/faq" style={{ color: 'var(--cta)', textDecoration: 'none' }}>
            FAQ
          </Link>
          {' · '}
          <Link to="/about" style={{ color: 'var(--cta)', textDecoration: 'none' }}>
            About
          </Link>
          {' · '}
          <Link to="/changelog" style={{ color: 'var(--cta)', textDecoration: 'none' }}>
            Latest update: {LATEST_CHANGELOG_LABEL}
          </Link>
        </p>
      </main>
    </div>
  )
}
