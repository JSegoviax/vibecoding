// One browser's side of an online match: it keeps up with the list of rows in the database, sends
// this player's moves, and hands the page what everyone else did. No page code in here.
import { needsLuck, ONLINE, onlineMap, replayRows, take } from './online.js';
import { readsWell } from './shape.js';

// `call(name, args)` runs one of the database's functions (see docs/migrations/002_dicemarch_online.sql).
export function makeApi(call) {
  const run = (name, args) => call('dicemarch_' + name, args);
  return {
    create: (key, name, { rules, death, seed }) => run('create', { key, name, v: ONLINE, rules, death, seed }),
    join: (code, key, name) => run('join', { code, key, name }),
    look: (code, key, after = 0) => run('look', { code, key, after }),
    start: (code, key) => run('start', { code, key }),
    play: (code, key, n, moves) => run('play', { code, key, n, moves }),
    cover: (code, key, seat, after) => run('cover', { code, key, seat, after }),
    back: (code, key, after) => run('back', { code, key, after }),
    quit: (code, key) => run('quit', { code, key }),
    again: (code, key, new_key, seed) => run('again', { code, key, new_key, seed }),
  };
}

export const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
// An island that's easy to read and tap on a phone.
export function newSeed(random = Math.random) {
  for (;;) { const seed = String(Math.floor(random() * 1e9)); if (readsWell(onlineMap({ seed, rules: 'classic', death: false })) && readsWell(onlineMap({ seed, rules: 'omen', death: false }))) return seed; }
}
export const cleanCode = (text) => (String(text).toUpperCase().match(/(?:MATCH\/)?([A-Z0-9]{6})\/?(?:[?#].*)?$/) || [])[1] || null;

// Which matches this browser has a seat in, and the key to each.
const KEPT = 'dicemarch:online', KEEP = 14 * 864e5;
export function makeKeys(store, now = Date.now) {
  const all = () => Object.fromEntries(Object.entries(store.read(KEPT, {})).filter(([, m]) => now() - m.at < KEEP));
  return {
    get: (code) => (all()[code] || {}).key || null,
    put(code, key, more = {}) { const list = all(); store.write(KEPT, { ...list, [code]: { ...list[code], key, ...more, at: now() } }); },
    drop(code) { const list = all(); delete list[code]; store.write(KEPT, list); },
    // The latest first. `over` ones are finished.
    list: () => Object.entries(all()).map(([code, m]) => ({ code, ...m })).filter((m) => !m.over).sort((a, b) => b.at - a.at),
  };
}

// How often to look for news, in seconds: `live` while other players' browsers tell this one straight
// away, `alone` when they can't, and `mine` on your own turn, when only somebody leaving is news.
const PACE = { live: 5, alone: 2, mine: 8, hidden: 15 };
export const AWAY = 45, WAIT = { away: 60, here: 180 };

// opts: api, code, key, view (the match as last read, with every row so far), line (tells the other browsers there's news:
// { send, stop } from line(code, onNews)), wait(ms), hidden()
export function joinMatch(opts) {
  const { api, code, key } = opts;
  let view = opts.view, core = replayRows(view, view.log), queue = [], sending = null, stopped = false, trouble = false, timer = null, wake = null, readAt = Date.now(), looking = null;
  const ears = new Set(), tell = () => ears.forEach((f) => f());
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const me = view.you;

  // Works through whatever rows are new. Your own moves were already shown as you made them.
  function absorb(next) {
    if (stopped || !next) return;
    for (const row of next.log) {
      if (row[0] !== core.n + 1) continue;
      const got = take(core, row), mine = sending && row[0] === sending.n && row[1] === me && row[2] === 'play' && same(row[3], sending.moves);
      core = got.match;
      let parts = got.parts;
      if (mine) {
        const done = sending; sending = null;
        if (got.counted) { parts = parts.slice(1); done.yes({ luck: row[4] }); } else done.no(new Error('changed'));
      }
      queue.push(...parts);
    }
    view = { ...next, log: [] }; readAt = Date.now();
    if (wake && queue.length) { const go = wake; wake = null; go(); }
    tell();
  }
  // Every call to the database: says when the connection drops, and clears that when it's back.
  async function reach(job) {
    try { const got = await job(); if (trouble) { trouble = false; tell(); } return got; } catch (e) { if (!trouble) { trouble = true; tell(); } throw e; }
  }
  const pause = opts.wait || ((ms) => new Promise((done) => { setTimeout(done, ms); }));
  async function look() {
    if (looking) return looking;
    looking = (async () => {
      do { const next = await reach(() => api.look(code, key, core.n)); if (!next) { view = { ...view, lost: true }; tell(); return; } absorb(next); } while (!stopped && core.n < view.rows);
    })().finally(() => { looking = null; });
    return looking;
  }
  const line = opts.line ? opts.line(code, () => { if (!stopped) look().catch(() => {}); }) : null;
  const pace = () => (opts.hidden && opts.hidden() ? PACE.hidden : trouble ? 3 : core.s.seat === me && !core.computer[me] ? PACE.mine : line && line.up() ? PACE.live : PACE.alone);
  function tick() {
    clearTimeout(timer);
    if (stopped || view.lost || opts.still) return;
    timer = setTimeout(() => { look().catch(() => {}).then(tick); }, pace() * 1000);
  }

  // Sends your moves and waits for the luck they get. Keeps trying through a bad connection: the
  // same row can't be saved twice. Fails only if the turn is no longer yours.
  async function send(moves) {
    if (sending) throw new Error('Still sending');
    if (!needsLuck(moves[moves.length - 1])) throw new Error('Nothing to roll for');
    let done;
    const answer = new Promise((yes, no) => { done = { yes, no }; });
    answer.catch(() => {});
    const mine = sending = { ...done, n: core.n + 1, moves };
    while (sending === mine && !stopped) {
      // Somebody came or went first, so this becomes the next row, if it's still your turn.
      if (core.s.over || core.s.seat !== me || core.computer[me]) { sending = null; mine.no(new Error('changed')); break; }
      mine.n = core.n + 1;
      try { const next = await reach(() => api.play(code, key, mine.n, moves)); if (!next) throw new Error('gone'); absorb(next); if (sending === mine) await look(); } catch { if (sending === mine) await pause(1500); }
    }
    if (line) line.send();
    return answer;
  }
  const sure = (job) => async (...args) => { const next = await reach(() => job(...args)); absorb(next); if (line) line.send(); return next; };
  tick();
  return {
    me: me === null ? 9 : me, code, // a visitor has no seat, so no land is theirs
    get core() { return core; }, get view() { return view; }, get trouble() { return trouble; }, get queued() { return queue.length; },
    // Seconds since anything happened, and since a seat's player was last here.
    idle: () => view.idle + (Date.now() - readAt) / 1000,
    away(seat) { const p = view.people.find((x) => x.seat === seat); return p ? p.away + (Date.now() - readAt) / 1000 : 0; },
    canCover(seat) { const p = view.people.find((x) => x.seat === seat); return !!p && !p.gone && me !== null && !core.gone[me] && !core.computer[seat] && this.idle() > (this.away(seat) > AWAY ? WAIT.away : WAIT.here) + 1; },
    // What happened next, in order. Waits until there is something.
    async next() { while (!queue.length) await new Promise((go) => { wake = go; }); return queue.shift(); },
    send, look,
    cover: sure((seat) => api.cover(code, key, seat, core.n)),
    back: sure(() => api.back(code, key, core.n)),
    async quit() { await reach(() => api.quit(code, key)); if (line) line.send(); },
    again: (k, seed) => reach(() => api.again(code, key, k, seed)),
    listen(f) { ears.add(f); return () => ears.delete(f); },
    stop() { stopped = true; clearTimeout(timer); if (line) line.stop(); if (sending) { sending.no(new Error('stopped')); sending = null; } },
  };
}
