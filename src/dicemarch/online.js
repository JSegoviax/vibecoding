// What makes an online match the same in every player's browser.
//
// The database keeps a match as a numbered list of rows: [n, seat, kind, moves, luck]. Every browser
// starts from the same island and works through the same rows with this code. The luck is random
// text the database makes as it saves a row, and all dice and cards come out of it, so nobody can
// choose a roll or see one early. A row that breaks the rules is skipped, by everyone alike.
// See docs/DICEMARCH_ONLINE.md. No page code in here.
import { act, landsOf, makeMap, newGame, SEATS } from './engine.js';
import { rivalTurn } from './minds.js';
import { CLASSIC, OMEN } from './rulesets.js';

// Goes up whenever a change to the game would play a row differently. Browsers on another version
// than their match are asked to reload.
export const ONLINE = 1;
// How the computer plays a seat that nobody has, or keeps warm for someone who's away.
const MIND = { style: 'steady', think: [0, 0] };
// These need luck, so they end a row. Otherwise a row could be written to count only if its roll went well.
export const needsLuck = (move) => move[0] === 'hit' || move[0] === 'end';

export const onlineMap = ({ seed, rules, death }) => Object.assign(makeMap('online/' + seed, 3, { rules: rules === 'omen' ? OMEN : CLASSIC, death }), { watch: true });

// computer: the seats the computer plays right now. gone: the seats whose player left for good.
export function begin(match) {
  const people = match.people.map((p) => p.seat);
  const computer = [0, 1, 2].map((i) => !people.includes(i));
  return settle({ s: newGame(onlineMap(match)), n: 0, computer, gone: computer.slice() }, 'start/' + match.seed, []);
}
const playing = (m) => [0, 1, 2].filter((i) => !m.gone[i] && !m.s.out.includes(i)); // people with land left
// The computer's turns, for as long as it's the computer's turn. If everyone is away the match waits for them.
function settle(m, luck, parts) {
  let { s } = m;
  while (!s.over && m.computer[s.seat] && playing(m).some((i) => !m.computer[i])) {
    const from = { ...s, luck }, turn = rivalTurn(from, MIND);
    parts.push({ seat: s.seat, from, moves: turn.moves });
    s = turn.state;
  }
  // Nobody left to play for: whoever holds the most land has won.
  if (!s.over && !playing(m).length) {
    const lands = [0, 1, 2].map((i) => landsOf(s, i).length);
    s = { ...s, over: true, won: lands.indexOf(Math.max(...lands)) };
  }
  return { ...m, s };
}

// Takes one row. Returns the match after it and what there is to show: parts of { seat, from, moves },
// or { note, seat } when somebody comes or goes.
export function take(m, [n, seat, kind, moves, luck]) {
  const parts = [], on = { ...m, n };
  const skip = { match: on, parts, counted: false };
  if (m.s.over || seat < 0 || seat >= SEATS || m.gone[seat]) return skip;
  const set = (list, i, v) => list.map((x, k) => (k === i ? v : x));
  if (kind === 'play') {
    if (m.s.seat !== seat || m.computer[seat] || !Array.isArray(moves) || !moves.length) return skip;
    const from = { ...m.s, luck };
    let s = from;
    try {
      moves.forEach((move, i) => { if (needsLuck(move) !== (i === moves.length - 1)) throw new Error('Only the last move needs luck'); s = act(s, move); });
    } catch { return skip; }
    parts.push({ seat, from, moves });
    on.s = s;
  } else if (kind === 'cover') {
    // Only for whoever is holding everyone up.
    if (m.s.seat !== moves || m.computer[moves]) return skip;
    on.computer = set(m.computer, moves, true);
    parts.push({ note: 'cover', seat: moves });
  } else if (kind === 'back') {
    if (!m.computer[seat]) return skip;
    on.computer = set(m.computer, seat, false);
    parts.push({ note: 'back', seat });
  } else if (kind === 'quit') {
    on.computer = set(m.computer, seat, true); on.gone = set(m.gone, seat, true);
    parts.push({ note: 'quit', seat });
  } else return skip;
  return { match: settle(on, luck, parts), parts, counted: true };
}
export const replayRows = (match, rows) => rows.reduce((m, row) => take(m, row).match, begin(match));
