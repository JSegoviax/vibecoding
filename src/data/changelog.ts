/**
 * Changelog / patch notes for SEO and transparency.
 * The sitemap date for /changelog comes from the newest entry here, so there is nothing else to update.
 *
 * SAFETY RULES (do not break):
 * - Keep wording player-facing only. No internal jargon, variable names, or tech stack (e.g. Vercel, Supabase).
 * - NEVER add security-sensitive details: no auth logic, host/lobby implementation, URL params (e.g. ?host=1),
 *   sessionStorage/localStorage keys, or anything that could help someone exploit the game or backend.
 * - Prefer "Fixed a bug where …" over "Fixed ?host=1 and sessionStorage so …".
 */

export interface ChangelogEntry {
  /** ISO date (YYYY-MM-DD) for sitemap and ordering */
  date: string
  /** Human-readable date for display, e.g. "Feb 7, 2026" */
  dateLabel: string
  /** Plain-text patch note lines (visible to users and crawlers) */
  items: string[]
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    date: '2026-12-29',
    dateLabel: 'Dec 29, 2026',
    items: [
      'New game: California Tycoon, a property trading game around California against two computer rivals. There is a new Boomtown match every day, the same one for everyone, plus Classic, where the last one standing wins.',
      'Privacy: There is now a page that says what the site collects and who can see it. In Europe and the UK, Google Analytics stays off unless you say yes. Anywhere else, you can turn it off with Cookie choice at the bottom of any page.',
      'Omenstead trades: You can now give and ask for several cards in one trade, in any mix. Computer players weigh the whole trade before they answer.',
      'Omenstead online: You can now trade with the other players. Make an offer on your turn, everyone says yes or no, and you pick who to trade with.',
      'Omenstead map: Zooming in no longer stretches the page. You can now drag the zoomed map in every direction, also from the middle of the board, and the zoom buttons stay in place.',
      'Omenstead turn order: Fixed a bug where a player could be left out of the game after a repeated tie. Everyone who ties now rolls again until each place is settled.',
      'Omenstead harbors: Fixed a bug where a 2:1 harbor could show 3:1 because you also had a 3:1 harbor. You now always get your best rate, and the computer players use their harbors too. If an Omen card has changed your rate, the trade box says which one.',
      'Omenstead solo: Fixed a bug where the game could stop for good on the turn of a computer player with a harbor.',
      'Dicemarch: Your border now stands out when you place or move troops. Bright edges show which of your lands touch someone else’s, arrows show where a rival can attack, and lands nobody can reach are darker.',
    ],
  },
  {
    date: '2026-12-27',
    dateLabel: 'Dec 27, 2026',
    items: [
      'Omenstead online: Fixed a bug where games with computer players stopped for good after a few turns, and one where a move could disappear. After a dropped connection or a closed page, you can carry on where the game is.',
      'Dicemarch with friends: Send a link and fight for an island with one or two other people, in one sitting or over a few days.',
      'New game: Dicemarch, a Risk-style battle for an island against two computer rivals. There is a new island every day, the same one for everyone, plus death matches, two sets of rules, streaks and badges.',
      'New homepage: Every game is now a box on the bored knight’s shelf. Play solo takes you straight to picking your Omenstead opponents.',
    ],
  },
  {
    date: '2026-12-26',
    dateLabel: 'Dec 26, 2026',
    items: [
      'New names: Hexhobbyist is now Boredknightly, and Settlers of Oregon is now Omenstead. The game plays the same, and old links still work.',
      'New mascot: Say hello to the bored knight.',
      "Omen cards: The optional deck that was called Oregon's Omens is now simply called Omen cards.",
    ],
  },
  {
    date: '2026-02-26',
    dateLabel: 'Feb 26, 2026',
    items: [
      'Trading: In 2–4 player games vs AI, you can now offer trades to the table. All AI opponents evaluate your offer; if multiple accept, you choose who to trade with. Rejections no longer reveal which resources the AI lacks.',
      'Log: Messages now show newest first and the log uses the full sidebar height on desktop.',
      'Omen Cards: The purchase counter now shows your own cards purchased, not the total across all players.',
      'Water Tiles: Updated water hex art to the designer’s tile with correct proportions; hex outline restored.',
      'UI: Dice and zoom controls no longer overlap on desktop; Game Guide button has clearer labeling.',
    ],
  },
  {
    date: '2026-02-15',
    dateLabel: 'Feb 15, 2026',
    items: [
      'Board Zoom & Pan: You can zoom in on the map only (the Resources drawer stays visible). Smooth drag-to-pan in all directions; the map centers when you zoom in.',
      'Sidebar: Instruction messages now appear over the game title so the full map stays visible. Resources section moved above Victory Points.',
      'Multiplayer: Either player can start the game once both have joined. Multiplayer now uses the same parchment look as single-player.',
      'Resources UI: Road, Settlement, and City icons in the build costs now use the active player’s color.',
    ],
  },
  {
    date: '2026-02-07',
    dateLabel: 'Feb 7, 2026',
    items: [
      'Visual Polish: Added subtle hex background, floating card layout, and improved button animations.',
      'Game UI: Moved game title to sidebar for better visibility on small screens.',
      'Roads: New striped road assets with animated placement effects and correct player coloring.',
      'Cities & Settlements: Fixed scale of city icons and added "pulse" animation to valid building spots during setup.',
      'Harbors: Redesigned piers to connect seamlessly with the coast; fixed graphical stretching issues.',
    ],
  },
  {
    date: '2026-02-04',
    dateLabel: 'Feb 4, 2026',
    items: [
      'Visuals: Updated Omen card icon to purple pentagram design.',
      'Fixes: Resolved issues with Farm Swap omen and harbor ship icons.',
    ],
  },
  {
    date: '2026-02-03',
    dateLabel: 'Feb 3, 2026',
    items: [
      'New Terrain Art: Wheat fields (windmill) and Ore mountains (mine) now match the new art style.',
      'Harbors: New diagonal pier layout and improved water hex integration.',
      'Lobby: Added AI player labels to the color selection screen.',
    ],
  },
  {
    date: '2026-02-02',
    dateLabel: 'Feb 2, 2026',
    items: [
      'New Terrain Art: Brick hexes updated to match the new art style.',
      'Omen Hand Award: Players now receive 2 VP for purchasing 5+ Omen cards.',
      'Stability: Fixed a rare crash during the Omen card draw sequence.',
    ],
  },
  {
    date: '2026-02-01',
    dateLabel: 'Feb 1, 2026',
    items: [
      'Game Flow: Tapping anywhere now instantly completes the dice roll animation (outcome unchanged) for faster gameplay.',
      'Visuals: Complete art overhaul for Wood and Sheep tiles; removed board background for cleaner look.',
      'UI Improvements: Improved readability for game history, resource logs, and trade buttons.',
      'Fixes: Resolved AI turn-flow issues and improved debuff warnings on the parchment theme.',
    ],
  },
  {
    date: '2026-01-31',
    dateLabel: 'Jan 31, 2026',
    items: [
      "Oregon's Omens: Added Omen counter, Robber's Regret mechanics, and UI for build-cost debuffs.",
      'New Content: Added "How to Play" guide and FAQ pages.',
      'Stability: Fixed resource calculation bugs for the "Lost Supplies" omen.',
    ],
  },
  {
    date: '2026-01-30',
    dateLabel: 'Jan 30, 2026',
    items: [
      'Robber: Improved in-game messaging when the Robber is active.',
      'UI: Added resource highlights to build menu for better clarity.',
    ],
  },
  {
    date: '2026-01-29',
    dateLabel: 'Jan 29, 2026',
    items: [
      'Rules Update: Clarified Settlement distance rule (must be 2 road segments away) in the Game Guide.',
      'Multiplayer Fixes: Fixed a critical bug where the second player was incorrectly identified as the Host.',
      'Performance: Optimized initial game load and player indexing.',
    ],
  },
]

/** Latest entry date (ISO) for sitemap lastmod and homepage "Latest: ..." link */
export const LATEST_CHANGELOG_DATE = CHANGELOG_ENTRIES[0]?.date ?? ''
/** Short label for homepage, e.g. "Feb 7" */
export const LATEST_CHANGELOG_LABEL =
  CHANGELOG_ENTRIES[0]?.dateLabel.split(',')[0] ?? ''
