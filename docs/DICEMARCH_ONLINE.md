# Dicemarch online

Two or three people play one Dicemarch match, each in their own browser. The computer plays any side that nobody took.

## How it works

- A match is a numbered list of rows in the database. A row is one player's moves plus its **luck**: random text the database makes at the moment it saves the row.
- Every browser starts from the same island and works through the same rows with the same code (`src/dicemarch/online.js`). All dice and cards come out of the luck, so nobody can choose a roll or see one early.
- A row that breaks the rules, or comes from someone whose turn it isn't, is skipped by every browser alike. The database doesn't need to know the rules.
- Only a roll or the end of a turn needs luck. Everything before it (placing troops, trading cards, moving in) waits in the browser, can be undone, and goes along in the same row. Nothing may follow the roll, or a row could be written to count only when the roll goes well.
- The computer's turns come out of the luck of the row before them, so nobody has to send them.

| File | What it does |
| --- | --- |
| `docs/migrations/002_dicemarch_online.sql` | The tables and the only functions a browser can call. A schema of its own; Omenstead's tables are not touched. |
| `src/dicemarch/online.js` | Turns rows into a match. Shared by every browser. |
| `src/dicemarch/match.js` | One browser's side: reading, sending, trying again after a lost connection. |
| `src/dicemarch/lobby.js` | Setting up, joining and waiting. |
| `src/dicemarch/ui.js` | The game itself, for one player or several. |
| `src/lib/dicemarchOnline.ts` | The connection to Supabase. |

## When someone goes

- Each browser keeps a secret key to its seat, so closing the page and opening the link again brings a player back.
- If the player whose turn it is has been gone for a minute (or sits there for three), the others can let the computer play for them. They take their seat back with one tap.
- Leaving for good gives the seat to the computer.
- A match nobody touches for two weeks is deleted the next time someone sets one up.

## Changing the rules later

If a change would play an old row differently, raise `ONLINE` in `online.js`. Matches in progress then ask people to start a new one, or to reload if their page is the older one.

## Known limits

- Cards are hidden on screen, but every browser holds the whole match. Someone who digs through their browser's traffic could read the others' cards.
- Free Supabase projects pause after about a week with little use. Online matches then say they aren't answering until the project is resumed in the dashboard.
