import { useEffect, useRef, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { answerCookies, askCookiesAgain, getChoice, getServerChoice, onChoice, type Answer } from '../utils/analytics'
import './CookieChoice.css'

export const useCookieChoice = () => useSyncExternalStore(onChoice, getChoice, getServerChoice)

/** The question at the bottom of the screen. It never blocks the page, and both answers look the same. */
export function CookieChoice() {
  const { on, open, reopened } = useCookieChoice()
  const box = useRef<HTMLElement>(null)
  const cameFrom = useRef<HTMLElement | null>(null)

  // Leaves room to scroll whatever is under the question clear of it
  useEffect(() => {
    if (!open) return
    const makeRoom = () => {
      document.body.style.paddingBottom = `${box.current?.offsetHeight ?? 0}px`
    }
    makeRoom()
    window.addEventListener('resize', makeRoom)
    return () => {
      window.removeEventListener('resize', makeRoom)
      document.body.style.paddingBottom = ''
    }
  }, [open])

  // Someone who opened it themselves is taken to it, and back again afterwards
  useEffect(() => {
    if (!reopened) return
    cameFrom.current = document.activeElement as HTMLElement | null
    box.current?.focus()
  }, [reopened])

  if (!open) return null

  const pick = (next: Answer) => {
    answerCookies(next)
    cameFrom.current?.focus()
    cameFrom.current = null
  }

  return (
    <section className="cookie-choice" aria-labelledby="cookie-choice-title" ref={box} tabIndex={-1}>
      <div>
        <h2 id="cookie-choice-title">Can we count your visit?</h2>
        <p>
          Google Analytics cookies show us which games people play.{' '}
          {reopened ? 'Every game works either way.' : 'They stay off unless you say yes, and every game works either way.'}{' '}
          <Link to="/privacy">Privacy</Link>
        </p>
        {reopened && <p className="cookie-choice-now">Right now they’re {on ? 'on' : 'off'}.</p>}
      </div>
      <div className="cookie-choice-buttons">
        <button type="button" onClick={() => pick('no')}>
          {on ? 'No, turn them off' : 'No, keep them off'}
        </button>
        <button type="button" onClick={() => pick('yes')}>
          Yes, count me
        </button>
      </div>
    </section>
  )
}

/** A link-like button that brings the question back */
export function CookieChoiceButton({ children = 'Cookie choice' }: { children?: string }) {
  return (
    <button type="button" className="cookie-choice-open" onClick={askCookiesAgain}>
      {children}
    </button>
  )
}
