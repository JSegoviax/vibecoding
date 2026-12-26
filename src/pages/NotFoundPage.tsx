import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { NOT_FOUND } from '../config/seo'

export function NotFoundPage() {
  useEffect(() => {
    document.title = NOT_FOUND.title
  }, [])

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
      <main className="paper-section" style={{ margin: '0 auto', maxWidth: 640 }}>
        <h1 style={{ margin: '0 0 8px', fontSize: 28, fontWeight: 'bold' }}>Page not found</h1>
        <p style={{ margin: '0 0 24px', lineHeight: 1.6 }}>There is no page at this address.</p>
        <p style={{ margin: 0 }}>
          <Link to="/" style={{ color: 'var(--cta)' }}>Home</Link>
          {' · '}
          <Link to="/games" style={{ color: 'var(--cta)' }}>All games</Link>
        </p>
      </main>
    </div>
  )
}
