// The page: draws the game, takes taps, and talks to the shared system (streaks, badges, scores).
import { dayIndex, dayKey, fromIndex } from '../daily/day.js';
import { makeStore } from '../daily/store.js';
import { loadProfile, pickName } from '../daily/profile.js';
import { markDay, newStreak, REST_EVERY, REST_MAX, viewStreak } from '../daily/streak.js';
import { award, progress, SITE_BADGES } from '../daily/achievements.js';
import { makeLocalTable, rank } from '../daily/table.js';
import { makeSound } from '../daily/sound.js';
import { act, battle, canTrade, facing, forecast, joined, kindOf, landOf, landsOf, mustTrade, NEUTRAL, score, TRADE, tradeWorth, YOU } from './engine.js';
import { bestTrade, LEVELS, rivalTurn } from './minds.js';
import { CLASSIC, OMEN } from './rulesets.js';
import { readsWell } from './shape.js';
import * as G from './game.js';
import * as L from './look.js';
import { AWAY } from './match.js';
import { cardRules, firstRules, listHtml, ONLINE_RULES, rulesFor, WAYS } from './rules.js';
import { PAGE } from './page.js';

// Starts the game inside `root` and returns what the page needs to stop it again.
const COLORS = ['Blue', 'Rust', 'Gold'];

// opts: storage, today, link (added to a shared result), track (told when a match starts and ends),
// friends (opens the page for playing with friends), online (a match from joinMatch), with rematch,
// left, solo and title for it,
// and for tests, fast and wait.
export function start(root, opts = {}) {
  root.innerHTML = PAGE;
  const win = root.ownerDocument.defaultView;
  const $ = (id) => root.querySelector('#' + id);
  // An online match (see match.js), or nothing when it's you against the computer. Your seat, and
  // what to call everyone: 'You', another player by name, the computer by its color.
  const net = opts.online || null, me = net ? net.me : YOU;
  const nameOf = (i) => (i === me ? 'You' : (net && (net.view.people.find((p) => p.seat === i) || {}).name) || COLORS[i]);
  const says = (i, one, many) => nameOf(i) + ' ' + (i === me ? many : one);
  const whose = (i) => (i === me ? 'your' : nameOf(i) + '’s'), myColor = net && me < 3 ? COLORS[me].toLowerCase() + ' ' : net ? '' : 'blue ';
  const track = opts.track || (() => {});
  const today = opts.today || (() => dayKey());
  const store = makeStore(opts.storage);
  const profile = loadProfile(store);
  const sound = makeSound(() => profile.sound);
  const table = makeLocalTable(store, G.ID, G.referee);
  const calm = opts.fast || win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A pause that a tap can cut short. Tells you whether it was.
  let nudge = null;
  const wait = (ms) => new Promise((done) => {
    if (opts.fast || (hurry && busy)) { setTimeout(done, 0); return; }
    const end = (cut) => { clearTimeout(clock); if (nudge === end) nudge = null; done(cut === true); };
    const clock = opts.wait ? opts.wait(ms).then(() => end()) : setTimeout(end, ms);
    nudge = end;
  });
  const ALL = SITE_BADGES.concat(G.BADGES);

  let view = 'play', game = null, s = null, past = [], from = null, mode = null, last = null, busy = false, hurry = false, flash = null, run = 0, board = null, arrow = null, news = '', card = null,
    aim = null, pick = null, fight = null, note = '', log = [], rolling = null, tally = null, chosen = [],
    bout = null, fights = 0, fightsIn = '', posting = null, showing = false, quiet = '';
  const hand = () => s.hands[me] || [];

  const read = () => ({ streak: store.read('streak', newStreak()), site: store.read('site', { returns: 0 }), game: { ...G.newStats(), ...store.read(G.ID + ':stats', {}) }, earned: store.read('badges', {}) });
  const plural = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');

  // ---- Starting and resuming ----
  function open(next, moves = [], counted = false) {
    game = { ...next, moves: moves.slice(), counted };
    s = G.replay(game.map, game.moves);
    past = []; from = null; mode = null; last = null; busy = false; hurry = false; flash = null; arrow = null; news = ''; card = null; aim = null; pick = null; fight = null; note = ''; log = []; rolling = null; tally = null; run++;
    board = L.makeBoard($('board'), game.map);
    offer(); save();
  }
  const daily = (practice, rules = CLASSIC) => ({ kind: 'day', day: today(), practice, map: G.dailyMap(today(), rules) });
  const free = (n, level, rules = CLASSIC, death = false) => ({ kind: 'free', n, level, map: G.freeMap(n, level, rules, death) });
  // Leaving a match for another one keeps its place, so nobody loses one by looking around:
  // today's island in one spot, and the last match you chose yourself in another.
  const holding = () => { const h = store.read(G.ID + ':held', null); return h && G.rulesOf(h) && h.day === today() && !table.day(today()) ? h : null; };
  const aside = () => { const h = store.read(G.ID + ':aside', null); return h && G.rulesOf(h) ? h : null; };
  function hold() {
    if (s.over || !game.moves.length || game.practice) return;
    store.write(G.ID + (game.kind === 'day' ? ':held' : ':aside'), store.read(G.ID + ':now', null));
  }
  function openAside() {
    const h = aside();
    if (!h) return;
    hold();
    try { open(free(h.n, h.level, G.rulesOf(h), h.death), h.moves); } catch { return; }
    // It's the match on screen now, so its place is no longer needed.
    const left = aside();
    if (left && left.n === h.n) store.write(G.ID + ':aside', null);
  }
  function openToday() {
    if (game.kind === 'day' && game.day === today() && !s.over) return;
    hold();
    const h = holding();
    try { if (h) return open(daily(false, G.rulesOf(h)), h.moves); } catch { /* start it again */ }
    return open(daily(!!table.day(today())));
  }
  function save() {
    if (net) return; // the database has it
    const { kind, day, practice, n, level, moves, counted, map } = game;
    store.write(G.ID + ':now', { kind, day, practice, n, level, death: map.death, moves, counted, rules: map.rules.id, v: map.rules.v });
  }
  function resume() {
    const now = store.read(G.ID + ':now', null);
    const done = !!table.day(today()), rules = now && G.rulesOf(now); // the rules it began with
    try {
      if (now && !rules) return open(daily(done));
      if (now && now.kind === 'free') return open(free(now.n, now.level, rules, now.death), now.moves, now.counted);
      if (now && now.kind === 'day' && now.day === today() && (now.practice || now.counted === done)) return open(daily(now.practice, rules), now.moves, now.counted);
    } catch { /* an old save that no longer fits: start fresh */ }
    return open(daily(done));
  }

  const kindName = () => (net ? 'online' : game.map.death ? 'death' : game.kind);
  function openOnline() {
    s = net.core.s;
    game = { kind: 'online', map: s.map, moves: [], counted: true }; // moves: the ones not sent yet
    board = L.makeBoard($('board'), game.map); run++; busy = true;
    follow();
  }
  const isRolling = () => rolling || (fight && fight.stage !== 'done');
  // ---- Your moves ----
  // After a win you say how many hold the new land. Nothing to ask if only one got there.
  function offer() {
    if (busy || pick || s.over || s.seat !== me) return;
    // An attack that isn't decided yet: roll again or stop.
    if (s.siege) { clear(); [from, aim] = s.siege; arrow = [from, aim]; mode = 'siege'; return; }
    // A full hand: trading comes before anything else.
    if (!s.split && mustTrade(s)) { startTrade(); return; }
    if (!s.split) return;
    const [a, b] = s.split;
    from = a; mode = 'in'; aim = null; arrow = null; pick = { in: true, to: b, n: s.troops[b], max: s.troops[b] };
  }
  function doMove(m) {
    if (!game.moves.length && !game.began) { game.began = true; track('game_started', kindName()); }
    const next = act(s, m);
    quiet = '';
    past.push(s);
    s = next;
    game.moves.push(m);
    save();
  }
  // Online, a move that needs dice or a card goes to the database first, with the moves before it.
  // Its luck comes back. Says whether it worked: it fails only if the turn is no longer yours.
  async function post(m) {
    let done, ok = true;
    posting = new Promise((go) => { done = go; });
    try { const { luck } = await net.send(game.moves.concat([m])); s = { ...s, luck }; doMove(m); past = []; game.moves = []; } catch { ok = false; s = net.core.s; game.moves = []; past = []; clear(); }
    posting = null; done();
    return ok;
  }
  const clear = () => { card = null; chosen = []; from = null; mode = null; aim = null; pick = null; arrow = null; note = ''; };
  function undo() {
    if (!past.length || busy) return;
    s = past.pop(); game.moves.pop(); clear(); last = null; fight = null; news = ''; save(); offer(); draw();
  }
  const targets = (i) => (s.marches > 0 && s.troops[i] > 1 ? s.map.near[i].filter((n) => s.owner[n] !== me) : []);
  const placesToGo = (i) => (s.moved || s.troops[i] < 2 ? [] : landsOf(s, me).filter((n) => n !== i && joined(s, i, n)));
  function facingWords(i, land) {
    const { open, rivals } = facing(s, i);
    if (rivals.length) return rivals.map(([o, n], k) => nameOf(o) + (k ? ' has ' + n : ' has ' + plural(n, 'troop') + ' beside ' + land)).join(', ') + '.';
    return open ? 'Only open land is beside ' + land + ', and that never attacks.' : 'Nobody can attack ' + land + ': it touches only your lands and water.';
  }
  const borderWords = () => 'Bright edges are your border. ' + (landsOf(s, me).some((i) => facing(s, i).rivals.length) ? 'Arrows show where a rival can attack.' : 'Open land never attacks.');
  function choose(i) {
    // Picks one of your lands, and says so when there's nothing it can attack.
    clear();
    if (s.troops[i] < 2) { note = 'One troop always stays home, so this land needs 2 or more to attack or move.'; return; }
    if (targets(i).length) { from = i; return; }
    const why = s.marches < 1 ? 'No attacks left this turn.' : 'This land touches only water and your own lands, so it can’t attack.';
    if (placesToGo(i).length) { from = i; mode = 'move'; note = why + ' Tap a ' + myColor + 'land to move its troops there.'; } else note = why;
  }
  function tapLand(i) {
    if (nudge && (busy || isRolling())) return nudge(true);
    if (busy || s.over || s.seat !== me) return undefined;
    if (mode === 'siege') { if (i === aim) return assault(false); note = 'Roll again, or tap Stop first.'; return draw(); }
    if (pick && pick.in) { if (i === pick.to) return DO.send(); note = 'First choose how many move in.'; news = ''; return draw(); }
    const held = card; // which card is waiting for a land
    fight = null; news = ''; note = '';
    const mine = s.owner[i] === me;
    if (mode === 'trade') { note = 'Tap your cards to choose three' + (mustTrade(s) ? '.' : ', or tap Back.'); return draw(); }
    if (mode === 'walls') { if (mine) { doMove(['card', hand()[held], i]); clear(); sound.play('card'); } return draw(); }
    card = null;
    if (s.muster > 0) { if (mine) { doMove(['add', i, 1]); last = i; flash = i; sound.play('add'); } return draw(); }
    if (mode === 'move' && from !== null) {
      if (i === from) clear();
      else if (mine && joined(s, from, i)) { pick = { to: i, n: pick ? pick.n : s.troops[from] - 1, max: s.troops[from] - 1 }; arrow = [from, i]; }
      else note = mine ? 'No path there. Troops can only cross lands of yours that touch.' : 'To attack instead, tap Back first.';
      return draw();
    }
    if (mine) { if (from === i) clear(); else choose(i); return draw(); }
    if (from !== null && targets(from).includes(i)) {
      // The first tap shows the odds and the price, the second rolls the dice.
      if (aim === i) return assault(false); // the same as the button
      aim = i; arrow = [from, i]; return draw();
    }
    note = from === null ? 'First pick a ' + myColor + 'land that touches it.' : 'Those two lands don’t touch, so you can’t attack from here.';
    if (s.marches < 1) note = 'No attacks left this turn.';
    aim = null; arrow = null;
    return draw();
  }
  // One roll of an attack, or every roll until it's decided.
  async function assault(auto) {
    if (busy || rolling || s.over || from === null || aim === null) return;
    const a = from, b = aim, id = run, job = rolling = { auto, stop: false, skip: false };
    if (!s.siege || !tally) tally = { rolls: 0, lost: 0, killed: 0 };
    let was, f;
    for (let quick = false; ; quick = true) {
      was = s;
      if (net) {
        const sent = post(['hit', a, b]); draw();
        const ok = await sent;
        if (id !== run) return;
        if (!ok) { rolling = null; tally = null; if (!showing) arrive(); return; }
        was = { ...was, luck: s.luck };
      }
      f = battle(was, a, b);
      if (!net) { doMove(['hit', a, b]); past = []; } // a roll can't be taken back
      count(tally, f); clear(); news = '';
      if (!opts.fast && !job.skip) { await rollPairs(was, a, b, f, quick); if (id !== run) return; }
      if (!auto || job.stop || !s.siege) break;
      if (!opts.fast && !job.skip) { await wait(450); if (id !== run) return; if (job.stop) break; }
    }
    if (job.skip) showPairs(was, a, b, f, 'done');
    rolling = null;
    if (!s.siege) { news = summary(was, a, b, f, tally); tally = null; }
    offer();
    if (s.over) { await wait(1400); if (id === run) { fight = null; finish(); } return; }
    draw();
    if (opts.fast || s.siege) return;
    const shown = fight;
    await wait(2600);
    if (fight === shown && fight) { fight = null; draw(); }
  }
  const count = (c, f) => { c.rolls++; c.lost += f.lost; c.killed += f.killed; };
  function showPairs(was, a, b, f, stage) {
    fight = { a, b, was, stage, sides: [was.seat, was.owner[b]], dice: [f.attackDice, f.defendDice], pairs: f.pairs, caps: factors(was, a, b).map((l) => l.map((x) => x.short).join(' · ')), lost: [f.lost, f.killed], left: f.left, held: f.held, win: f.win };
    draw();
  }
  // The dice tumble on the board, line up highest against highest, and each pair costs somebody 1.
  async function rollPairs(was, a, b, f, quick) {
    const id = run, any = (l) => l.map(() => 1 + Math.floor(Math.random() * 6));
    showPairs(was, a, b, f, 'roll'); sound.play('roll');
    let cut = false;
    if (!calm) for (let i = 0; i < (quick ? 4 : 6) && !cut; i++) { board.faces(any(f.attackDice.concat(f.defendDice))); cut = await wait(quick ? 55 : 70); if (id !== run) return; }
    flash = f.win ? b : null; showPairs(was, a, b, f, 'done');
    sound.play((f.killed >= f.lost) === (was.seat === me) ? 'win' : was.seat === me ? 'lose' : 'thud');
  }
  // Everything that changes how many dice each side rolls, or how: [attacker's, defender's].
  function factors(st, a, b) {
    const f = forecast(st, a, b), d = st.map.duel, mine = [], theirs = [], dice = (n) => n + (n === 1 ? ' die' : ' dice');
    if (f.able < d.attack) mine.push({ icon: null, text: 'Only ' + f.able + ' can attack: ' + dice(f.able), short: 'Only ' + f.able + ' can attack' });
    if (st.six) mine.push({ icon: L.cardSvg('charm'), text: 'Loaded die: one is a 6', short: 'Loaded die' });
    if (f.troops < d.defend) theirs.push({ icon: null, text: 'Only 1 troop: 1 die', short: '1 troop' });
    if (st.map.hills.has(b)) theirs.push({ icon: L.markSvg('hill'), text: 'Hill: +' + d.hill + ' defense die', short: 'Hill +' + d.hill });
    if (st.map.homes.includes(b)) theirs.push({ icon: L.markSvg('keep'), text: 'Keep: +' + d.keep + ' defense dice', short: 'Keep +' + d.keep });
    if (st.walls[b] >= 0) theirs.push({ icon: L.cardSvg('walls'), text: 'High walls: +' + d.high + ' defense die', short: 'Walls +' + d.high });
    if (st.still) { const least = Math.min(f.troops, d.defend) + f.extra < 2; theirs.push({ icon: L.cardSvg('gust'), text: least ? 'Gust: 1 die is the least' : 'Gust: −1 defense die', short: least ? 'Gust 0' : 'Gust −1' }); }
    return [mine, theirs];
  }
  // Cards in hand are known by their place in it, since two can be the same.
  const kindsOf = (list) => list.map((i) => kindOf(hand()[i]));
  const powerOf = (i) => s.map.rules.powers[kindOf(hand()[i])];
  function playCard(i) {
    if (busy || pick || s.over || mode === 'siege' || isRolling()) return;
    fight = null; news = ''; note = '';
    if (mode === 'trade') {
      if (chosen.includes(i)) chosen = chosen.filter((x) => x !== i);
      else if (chosen.length < TRADE.cards) chosen = chosen.concat(i);
      else note = 'Three at a time. Tap one of the three to leave it out.';
      sound.play('add');
      return draw();
    }
    // The first tap says what a card is and shows its land. If it has a power, the second plays it.
    if (card !== i) { clear(); card = i; return draw(); }
    const held = hand()[i];
    if (!powerOf(i)) clear();
    else if (kindOf(held) === 'walls') mode = mode === 'walls' ? null : 'walls';
    else { clear(); doMove(['card', held]); sound.play('card'); }
    return draw();
  }
  // Trading in: the best three are picked for you, and a tap changes them.
  const tradeNow = () => (!s.over && s.seat === me && canTrade(s) ? bestTrade(s) : null);
  function startTrade() {
    const best = tradeNow();
    if (!best) return;
    clear(); mode = 'trade';
    for (const c of best.cards) chosen.push(hand().findIndex((x, i) => x === c && !chosen.includes(i)));
  }
  const isSet = () => chosen.length === TRADE.cards && s.map.rules.isSet(kindsOf(chosen));
  // Which of the chosen cards bring troops to their own land.
  const bonus = () => chosen.map((i) => landOf(hand()[i])).filter((l) => l !== null && s.owner[l] === me);
  function trade() {
    if (mode !== 'trade' || !isSet()) return;
    const got = tradeWorth(s.trades), extra = bonus();
    doMove(['trade', ...chosen.map((i) => hand()[i])]);
    clear(); sound.play('card');
    news = 'You get ' + got + ' troops to place.' + (extra.length ? ' ' + TRADE.land + ' more went to ' + (extra.length === 1 ? 'the land you own.' : 'each land you own.') : '');
    if (extra.length) flash = extra[0];
    offer(); draw();
  }
  async function endTurn() {
    if (busy || pick || s.over || s.muster > 0 || mode === 'siege' || mode === 'trade' || isRolling()) return;
    const id = run;
    if (net) {
      clear(); last = null; news = ''; fight = null; busy = true;
      const sent = post(['end']); draw();
      const ok = await sent;
      if (id === run) { if (ok) log = []; if (!showing) arrive(); }
      return;
    }
    doMove(['end']);
    past = []; clear(); last = null; news = ''; fight = null; log = []; busy = true; hurry = false;
    draw();
    while (!s.over && s.seat !== me) { if (!(await playOut(rivalTurn(s).moves, id))) return; }
    busy = false; hurry = false; news = '';
    if (s.over) { finish(); return; }
    offer(); sound.play('turn'); draw();
  }
  // Shows somebody else's moves one by one. False if the page moved on meanwhile.
  async function playOut(moves, id) {
    const turn = s.round + '/' + s.seat, person = !!net && !net.core.computer[s.seat];
    if (fightsIn !== turn) { fightsIn = turn; fights = 0; bout = null; }
    // A long turn picks up speed after a few attacks, except where it's your land.
    const pace = (ms, you) => ms * (you || fights < 4 ? 1 : fights < 9 ? 0.45 : 0.15);
    const hits = (x, y) => x && y && x[0] === y[0] && x[1] === y[1];
    for (let k = 0; k < moves.length; k++) {
      const m = moves[k], was = s, who = s.seat;
      if (m[0] === 'hit') {
        const [, a, b] = m, f = battle(s, a, b), first = !bout || !hits(was.siege, [a, b]), you = was.owner[b] === me;
        if (first) { bout = { rolls: 0, lost: 0, killed: 0, list: [factors(was, a, b).flat().map((x) => x.text).join('. ') || 'No adjustments'] }; fights++; fight = null; news = ''; from = a; aim = b; arrow = [a, b]; draw(); await wait(pace(500, you)); if (id !== run) return false; }
        s = act(s, m); from = null; aim = null; arrow = null; count(bout, f);
        bout.list.push(f.attackDice.join(' ') + ' against ' + f.defendDice.join(' ') + ': ' + rollWords(was, b, f, false));
        const next = moves[k + 1] || [], last = next.length ? !(next[0] === 'hit' && hits(s.siege, next.slice(1))) : !s.siege;
        // Another player chooses how many move in after everyone has seen the win.
        let held = person && s.split ? null : s.troops[b];
        if (next[0] === 'in') { k++; held = next[1]; s = act(s, next); }
        news = last ? summary(was, a, b, f, bout, held) : rollWords(was, b, f);
        if (!opts.fast && !hurry && (you || fights < 9)) { await rollPairs(was, a, b, f, !first); if (id !== run) return false; }
        if (last) { log.push({ text: news, rolls: bout.list, yours: you }); bout = null; }
        draw(); await wait(pace(last ? (you ? 1700 : 900) : you ? 650 : 300, you));
        if (id !== run) return false;
        if (last) fight = null;
        continue;
      }
      s = act(s, m); flash = m[0] === 'add' ? m[1] : null;
      news = m[0] === 'card' ? says(who, 'plays', 'play') + ' ' + was.map.rules.cards[kindOf(m[1])].name + '.' : m[0] === 'trade' ? says(who, 'trades', 'trade') + ' in three cards for ' + tradeWorth(was.trades) + ' troops.' : m[0] === 'go' ? says(who, 'moves', 'move') + ' troops.' : '';
      if (was.siege && bout) {
        // Stopped with the land still standing.
        news = (who === me ? 'You stop' : nameOf(who) + ' stops') + ' the attack.';
        log.push({ text: news + ' ' + nameOf(who) + ' lost ' + nobody(bout.lost) + ', ' + call(was.owner[was.siege[1]]).replace('The', 'the') + ' lost ' + nobody(bout.killed) + '.', rolls: bout.list, yours: was.owner[was.siege[1]] === me });
        bout = null;
      }
      if (m[0] === 'trade') log.push({ text: news });
      draw(); await wait(m[0] === 'trade' ? 1100 : m[0] === 'card' ? 700 : m[0] === 'end' ? 120 : 260);
      if (id !== run) return false;
      fight = null;
    }
    return true;
  }

  // ---- Online: everyone else's moves, as they come in ----
  const myTurn = () => s.seat === me && !s.over && !net.core.computer[me];
  // The screen has caught up with the match, so it's your turn, somebody else's, or the end.
  function arrive() {
    if (net.queued) return; // more to show first
    const waited = busy;
    showing = false; hurry = false; busy = !myTurn();
    if (s.over) { busy = false; if (!game.ended) finish(); else draw(); return; }
    if (!busy && waited) { news = quiet; sound.play('turn'); }
    offer(); draw();
  }
  async function follow() {
    const id = run;
    arrive();
    for (;;) {
      const part = await net.next();
      while (posting) await posting;
      if (id !== run) return;
      if (part.note) { tellOf(part); if (busy || !myTurn()) arrive(); else draw(); continue; } // busy: the turn before is still being wrapped up
      // Whatever the screen showed, a part starts from where the match really was.
      const caught = net.queued > 6;
      clear(); past = []; game.moves = []; rolling = null; s = part.from; busy = true; showing = true; hurry = hurry || caught;
      if (!(await playOut(part.moves, id))) return;
      arrive();
    }
  }
  function tellOf({ note: what, seat }) {
    quiet = what === 'quit' ? nameOf(seat) + ' left' + ' the match. The computer plays on for them.' : what === 'back' ? (seat === me ? 'You’re' : nameOf(seat) + ' is') + ' back.' : seat === me ? 'You were away, so the computer is playing for you.' : 'The computer plays for ' + nameOf(seat) + ' for now.';
    news = quiet;
  }
  // Redraws when something about the players changes, but not under your thumb or while dice roll.
  let looked = '';
  function noticed() {
    const now = JSON.stringify([net.trouble, net.canCover(s.seat), net.view.lost, net.view.next, net.view.people.map((p) => [p.name, p.gone, net.away(p.seat) > AWAY]), net.core.computer]);
    if (now === looked) return;
    looked = now;
    if ($('choose').hasAttribute('open')) drawMatch();
    if (!pick && !isRolling() && !showing) draw();
  }
  const waitWords = () => {
    if (net.core.computer[me]) return 'The computer is playing for you until you take your seat back.';
    const i = s.seat, name = nameOf(i);
    if (net.canCover(i)) return name + (net.away(i) > AWAY ? ' seems to be away.' : ' is taking a while.') + ' You can wait, or let the computer play until they’re back.';
    return name + (net.away(i) > AWAY ? '’s turn. They’re not here right now, but the match will wait for them.' : ' is thinking…');
  };

  // ---- Saying exactly what happened ----
  const kind = (i) => (i === s.map.crown ? 'the crown' : s.map.homes.includes(i) ? 'a keep' : s.map.towns.has(i) ? 'a town' : s.map.hills.has(i) ? 'a hill' : 'a land');
  const place = (st, i) => (st.owner[i] === me ? (kind(i) === 'the crown' ? 'your crown' : 'your ' + kind(i).slice(2)) : kind(i));
  const call = (o) => (o === NEUTRAL ? 'The defenders' : nameOf(o));
  const nobody = (n) => (n ? n : 'nobody');
  // "You lose 1, Rust loses 1. You have 5 left, Rust has 2."
  function rollWords(was, b, f, left = true) {
    const A = call(was.seat), D = call(was.owner[b]), s1 = (who, one, many) => (who === 'You' || who === 'The defenders' ? many : one);
    const cost = [[A, f.lost], [D, f.killed]].filter((x) => x[1]).map(([w, n]) => w + ' ' + s1(w, 'loses', 'lose') + ' ' + n).join(', ');
    return cost.replace(', The', ', the') + '.' + (left ? ' ' + A + ' ' + s1(A, 'has', 'have') + ' ' + f.left + ' left, ' + D.replace('The', 'the') + ' ' + s1(D, 'has', 'have') + ' ' + f.held + '.' : '');
  }
  // How a whole attack ended, for you or for a rival.
  function summary(was, a, b, f, c, held = null) {
    const mine = was.seat === me, o = was.owner[b], A = call(was.seat), D = call(o), of = o !== NEUTRAL && o !== me ? ' from ' + D : '', rolls = ' in ' + plural(c.rolls, 'roll') + '. ';
    if (f.win) return A + ' took ' + (mine ? 'the ' + kind(b).replace(/^(a|the) /, '') : place(was, b)) + of + rolls + A + ' lost ' + nobody(c.lost) + (mine || held === null ? '' : ', ' + held + ' moved in') + '. ' + D + ' lost ' + c.killed + '.' + (o !== NEUTRAL && s.out.includes(o) && !was.out.includes(o) ? ' ' + (o === me ? 'You’re' : D + ' is') + ' knocked out!' : '');
    return (mine ? 'Your attack failed' : A + '’s attack on ' + place(was, b) + (o !== NEUTRAL && o !== me ? ' of ' + D + '’s' : '') + ' failed') + rolls + A + ' lost ' + nobody(c.lost) + ', ' + f.left + ' left. ' + D + ' lost ' + nobody(c.killed) + ', ' + f.held + ' left.';
  }
  // ---- The end: score, table, streak and badges ----
  // Working out how the house players did takes a phone a moment, so it's done once per island.
  const known = new Map(), mapId = (map) => map.rules.id + '/' + map.seed;
  const houseFor = (map) => { const id = mapId(map); if (!known.has(id)) known.set(id, G.houseScores(map)); return known.get(id); };
  const houseNow = () => houseFor(game.map);
  // Lets the screen show something first, then does the slow part.
  const soon = (job) => { if (opts.fast) job(); else win.setTimeout(job, 40); };
  function finish() {
    clear(); busy = false;
    if (net) { game.ended = true; track('game_finished', kindName()); draw(); drawFinish(); openDialog('end'); return; }
    if (game.map.death || known.has(mapId(game.map))) { draw(); result(); return; }
    const id = run;
    news = 'Adding up the scores…'; draw();
    soon(() => { if (id === run) { news = ''; result(); } });
  }
  function result() {
    const death = game.map.death, total = death ? 0 : score(s, me).total;
    const stars = death ? 0 : G.starsFor(total, houseNow());
    const all = read();
    const isDaily = game.kind === 'day' && !game.practice;
    let day = null;
    if (!game.counted) {
      game.counted = true; save();
      if (death) track('game_finished', kindName()); else track('game_finished', kindName(), total);
      const beatJuniper = !death && total > 0 && total >= houseNow().find((h) => h.id === 'juniper').score;
      all.game = G.addResult(all.game, game.map, game.moves, { daily: isDaily, beatJuniper });
      store.write(G.ID + ':stats', all.game);
      if (isDaily) {
        table.post({ name: profile.name, day: game.day, moves: game.moves, rules: game.map.rules.id, v: game.map.rules.v }, today());
        day = markDay(all.streak, game.day);
        all.streak = day.streak;
        store.write('streak', all.streak);
        if (day.gap >= 7) { all.site = { ...all.site, returns: (all.site.returns || 0) + 1 }; store.write('site', all.site); }
      }
    }
    const won = award(ALL, all, all.earned, today());
    if (won.fresh.length) store.write('badges', won.earned);
    sound.play(s.won === me ? 'cheer' : 'turn');
    showEnd({ total, stars, day, fresh: won.fresh, isDaily });
    draw();
  }
  function headline() {
    if (s.out.includes(me) && !net) return 'Your last land fell';
    if (s.won === me) return s.out.length === 2 ? 'The whole island is yours' : 'You won the island';
    return nameOf(s.won) + ' won this one';
  }
  // Phones have a share sheet. Everywhere else the result goes to the clipboard.
  const canShare = !!win.navigator.share && win.matchMedia('(pointer: coarse)').matches;
  const scoreLine = (total, stars) => total + ' points ' + '★'.repeat(stars) + '☆'.repeat(3 - stars);
  const lasted = () => (s.won === me ? 'Won in ' : 'Lasted ') + plural(s.round, 'round');
  const shareText = (total, stars) => G.NAME + ' ' + (game.map.death ? 'death match, ' + s.map.rules.name.replace(' rules', '') + ' rules' : game.kind === 'day' ? 'day ' + G.dayNumber(game.day) : 'free island') + '\n' + (game.map.death ? lasted() : scoreLine(total, stars)) + '\n' + headline() + (opts.link ? '\n' + opts.link : '');
  function showEnd({ total, stars, day, fresh, isDaily }) {
    const p = score(s, me).parts;
    const line = (t, n) => (n ? `<span>${t}</span><b>${n}</b>` : '');
    const sc = score(s, me);
    const beaten = houseNow().filter((h) => total >= h.score && total > 0).map((h) => h.name);
    let runLine = '';
    if (day && day.counted) {
      runLine = day.streak.run === 1 && day.streak.days > 1 ? 'A new streak starts today. You’ve now played on ' + plural(day.streak.days, 'day') + '.' : 'Your streak is ' + plural(day.streak.run, 'day') + '.';
      if (day.restUsed) runLine += ' ' + plural(day.restUsed, 'rest day') + ' covered the gap.';
      if (day.restEarned) runLine += ' You earned a rest day.';
    }
    const deeds = () => { let trades = 0, taken = 0; G.replay(game.map, game.moves, (a, m, b) => { if (m[0] === 'trade') trades++; if (m[0] === 'hit' && b.owner[m[2]] === me) taken++; }); return line('Rounds', s.round) + line('Lands you took', taken) + line('Rivals knocked out', s.beat[me]) + line('Sets of cards you traded', trades); };
    const top = game.map.death ? `<p>${s.won === me ? 'You’re the last one standing.' : 'Your rivals fight on without you.'}</p><div class="sum">${deeds()}</div>` : `<div class="stars" role="img" aria-label="${stars} of 3 stars">${[0, 1, 2].map((i) => L.starSvg(i < stars)).join('')}</div>
      <p>${beaten.length ? 'You matched or beat ' + beaten.join(' and ').replace(/ and (?=.* and )/g, ', ') + '.' : 'Match a house player’s score to earn a star.'}</p>
      <div class="sum">${line('Head start for moving first', p.start)}${line(plural(sc.lands, 'land'), p.lands)}${line(plural(sc.townCount, 'town'), p.towns)}${line('The crown', p.crown)}${line('Rivals knocked out', p.rivals)}${line('Finished early', p.early)}<span class="t">Your score</span><b class="t">${total}</b></div>`;
    $('end').innerHTML = `<div class="pop"><h2 id="endh">${headline()}</h2>
      ${top}
      ${fresh.slice(0, 3).map((b) => `<div class="got">${L.badgeSvg(true)}<p><b>${b.name}</b><br>${b.text}</p></div>`).join('')}
      ${fresh.length > 3 ? `<p>And ${plural(fresh.length - 3, 'more badge')} on the Badges page.</p>` : ''}
      ${runLine ? `<p>${runLine}</p>` : ''}
      <div class="row">${game.map.death ? '<button class="btn go" data-do="choose">Play another</button>' : '<button class="btn go" data-do="table">See the table</button>'}<button class="btn" data-do="share">${canShare ? 'Share' : 'Copy result'}</button></div>
      <div class="row"><button class="btn" style="flex:1" data-do="again">Play it again</button>${game.kind === 'day' ? '' : '<button class="btn" style="flex:1" data-do="today">Today’s</button>'}${game.map.death ? '' : '<button class="btn" style="flex:1" data-do="choose">Another game</button>'}</div>
      ${game.map.death ? '' : `<p class="note">${isDaily ? 'Your first try today is the one on the table. Playing it again is just for fun.' : 'This one was for fun, so it isn’t on the daily table.'}</p>`}</div>`;
    openDialog('end');
  }
  const openDialog = (id) => { const d = $(id); if (d.open) return; if (d.showModal) d.showModal(); else d.setAttribute('open', ''); };
  const closeDialogs = () => { for (const id of ['end', 'how', 'choose', 'log']) { const d = $(id); if (d.close) { if (d.open) d.close(); } else d.removeAttribute('open'); } };

  // ---- Drawing ----
  const percent = (c) => (c > 0 && c < 0.01 ? '1' : c < 1 && c > 0.99 ? '99' : Math.round(c * 100)) + '%';
  function prompt() {
    if (net && net.view.lost) return 'This match no longer exists.';
    if (net && net.trouble && !showing && !isRolling()) return 'The connection dropped. Trying again…';
    if (posting && !(rolling && fight)) return net.trouble ? 'The connection dropped. Trying again…' : rolling ? 'Rolling…' : 'Ending your turn…';
    if (fight && fight.stage !== 'done') return (fight.sides[0] === me ? 'You roll ' : call(fight.sides[0]) + ' rolls ') + fight.dice[0].length + ', ' + (fight.sides[1] === me ? 'you roll ' : fight.sides[1] === NEUTRAL ? 'the defenders roll ' : call(fight.sides[1]) + ' rolls ') + fight.dice[1].length + '…';
    if (rolling && fight) return rollWords(fight.was, fight.b, { lost: fight.lost[0], killed: fight.lost[1], left: fight.left, held: fight.held });
    if (mode === 'siege') return note || `You have ${s.troops[from]} left, ${call(s.owner[aim]).replace('The', 'the')} ${s.owner[aim] === NEUTRAL ? 'have' : 'has'} ${s.troops[aim]}. ${percent(forecast(s, from, aim).chance)} to take it if you keep rolling.`;
    if (s.over && news) return news;
    if (s.over) return headline() + '.' + (s.map.death || me > 2 ? '' : (net ? ' Your score: ' : ' Final score: ') + score(s, me).total + '.');
    if (busy && aim !== null) return says(s.seat, 'attacks', 'attack') + ' ' + place(s, aim) + (s.owner[aim] !== NEUTRAL && s.owner[aim] !== me ? ' of ' + nameOf(s.owner[aim]) + '’s' : '') + '.';
    if (net && busy && !showing) return (quiet ? quiet + '\n' : '') + waitWords();
    if (busy) return news || (s.seat === me ? 'Your turn.' : nameOf(s.seat) + ' is playing…');
    if (pick && pick.in) return (note || news ? (note || news) + '\n' : '') + pick.n + (pick.n === 1 ? ' moves' : ' move') + ' in, ' + (s.troops[from] + pick.max - pick.n) + (s.troops[from] + pick.max - pick.n === 1 ? ' stays' : ' stay') + ' behind.';
    if (mode === 'trade') return tradeWords();
    if (news) return news;
    if (mode === 'walls') return 'Tap one of your lands to give it high walls.';
    if (card !== null) return cardWords(card);
    if (s.muster > 0) return (note ? note + '\n' : '') + 'Place ' + plural(s.muster, 'troop') + ': tap your ' + myColor + 'lands.' + (note ? '' : '\n' + (last !== null && s.owner[last] === me ? facingWords(last, 'that land') : tradeNow() ? 'You can trade in three cards for ' + tradeWorth(s.trades) + ' more.' : borderWords()));
    if (pick) return 'Move ' + pick.n + ' of ' + s.troops[from] + '. ' + (s.troops[from] - pick.n) + ' stay' + (s.troops[from] - pick.n === 1 ? 's' : '') + ' behind.\n' + facingWords(pick.to, 'where they’re going');
    if (note) return note;
    if (mode === 'move') return 'Tap a joined land of yours to move there.';
    if (aim !== null) return percent(forecast(s, from, aim).chance) + ' to take it if you keep rolling. Each pair of dice costs the loser 1.';
    if (s.marches < 1) return s.moved ? 'No attacks left. End your turn.' : 'No attacks left. You can still move troops once.';
    if (from !== null) return 'Tap a lit land to attack it. The number is your chance of winning.';
    return landsOf(s, me).some((i) => targets(i).length) ? 'Pick a land to attack from' + (s.marches < 9 ? '. ' + plural(s.marches, 'attack') + ' left.' : ', or end your turn.') : 'Nothing can attack. End your turn.';
  }
  // What a card is, which land it names, and what it can do.
  function cardWords(i) {
    const c = hand()[i], info = s.map.rules.cards[kindOf(c)], l = landOf(c), power = powerOf(i);
    const land = l === null ? '' : s.owner[l] === me ? 'It names the lit land, which is yours: ' + TRADE.land + ' extra troops there if you trade it in.' : 'It names the lit land. Own that when you trade it in and ' + TRADE.land + ' extra troops go there.';
    return power ? info.name + ': ' + info.text + ' Tap it again to use it.' + (l === null ? '' : s.owner[l] === me ? '\nIts land is lit, and yours: +' + TRADE.land + ' there if you trade it in.' : ' Its land is lit.') : info.name + '. ' + (info.text ? info.text + ' ' : '') + land;
  }
  function tradeWords() {
    if (note) return note;
    const must = mustTrade(s) ? 'Your hand is full, so trade three in first. ' : '';
    if (!isSet()) return must + (chosen.length < TRADE.cards ? 'Choose ' + (TRADE.cards - chosen.length) + ' more.' : 'Not a set: you need three of a kind or one of each.');
    const n = bonus().length;
    return must + 'These bring ' + tradeWorth(s.trades) + ' troops' + (n ? ', plus ' + TRADE.land + ' on ' + (n === 1 ? 'the lit land you own.' : 'each lit land you own.') : '.') + ' Tap a card to swap it.';
  }
  function boardUi(st) {
    const can = new Set(), eager = new Set(), tags = new Map();
    const myTurn = !busy && !s.over && s.seat === me && st === s && !isRolling();
    if (myTurn) {
      for (const i of landsOf(s, me)) {
        if (mode === 'siege' ? i === aim : mode === 'in' ? i === pick.to : mode === 'move' ? i === from || joined(s, from, i) : mode === 'trade' ? false : mode === 'walls' || s.muster > 0 || targets(i).length || placesToGo(i).length) can.add(i);
        if (mode === null && s.muster === 0 && targets(i).length) eager.add(i);
      }
      if (mode === 'siege') can.add(aim);
      if (from !== null && !['move', 'in', 'siege'].includes(mode) && s.muster === 0) for (const n of targets(from)) {
        const c = forecast(s, from, n).chance;
        can.add(n);
        tags.set(n, { kind: c >= 0.5 ? 'win' : 'lose', text: percent(c) });
      }
    }
    // Your border is marked whenever you're deciding where troops should stand, not while you aim or fight.
    const border = myTurn && (mode === 'in' || (!fight && mode !== 'siege' && (from === null || mode === 'move')));
    const borderLabel = (i) => { const { open, rivals } = facing(s, i), who = rivals.map(([o]) => nameOf(o)).concat(open ? 'open land' : []); return who.length ? ', on your border with ' + who.join(' and ') : ', behind your border'; };
    const label = (i) => {
      const what = i === s.map.crown ? ', the crown' : s.map.homes.includes(i) ? ', a keep' : s.map.towns.has(i) ? ', a town' : s.map.hills.has(i) ? ', a hill' : '';
      const g = tags.get(i);
      return (st.owner[i] === NEUTRAL ? 'Open land' : st.owner[i] === me ? 'Your land' : nameOf(st.owner[i]) + '’s land') + what + ', ' + plural(st.troops[i], 'troop') + (border && st.owner[i] === me ? borderLabel(i) : '') + (g ? ', ' + g.text + ' chance to win' : '');
    };
    const named = new Map();
    if (myTurn) for (const i of mode === 'trade' ? chosen : card === null ? [] : [card]) { const l = landOf(hand()[i]); if (l !== null) named.set(l, s.owner[l] === me); }
    return { named, border, can, eager, tags, from, flash, label, arrow: pick && pick.in && !fight ? [from, pick.to] : arrow, fight, me, quiet: calm || s.muster > 0 || mode === 'trade' };
  }
  // What the board shows: the troops before a roll until the dice settle, and your move as you size it.
  function shownState() {
    if (fight && fight.stage !== 'done') return fight.was;
    if (!pick) return s;
    const troops = s.troops.slice();
    if (pick.in) { troops[pick.to] = pick.n; troops[from] += pick.max - pick.n; return { ...s, troops }; }
    troops[from] -= pick.n; troops[pick.to] += pick.n;
    return { ...s, troops };
  }
  function drawPlay() {
    const yours = s.seat === me && !s.over, st = shownState(), going = isRolling();
    const now = fight && fight.stage !== 'done' ? fight.was.seat : s.seat;
    // Points in a match of rounds, lands in a death match, and how many cards each side holds.
    const count = (i) => (s.map.death ? landsOf(st, i).length : score(st, i).total), unit = (n) => (s.map.death ? plural(n, 'land') : n + ' points');
    $('sides').innerHTML = L.SIDES.map((_, i) => `<div role="group" aria-label="${nameOf(i)}, ${unit(count(i))}, ${plural(st.hands[i].length, 'card')}" class="side s${i}${now === i && !s.over ? ' now' : ''}${st.out.includes(i) ? ' gone' : ''}"><i>${L.flagSvg(i)}${st.hands[i].length ? `<em>${st.hands[i].length}</em>` : ''}</i><span>${nameOf(i)}</span><b>${count(i)}</b></div>`).join('');
    const ui = boardUi(pick ? s : st);
    board.draw(st, ui);
    if (!(fight && fight.stage !== 'done')) flash = null;
    $('say').textContent = prompt();
    const cardsNow = hand();
    const battle = !pick && !s.over && (fight || aim !== null);
    const cards = cardsNow.length && !pick && !battle ? '<div class="hand">' + cardsNow.map((c, i) => { const info = s.map.rules.cards[kindOf(c)], own = landOf(c) !== null && s.owner[landOf(c)] === me; return `<button data-card="${i}" ${yours && !busy ? '' : 'disabled'} aria-pressed="${card === i || chosen.includes(i)}" aria-label="${info.name}. ${info.text || ''}${own ? ' You own its land.' : ''}">${L.cardSvg(kindOf(c))}${own ? `<em>+${TRADE.land}</em>` : ''}</button>`; }).join('') + '</div>' : '';
    let row = '';
    if (pick) row = `<div class="count"><button data-do="less" aria-label="One fewer" ${pick.n < 2 ? 'disabled' : ''}>−</button><input id="many" type="range" min="1" max="${pick.max}" value="${pick.n}" aria-label="How many troops ${pick.in ? 'move in' : 'to move'}"><button data-do="more" aria-label="One more" ${pick.n >= pick.max ? 'disabled' : ''}>+</button></div>`;
    else if (battle) row = fight && fight.stage === 'done' ? pairView(fight) : fight ? sheet(fight.was, fight.a, fight.b) : sheet(s, from, aim);
    else if (!s.over) {
      const left = yours ? s.marches : 0, charms = yours ? (s.six ? '<span class="then">Loaded die ready</span>' : '') + (s.still ? '<span class="then">Gust ready</span>' : '') : '';
      const pips = s.map.marches < 9 ? `<span class="left" role="img" aria-label="${plural(left, 'attack')} left">Attacks${Array.from({ length: s.map.marches }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</span>` : charms || !s.map.rules.lands ? '' : `<span class="left">${cardsNow.length ? 'Next set: ' + tradeWorth(s.trades) + ' troops' : 'Take a land to draw a card'}</span>`;
      row = yours ? pips + charms : `<span class="left">${L.flagSvg(now < 0 ? 0 : now)}${now === me ? 'Your' : nameOf(now) + '’s'} turn${net && net.core.computer[now] && net.core.gone[now] === false ? ', played by the computer' : ''}</span>`;
    }
    $('dice').innerHTML = row + cards;
    $('dice').className = battle ? 'dice battle' : 'dice';
    let main;
    if (net && s.over) main = '<button class="btn go" data-do="result">See the result</button>';
    else if (net && busy && !showing) main = net.core.computer[me] ? '<button class="btn go" data-do="comeback">Take my seat back</button>' : !posting && net.canCover(s.seat) ? `<button class="btn" data-do="log" ${log.length ? '' : 'disabled'}>Last battles</button><button class="btn go" data-do="cover">Let the computer play</button>` : `<button class="btn" data-do="log" ${log.length ? '' : 'disabled'}>Last battles</button><button class="btn go" disabled>${posting ? 'One moment' : whose(s.seat)[0].toUpperCase() + whose(s.seat).slice(1) + ' turn'}</button>`;
    else if (posting && !(rolling && rolling.auto)) main = '<button class="btn go" disabled>Rolling…</button>';
    else if (s.over) main = '<button class="btn go" data-do="result">See the result</button>' + (game.kind === 'day' ? '<button class="btn" data-do="choose">Another game</button>' : '<button class="btn" data-do="today">Today’s island</button>');
    else if (busy) main = '<button class="btn go" data-do="hurry">' + (net ? 'Skip ahead' : 'Skip to my turn') + '</button>';
    else if (rolling && rolling.auto) main = '<button class="btn" data-do="stop">Stop</button><button class="btn go" data-do="settle">Skip ahead</button>';
    else if (going) main = '<button class="btn go" data-do="settle">Skip the roll</button>';
    else if (pick) main = `${pick.in ? '' : '<button class="btn" data-do="back">Back</button>'}<button class="btn go" data-do="send">${sendWords()}</button>`;
    else if (mode === 'trade') main = (mustTrade(s) ? '' : '<button class="btn" data-do="back">Back</button>') + `<button class="btn go" data-do="trade" ${isSet() ? '' : 'disabled'}>Trade for ${tradeWorth(s.trades)} troops</button>`;
    else if (aim !== null) main = `<button class="btn" data-do="${mode === 'siege' ? 'stop' : 'back'}">${mode === 'siege' ? 'Stop' : 'Back'}</button><button class="btn" data-do="finish">Roll to the end</button><button class="btn go" data-do="attack">${mode === 'siege' ? 'Roll again' : 'Roll'}</button>`;
    else {
      main = past.length || !log.length ? `<button class="btn" data-do="undo" ${past.length ? '' : 'disabled'}>Undo</button>` : '<button class="btn" data-do="log">Last battles</button>';
      if (mode === null && from === null && tradeNow()) main += `<button class="btn deal" data-do="deal">Trade +${tradeWorth(s.trades)}</button>`;
      if (s.muster > 0) main += last !== null ? '<button class="btn go" data-do="rest">Put the rest here</button>' : '<button class="btn go" disabled>Place troops</button>';
      else if (mode === 'move') main += '<button class="btn" data-do="back">Back</button><button class="btn go" disabled>Tap where to</button>';
      else {
        if (from !== null && placesToGo(from).length) main += '<button class="btn" data-do="move">Move troops</button>';
        main += '<button class="btn go" data-do="end">End turn</button>';
      }
    }
    $('acts').innerHTML = main;
  }
  const side = (o) => (o === NEUTRAL ? 'Defenders' : nameOf(o));
  const tint = (o) => (o === NEUTRAL ? 'open' : 's' + o);
  // Before a roll: what each side rolls, and every reason why.
  function sheet(st, a, b) {
    const f = forecast(st, a, b), sides = [st.owner[a], st.owner[b]], best = Math.min(f.troops, st.map.duel.defend);
    const title = [f.dice[0], f.dice[1]].map((n, k) => side(sides[k]) + ': ' + n + (n === 1 ? ' die' : ' dice') + (k && n > best ? ', best ' + best + (best === 1 ? ' counts' : ' count') : ''));
    return '<div class="sheet">' + factors(st, a, b).map((l, k) => `<div class="${tint(sides[k])}"><b>${title[k]}</b>${l.length ? l.map((x) => `<span>${x.icon || ''}${x.text}</span>`).join('') : '<span>No adjustments</span>'}</div>`).join('') + '</div>';
  }
  // After a roll: which dice met, who won each pair, and which didn't count.
  function pairView(f) {
    const [A, D] = f.sides, spare = [f.dice[0].slice(f.pairs.length), f.dice[1].slice(f.pairs.length)], win = (o) => (o === me ? 'you win' : o === NEUTRAL ? 'they win' : side(o) + ' wins');
    const die = (n, o, dim) => `<i class="${dim ? 'dim' : ''}">${L.dieSvg(n, o)}</i>`;
    return `<div class="pairs">${f.pairs.map((p) => `<div role="group" aria-label="${p.a} against ${p.d}, ${win(p.won ? A : D)}"><span>${die(p.a, A, !p.won)}${die(p.d, D, p.won)}</span><b class="${tint(p.won ? A : D)}">${p.a === p.d ? 'tie, ' : ''}${win(p.won ? A : D)}</b></div>`).join('')}${spare.flat().length ? `<div class="spare"><span>${spare[0].map((n) => die(n, A, true)).join('')}${spare[1].map((n) => die(n, D, true)).join('')}</span><b>didn’t count</b></div>` : ''}</div>`;
  }
  function drawTable() {
    const mine = table.day(today());
    // The house plays by the rules your own try was played by.
    const map = G.dailyMap(today(), (mine && G.rulesOf(mine)) || (game.kind === 'day' && !game.practice ? game.map.rules : CLASSIC));
    if (!known.has(mapId(map)) && !opts.fast) { $('page').innerHTML = '<h2>Today’s table</h2><p>Adding up the scores…</p>'; soon(() => { houseFor(map); if (!stopped && view === 'table') draw(); }); return; }
    const rows = rank(houseFor(map).concat(mine ? [{ name: mine.name, about: 'you', score: mine.score, you: true }] : []));
    const past = table.history().filter((h) => h.day !== today()).slice(0, 7);
    $('page').innerHTML = `<h2>Today’s table</h2>
      <ol class="list">${rows.map((r) => `<li class="${r.you ? 'you' : ''}"><span class="n">${r.place}</span><span><b>${r.name}</b><small>${r.you ? 'You' : 'House player, ' + r.about}</small></span><span class="p">${r.score}</span></li>`).join('')}</ol>
      ${mine ? '' : '<p>Finish today’s island to take your seat.</p>'}
      <p class="note">House players are the computer. They played your seat on this same island, with the same dice waiting. This table is only on this device.</p>
      <h3>Your table name</h3><div class="row"><p class="btn" style="flex:1;display:flex;align-items:center" id="tname">${profile.name}</p><button class="btn" data-do="name">Pick another</button></div>
      <p class="note">Names are picked from a list, so nobody has to share a real one.</p>
      ${past.length ? '<h3>Your last scores</h3><ol class="list">' + past.map((h) => `<li><span>Day ${G.dayNumber(h.day)}</span><span class="p">${h.score}</span></li>`).join('') + '</ol>' : ''}`;
  }
  function drawBadges() {
    const all = read(), st = all.streak, v = viewStreak(st, today());
    const now = dayIndex(today());
    const played = new Set(st.played);
    const list = (defs) => '<ul class="badges">' + progress(defs, all, all.earned).map((b) => `<li>${L.badgeSvg(b.done)}<b>${b.name}</b>${b.text}${b.done || b.goal === 1 ? '' : `<span>${b.now} of ${b.goal}</span><span class="bar"><i style="width:${(100 * b.now) / b.goal}%"></i></span>`}</li>`).join('') + '</ul>';
    $('page').innerHTML = `<h2>Your streak</h2>
      <div class="facts"><div><b>${v.run}</b>streak</div><div><b>${st.longest}</b>longest</div><div><b>${st.days}</b>days played</div><div><b>${st.rest - v.resting}</b>rest days</div></div>
      <div class="dots" role="img" aria-label="The last 14 days">${Array.from({ length: 14 }, (_, i) => { const k = fromIndex(now - 13 + i); return `<i class="${played.has(k) ? 'on' : ''}${i === 13 ? ' today' : ''}"></i>`; }).join('')}</div>
      <p class="note">Miss a day and a rest day covers it by itself. Every ${REST_EVERY} days in a row earns another, up to ${REST_MAX}. Days played never goes down.</p>
      <h2>${G.NAME} badges</h2>${list(G.BADGES)}<h2>Boredknightly badges</h2>${list(SITE_BADGES)}`;
  }
  function drawRules() {
    const { rules, death } = game.map;
    $('page').innerHTML = `<h2>How to play</h2><p class="note">These are the rules of the game you’re in: ${rules.name.replace(' rules', '')} rules, ${death ? 'death match' : game.map.rounds + ' rounds'}.</p>${listHtml(rulesFor(rules, death))}<h3>The cards</h3>${listHtml(cardRules(rules))}
      ${net ? `<h3>Playing online</h3>${listHtml(ONLINE_RULES)}<div class="row"><button class="btn" style="flex:1" data-do="sound">Sound is ${profile.sound ? 'on' : 'off'}</button></div>` : `<h3>Other ways to play</h3>${listHtml(WAYS)}<button class="btn" data-do="choose">Choose a game</button>
      <h3>A new island every day</h3><p>Everyone gets the same island and rivals, and the same rolls waiting in the same order. Mondays are calm and Sundays are a storm. The three starts are always the same shape.</p>
      <p>Free islands and death matches are just for fun, so play as many as you like. Today’s island keeps your place while you’re away.</p>
      <div class="row"><button class="btn" style="flex:1" data-do="sound">Sound is ${profile.sound ? 'on' : 'off'}</button></div>
      ${store.works ? '' : '<p class="note">This browser isn’t saving, so your progress ends when you close the page.</p>'}`}`;
  }
  // The players, how to get back here, and the way out.
  const status = (i) => { const p = net.view.people.find((x) => x.seat === i); return s.out.includes(i) ? 'Knocked out' : !p ? 'The computer' : net.core.gone[i] ? 'Left, so the computer plays' : net.core.computer[i] ? 'Away, so the computer plays' : i === me ? 'You' : net.away(i) > AWAY ? 'Not here right now' : 'Here'; };
  const seatRow = (i, end) => `<li class="${i === me ? 'you' : ''}"><span class="n">${L.flagSvg(i)}</span><span><b>${i === me && net.view.people.find((x) => x.seat === i) ? net.view.people.find((x) => x.seat === i).name : nameOf(i)}</b><small>${status(i)}</small></span><span class="p">${end}</span></li>`;
  const tallyOf = (i) => (s.map.death ? plural(landsOf(s, i).length, 'land') : score(s, i).total);
  function drawMatch() {
    $('choose').innerHTML = `<div class="pop"><h2>Match ${net.code}</h2><p>${s.map.rules.name.replace(' rules', '')} rules, ${s.map.death ? 'death match' : s.map.rounds + ' rounds'}.</p>
      <ol class="list">${[0, 1, 2].map((i) => seatRow(i, tallyOf(i))).join('')}</ol>
      <p class="note">There’s no clock. Close the page whenever you like: the match waits two weeks, and this link brings you back to it on this device.</p>
      <button class="btn go" data-do="close">Back to the map</button>
      <div class="row"><button class="btn" style="flex:1" data-do="matchlink">Copy the link</button>${me < 3 && !s.over && !net.core.gone[me] ? `<button class="btn" style="flex:1" data-do="leave">${leaving ? 'Tap again to leave' : 'Leave for good'}</button>` : ''}</div></div>`;
  }
  let leaving = false;
  function drawFinish() {
    const order = [0, 1, 2].sort((a, b) => (b === s.won) - (a === s.won) || s.out.includes(a) - s.out.includes(b) || (s.map.death ? landsOf(s, b).length - landsOf(s, a).length : score(s, b).total - score(s, a).total));
    const next = net.view.next;
    $('end').innerHTML = `<div class="pop"><h2 id="endh">${headline()}</h2>
      <p>${s.map.death ? 'It took ' + plural(s.round, 'round') + '.' : 'The most points after ' + plural(s.round, 'round') + ' wins.'}</p>
      <ol class="list">${order.map((i) => seatRow(i, tallyOf(i))).join('')}</ol>
      ${me < 3 ? `<button class="btn go" data-do="rematch">${next ? 'Join the next match' : 'Play again'}</button>` : ''}
      <div class="row"><button class="btn" style="flex:1" data-do="close">See the map</button><button class="btn" style="flex:1" data-do="solo">Play on your own</button></div>
      ${me < 3 ? '<p class="note">Online matches don’t count toward your streak or badges.</p>' : ''}</div>`;
  }
  function draw() {
    const v = viewStreak(read().streak, today());
    // Classic goes without saying. The round is its own piece, so a narrow phone never cuts it off.
    const omen = game.map.rules === OMEN, name = net ? (omen ? 'Omen match' : 'Match') + ' ' + net.code : game.kind === 'day' ? 'Day ' + G.dayNumber(game.day) : game.map.death ? (omen ? 'Omen death match' : 'Death match') : omen ? 'Omen island' : 'Free island';
    $('sub').innerHTML = `<b>${name}</b><i>&nbsp;· round ${s.round}${s.map.death ? '' : '/' + s.map.rounds}</i>`;
    $('run').innerHTML = L.flameSvg() + `<span>${v.run}</span>`;
    $('run').setAttribute('aria-label', plural(v.run, 'day') + ' in a row. See your streak and badges');
    $('play').hidden = view !== 'play';
    $('page').hidden = view === 'play';
    $('back').hidden = view === 'play';
    for (const b of root.querySelectorAll('header button')) { if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    if (net) { $('run').hidden = true; root.querySelector('[data-view=table]').hidden = true; if (opts.title) opts.title(s.over ? 'Match over' : s.seat === net.me ? 'Your turn' : nameOf(s.seat) + '’s turn'); }
    if (view === 'play') drawPlay();
    else ({ table: drawTable, badges: drawBadges, rules: drawRules })[view]();
  }
  // On a short phone the map and the buttons don't fit under the header, so the page moves down to them.
  function frame() {
    const over = view === 'play' ? $('play').getBoundingClientRect().bottom + win.scrollY - win.innerHeight : 0;
    win.scrollTo(0, Math.max(0, Math.min(over, 130)));
  }
  const show = (v) => { view = v; closeDialogs(); draw(); if (!opts.fast) frame(); };
  // Choosing a game: today's island is one tap, and a game of your own remembers how you last set it up.
  const STYLES = { end: { death: 'Death match', rounds: CLASSIC.modes.rounds.rounds + ' rounds' }, rules: { classic: 'Classic', omen: 'Omen rules' }, level: LEVELS };
  const setup = () => ({ end: 'death', rules: 'classic', level: 2, ...store.read(G.ID + ':setup', {}) });
  function drawChoose() {
    const now = setup(), left = aside(), mine = game.kind === 'free' && !s.over && game.moves.length;
    const group = (name, title, about) => `<fieldset><legend>${title}</legend><div class="opts">${Object.entries(STYLES[name]).map(([v, t]) => `<button class="btn" data-set="${name}" data-to="${v}" aria-pressed="${String(now[name]) === v}">${t}</button>`).join('')}</div>${about ? `<p class="note">${about}</p>` : ''}</fieldset>`;
    const kept = mine ? null : left;
    $('choose').innerHTML = `<div class="pop"><h2>Choose a game</h2>
      <button class="btn go day" data-do="today">Today’s island<small>${table.day(today()) ? 'Played today. Go again for fun.' : CLASSIC.modes.rounds.rounds + ' rounds, the same for everyone'}</small></button>
      ${kept ? `<button class="btn day" data-do="resume">Carry on your ${kept.death ? 'death match' : 'free island'}<small>${G.rulesOf(kept) === OMEN ? 'Omen' : 'Classic'} rules, ${LEVELS[kept.level]} rivals</small></button>` : ''}
      ${opts.friends ? '<button class="btn day" data-do="friends">Play with friends<small>Send a link. 2 or 3 people, each on their own screen</small></button>' : ''}
      <h3>Or set up your own</h3>
      ${group('end', 'How it ends', now.end === 'death' ? 'No round limit. The last one standing wins.' : 'The most points at the end wins.')}
      ${group('rules', 'Rules', (now.rules === 'omen' ? OMEN : CLASSIC).about)}
      ${group('level', 'Rivals', now.level < 2 ? 'Still learning.' : now.level > 4 ? 'They think ahead. Good luck.' : '')}
      <button class="btn go" data-do="start">Start ${now.end === 'death' ? 'the death match' : 'a free island'}</button>
      ${kept || mine ? `<p class="note">Starting a new one ends the ${(kept || game.map).death ? 'death match' : 'free island'} you have going.</p>` : ''}
      <button class="btn" data-do="close">Not now</button></div>`;
  }
  const askGame = () => { closeDialogs(); leaving = false; if (net) drawMatch(); else drawChoose(); openDialog('choose'); };
  function startNew() {
    const { end, rules, level } = setup(), death = end === 'death', set = rules === 'omen' ? OMEN : CLASSIC;
    let n = store.read(G.ID + ':free', 0) + 1;
    while (!readsWell(G.freeMap(n, level, set, death))) n++;
    store.write(G.ID + ':free', n);
    if (game.kind === 'day') hold();
    store.write(G.ID + ':aside', null);
    open(free(n, level, set, death)); show('play');
  }

  // Dragging redraws the numbers but leaves the slider alone, so your thumb keeps hold of it.
  const sendWords = () => (pick.in ? 'Move ' + pick.n + ' in' : 'Move ' + plural(pick.n, 'troop'));
  function size(by, to = pick.n + by) {
    fight = null; note = '';
    pick.n = Math.max(1, Math.min(pick.max, to));
    if (by) return draw();
    board.draw(shownState(), boardUi(s)); $('say').textContent = prompt(); root.querySelector('[data-do=send]').textContent = sendWords();
    root.querySelector('[data-do=less]').disabled = pick.n < 2; root.querySelector('[data-do=more]').disabled = pick.n >= pick.max;
    return undefined;
  }
  const DO = {
    undo, end: endTurn, attack: () => assault(false), hurry: () => { hurry = true; if (nudge) nudge(true); }, settle: () => { if (rolling) rolling.skip = true; if (nudge) nudge(true); }, finish: () => assault(true),
    stop: () => {
      if (rolling) { rolling.stop = true; if (nudge) nudge(true); return; }
      if (mode !== 'siege') return; const a = from; doMove(['stop']); clear(); tally = null; fight = null; news = ''; if (targets(a).length) from = a; draw();
    },
    back: () => { const f = from; clear(); if (f !== null && targets(f).length) from = f; draw(); },
    less: () => size(-1), more: () => size(1),
    send: () => {
      if (!pick) return; const { to, n } = pick, a = from, moveIn = pick.in; clear(); fight = null; news = '';
      // Then carry on from whichever of the two lands can still attack.
      if (moveIn) { doMove(['in', n]); from = targets(to).length ? to : targets(a).length ? a : null; offer(); sound.play('add'); draw(); return; }
      doMove(['go', a, to, n]); flash = to; sound.play('add'); draw(); },
    log: () => { $('log').innerHTML = `<div class="pop"><h2>Your rivals’ battles</h2><ul class="log">${log.map((l) => `<li class="${l.yours ? 'me' : ''}">${l.text}${l.rolls ? `<small>${l.rolls.join('<br>')}</small>` : ''}</li>`).join('')}</ul><button class="btn go" data-do="close">Back to the map</button></div>`; openDialog('log'); },
    rest: () => { if (last !== null && s.muster > 0) { doMove(['add', last, s.muster]); flash = last; last = null; sound.play('add'); draw(); } },
    move: () => { const f = from; clear(); fight = null; news = ''; from = f; mode = 'move'; draw(); },
    today: () => { openToday(); show('play'); },
    result: () => { if (net) { drawFinish(); openDialog('end'); } else finish(); },
    cover: async (b) => { b.disabled = true; try { await net.cover(s.seat); } catch { draw(); } },
    comeback: async (b) => { b.disabled = true; quiet = ''; try { await net.back(); } catch { draw(); } },
    leave: async (b) => { if (!leaving) { leaving = true; drawMatch(); return; } b.disabled = true; try { await net.quit(); opts.left(); } catch { leaving = false; drawMatch(); } },
    rematch: async (b) => { b.disabled = true; b.textContent = 'Setting it up…'; try { await opts.rematch(); } catch { b.disabled = false; b.textContent = 'Couldn’t do that. Try again'; } },
    solo: () => opts.solo(), friends: () => opts.friends(),
    matchlink: (b) => copy(opts.link, b),
    table: () => show('table'), choose: askGame, start: startNew, resume: () => { openAside(); show('play'); }, close: closeDialogs,
    deal: () => { fight = null; news = ''; startTrade(); draw(); }, trade,
    again: () => { open(game.kind === 'day' ? daily(true) : free(game.n, game.level, game.map.rules, game.map.death)); show('play'); },
    name: () => { profile.name = pickName(); store.write('profile', profile); draw(); },
    sound: () => { profile.sound = !profile.sound; store.write('profile', profile); draw(); sound.play('add'); },
    begin: () => { store.write('met', true); closeDialogs(); if (!opts.fast) frame(); },
    share: (b) => {
      const total = score(s, me).total, text = shareText(total, game.map.death ? 0 : G.starsFor(total, houseNow()));
      if (canShare) { win.navigator.share({ text }).catch(() => {}); return; }
      copy(text, b);
    },
  };
  function copy(text, b) {
    const say = (t) => { b.textContent = t; };
    try { win.navigator.clipboard.writeText(text).then(() => say('Copied'), () => say('Couldn’t copy')); } catch { say('Couldn’t copy'); }
  }
  function onClick(e) {
    const b = e.target.closest('[data-do],[data-view],[data-card],[data-land],[data-set]');
    if (!b) {
      const svg = view === 'play' && e.target.closest('#board') && $('board').querySelector('.live');
      if (svg && svg.getScreenCTM) { const p = new win.DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()), i = board.nearest(p.x, p.y); if (i !== null || nudge) tapLand(i); }
      return;
    }
    if (b.disabled) return;
    const d = b.dataset;
    if (d.do) DO[d.do](b);
    else if (d.view) show(d.view);
    else if (d.card) playCard(+d.card);
    else if (d.set) { store.write(G.ID + ':setup', { ...setup(), [d.set]: d.set === 'level' ? +d.to : d.to }); drawChoose(); root.querySelector(`[data-to="${d.to}"]`).focus(); }
    else if (d.land !== undefined) tapLand(+d.land);
  }
  const onInput = (e) => { if (e.target.id === 'many' && pick) size(0, +e.target.value); };
  function onKey(e) {
    const l = e.target.closest && e.target.closest('[data-land]');
    if (l && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tapLand(+l.dataset.land); }
  }
  const ears = [['click', onClick], ['input', onInput], ['keydown', onKey]];
  for (const [name, fn] of ears) root.addEventListener(name, fn);
  // Leaving the page: whatever is still playing out stops where it is. Every move is already saved.
  let stopped = false;
  function stop() { stopped = true; if (net) { unhear(); net.stop(); } run++; if (nudge) nudge(true); closeDialogs(); for (const [name, fn] of ears) root.removeEventListener(name, fn); }

  const unhear = net ? net.listen(noticed) : null;
  if (net) openOnline(); else resume();
  // Closed during the last moments of a game: it still counts.
  if (net) draw(); else if (s.over && !game.counted) finish(); else draw();
  if (!opts.fast) frame();
  if (!store.read('met', false)) {
    $('how').innerHTML = `<div class="pop"><h2>Take the island</h2>${listHtml(firstRules(net ? me : 0, myColor, game.map.death))}<p class="note">The question mark has every rule. ${net ? 'Tap the line under the name to see who’s playing.' : 'Tap the line under the name for a death match or Omen rules.'}</p><button class="btn go" data-do="begin">Start playing</button></div>`;
    openDialog('how');
  }
  return { stop, get state() { return s; }, get game() { return game; }, get busy() { return busy; }, tapLand, endTurn, DO, show, store };
}
