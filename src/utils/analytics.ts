/**
 * Google Analytics, and the visitor's say over it.
 *
 * In Europe (the EEA, the UK and Switzerland) nothing from Google loads until a visitor says yes,
 * and we ask again after six months. Everywhere else it loads by itself until they say no.
 * vercel.json tells the two apart by country: /cookie-rule gives one of the small files in
 * public/cookies. If that fails in any way, we ask.
 *
 * The words for all of this are in components/CookieChoice.tsx and pages/PrivacyPage.tsx, so
 * change those along with this file.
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

export const RULE_PATH = '/cookie-rule'
/** Longer than this without word of the country, and we ask */
const PATIENCE_MS = 4000

const DAY_MS = 24 * 60 * 60 * 1000
/** Google's own off switch */
const OFF_SWITCH = `ga-disable-${MEASUREMENT_ID}`

export type Answer = 'yes' | 'no'
export type Choice = {
  /** Whether Google Analytics is running */
  on: boolean
  /** Whether the question is on screen */
  open: boolean
  /** Whether the visitor brought the question up themselves */
  reopened: boolean
}

const UNKNOWN: Choice = { on: false, open: false, reopened: false }
let choice = UNKNOWN
let scriptAdded = false
/** What happened before we knew whether to count it. Null once we know. */
let early: Parameters<typeof trackEvent>[] | null = []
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

function readAnswer(): { answer: Answer; old: boolean } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? 'null') as { answer?: unknown; at?: unknown } | null
    if (!saved || (saved.answer !== 'yes' && saved.answer !== 'no') || typeof saved.at !== 'number') return null
    return { answer: saved.answer, old: Date.now() - saved.at >= CHOICE_DAYS * DAY_MS }
  } catch {
    return null
  }
}

/** Whether visitors from this one's country are asked first. The country itself never reaches the page. */
async function mustAsk(): Promise<boolean> {
  const stop = new AbortController()
  const clock = setTimeout(() => stop.abort(), PATIENCE_MS)
  try {
    const reply = await fetch(RULE_PATH, { cache: 'no-store', signal: stop.signal })
    return ((await reply.json()) as { ask?: unknown }).ask !== false
  } catch {
    return true
  } finally {
    clearTimeout(clock)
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
  // Counting visits is all we use it for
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
export async function startAnalytics() {
  const saved = readAnswer()
  if (saved && !saved.old) return settle(saved.answer === 'yes')
  const ask = await mustAsk()
  // They opened the question and answered it while we were finding out
  if (!early) return
  if (ask) {
    settle(false)
    set({ ...choice, open: true })
  } else {
    // A no doesn't run out where we wouldn't ask again
    settle(saved?.answer !== 'no')
  }
}

function settle(on: boolean) {
  const waiting = early ?? []
  early = null
  if (on) turnOn()
  // Also clears cookies from before the site asked, and from a yes that has run out
  else turnOff()
  if (on) waiting.forEach((event) => trackEvent(...event))
  set({ ...choice, on })
}

export function answerCookies(answer: Answer) {
  try {
    localStorage.setItem(CHOICE_KEY, JSON.stringify({ answer, at: Date.now() }))
  } catch {
    // The browser isn't saving, so the answer lasts until the page closes
  }
  settle(answer === 'yes')
  set({ ...choice, open: false, reopened: false })
}

export function askCookiesAgain() {
  set({ ...choice, open: true, reopened: true })
}

/** Counts something that happened in a game, unless Analytics is off. */
export const trackEvent = (action: string, category: string, label?: string, value?: number) => {
  if (early) early.push([action, category, label, value])
  else window.gtag?.('event', action, { event_category: category, event_label: label, value })
}
