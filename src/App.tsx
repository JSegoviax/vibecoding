import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useParams, useLocation } from 'react-router-dom'
import { HomePage } from './pages/HomePage'
import { GamesIndexPage } from './pages/GamesIndexPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { CookieChoice } from './components/CookieChoice'
import { RouteHead } from './components/RouteHead'
import { SiteFooter } from './components/SiteFooter'
import { DICEMARCH_MATCH_PATH, DICEMARCH_PATH, FORMER_GAME_PATH, OMENSTEAD_PATH, TYCOON_PATH } from './config/games'

const SettlersGamePage = lazy(() =>
  import('./pages/SettlersGamePage').then((m) => ({ default: m.SettlersGamePage }))
)
const LobbyBrowserPage = lazy(() =>
  import('./pages/LobbyBrowserPage').then((m) => ({ default: m.LobbyBrowserPage }))
)
const DicemarchPage = lazy(() =>
  import('./pages/DicemarchPage').then((m) => ({ default: m.DicemarchPage }))
)
const DicemarchMatchPage = lazy(() =>
  import('./pages/DicemarchMatchPage').then((m) => ({ default: m.DicemarchMatchPage }))
)
const DicemarchHowToPlayPage = lazy(() =>
  import('./pages/DicemarchHowToPlayPage').then((m) => ({ default: m.DicemarchHowToPlayPage }))
)
const TycoonPage = lazy(() =>
  import('./pages/TycoonPage').then((m) => ({ default: m.TycoonPage }))
)
const TycoonHowToPlayPage = lazy(() =>
  import('./pages/TycoonHowToPlayPage').then((m) => ({ default: m.TycoonHowToPlayPage }))
)
const OregonCapitalistPage = __UNLISTED_GAMES__
  ? lazy(() =>
      import('./pages/OregonCapitalistPage').then((m) => ({ default: m.OregonCapitalistPage }))
    )
  : null
const GameRoom = lazy(() =>
  import('./components/GameRoom').then((m) => ({ default: m.GameRoom }))
)
const FAQPage = lazy(() =>
  import('./pages/FAQPage').then((m) => ({ default: m.FAQPage }))
)
const HowToPlayPage = lazy(() =>
  import('./pages/HowToPlayPage').then((m) => ({ default: m.HowToPlayPage }))
)
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
)
const ChangelogPage = lazy(() =>
  import('./pages/ChangelogPage').then((m) => ({ default: m.ChangelogPage }))
)
const PrivacyPage = lazy(() =>
  import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage }))
)

const fallback = (
  <div
    style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(180deg, rgb(26, 31, 46) 0%, rgb(45, 55, 72) 100%)',
      color: 'var(--text)',
    }}
  >
    Loading…
  </div>
)

function RedirectLegacyGame() {
  const { gameId } = useParams<{ gameId: string }>()
  const { search } = useLocation()
  if (!gameId) return <Navigate to="/" replace />
  return <Navigate to={`${OMENSTEAD_PATH}/game/${gameId}${search}`} replace />
}

function RedirectFormerPath() {
  const { pathname, search } = useLocation()
  return <Navigate to={`${pathname.replace(FORMER_GAME_PATH, OMENSTEAD_PATH)}${search}`} replace />
}

function GameRoomWrapper() {
  const { gameId } = useParams<{ gameId: string }>()
  if (!gameId) return null
  return <GameRoom gameId={gameId} />
}

/** Disable body grain overlay on game pages to avoid Chrome scroll-triggered compositing bugs */
function BodyClassEffect() {
  const { pathname } = useLocation()
  useEffect(() => {
    const isUnlistedGame = __UNLISTED_GAMES__ && pathname.startsWith('/games/oregon-capitalist')
    const isGamePage =
      isUnlistedGame || [OMENSTEAD_PATH, DICEMARCH_PATH, TYCOON_PATH].some((path) => pathname.startsWith(path))
    document.body.classList.toggle('no-grain-overlay', isGamePage)
    return () => {
      document.body.classList.remove('no-grain-overlay')
    }
  }, [pathname])
  return null
}

/** All routes, without a router, so the build can render them to HTML (see entry-server.tsx) */
export function AppRoutes() {
  return (
    <>
      <BodyClassEffect />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/games" element={<GamesIndexPage />} />
        <Route
          path={OMENSTEAD_PATH}
          element={
            <Suspense fallback={fallback}>
              <SettlersGamePage />
            </Suspense>
          }
        />
        <Route
          path={`${OMENSTEAD_PATH}/lobby`}
          element={
            <Suspense fallback={fallback}>
              <LobbyBrowserPage />
            </Suspense>
          }
        />
        <Route
          path={`${OMENSTEAD_PATH}/game/:gameId`}
          element={
            <Suspense fallback={fallback}>
              <GameRoomWrapper />
            </Suspense>
          }
        />
        <Route
          path={DICEMARCH_PATH}
          element={
            <Suspense fallback={fallback}>
              <DicemarchPage />
            </Suspense>
          }
        />
        {[DICEMARCH_MATCH_PATH, `${DICEMARCH_MATCH_PATH}/:code`].map((path) => (
          <Route
            key={path}
            path={path}
            element={
              <Suspense fallback={fallback}>
                <DicemarchMatchPage />
              </Suspense>
            }
          />
        ))}
        <Route
          path={`${DICEMARCH_PATH}/how-to-play`}
          element={
            <Suspense fallback={fallback}>
              <DicemarchHowToPlayPage />
            </Suspense>
          }
        />
        <Route
          path={TYCOON_PATH}
          element={
            <Suspense fallback={fallback}>
              <TycoonPage />
            </Suspense>
          }
        />
        <Route
          path={`${TYCOON_PATH}/how-to-play`}
          element={
            <Suspense fallback={fallback}>
              <TycoonHowToPlayPage />
            </Suspense>
          }
        />
        {__UNLISTED_GAMES__ && OregonCapitalistPage && (
          <Route
            path="/games/oregon-capitalist"
            element={
              <Suspense fallback={fallback}>
                <OregonCapitalistPage />
              </Suspense>
            }
          />
        )}
        <Route
          path="/how-to-play"
          element={
            <Suspense fallback={fallback}>
              <HowToPlayPage />
            </Suspense>
          }
        />
        <Route
          path="/about"
          element={
            <Suspense fallback={fallback}>
              <AboutPage />
            </Suspense>
          }
        />
        <Route
          path="/faq"
          element={
            <Suspense fallback={fallback}>
              <FAQPage />
            </Suspense>
          }
        />
        <Route
          path="/changelog"
          element={
            <Suspense fallback={fallback}>
              <ChangelogPage />
            </Suspense>
          }
        />
        <Route
          path="/privacy"
          element={
            <Suspense fallback={fallback}>
              <PrivacyPage />
            </Suspense>
          }
        />
        {/* Links from before the rename. vercel.json also redirects them, so this covers local runs. */}
        <Route path={`${FORMER_GAME_PATH}/*`} element={<RedirectFormerPath />} />
        {/* Backward compat: /game/:id → /games/omenstead/game/:id */}
        <Route path="/game/:gameId" element={<RedirectLegacyGame />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <SiteFooter />
      <CookieChoice />
      {/* After Routes, so its title wins over the ones pages set for themselves on arrival */}
      <RouteHead />
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
