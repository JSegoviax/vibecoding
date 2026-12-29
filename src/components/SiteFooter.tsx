import { Link, useLocation } from 'react-router-dom'
import { CookieChoiceButton } from './CookieChoice'

/** Under every page but the homepage, whose own footer has the same links */
export function SiteFooter() {
  const { pathname } = useLocation()
  if (pathname === '/') return null
  return (
    <footer className="site-footer">
      <Link to="/">Home</Link>
      <Link to="/privacy">Privacy</Link>
      <CookieChoiceButton />
    </footer>
  )
}
