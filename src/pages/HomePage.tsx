import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { CookieChoiceButton } from '../components/CookieChoice'
import { SITE_NAME } from '../config/games'
import { getShelf, type ShelfGame } from '../config/shelf'
import { LATEST_CHANGELOG_LABEL } from '../data/changelog'
import './HomePage.css'

const SECRET_CLICKS = 5
const GAMES_PER_SHELF = 2

function Box({ game, first }: { game: ShelfGame; first: boolean }) {
  return (
    <Link
      to={game.path}
      className="shelf-box"
      data-game={game.slug}
      style={{ '--plate': game.plate } as CSSProperties}
    >
      <h2>{game.name}</h2>
      {game.isNew && <span className="shelf-new">New</span>}
      {game.hasPicture && (
        <img
          src={`/home/${game.slug}-760.webp`}
          srcSet={`/home/${game.slug}-400.webp 400w, /home/${game.slug}-760.webp 760w`}
          sizes="(max-width: 760px) 46vw, 370px"
          width={760}
          height={795}
          alt={game.alt}
          loading={first ? 'eager' : 'lazy'}
        />
      )}
    </Link>
  )
}

function Card({ game }: { game: ShelfGame }) {
  return (
    <div className="shelf-card">
      <p className="shelf-card-name" aria-hidden="true">{game.name}</p>
      <p>{game.line}</p>
      <div className="shelf-actions">
        {game.actions.map((action, i) => (
          <Link
            key={action.label}
            to={`${game.path}${action.to}`}
            className={i === 0 ? 'shelf-btn' : 'shelf-btn shelf-btn-quiet'}
            aria-label={`${action.label}: ${game.name}`}
          >
            {action.label}
          </Link>
        ))}
      </div>
    </div>
  )
}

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

  const games = getShelf()
  const shelves: ShelfGame[][] = []
  for (let i = 0; i < games.length; i += GAMES_PER_SHELF) shelves.push(games.slice(i, i + GAMES_PER_SHELF))

  return (
    <div className="shelf-home">
      <main>
        {shelves.map((shelf, row) => (
          <section key={shelf[0].slug} className={`shelf shelf-of-${shelf.length}`} aria-label={row === 0 ? 'Games' : 'More games'}>
            <div className="shelf-row">
              {row === 0 && (
                <header className="shelf-intro">
                  <h1>
                    <span
                      {...(__UNLISTED_GAMES__ && {
                        style: { cursor: 'pointer', userSelect: 'none' },
                        onClick: handleTitleClick,
                        role: 'button',
                        tabIndex: 0,
                        onKeyDown: (e: KeyboardEvent) => e.key === 'Enter' && handleTitleClick(),
                      })}
                    >
                      {SITE_NAME}
                    </span>
                  </h1>
                  <p>Bored? Pick a box and play a while.</p>
                  <img
                    src="/home/bored-knight-leaning.svg"
                    alt="A bored knight resting its head on one hand"
                    width={360}
                    height={338}
                  />
                </header>
              )}
              {shelf.map((game) => (
                <Box key={game.slug} game={game} first={row === 0} />
              ))}
            </div>
            <div className="shelf-plank" />
            <div className="shelf-row shelf-cards">
              {row === 0 && (
                <p className="shelf-promise">Free board games in your browser. No ads, no download, no sign-up.</p>
              )}
              {shelf.map((game) => (
                <Card key={game.slug} game={game} />
              ))}
            </div>
          </section>
        ))}
        {__UNLISTED_GAMES__ && secretRevealed && (
          <p className="shelf-secret">
            <Link to="/games/oregon-capitalist" className="shelf-btn">
              Oregon Capitalist
            </Link>
          </p>
        )}
        <section className="shelf-about">
          <div>
            <h2>Free board games in your browser</h2>
            <p>
              {SITE_NAME} is a small, growing set of strategy board games you can start in seconds. There are no ads,
              nothing to download and no account to make.
            </p>
          </div>
          {games.map((game) => (
            <div key={game.slug}>
              <h3>{game.name}</h3>
              <p>{game.about}</p>
              {game.rules && <Link to={game.rules}>How to play {game.name}</Link>}
            </div>
          ))}
        </section>
      </main>
      <footer>
        <nav aria-label="More pages">
          <Link to="/games">All games</Link>
          <Link to="/faq">FAQ</Link>
          <Link to="/about">About</Link>
          <Link to="/changelog">What’s new: {LATEST_CHANGELOG_LABEL}</Link>
          <Link to="/privacy">Privacy</Link>
          <CookieChoiceButton />
        </nav>
      </footer>
    </div>
  )
}
