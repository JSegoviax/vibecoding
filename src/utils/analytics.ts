/**
 * Google Analytics, and the visitor's say over it.
 *
 * Nothing from Google loads until a visitor says yes. The answer, either way, is kept in their
 * browser for six months and then asked again. The words for all of this are in
 * components/CookieChoice.tsx and pages/PrivacyPage.tsx, so change those along with this file.
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
    dataLayer?: unknown[]
  }
}

export const MEASUREMENT_ID = 'G-T0J4BJWZSK'
export const CHOICE_KEY = 'boredknightly:analytics'
export const CHOICE_DAYS = 182

const DAY_MS = 24 * 60 * 60 * 1000
/** Google's own off switch */
const OFF_SWITCH = `ga-disable-${MEASUREMENT_ID}`

export type Answer = 'yes' | 'no'
/** `answer` is null until the visitor picks. `open` is whether the question is on screen. */
export type Choice = { answer: Answer | null; open: boolean }

const UNKNOWN: Choice = { answer: null, open: false }
let choice = UNKNOWN
let scriptAdded = false
const listeners = new Set<() => void>()

const set = (next: Choice) => {
  choice = next
  listeners.forEach((listener) => listener())
}

export const getChoice = () => choice
/** While the build writes the pages, nobody has answered anything */
export const getServerChoice = () => UNKNOWN
export const onChoice = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function readAnswer(): Answer | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? 'null') as { answer?: unknown; at?: unknown } | null
    if (!saved || (saved.answer !== 'yes' && saved.answer !== 'no') || typeof saved.at !== 'number') return null
    return Date.now() - saved.at < CHOICE_DAYS * DAY_MS ? saved.answer : null
  } catch {
    return null
  }
}

/** Google sets its cookies on the widest domain it can, so try each one from this host up */
function deleteAnalyticsCookies() {
  const parts = window.location.hostname.split('.')
  const domains = ['', ...parts.map((_, i) => `; domain=${parts.slice(i).join('.')}`)]
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0]
    if (!/^_ga(_|$)/.test(name)) continue
    for (const domain of domains) document.cookie = `${name}=; max-age=0; path=/${domain}`
  }
}

function turnOn() {
  const queue = (window.dataLayer = window.dataLayer ?? [])
  // Google's script only reads real `arguments` objects, not arrays
  const gtag = function () {
    queue.push(arguments)
  } as (...args: unknown[]) => void
  window.gtag = gtag
  ;(window as unknown as Record<string, unknown>)[OFF_SWITCH] = false
  if (scriptAdded) {
    gtag('consent', 'update', { analytics_storage: 'granted' })
    return
  }
  scriptAdded = true
  // Counting visits is all they said yes to
  gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  gtag('js', new Date())
  gtag('config', MEASUREMENT_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_expires: CHOICE_DAYS * 24 * 60 * 60,
  })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`
  document.head.appendChild(script)
}

function turnOff() {
  ;(window as unknown as Record<string, unknown>)[OFF_SWITCH] = true
  window.gtag?.('consent', 'update', { analytics_storage: 'denied' })
  delete window.gtag
  deleteAnalyticsCookies()
}

/** Run once when a page loads */
export function startAnalytics() {
  const answer = readAnswer()
  if (answer === 'yes') turnOn()
  // Also clears cookies from before the site asked, and from a yes that has run out
  else turnOff()
  set({ answer, open: answer === null })
}

export function answerCookies(answer: Answer) {
  try {
    localStorage.setItem(CHOICE_KEY, JSON.stringify({ answer, at: Date.now() }))
  } catch {
    // The browser isn't saving, so the answer lasts until the page closes
  }
  if (answer === 'yes') turnOn()
  else turnOff()
  set({ answer, open: false })
}

export function askCookiesAgain() {
  set({ ...choice, open: true })
}

/** Counts something that happened in a game. Does nothing unless the visitor said yes. */
export const trackEvent = (action: string, category: string, label?: string, value?: number) => {
  window.gtag?.('event', action, { event_category: category, event_label: label, value })
}
