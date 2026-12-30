/**
 * Titles, descriptions and structured data for every page that search engines
 * and AI assistants should read. scripts/prerender.mjs writes one HTML file for
 * each entry in PAGES at build time, and sitemap.xml from the same list.
 *
 * To add a page: add its <Route> in App.tsx, then add an entry here.
 * Pages that are not listed (multiplayer rooms, the lobby) are served with noindex.
 */
import { getShelf, homeDescription } from './shelf'
import { LATEST_CHANGELOG_DATE } from '../data/changelog'
import { DICEMARCH_MATCH_PATH, DICEMARCH_PATH, FORMER_GAME_NAME, FORMER_SITE_NAME, OMENSTEAD_PATH, SITE_NAME, TYCOON_PATH } from './games'
import { PRIVACY_DATE } from './privacy'

export const SITE_URL = 'https://boredknightly.com'

/** The picture shown when someone shares a link. Pages about one game name their own below. */
const SITE_IMAGE = {
  url: `${SITE_URL}/boredknightly-share.png`,
  alt: 'A bored knight on a shelf beside two game boxes, Omenstead and Dicemarch',
}
const OMENSTEAD_IMAGE = {
  url: `${SITE_URL}/og-image.png`,
  alt: 'A bored knight beside Omenstead, a hex board with forests, fields, mountains and number tokens',
}

export interface PageSeo {
  path: string
  title: string
  description: string
  /** Date the words on the page last changed (YYYY-MM-DD). Update it when they do. */
  lastmod: string
  /** The picture shown when someone shares the page, 1200 by 630. Without one, the site's own is used. */
  image?: { url: string; alt: string }
  /**
   * The page's source file, for pages with a stylesheet of their own. The build then links that
   * stylesheet and preloads the scripts, so the page never shows unstyled while it loads.
   */
  source?: string
  jsonLd?: object[]
}

const OMENSTEAD_DESCRIPTION =
  'Play a free Catan-style hex board game in your browser, solo against 1 to 3 computer opponents or online with friends. No ads, no download, no sign-up.'

const DICEMARCH_DESCRIPTION =
  'A free, Risk-style dice strategy game. Conquer a new island every day against two computer rivals, or play online with friends. No ads, no sign-up.'

const DICEMARCH_IMAGE = {
  url: `${SITE_URL}/dicemarch-share.png`,
  alt: 'Dicemarch: blue, red and gold armies on a glowing island at night, with three dice rolled against two',
}

const TYCOON_DESCRIPTION =
  'A free property trading game around California. Buy, build and trade against two computer rivals, with a new match every day. No ads, no sign-up.'

const TYCOON_IMAGE = {
  url: `${SITE_URL}/california-tycoon-share.png`,
  alt: 'California Tycoon: a square board at night around glowing districts, with North OC in a boom and the Bay Area in a crash',
}

export const PAGES: PageSeo[] = [
  {
    path: '/',
    title: 'Boredknightly: Free Board Games to Play Online',
    description: homeDescription(),
    lastmod: '2026-12-27',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE_NAME,
        alternateName: FORMER_SITE_NAME,
        url: `${SITE_URL}/`,
        description: 'Free board games to play in the browser.',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `Games on ${SITE_NAME}`,
        itemListElement: getShelf().map((game, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: game.name,
          url: `${SITE_URL}${game.path}`,
        })),
      },
    ],
  },
  {
    path: '/games',
    title: 'All Games: Free Browser Board Games | Boredknightly',
    description:
      'Every game on Boredknightly. All of them are free and run in your browser on desktop or mobile, with nothing to install.',
    lastmod: '2026-12-26',
  },
  {
    path: OMENSTEAD_PATH,
    image: OMENSTEAD_IMAGE,
    title: 'Omenstead: Free Catan-Style Game vs AI or Friends',
    description: OMENSTEAD_DESCRIPTION,
    lastmod: '2026-12-26',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': ['VideoGame', 'WebApplication'],
        name: 'Omenstead',
        alternateName: FORMER_GAME_NAME,
        url: `${SITE_URL}${OMENSTEAD_PATH}`,
        image: OMENSTEAD_IMAGE.url,
        description: OMENSTEAD_DESCRIPTION,
        genre: ['Strategy', 'Board game'],
        gamePlatform: 'Web browser',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        playMode: ['SinglePlayer', 'MultiPlayer'],
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 4 },
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    ],
  },
  {
    path: DICEMARCH_PATH,
    title: 'Dicemarch: Free Daily Risk-Style Dice Strategy Game',
    description: DICEMARCH_DESCRIPTION,
    lastmod: '2026-12-29',
    image: DICEMARCH_IMAGE,
    source: 'src/pages/DicemarchPage.tsx',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': ['VideoGame', 'WebApplication'],
        name: 'Dicemarch',
        url: `${SITE_URL}${DICEMARCH_PATH}`,
        image: DICEMARCH_IMAGE.url,
        description: DICEMARCH_DESCRIPTION,
        genre: ['Strategy', 'Board game', 'Dice game'],
        gamePlatform: 'Web browser',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        playMode: ['SinglePlayer', 'MultiPlayer'],
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3 },
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    ],
  },
  {
    path: `${DICEMARCH_PATH}/how-to-play`,
    title: 'How to Play Dicemarch: Turns, Dice, Cards and Scoring',
    description:
      'The rules of Dicemarch: placing troops, rolling three dice against two, trading in cards, Classic and Omen rules, death matches, points and streaks.',
    lastmod: '2026-12-29',
    image: DICEMARCH_IMAGE,
    source: 'src/pages/DicemarchHowToPlayPage.tsx',
  },
  {
    path: TYCOON_PATH,
    title: 'California Tycoon: Free Property Trading Game',
    description: TYCOON_DESCRIPTION,
    lastmod: '2026-12-29',
    image: TYCOON_IMAGE,
    source: 'src/pages/TycoonPage.tsx',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': ['VideoGame', 'WebApplication'],
        name: 'California Tycoon',
        url: `${SITE_URL}${TYCOON_PATH}`,
        image: TYCOON_IMAGE.url,
        description: TYCOON_DESCRIPTION,
        genre: ['Strategy', 'Board game', 'Economic simulation'],
        gamePlatform: 'Web browser',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        playMode: ['SinglePlayer'],
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 1 },
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    ],
  },
  {
    path: `${TYCOON_PATH}/how-to-play`,
    title: 'How to Play California Tycoon: Boomtown and Classic',
    description:
      'The rules of California Tycoon: buying, rent, bids, trades, building, booms and crashes, and how to win in Boomtown and in Classic.',
    lastmod: '2026-12-29',
    image: TYCOON_IMAGE,
    source: 'src/pages/TycoonHowToPlayPage.tsx',
  },
  {
    path: '/how-to-play',
    image: OMENSTEAD_IMAGE,
    title: 'How to Play Omenstead: Rules, Costs and Omen Cards',
    description:
      'The full rules for Omenstead: setup, turns, building costs, trading, harbors, the robber, victory points, and what every Omen card does.',
    lastmod: '2026-12-29',
  },
  {
    path: '/faq',
    image: OMENSTEAD_IMAGE,
    title: 'Omenstead FAQ: Players, AI, Multiplayer and Rules',
    description:
      'Answers about Omenstead: how many people can play, how to play against the computer or with friends, whether you need an account, and what it runs on.',
    lastmod: '2026-12-26',
  },
  {
    path: '/about',
    image: OMENSTEAD_IMAGE,
    title: 'About Omenstead: How It Differs From Catan',
    description:
      'What Omenstead is, how its rules differ from Catan, and what you get for free: solo play against AI, online games with friends, and Omen cards.',
    lastmod: '2026-12-26',
  },
  {
    path: '/changelog',
    title: 'Changelog: What Is New on Boredknightly',
    description: 'Updates to the games on Boredknightly by date: new games, features, rule changes, art and fixes.',
    lastmod: LATEST_CHANGELOG_DATE,
  },
  {
    path: '/privacy',
    title: 'Privacy | Boredknightly',
    description:
      'What Boredknightly collects, who can see the name you type in an online game, how long games are kept, and how to change your cookie choice.',
    lastmod: PRIVACY_DATE.iso,
  },
]

export const NOT_FOUND: Omit<PageSeo, 'lastmod'> = {
  path: '/404',
  title: 'Page not found | Boredknightly',
  description: 'There is no page at this address.',
}

/** Game rooms, the lobby and anything else that is not in PAGES. */
export const APP_SHELL: Omit<PageSeo, 'lastmod'> = {
  image: OMENSTEAD_IMAGE,
  path: '',
  title: SITE_NAME,
  description: 'Free board games in your browser.',
}

/** Dicemarch matches between friends. Not for search engines, but a link sent in a chat shows the game. */
export const MATCH_SHELL: Omit<PageSeo, 'lastmod'> = {
  path: DICEMARCH_MATCH_PATH,
  title: 'Play Dicemarch with me',
  description: 'A Risk-style battle for an island, for 2 or 3 people. Free, in your browser, with nothing to install and no account.',
  image: DICEMARCH_IMAGE,
  source: 'src/pages/DicemarchMatchPage.tsx',
}

export function normalizePath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
}

export function getPageSeo(pathname: string): PageSeo | undefined {
  const path = normalizePath(pathname)
  return PAGES.find((p) => p.path === path)
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The <head> tags for one page, as HTML. Used at build time only. */
export function headHtml(page: Omit<PageSeo, 'lastmod'>, indexable: boolean): string {
  const title = escapeHtml(page.title)
  const description = escapeHtml(page.description)
  const image = page.image ?? SITE_IMAGE
  const tags = [`<title>${title}</title>`, `<meta name="description" content="${description}" />`]
  if (indexable) {
    const url = `${SITE_URL}${page.path}`
    tags.push('<meta name="robots" content="index, follow, max-image-preview:large" />')
    tags.push(`<link rel="canonical" href="${url}" />`)
    tags.push(`<meta property="og:url" content="${url}" />`)
  } else {
    tags.push('<meta name="robots" content="noindex, follow" />')
  }
  tags.push(
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    '<meta property="og:locale" content="en_US" />',
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:image" content="${image.url}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${escapeHtml(image.alt)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />'
  )
  for (const data of page.jsonLd ?? []) {
    tags.push(`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`)
  }
  return tags.join('\n    ')
}

export function sitemapXml(): string {
  const urls = PAGES.map(
    (p) => `  <url>\n    <loc>${SITE_URL}${p.path}</loc>\n    <lastmod>${p.lastmod}</lastmod>\n  </url>`
  )
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}
