// The page: draws the match, takes taps, and talks to the shared system (streaks, badges, scores).
import { dayIndex, dayKey, fromIndex } from '../daily/day.js';
import { makeStore } from '../daily/store.js';
import { loadProfile, pickName } from '../daily/profile.js';
import { markDay, newStreak, REST_EVERY, REST_MAX, viewStreak } from '../daily/streak.js';
import { award, progress, SITE_BADGES } from '../daily/achievements.js';
import { makeLocalTable, rank } from '../daily/table.js';
import { makeSound } from '../daily/sound.js';
import { BURGERS, DISTRICTS, DRAWS, inDistrict, SPACES } from './board.js';
import { BLOCK, CLASSIC_NEWS, NEWS } from './cards.js';
import { act, actor, BANK, bare, buildCost, canBuild, fairDeal, half, hasSet, isClassic, liftCost, lotsOf, lowestBid, popSides, priceOf, rentParts, rentOf, round5, valueOf, ways, worthOf, YOU } from './engine.js';
import { dealGain, STYLES, think } from './minds.js';
import * as G from './game.js';
import * as L from './look.js';
import { boomStrip, firstRules, listHtml, rulesFor, usd } from './rules.js';
import { PAGE } from './page.js';

const NAMES = ['You', 'Rust', 'Gold'];
const nameOf = (k) => NAMES[k];
const says = (k, one, many) => NAMES[k] + ' ' + (k === YOU ? many : one);
const whose = (k) => (k === YOU ? 'your' : NAMES[k] + '’s');
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const placeName = (i) => SPACES[i].name;
const the = (i) => (SPACES[i].kind === 'burger' ? 'a Quick Cali Burger' : SPACES[i].kind === 'draw' ? SPACES[i].name : SPACES[i].name);

// Starts the game inside `root` and returns what the page needs to stop it again.
// opts: storage, today, link (added to a shared result), track (told when a match starts and ends), and for tests, fast.
export function start(root, opts = {}) {
  root.innerHTML = PAGE;
  const win = root.ownerDocument.defaultView, $ = (id) => root.querySelector('#' + id);
  const track = opts.track || (() => {}), today = opts.today || (() => dayKey());
  const store = makeStore(opts.storage), profile = loadProfile(store), sound = makeSound(() => profile.sound), table = makeLocalTable(store, G.ID, G.referee);
  const calm = opts.fast || win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ALL = SITE_BADGES.concat(G.BADGES);
  const board = L.makeBoard($('board'), () => win.matchMedia('(min-width: 820px)').matches);
  // Which piece is yours. It changes how the board looks and nothing else, so you can swap in the middle of a match.
  const myPiece = () => L.piecesFor(store.read(G.ID + ':piece', 'car'))[0];
  const picker = () => `<fieldset class="pieces"><legend>Pick your piece</legend><div>${L.PIECES.map((p) => `<button data-piece="${p.id}" aria-label="${p.name}" aria-pressed="${p.id === myPiece()}">${L.pieceSvg(p.id)}<small>${p.name}</small></button>`).join('')}</div></fieldset>`;
  board.pieces(L.piecesFor(myPiece()));
  // A pause that Skip can cut short.
  let nudge = null;
  const wait = (ms) => new Promise((done) => {
    if (opts.fast || hurry) { setTimeout(done, 0); return; }
    const end = () => { clearTimeout(clock); if (nudge === end) nudge = null; done(); }, clock = setTimeout(end, ms);
    nudge = end;
  });

  let view = 'play', game = null, s = null, shown = null, busy = false, hurry = false, run = 0, rolled = false, news = [], log = [], scene = null, marks = [], dots = [], dice = null, limit = null, bid = null, trade = null, sheet = null, sheetNote = '', stopped = false,
    deltas = [null, null, null], held = null, went = 7;

  const read = () => ({ streak: store.read('streak', newStreak()), site: store.read('site', { returns: 0 }), game: { ...G.newStats(), ...store.read(G.ID + ':stats', {}) }, earned: store.read('badges', {}) });

  // ---- Starting, saving and coming back ----
  const daily = (practice) => ({ kind: 'day', day: today(), practice, setup: G.dailySetup(today()) });
  const free = (n, mode, level) => ({ kind: 'free', n, mode, level, setup: G.freeSetup(n, mode, level) });
  const modeOf = () => game.setup.mode;
  function open(next, moves = [], counted = false) {
    game = { ...next, moves: moves.slice(), counted };
    s = moves.length ? G.replay(game.setup, game.moves) : G.begin(game.setup);
    shown = s; held = s.cash.slice(); busy = false; hurry = false; rolled = false; news = []; log = []; scene = null; marks = []; dots = []; dice = null; limit = null; bid = null; trade = null; deltas = [null, null, null]; run++;
    board.place(s.at); save();
    if (!s.over && G.theirs(s)) advance();
  }
  function save() {
    const { kind, day, practice, n, mode, level, moves, counted, setup } = game;
    store.write(G.ID + ':now', { kind, day, practice, n, mode, level, moves, counted, v: G.versionOf(setup.mode) });
  }
  const fits = (h) => h && h.v === G.versionOf(h.kind === 'day' ? 'boom' : h.mode);
  // Leaving a match for another one keeps its place: today's in one spot, your own in another.
  const kept = () => { const h = store.read(G.ID + ':held', null); return fits(h) && h.day === today() && !table.day(today()) ? h : null; };
  const aside = () => { const h = store.read(G.ID + ':aside', null); return fits(h) ? h : null; };
  function hold() {
    if (s.over || !game.moves.length || game.practice) return;
    store.write(G.ID + (game.kind === 'day' ? ':held' : ':aside'), store.read(G.ID + ':now', null));
  }
  function openToday() {
    if (game.kind === 'day' && game.day === today() && !s.over) return;
    hold();
    const h = kept();
    try { if (h) { open(daily(false), h.moves); return; } } catch { /* start it again */ }
    open(daily(!!table.day(today())));
  }
  function openAside() {
    const h = aside(); if (!h) return;
    hold();
    try { open(free(h.n, h.mode, h.level), h.moves); store.write(G.ID + ':aside', null); } catch { store.write(G.ID + ':aside', null); }
  }
  function resume() {
    const now = store.read(G.ID + ':now', null), done = !!table.day(today());
    try {
      if (fits(now) && now.kind === 'free') { open(free(now.n, now.mode, now.level), now.moves, now.counted); return; }
      if (fits(now) && now.kind === 'day' && now.day === today() && (now.practice || now.counted === done)) { open(daily(now.practice), now.moves, now.counted); return; }
    } catch { /* an old save that no longer fits: start fresh */ }
    open(daily(done));
  }

  // ---- Telling what happened, one beat at a time ----
  const line = (t, me = false, small = false) => { news.push({ t, me, small }); log.push({ text: t, me }); };
  // What to say when it's your turn: what touched you, or else the last thing that mattered.
  const gist = () => { const big = news.filter((x) => !x.small), yours = big.filter((x) => x.me); return (yours.length ? yours.slice(-2) : big.slice(-1)).map((x) => x.t).join(' '); };
  const dotsIn = (was, next) => (was.R.booms ? DISTRICTS.map((_, d) => [d, next.heat[d] - was.heat[d]]).filter(([d, n]) => n && was.mood[d] === 'steady' && next.mood[d] === 'steady') : []);
  // The same in words, for a district that just changed: how many dots it has, and what's next.
  const dotWords = (was, next, i) => { const d = SPACES[i].d, hit = SPACES[i].kind === 'hood' && dotsIn(was, next).find(([x]) => x === d); return !hit ? '' : ` ${DISTRICTS[d].name} ${hit[1] > 0 ? 'gets' : 'loses'} a dot: ${next.heat[d]} of ${next.R.hot}${next.heat[d] === next.R.hot - 1 ? ', one more and it booms' : ''}.`; };
  // And before you choose: what buying or building here does to its district.
  const dotAhead = (st, i) => { const sp = SPACES[i]; if (!st.R.booms || sp.kind !== 'hood' || st.mood[sp.d] !== 'steady') return ''; const n = st.heat[sp.d] + 1; return n >= st.R.hot ? 'Starts a boom' : `+1 dot, ${n} of ${st.R.hot}`; };
  const districtOf = (i) => DISTRICTS[SPACES[i].d].name;
  const setting = (i, k, st) => { const sp = SPACES[i]; if (sp.kind !== 'hood') return ''; const n = inDistrict[sp.d].filter((x) => st.owner[x] === k).length, all = inDistrict[sp.d].length; return n === all ? ` ${k === YOU ? 'You own' : NAMES[k] + ' owns'} all of ${districtOf(i)}.` : ''; };
  // How a rent adds up, in words.
  function working(st, i, n, sum) {
    const sp = SPACES[i], { parts } = rentParts(st, i, n), base = parts[0];
    if (!base || base[0] === 'mortgaged') return '';
    const twice = sum !== undefined && sum > rentParts(st, i, n).total ? ' Lunch costs double this time.' : '';
    if (sp.kind === 'burger') return plural(base[1], 'stand') + ' owned: ' + usd(st.R.burger[base[1]]) + '.' + twice;
    if (sp.kind === 'draw') return `${n} rolled × ${usd(st.R.draw[DRAWS.filter((x) => st.owner[x] === st.owner[i]).length])}.`;
    const rest = parts.slice(1).map(([k]) => (k === 'set' ? 'doubled for a full district' : k === 'boom' ? 'doubled by the boom' : 'halved by the crash'));
    if (!rest.length && !st.built[i]) return '';
    return `${usd(base[1])} ${st.built[i] ? 'with ' + buildingWords(st, st.built[i]) : 'for a bare lot'}${rest.length ? ', ' + rest.join(', ') : ''}.`;
  }
  const buildingWords = (st, b) => (b === st.R.top ? 'a tower' : plural(b, 'house'));
  async function drive(seat, to, n, id) {
    // A card that sends you somewhere gives no count, so you drive all the way round, only quicker.
    const from = board.at[seat], far = n || (to - from + 40) % 40, pace = n ? 105 : 55;
    if (!calm && !hurry && far > 0) { for (let k = 1; k <= far; k++) { board.put(seat, (from + k) % 40); await wait(k === far ? 170 : pace); if (id !== run) return; } }
    board.put(seat, to);
  }
  const showScene = (kind, title, text, icon = '') => { scene = { kind, title, text, icon }; };
  async function beat(l, was, next, id) {
    const [what, a, b, c, d] = l, mine = (k) => k === YOU, turn = was.seat, fast = !mine(turn);
    // The board catches up here, and any district that got or lost dots says so.
    const settle = () => { if (shown !== next) dots = dotsIn(was, next); shown = next; };
    if (what === 'payday') { line(says(a, 'gets', 'get') + ' ' + usd(was.R.payday) + ' at Payday.', mine(a)); return 0; }
    if (what === 'moved') { scene = null; drawBoard(); await drive(a, b, c, id); return 0; }
    if (what === 'rent') {
      settle(); const sum = c, n = went;
      marks = [[b, L.SIDES[d].token]]; line(`${says(a, 'pays', 'pay')} ${d === YOU ? 'you' : NAMES[d]} ${usd(sum)} at ${the(b)}. ${working(was, b, n, sum)}${mine(a) || mine(d) ? dotWords(was, next, b) : ''}`, mine(a) || mine(d));
      sound.play(mine(d) ? 'win' : mine(a) ? 'lose' : 'thud');
      return mine(a) || mine(d) ? 1700 : 850;
    }
    if (what === 'fee') { settle(); marks = [[b, '#ffb3a6']]; line(`${says(a, 'pays', 'pay')} ${usd(c)} for ${b === 4 ? 'a smog check' : 'street sweeping'}.`, mine(a)); sound.play(mine(a) ? 'lose' : 'thud'); return mine(a) ? 1000 : 700; }
    if (what === 'news' || what === 'block') {
      const card = (what === 'block' ? BLOCK : isClassic(was) ? CLASSIC_NEWS : NEWS)[b];
      showScene(what, what === 'news' ? 'Headline' : 'Block party', card.text, L.iconSvg(SPACES[what === 'news' ? 7 : 2]));
      if (!card.to && !card.near && !card.back) settle();
      line((mine(a) ? '' : NAMES[a] + ' draws: ') + card.text + cardMoney(card, was, next, a), mine(a)); sound.play('card'); draw();
      return mine(a) ? 2100 : 1500;
    }
    if (what === 'jam') { board.put(a, 10); settle(); line((mine(a) ? 'You’re' : NAMES[a] + ' is') + ' stuck in the traffic jam.', mine(a)); sound.play('thud'); return 1000; }
    if (what === 'doubles') { line('A third double in a row. ' + (mine(a) ? 'You’re' : NAMES[a] + ' is') + ' going too fast.', mine(a)); return 900; }
    if (what === 'sidestreet') { settle(); board.put(a, next.at[a]); line(says(a, 'knows', 'know') + ' a side street around the traffic jam.', mine(a)); return 800; }
    if (what === 'try') { settle(); line(b ? says(a, 'rolls', 'roll') + ' a double and ' + (mine(a) ? 'drive' : 'drives') + ' out.' : 'No double. ' + (next.jammed[a] ? (mine(a) ? 'You’re' : NAMES[a] + ' is') + ' still stuck.' : says(a, 'pays', 'pay') + ' ' + usd(was.R.bail) + ' to get out.'), mine(a)); return 800; }
    if (what === 'bought') {
      settle(); marks = [[b, L.SIDES[a].token, 'ring pop']];
      const list2 = priceOf(was, b), deal = c !== list2 && was.auction ? ` That’s ${usd(Math.abs(list2 - c))} ${c < list2 ? 'under' : 'over'} the price.` : '';
      line(`${says(a, 'buys', 'buy')} ${the(b)} for ${usd(c)}.${deal}${setting(b, a, next)}${mine(a) ? dotWords(was, next, b) : ''}`, mine(a)); sound.play(mine(a) ? 'card' : 'add'); return mine(a) ? 700 : 850;
    }
    if (what === 'bid') { settle(); bid = null; if (!hurry && !next.auction) return 0; return Math.max(60, 300 - (b / Math.max(1, SPACES[was.auction.lot].price)) * 260); }
    if (what === 'auction') {
      if (was.auction && !was.auction.open) line(Math.max(...c) > 0 ? list(b.map((k, x) => (c[x] ? says(k, 'bids', 'bid') + ' ' + usd(c[x]) : says(k, 'doesn’t', 'don’t') + ' bid'))) + '.' : 'Nobody bids for ' + placeName(a) + '.');
      else if (b[0] === BANK) line('Nobody bids for ' + placeName(a) + '.');
      return 500;
    }
    if (what === 'built') { settle(); marks = [[b, L.SIDES[a].token, 'ring pop']]; line(`${says(a, 'builds', 'build')} ${c === was.R.top ? 'a tower' : 'a house'} in ${placeName(b)}. Rent there is now ${usd(rentOf(next, b, 7))}.${mine(a) ? dotWords(was, next, b) : ''}`, mine(a)); sound.play('add'); return mine(a) ? 250 : 650; }
    if (what === 'sold') { settle(); line(`${says(a, 'sells', 'sell')} ${the(b)} for ${usd(c)}.${mine(a) ? dotWords(was, next, b) : ''}`, mine(a)); sound.play('card'); return mine(a) ? 300 : 800; }
    if (what === 'pawned') { settle(); line(`${says(a, 'mortgages', 'mortgage')} ${the(b)} for ${usd(c)}.`, mine(a)); return mine(a) ? 250 : 500; }
    if (what === 'lifted') { settle(); line(`${says(a, 'pays', 'pay')} ${usd(c)} to get ${the(b)} back from the bank.`, mine(a)); return mine(a) ? 250 : 600; }
    if (what === 'razed') { settle(); line(`${says(a, 'sells', 'sell')} a ${was.built[b] === was.R.top ? 'tower' : 'house'} in ${placeName(b)} back for ${usd(c)}.`, mine(a)); return mine(a) ? 250 : 450; }
    if (what === 'deal') {
      settle(); const x = a, get = (k) => (k === x.from ? x.get : x.give), pays = (k) => (k === x.from ? x.cash : -x.cash), part = (k) => list(get(k).map(the).concat(pays(k) < 0 ? [usd(-pays(k)) + ' in cash'] : [])) || 'nothing';
      marks = x.give.map((i) => [i, L.SIDES[x.to].token, 'ring pop']).concat(x.get.map((i) => [i, L.SIDES[x.from].token, 'ring pop']));
      const [p, q] = x.to === YOU ? [x.to, x.from] : [x.from, x.to], sets = [p, q].map((k) => { const g = get(k).find((i) => setting(i, k, next)); return g === undefined ? '' : setting(g, k, next); }).join('');
      line(`Deal. ${says(p, 'gets', 'get')} ${part(p)}. ${says(q, 'gets', 'get')} ${part(q)}.${sets}`, mine(p) || mine(q)); sound.play('win'); return mine(p) || mine(q) ? 1100 : 1500;
    }
    if (what === 'nodeal') { settle(); line(a.to === YOU ? 'You turn it down.' : (a.from === YOU ? '' : NAMES[a.from] + ' offers a trade. ') + says(a.to, 'says', 'say') + ' no.', mine(a.from) || mine(a.to)); return 700; }
    if (what === 'talk') { settle(); line(`${says(a, 'talks', 'talk')} up ${DISTRICTS[b].name}.${next.mood[b] === 'steady' ? ` It has ${plural(next.heat[b], 'dot')} now.` : ''}`, mine(a)); sound.play('add'); return 700; }
    if (what === 'boom') { settle(); showScene('boom', 'Boom: ' + DISTRICTS[a].name, 'Prices up by half. Rents double.', L.districtSvg(a)); line(`Boom: ${DISTRICTS[a].name}. Prices are up by half and rents double.`, inDistrict[a].some((i) => next.owner[i] === YOU)); sound.play('cheer'); draw(); return 1500; }
    if (what === 'held' || what === 'pop') {
      dice = { list: [b], seat: null, roll: !calm, note: DISTRICTS[a].name }; drawBoard(); sound.play('roll'); await wait(750); if (id !== run) return 0;
      const mineToo = inDistrict[a].some((i) => next.owner[i] === YOU);
      if (what === 'held') { line(`${DISTRICTS[a].name}: a ${b}. The boom goes on.`, mineToo); return 800; }
      settle(); showScene('crash', DISTRICTS[a].name + ' crashes', `A ${b}. Prices fall to ${Math.round(was.R.market.slump * 100)}% and rents to half.`, L.districtSvg(a)); line(`${DISTRICTS[a].name} crashes on a ${b}. Prices fall to ${Math.round(was.R.market.slump * 100)}% and rents to half for ${was.R.slump} rounds.`, mineToo); sound.play('lose'); draw(); return 1700;
    }
    if (what === 'recovered') { settle(); line(DISTRICTS[a].name + ' is back to normal.'); return 400; }
    if (what === 'out') {
      settle(); const took = isClassic(was) && [0, 1, 2].find((k) => k !== a && lotsOf(next, k).length > lotsOf(was, k).length);
      showScene('out', (mine(a) ? 'You’re' : NAMES[a] + ' is') + ' out', took === undefined || took === false ? 'Not enough to pay, even after selling everything.' : (took === YOU ? 'You take' : NAMES[took] + ' takes') + ' everything ' + (mine(a) ? 'you' : 'they') + ' had.', L.flagSvg(a));
      line((mine(a) ? 'You can’t pay, so you’re out.' : NAMES[a] + ' can’t pay and is out.') + (took === undefined || took === false ? '' : ' ' + (took === YOU ? 'You take' : NAMES[took] + ' takes') + ' everything.'), true); sound.play(mine(a) ? 'lose' : 'cheer'); draw(); return 2300;
    }
    return fast ? 200 : 0;
  }
  function cardMoney(card, was, next, a) {
    if (card.pass || card.jam || card.near || card.back || card.check || card.to) return '';
    if (card.warm) {
      const got = dotsIn(was, next), by = (n) => got.filter(([, x]) => x === n).map(([d]) => DISTRICTS[d].name), sizes = [...new Set(got.map(([, n]) => n))];
      return sizes.map((n) => ` ${list(by(n))} ${n > 0 ? (by(n).length > 1 ? 'get' : 'gets') : by(n).length > 1 ? 'lose' : 'loses'} ${plural(Math.abs(n), 'dot')}${by(n).length > 1 ? ' each' : ''}.`).join('') || (next.log.some((x) => x[0] === 'boom') ? '' : ' No dots change.');
    }
    const n = next.owed ? -next.owed.sum : next.cash[a] - was.cash[a] - next.log.filter((x) => x[0] === 'payday').length * was.R.payday;
    return n ? ' ' + (n > 0 ? '+' : '') + usd(n) + '.' : card.perBuilding ? ' No buildings, so nothing changes.' : '';
  }
  // Plays out one move, yours or a rival's.
  async function play(m) {
    const id = run, was = s, who = actor(was), next = act(was, m);
    if (m[0] === 'go' || m[0] === 'try') went = m[0] === 'go' ? m[1] : was.dice[0] + was.dice[1];
    s = next; scene = null; marks = []; dots = [];
    if ((m[0] === 'go' || m[0] === 'try') && who !== YOU) {
      const n = was.dice[0] + was.dice[1];
      dice = { list: was.dice, seat: who, roll: !calm }; line(`${NAMES[who]} rolls ${n}${m[0] === 'go' && m[1] !== n ? ' and spends a detour to go ' + m[1] : ''}.`, false, true); sound.play('roll'); draw(); await wait(600); if (id !== run) return false;
    }
    if (m[0] === 'offer' && who !== YOU && next.deal && next.deal.to !== YOU) { shown = next; draw(); await wait(300); if (id !== run) return false; }
    if (m[0] === 'bail') { shown = next; line(says(who, 'pays', 'pay') + ' ' + usd(was.R.bail) + ' to get out of the traffic jam.', who === YOU); draw(); await wait(who === YOU ? 0 : 600); if (id !== run) return false; }
    if (m[0] === 'wait' && who !== YOU) line(NAMES[who] + ' waits in the traffic jam.');
    for (const l of next.log) {
      const ms = await beat(l, was, next, id); if (id !== run) return false;
      draw(); if (ms) await wait(ms); if (id !== run) return false;
    }
    shown = next; if (!s.over && next.seat !== was.seat) { scene = null; dice = null; marks = []; }
    return true;
  }
  // The computer's moves, one after another, until something needs you.
  async function advance() {
    const id = run; busy = true; draw();
    for (;;) {
      if (s.over) break;
      if (s.out.includes(YOU)) { while (G.theirs(s)) s = act(s, think(s)); shown = s; break; }
      if (G.theirs(s)) { const turn = s.seat; if (!(await play(think(s)))) return; if (s.seat !== turn && !s.over) { await wait(180); if (id !== run) return; } continue; }
      // You said how high you'd go, so your bids go in by themselves.
      if (s.auction && s.auction.open && limit) {
        const q = s.auction, first = Math.max(10, round5(priceOf(s, q.lot) * 0.3)), n = Math.min(limit, s.cash[YOU], q.high ? q.high + 10 : first);
        if (n >= q.high + 5) { record(['bid', n]); if (!(await play(['bid', n]))) return; continue; }
        limit = null;
      }
      break;
    }
    busy = false; hurry = false; limit = null;
    if (s.over) { finish(); return; }
    if (s.phase === 'roll' && s.seat === YOU && !s.deal && !s.auction) { if (!rolled) sound.play('turn'); }
    draw();
  }
  function record(m) {
    if (!game.moves.length && !game.began) { game.began = true; track('game_started', modeOf() === 'classic' ? 'classic' : game.kind === 'day' ? 'day' : 'boomtown'); }
    game.moves.push(m); save();
  }
  // One of your own moves, and whatever follows from it.
  async function doMove(m) {
    if (busy) return;
    try { act(s, m); } catch { draw(); return; }
    news = []; if (m[0] === 'end') { log = []; rolled = false; }
    busy = true; record(m); if (m[0] !== 'end') draw();
    const ok = await play(m); if (!ok) return;
    if (G.theirs(s) || s.over || (s.auction && s.auction.open && limit)) await advance(); else { busy = false; hurry = false; draw(); }
  }

  // ---- Your turn ----
  const myTurn = () => !busy && !s.over && s.seat === YOU && !s.deal && !s.auction;
  const canDeal = () => myTurn() && ((s.phase === 'roll' && !rolled) || s.phase === 'done');
  const again = () => isClassic(s) && s.doubles > 0 && !s.jammed[YOU];
  async function roll() {
    if (!myTurn() || s.phase !== 'roll' || rolled || s.jammed[YOU]) return;
    const id = run; rolled = true; news = []; busy = true; scene = null; marks = [];
    dice = { list: s.dice, seat: YOU, roll: !calm }; sound.play('roll'); draw(); await wait(650); if (id !== run) return;
    busy = false; hurry = false;
    const w = ways(s);
    if (w.length === 1) { doMove(['go', w[0].n]); return; }
    marks = w.map((x) => [x.to, x.cost ? '#c8d6ee' : '#ffffff']); draw();
  }
  async function tryOut() {
    if (!myTurn()) return;
    const id = run; busy = true; dice = { list: s.dice, seat: YOU, roll: !calm }; sound.play('roll'); draw(); await wait(650); if (id !== run) return;
    busy = false; doMove(['try']);
  }
  // What happens if you stop on a space.
  function effect(i, n) {
    const sp = SPACES[i], o = s.owner[i];
    if (sp.price) {
      if (o === BANK) { const p = priceOf(s, i); return s.cash[YOU] >= p ? { t: 'Buy for ' + usd(p), c: 'good' } : { t: usd(p) + ', can’t afford it' }; }
      if (o === YOU) return { t: 'Yours, free' };
      const r = rentOf(s, i, n); return r ? { t: `Pay ${NAMES[o]} ${usd(r)}`, c: 'bad' } : { t: 'Mortgaged, free' };
    }
    if (sp.kind === 'fee') return { t: 'Pay ' + usd(sp.fee), c: 'bad' };
    if (sp.kind === 'detour') return { t: 'To the traffic jam', c: 'bad' };
    return { t: { payday: 'Get ' + usd(s.R.payday), jam: 'Just passing by', beach: isClassic(s) ? 'Nothing happens' : 'Talk up a district', news: 'Draw a headline', block: 'Draw a card' }[sp.kind], c: sp.kind === 'payday' || sp.kind === 'beach' ? 'good' : '' };
  }
  const passes = (w) => w.to < s.at[YOU] && w.to !== 0;

  // ---- Trading ----
  const styleOf = (k) => STYLES[s.styles[k]];
  const asDeal = () => ({ from: YOU, to: trade.to, give: trade.give, get: trade.get, cash: trade.cash });
  // What the other side would say, worked out exactly the way it will decide.
  function answer(d) {
    if (!d.give.length && !d.get.length) return { ok: false, text: 'Pick at least one place, theirs or yours.' };
    if (!fairDeal(s, d)) return { ok: false, text: d.cash > s.cash[YOU] ? 'You don’t have that much cash.' : `${NAMES[d.to]} has only ${usd(s.cash[d.to])} in cash.` };
    const st = styleOf(d.to), yes = (cash) => { const x = { ...d, cash }; return fairDeal(s, x) && dealGain(s, x, d.to, st.spite).gain >= st.margin; };
    let best = null;   // the least cash they'd take
    for (let c = Math.ceil(-s.cash[d.to] / 10) * 10; c <= s.cash[YOU]; c += 10) if (yes(c)) { best = c; break; }
    if (yes(d.cash)) return { ok: true, best, text: `${NAMES[d.to]} would say yes.` };
    return { ok: false, best, text: best === null ? `${NAMES[d.to]} won’t do this one, even for all your cash.` : `${NAMES[d.to]} wants ${usd(best - d.cash)} more.` };
  }
  // Why somebody wants what they'd get.
  function reason(d, k) {
    const gets = k === d.from ? d.get : d.give, own = (i) => s.owner[i] === k || gets.includes(i);
    for (const i of gets) {
      const sp = SPACES[i];
      if (sp.kind === 'hood') { const mates = inDistrict[sp.d].filter((x) => x !== i && s.owner[x] === k); if (inDistrict[sp.d].every(own)) return `It would give me all of ${DISTRICTS[sp.d].name}.`; if (mates.length) return `${placeName(i)} goes with my ${placeName(mates[0])}.`; }
      if (sp.kind === 'burger') return `That would be ${plural(BURGERS.filter(own).length, 'burger stand')} for me.`;
    }
    return 'I could use the cash.';
  }
  const locked = (i) => s.built[i] > 0 || (SPACES[i].kind === 'hood' && inDistrict[SPACES[i].d].some((x) => s.built[x]));
  function openTrade(to, get = [], give = [], cash = 0, back = false) {
    const who = to !== undefined && !s.out.includes(to) ? to : [1, 2].find((k) => !s.out.includes(k));
    trade = { to: who, give, get, cash, back }; showSheet('trade');
  }

  // ---- The end: score, table, streak and badges ----
  const known = new Map();
  const houseFor = (setup) => { if (!known.has(setup.seed)) known.set(setup.seed, G.houseScores(setup)); return known.get(setup.seed); };
  function finish() {
    busy = false; scene = null; dice = null; marks = [];
    const boom = modeOf() === 'boom', total = boom ? G.score(s) : 0, isDaily = game.kind === 'day' && !game.practice, stars = boom ? G.starsFor(total, houseFor(game.setup)) : 0, all = read();
    let day = null;
    if (!game.counted) {
      game.counted = true; save();
      track('game_finished', boom ? (game.kind === 'day' ? 'day' : 'boomtown') : 'classic', boom ? total : undefined);
      const beatJuniper = isDaily && total > 0 && total >= houseFor(game.setup).find((h) => h.id === 'juniper').score;
      all.game = G.addResult(all.game, game.setup, game.moves, { daily: isDaily, beatJuniper }); store.write(G.ID + ':stats', all.game);
      if (isDaily) {
        table.post({ name: profile.name, day: game.day, moves: game.moves, rules: 'boom', v: G.versionOf('boom') }, today());
        day = markDay(all.streak, game.day); all.streak = day.streak; store.write('streak', all.streak);
        if (day.gap >= 7) { all.site = { ...all.site, returns: (all.site.returns || 0) + 1 }; store.write('site', all.site); }
      }
    }
    const won = award(ALL, all, all.earned, today()); if (won.fresh.length) store.write('badges', won.earned);
    sound.play(s.won === YOU ? 'cheer' : 'turn');
    shown = s; news = []; showEnd({ total, stars, day, fresh: won.fresh, isDaily }); draw();
  }
  function headline() {
    if (s.out.includes(YOU)) return 'You went broke';
    if (s.won !== YOU) return NAMES[s.won] + ' won this one';
    if (s.out.length === 2) return 'The whole map is yours';
    return 'You win by ' + usd(worthOf(s, YOU) - Math.max(worthOf(s, 1), worthOf(s, 2)));
  }
  const canShare = !!win.navigator.share && win.matchMedia('(pointer: coarse)').matches;
  const shareText = () => { const boom = modeOf() === 'boom', total = G.score(s); return `${G.NAME}, ${game.kind === 'day' ? 'day ' + G.dayNumber(game.day) : G.MODES[modeOf()].name}\n${boom ? 'Worth ' + usd(total) + ' ' + '★'.repeat(G.starsFor(total, houseFor(game.setup))) + '☆'.repeat(3 - G.starsFor(total, houseFor(game.setup))) : (s.won === YOU ? 'Last one standing after ' : 'Lasted ') + plural(s.round, 'round')}\n${headline()}${opts.link ? '\n' + opts.link : ''}`; };
  function bars() {
    const w = [0, 1, 2].map((k) => worthOf(s, k)), top = Math.max(...w, 1), order = [0, 1, 2].sort((a, b) => w[b] - w[a]);
    return `<div class="bars">${order.map((k) => `<div class="s${k}"><span>${L.flagSvg(k)}<b>${NAMES[k]}</b><em>${s.out.includes(k) ? 'Out' : usd(w[k])}</em></span><i><u style="width:${(100 * (s.out.includes(k) ? 0 : s.cash[k])) / top}%"></u><s style="width:${(100 * (w[k] - (s.out.includes(k) ? 0 : s.cash[k]))) / top}%"></s></i></div>`).join('')}<p class="note">White is cash. Color is land and buildings.</p></div>`;
  }
  function showEnd({ total, stars, day, fresh, isDaily }) {
    const boom = modeOf() === 'boom', beaten = boom ? houseFor(game.setup).filter((h) => total >= h.score && total > 0).map((h) => h.name) : [];
    let runLine = '';
    if (day && day.counted) { runLine = day.streak.run === 1 && day.streak.days > 1 ? 'A new streak starts today. You’ve now played on ' + plural(day.streak.days, 'day') + '.' : 'Your streak is ' + plural(day.streak.run, 'day') + '.'; if (day.restUsed) runLine += ' ' + plural(day.restUsed, 'rest day') + ' covered the gap.'; if (day.restEarned) runLine += ' You earned a rest day.'; }
    $('end').innerHTML = `<div class="pop"><h2 id="endh">${headline()}</h2>
      ${boom ? `<div class="stars" role="img" aria-label="${stars} of 3 stars">${[0, 1, 2].map((i) => L.starSvg(i < stars)).join('')}</div><p>${beaten.length ? 'You matched or beat ' + list(beaten) + '.' : 'Match a house player’s score to earn a star.'}</p>` : `<p>${s.won === YOU ? `It took ${plural(s.round, 'round')}. Nobody else is left.` : `The match ended in round ${s.round}.`}</p>`}
      ${bars()}
      ${fresh.slice(0, 3).map((b) => `<div class="got">${L.badgeSvg(true)}<p><b>${b.name}</b><br>${b.text}</p></div>`).join('')}
      ${fresh.length > 3 ? `<p>And ${plural(fresh.length - 3, 'more badge')} on the Badges page.</p>` : ''}
      ${runLine ? `<p>${runLine}</p>` : ''}
      <div class="row">${boom ? '<button class="btn go" data-do="table">See the table</button>' : '<button class="btn go" data-do="choose">Play another</button>'}<button class="btn" data-do="share">${canShare ? 'Share' : 'Copy result'}</button></div>
      <div class="row"><button class="btn" style="flex:1" data-do="again">Play it again</button>${boom ? '<button class="btn" style="flex:1" data-do="choose">Another match</button>' : '<button class="btn" style="flex:1" data-do="today">Today’s match</button>'}</div>
      <p class="note">${isDaily ? 'Your first try today is the one on the table. Playing it again is just for fun.' : 'This one was for fun, so it isn’t on the daily table.'}</p></div>`;
    openDialog('end');
  }
  const openDialog = (id) => { const d = $(id); if (d.open) return; if (d.showModal) d.showModal(); else d.setAttribute('open', ''); };
  const closeDialogs = () => { sheet = null; trade = null; for (const id of ['end', 'how', 'choose', 'sheet']) { const d = $(id); if (d.close) { if (d.open) d.close(); } else d.removeAttribute('open'); } };

  // ---- Sheets: a place, a district, everything a side owns, a trade ----
  const signed = (n) => (n > 0 ? '+' : '') + usd(n);
  const ownerTag = (st, i) => (st.owner[i] === BANK ? '<span class="own">For sale</span>' : `<span class="own s${st.owner[i]}">${L.flagSvg(st.owner[i])}${NAMES[st.owner[i]]}</span>`);
  function rentRows(st, i) {
    const sp = SPACES[i], o = st.owner[i], n = 7;
    if (sp.kind === 'burger') { const k = o === BANK ? 0 : BURGERS.filter((x) => st.owner[x] === o).length; return [1, 2, 3, 4].map((x) => [plural(x, 'stand') + ' owned', usd(st.R.burger[x]), x === k]); }
    if (sp.kind === 'draw') { const k = o === BANK ? 0 : DRAWS.filter((x) => st.owner[x] === o).length; return [1, 2].map((x) => [(x === 1 ? 'This one' : 'Both') + ', on a roll of ' + n, usd(st.R.draw[x] * n), x === k]); }
    const t = { ...st, owner: st.owner.slice(), built: st.built.slice(), pawned: st.pawned.map(() => false) }, who = o === BANK ? YOU : o, rent = (b, set) => { inDistrict[sp.d].forEach((x) => { t.owner[x] = set ? who : BANK; }); t.owner[i] = who; t.built[i] = b; return usd(rentOf(t, i, n)); }, whole = o !== BANK && hasSet(st, sp.d, o);
    return [['Bare lot', rent(0, false), o !== BANK && !whole && !st.built[i]], ['With the whole district', rent(0, true), whole && !st.built[i]]].concat(Array.from({ length: st.R.top }, (_, k) => [cap(buildingWords(st, k + 1)).replace(/^A t/, 'T'), rent(k + 1, true), st.built[i] === k + 1]));
  }
  const moodWords = (st, d) => (st.mood[d] === 'boom' ? `Booming. Prices up by half, rents doubled. It ends on ${popSides(st, d) === 1 ? 'a 1' : '1 to ' + popSides(st, d)} at the end of the round.` : st.mood[d] === 'slump' ? `Crashed. Back to normal in ${plural(st.R.slump - st.since[d], 'round')}.` : `${st.heat[d]} of ${st.R.hot} dots. At ${st.R.hot} it booms.`);
  // Buttons for one of your own places, each with exactly what it does.
  function lotActions(i, small = false) {
    const free = myTurn() && !(s.phase === 'roll' && rolled), owing = myTurn() && ['owe', 'buy'].includes(s.phase), out = [], hood = SPACES[i].kind === 'hood';
    if (s.owner[i] !== YOU) return '';
    const b = (what, text, on, why = '') => out.push(`<button class="btn${what === 'build' && on ? ' go' : ''}" data-lot="${what}" data-i="${i}" ${on ? '' : 'disabled'}>${text}${why && !small ? `<small>${why}</small>` : ''}</button>`);
    if (hood && s.built[i] < s.R.top && hasSet(s, SPACES[i].d, YOU)) { const c = buildCost(s, i), t = { ...s, built: s.built.map((x, k) => (k === i ? x + 1 : x)) }, even = inDistrict[SPACES[i].d].every((x) => s.built[x] >= s.built[i]); b('build', `Build ${usd(c)}`, free && canBuild(s, i, YOU), even ? `Rent ${usd(rentOf(s, i, 7))} to ${usd(rentOf(t, i, 7))}${dotAhead(s, i) ? '. ' + dotAhead(s, i) : ''}` : 'Build on the others first'); }
    if (isClassic(s)) {
      if (s.built[i]) { const top = inDistrict[SPACES[i].d].every((x) => s.built[x] <= s.built[i]); b('raze', `Sell a ${s.built[i] === s.R.top ? 'tower' : 'house'} ${signed(round5(buildCost(s, i) / 2))}`, (free || owing) && top, top ? '' : 'Sell from the others first'); }
      if (s.pawned[i]) b('lift', `Pay it off ${usd(liftCost(s, i))}`, free && s.cash[YOU] >= liftCost(s, i), 'It earns rent again');
      else if (bare(s, i)) b('pawn', `Mortgage ${signed(half(s, i))}`, free || owing, 'No rent until you pay it off');
    } else b('sell', `Sell ${signed(valueOf(s, i))}`, free || owing, s.mood[SPACES[i].d] === 'boom' ? 'Boom price' : s.mood[SPACES[i].d] === 'slump' ? 'Crash price' : 'Today’s price');
    return `<div class="lotacts">${out.join('')}</div>`;
  }
  function placeSheet(i) {
    const st = shown, sp = SPACES[i];
    if (!sp.price) return `<h2>${L.iconSvg(sp)}${sp.name}</h2><p>${{ payday: `Reach or pass it and you get ${usd(st.R.payday)}.`, jam: `Stopping here on a normal roll is fine. You only get stuck when something sends you here. ${isClassic(st) ? `To get out, roll a double, pay ${usd(st.R.bail)} or use a side-street card.` : `To get out, pay ${usd(st.R.bail)} or wait one turn.`}`, beach: isClassic(st) ? 'A free stop. Nothing happens.' : 'Pick a district to talk up. It gets two dots, and five dots start a boom.', detour: 'You took the wrong exit, so you go straight to the traffic jam.', news: isClassic(st) ? 'Draw a headline. It moves you or your money.' : 'Draw a headline. Most warm a district up or cool it down.', block: 'Draw a card. It’s about your own luck.', fee: `Pay ${usd(sp.fee)} to the bank.` }[sp.kind]}</p>`;
    const o = st.owner[i], hood = sp.kind === 'hood', price = priceOf(st, i), mates = hood ? inDistrict[sp.d] : sp.kind === 'burger' ? BURGERS : DRAWS;
    return `<h2>${L.iconSvg(sp)}${sp.name}</h2><p class="tags">${ownerTag(st, i)}${st.pawned[i] ? '<span class="own">Mortgaged</span>' : ''}<span>${hood ? DISTRICTS[sp.d].name : sp.kind === 'burger' ? 'One in the middle of each side' : 'Pays by the roll'}</span></p>
      <div class="facts two"><div><b>${usd(price)}</b>price${price !== sp.price ? ', normally ' + usd(sp.price) : ''}</div><div><b>${o === BANK ? '–' : usd(rentOf(st, i, 7))}</b>${o === BANK ? 'no rent yet' : sp.kind === 'draw' ? 'rent on a 7' : 'rent now'}</div></div>
      <table class="rents">${rentRows(st, i).map(([t, v, on]) => `<tr class="${on ? 'on' : ''}"><td>${t}</td><td>${v}</td></tr>`).join('')}</table>
      ${hood && st.R.booms ? `<p class="note">${DISTRICTS[sp.d].name}: ${moodWords(st, sp.d)}</p>` : ''}
      ${mates.length > 1 ? `<div class="mates">${mates.map((x) => `<button data-space="${x}" class="mate${x === i ? ' me' : ''}">${st.owner[x] === BANK ? '<i class="forsale"></i>' : L.flagSvg(st.owner[x])}${sp.kind === 'burger' ? 'Stand ' + (BURGERS.indexOf(x) + 1) : placeName(x)}</button>`).join('')}</div>` : ''}
      ${o === YOU ? lotActions(i) : o > 0 && canDeal() && !locked(i) ? `<button class="btn go" data-do="askfor" data-i="${i}">Offer ${NAMES[o]} a trade</button>` : ''}`;
  }
  function districtSheet(d) {
    const st = shown;
    return `<h2>${L.districtSvg(d)}${DISTRICTS[d].name}</h2><svg class="art" viewBox="-150 -150 300 ${st.R.booms ? 270 : 250}" aria-hidden="true"><defs><radialGradient id="boom2"><stop offset="0" stop-color="#ffbe55" stop-opacity=".75"/><stop offset="1" stop-color="#ff8a3c" stop-opacity="0"/></radialGradient></defs>${L.districtArt(st, d, { label: false, x: 0, y: 10 }).replace('#boom)', '#boom2)')}</svg>
      ${st.R.booms ? `<p>${moodWords(st, d)}</p>${st.mood[d] === 'steady' ? '<p class="note">Buying, building or paying rent here adds a dot. A beach day adds two, headlines can add or take some, and selling a place to the bank takes one.</p>' : ''}` : ''}<ul class="lots">${inDistrict[d].map((i) => `<li><button data-space="${i}"><b>${placeName(i)}</b><small>${st.owner[i] === BANK ? 'For sale at ' + usd(priceOf(st, i)) : `${NAMES[st.owner[i]]}, ${st.pawned[i] ? 'mortgaged' : 'rent ' + usd(rentOf(st, i, 7))}`}</small></button>${ownerTag(st, i)}</li>`).join('')}</ul>`;
  }
  const bySet = (st, k) => { const lots = lotsOf(st, k), groups = DISTRICTS.map((x, d) => ({ name: x.name, d, lots: lots.filter((i) => SPACES[i].d === d), all: inDistrict[d].length })).filter((g) => g.lots.length), other = lots.filter((i) => SPACES[i].kind !== 'hood'); return other.length ? groups.concat({ name: 'Burgers and attractions', d: null, lots: other }) : groups; };
  function sideSheet(k) {
    const st = shown, g = bySet(st, k), owe = k === YOU && s.phase === 'owe' && myTurn();
    return `<h2>${L.flagSvg(k)}${k === YOU ? 'Your places' : NAMES[k] + '’s places'}</h2>
      ${owe ? `<p class="oops">You owe ${usd(s.owed.sum)} and have ${usd(s.cash[YOU])}. Raise ${usd(s.owed.sum - s.cash[YOU])} more.</p>` : `<div class="facts two"><div><b>${usd(st.cash[k])}</b>cash</div><div><b>${usd(worthOf(st, k))}</b>worth in all</div></div>`}
      ${sheetNote ? `<p class="good">${sheetNote}</p>` : ''}
      ${g.length ? g.map((x) => `<h3>${x.d === null ? '' : L.districtSvg(x.d)}${x.name}${x.d === null ? '' : `<small>${x.lots.length} of ${x.all}${st.R.booms && st.mood[x.d] !== 'steady' ? ', ' + (st.mood[x.d] === 'boom' ? 'booming' : 'crashed') : ''}</small>`}</h3><ul class="lots">${x.lots.map((i) => `<li><button data-space="${i}"><b>${placeName(i)}</b><small>${st.pawned[i] ? 'Mortgaged' : SPACES[i].kind === 'draw' ? 'Rent by the roll' : 'Rent ' + usd(rentOf(st, i, 7))}${st.built[i] ? ', ' + buildingWords(st, st.built[i]) : ''}</small></button>${k === YOU ? lotActions(i, true) : ''}</li>`).join('')}</ul>`).join('') : `<p>${k === YOU ? 'You don’t own anything yet. Buy a place when you land on it.' : NAMES[k] + ' doesn’t own anything.'}</p>`}
      ${k !== YOU && canDeal() && !st.out.includes(k) ? `<button class="btn go" data-do="tradewith" data-i="${k}">Offer ${NAMES[k]} a trade</button>` : ''}`;
  }
  function tradeSheet() {
    const t = trade, d = asDeal(), a = answer(d), left = s.R.offers - s.asked;
    const pickList = (k, key) => { const lots = lotsOf(s, k); return lots.length ? lots.map((i) => `<button class="chip" data-chip="${key}" data-i="${i}" aria-pressed="${t[key].includes(i)}" ${locked(i) ? 'disabled title="Sell the buildings in this district first"' : ''}>${L.iconSvg(SPACES[i])}<span>${SPACES[i].kind === 'burger' ? 'Burger stand' : placeName(i)}<small>${usd(priceOf(s, i))}${s.pawned[i] ? ', mortgaged' : ''}${SPACES[i].kind === 'hood' ? ' · ' + inDistrict[SPACES[i].d].filter((x) => s.owner[x] === k).length + ' of ' + inDistrict[SPACES[i].d].length : ''}</small></span></button>`).join('') : '<p class="note">Nothing to trade yet.</p>'; };
    const cash = t.cash > 0 ? `You pay ${usd(t.cash)}` : t.cash < 0 ? `You get ${usd(-t.cash)}` : 'No cash';
    const sets = [YOU, t.to].map((k) => { const g = (k === YOU ? t.get : t.give).filter((i) => SPACES[i].kind === 'hood').map((i) => SPACES[i].d), full = [...new Set(g)].filter((x) => inDistrict[x].every((i) => (s.owner[i] === k && !(k === YOU ? t.give : t.get).includes(i)) || (k === YOU ? t.get : t.give).includes(i))); return full.map((x) => `<p class="${k === YOU ? 'good' : 'warn'}">${k === YOU ? 'You’d own' : NAMES[k] + ' would own'} all of ${DISTRICTS[x].name}.</p>`).join(''); }).join('');
    return `<h2>${t.back ? 'Make a counteroffer' : 'Offer a trade'}</h2>
      ${t.back ? '' : `<div class="opts">${[1, 2].map((k) => `<button class="btn" data-do="tradewith" data-i="${k}" aria-pressed="${t.to === k}" ${s.out.includes(k) ? 'disabled' : ''}>${L.flagSvg(k)}${NAMES[k]}</button>`).join('')}</div>`}
      <div class="swap"><section><h3>You get</h3><div class="chips">${pickList(t.to, 'get')}</div></section><section><h3>You give</h3><div class="chips">${pickList(YOU, 'give')}</div></section></div>
      <div class="cash"><button data-cash="-100" aria-label="100 thousand less">−100</button><button data-cash="-10" aria-label="10 thousand less">−10</button><b>${cash}</b><button data-cash="10" aria-label="10 thousand more">+10</button><button data-cash="100" aria-label="100 thousand more">+100</button></div>
      ${sets}<p class="answer ${a.ok ? 'yes' : ''}">${L.flagSvg(t.to)}<span>${a.text}${a.ok && (t.give.length || t.get.length) ? ` “${reason(d, t.to)}”` : ''}</span>${a.best !== undefined && a.best !== null && a.best !== t.cash ? `<button class="btn" data-do="fair" data-i="${a.best}">${a.ok ? 'Lowest price' : 'Add it'}</button>` : ''}</p>
      <div class="row"><button class="btn" data-do="close">Back</button><button class="btn go" data-do="offer" ${a.ok && (t.back || left > 0) ? '' : 'disabled'}>${t.back || left > 0 ? 'Make the deal' : 'No offers left this turn'}</button></div>`;
  }
  function logSheet() { return `<h2>What just happened</h2><ul class="log">${log.length ? log.map((l) => `<li class="${l.me ? 'me' : ''}">${l.text}</li>`).join('') : '<li>Nothing yet.</li>'}</ul>`; }
  function drawSheet() {
    if (!sheet) return;
    const [kind, i] = sheet, body = { place: placeSheet, district: districtSheet, side: sideSheet, trade: tradeSheet, log: logSheet }[kind](i), d = $('sheet'), top = d.scrollTop;
    d.innerHTML = `<div class="pop for-${kind}">${body}${kind === 'trade' ? '' : '<button class="btn" data-do="close">Back to the board</button>'}</div>`; d.scrollTop = top;
  }
  function showSheet(kind, i) { if (kind !== 'side') sheetNote = ''; if (kind !== 'trade') trade = null; sheet = [kind, i]; drawSheet(); openDialog('sheet'); $('sheet').scrollTop = 0; }

  // ---- The panel under the board ----
  function dealView(d) {
    const get = (k) => (k === d.from ? d.get : d.give), pays = k0 => (k0 === d.from ? d.cash : -d.cash), who = d.from;
    const side = (k) => { const rows = get(k).map((i) => { const sp = SPACES[i], n = sp.kind === 'hood' ? inDistrict[sp.d].filter((x) => s.owner[x] === k || get(k).includes(x)).length : 0; return `<li>${L.iconSvg(sp)}<span>${placeName(i)}<small>${sp.kind === 'hood' ? `${n} of ${inDistrict[sp.d].length} in ${DISTRICTS[sp.d].name}` : usd(priceOf(s, i))}</small></span></li>`; }); if (pays(k) < 0) rows.push(`<li><i class="coin">$</i><span>${usd(-pays(k))}<small>in cash</small></span></li>`); return rows.join('') || '<li><span>Nothing</span></li>'; };
    return `<div class="dealt"><section><h3>You get</h3><ul>${side(YOU)}</ul></section><section><h3>${NAMES[who]} gets</h3><ul>${side(who)}</ul></section></div>`;
  }
  const slider = (min, max, v) => `<div class="count"><button data-do="less" aria-label="10 thousand less" ${v <= min ? 'disabled' : ''}>−</button><input id="many" type="range" min="${min}" max="${max}" step="5" value="${v}" aria-label="How much to bid"><button data-do="more" aria-label="10 thousand more" ${v >= max ? 'disabled' : ''}>+</button></div>`;
  const bidRange = () => { const q = s.auction, max = Math.floor(s.cash[YOU] / 5) * 5; return [q.open ? q.high + 5 : lowestBid(s, q.lot), max]; };
  function panel() {
    const say = busy ? news.slice(-2).map((x) => x.t).join(' ') : gist(), btn = (d, t, more = '') => `<button class="btn ${more}" data-do="${d}">${t}</button>`, more = `<button class="btn" data-do="places">${LOTS_READY() ? 'Build' : 'Places'}</button>`;
    if (s.over) return { say: headline() + '.', acts: btn('result', 'See the result', 'go') + btn('choose', 'Another match') };
    if (s.deal && s.deal.to === YOU && !busy) return { say: `${NAMES[s.deal.from]}: “${reason(s.deal, s.deal.from)}”`, mid: dealView(s.deal), acts: btn('no', 'No') + (s.deal.again ? '' : btn('counter', 'Counter')) + btn('yes', 'Take the deal', 'go') };
    if (s.auction && !busy && actor(s) === YOU) {
      const q = s.auction, [min, max] = bidRange(), can = max >= min;
      if (bid === null) bid = Math.max(min, Math.min(max, round5(Math.max(min, priceOf(s, q.lot) * (q.open ? 0.9 : 0.75)))));
      return { say: `${placeName(q.lot)}, priced at ${usd(priceOf(s, q.lot))}. ${q.open ? (q.high ? `${NAMES[q.by]} bids ${usd(q.high)}.` : 'Nobody has bid yet.') + (can ? ' How high will you go?' : '') : can ? 'Name a price in secret. The highest bid gets it.' : ''}${can ? '' : ' You don’t have enough to bid.'}`, mid: can ? slider(min, max, bid) : '', acts: btn('nobid', q.open ? 'Drop out' : 'Don’t bid') + (can ? btn('bid', q.open ? `Bid up to ${usd(bid)}` : `Bid ${usd(bid)}`, 'go') : '') };
    }
    if (busy) {
      const q = s.auction;
      return { say: q && q.open ? `${placeName(q.lot)}: ${q.high ? `${NAMES[q.by]} bids ${usd(q.high)}.` : 'who wants it?'}` : say || (s.seat === YOU ? 'Your turn.' : NAMES[s.seat] + ' is playing…'), acts: `<button class="btn go" data-do="hurry" ${hurry ? 'disabled' : ''}>${s.seat === YOU ? 'Skip ahead' : 'Skip to my turn'}</button>` };
    }
    const tr = `<button class="btn" data-do="trade">Trade</button>`, last = log.length ? btn('log', 'Recap') : '';
    if (s.phase === 'roll' && s.jammed[YOU]) {
      const poor = s.cash[YOU] < s.R.bail, tries = 3 - s.tries[YOU], pay = `<button class="btn${isClassic(s) ? '' : ' go'}" data-do="bail" ${poor ? 'disabled' : ''}>Pay ${usd(s.R.bail)}</button>`;
      return { say: (say ? say + ' ' : '') + (isClassic(s) ? `You’re in the traffic jam. ${tries > 1 ? plural(tries, 'try', 'tries') + ' left to roll a double.' : 'Last try. Miss, and you pay ' + usd(s.R.bail) + '.'}` : `You’re in the traffic jam. Pay ${usd(s.R.bail)} and roll, or wait a turn for free.`), acts: isClassic(s) ? pay + (s.passes[YOU] ? btn('side', 'Side street') : '') + btn('try', 'Try for a double', 'go') : btn('wait', 'Wait a turn') + pay };
    }
    if (s.phase === 'roll' && !rolled) return { say: (say ? say + ' ' : '') + (s.round === 1 && !game.moves.length ? (isClassic(s) ? 'Roll to start. Tap any place to see its price.' : `You start with ${list(lotsOf(s, YOU).map(placeName))}. Roll to start.`) : 'Your turn.'), acts: more + tr + last + btn('roll', 'Roll', 'go') };
    if (s.phase === 'roll') {
      const w = ways(s).slice().sort((a, b) => a.n - b.n);
      return { say: `You rolled ${s.dice[0] + s.dice[1]}. Where to? ${plural(s.detours[YOU], 'detour')} left.`, mid: `<div class="ways">${w.map((x) => { const e = effect(x.to, x.n); return `<button data-go="${x.n}" class="way${x.cost ? '' : ' main'}" style="--tone:${L.toneOf(SPACES[x.to])}"><em>${x.n}${x.cost ? ', uses a detour' : ''}</em>${L.iconSvg(SPACES[x.to])}<b>${placeName(x.to)}</b><span class="${e.c || ''}">${e.t}</span>${passes(x) ? '<span class="good">+' + usd(s.R.payday) + '</span>' : ''}</button>`; }).join('')}</div>`, acts: '' };
    }
    if (s.phase === 'buy') {
      const i = s.at[YOU], p = priceOf(s, i), sp = SPACES[i], can = s.cash[YOU] >= p, after = { ...s, owner: s.owner.map((o, k) => (k === i ? YOU : o)) }, have = sp.kind === 'hood' ? inDistrict[sp.d].filter((x) => after.owner[x] === YOU).length : 0;
      const facts = [[`${usd(rentOf(after, i, 7))}`, sp.kind === 'draw' ? 'rent on a 7' : 'rent'], can ? [usd(s.cash[YOU] - p), 'cash left'] : [usd(p - s.cash[YOU]), 'short'], sp.kind === 'hood' ? [`${have} of ${inDistrict[sp.d].length}`, DISTRICTS[sp.d].name] : sp.kind === 'burger' ? [`${BURGERS.filter((x) => after.owner[x] === YOU).length} of 4`, 'stands'] : [`${DRAWS.filter((x) => after.owner[x] === YOU).length} of 2`, 'attractions']];
      return { say: `${say ? say + ' ' : ''}${placeName(i)} is for sale${p !== sp.price ? `, at a ${p > sp.price ? 'boom' : 'crash'} price` : ''}.${can ? '' : ' You can’t afford it yet.'}`, mid: `<div class="facts three" style="--tone:${L.toneOf(sp)}">${facts.map(([a, b], k) => `<div class="${k === 1 && !can ? 'bad' : ''}"><b>${a}</b>${b}</div>`).join('')}</div>`, acts: btn('pass', 'Pass') + (can ? btn('buy', `Buy for ${usd(p)}${dotAhead(s, i) ? `<small>${dotAhead(s, i)}</small>` : ''}`, 'go') : lotsOf(s, YOU).length ? btn('places', isClassic(s) ? 'Raise the cash' : 'Sell something', 'go') : '') };
    }
    if (s.phase === 'owe') return { say: `${say ? say + ' ' : ''}You have ${usd(s.cash[YOU])}, so raise ${usd(s.owed.sum - s.cash[YOU])} more.`, acts: btn('places', isClassic(s) ? 'Sell or mortgage' : 'Choose what to sell', 'go') };
    if (s.phase === 'talk') return { say: 'Beach day. Talk up a district and it gets two dots. Five start a boom.', mid: `<div class="talk">${DISTRICTS.map((x, d) => `<button data-talk="${d}" ${s.mood[d] === 'steady' ? '' : 'disabled'}>${L.districtSvg(d)}<b>${x.name}</b><small>${s.mood[d] === 'steady' ? (s.heat[d] + 2 >= s.R.hot ? 'Starts a boom' : `${s.heat[d]} to ${s.heat[d] + 2} dots`) : s.mood[d] === 'boom' ? 'Booming' : 'Crashed'}</small></button>`).join('')}</div>`, acts: '' };
    const hint = LOTS_READY() ? 'You can build.' : '';
    return { say: say || hint || 'Anything else before you end your turn?', acts: more + tr + (again() ? btn('end', 'Roll again', 'go') : btn('end', 'End turn', 'go')) };
  }
  const LOTS_READY = () => canDeal() && lotsOf(s, YOU).some((i) => canBuild(s, i, YOU));

  function drawSides() {
    const st = shown, boom = st.R.booms, now = win.performance ? win.performance.now() : 0;
    st.cash.forEach((c, k) => { if (c !== held[k]) deltas[k] = { n: c - held[k], at: now }; });
    held = st.cash.slice();
    const turn = s.deal && !busy ? YOU : st.seat;
    $('sides').innerHTML = [0, 1, 2].map((k) => { const out = st.out.includes(k), worth = worthOf(st, k), x = deltas[k], old = x ? now - x.at : 9e9; return `<button data-side="${k}" class="side s${k}${turn === k && !s.over ? ' now' : ''}${out ? ' gone' : ''}" aria-label="${NAMES[k]}: ${out ? 'out' : usd(st.cash[k]) + ' in cash, worth ' + usd(worth)}. See ${whose(k)} places">${L.flagSvg(k)}<span><i class="who">${NAMES[k]}</i><b>${out ? 'Out' : usd(boom ? worth : st.cash[k])}</b><small>${out ? NAMES[k] : boom ? 'cash ' + usd(st.cash[k]) : plural(lotsOf(st, k).length, 'place')}</small></span>${x && old < 2400 ? `<em class="${x.n > 0 ? 'up' : 'down'}" style="animation-delay:-${Math.round(old)}ms">${signed(x.n)}</em>` : ''}</button>`; }).join('');
  }
  function drawBoard() {
    const label = (i) => { const sp = SPACES[i]; return sp.name + (sp.price ? ', ' + (shown.owner[i] === BANK ? 'for sale at ' + usd(priceOf(shown, i)) : (shown.owner[i] === YOU ? 'yours' : NAMES[shown.owner[i]] + '’s') + ', rent ' + usd(rentOf(shown, i, 7))) : ''); };
    board.draw(shown, { marks, dots, dice: scene && scene.kind !== 'held' ? null : dice, label });
    $('scene').className = 'scene' + (scene ? ' on ' + scene.kind : ''); if (scene) $('scene').innerHTML = `${scene.icon}<div><b>${scene.title}</b><p>${scene.text}</p></div>`;
  }
  let said = '';
  function drawPlay() {
    drawSides(); drawBoard();
    const p = panel();
    if (said !== p.say) { said = p.say; $('say').textContent = p.say; }
    $('mid').innerHTML = p.mid || ''; $('acts').innerHTML = p.acts;
    if (sheet && sheet[0] !== 'log') { if (sheet[0] === 'trade' && !(canDeal() || (trade && trade.back))) closeDialogs(); else drawSheet(); }
  }
  function drawTable() {
    const mine = table.day(today()), setup = G.dailySetup(today()), rows = rank(houseFor(setup).concat(mine ? [{ name: mine.name, about: 'you', score: mine.score, you: true }] : [])), past = table.history().filter((h) => h.day !== today()).slice(0, 7);
    $('page').innerHTML = `<h2>Today’s table</h2><ol class="list">${rows.map((r) => `<li class="${r.you ? 'you' : ''}"><span class="n">${r.place}</span><span><b>${r.name}</b><small>${r.you ? 'You' : 'House player, ' + r.about}</small></span><span class="p">${r.score ? usd(r.score) : 'Broke'}</span></li>`).join('')}</ol>
      ${mine ? '' : '<p>Finish today’s match to take your seat.</p>'}<p class="note">House players are the computer. They played your seat in this same match, with the same dice waiting. This table is only on this device.</p>
      <h3>Your table name</h3><div class="row"><p class="btn" style="flex:1;display:flex;align-items:center" id="tname">${profile.name}</p><button class="btn" data-do="name">Pick another</button></div><p class="note">Names are picked from a list, so nobody has to share a real one.</p>
      ${past.length ? '<h3>Your last scores</h3><ol class="list">' + past.map((h) => `<li><span>Day ${G.dayNumber(h.day)}</span><span class="p">${usd(h.score)}</span></li>`).join('') + '</ol>' : ''}`;
  }
  function drawBadges() {
    const all = read(), st = all.streak, v = viewStreak(st, today()), now = dayIndex(today()), played = new Set(st.played);
    const badges = (defs) => '<ul class="badges">' + progress(defs, all, all.earned).map((b) => `<li>${L.badgeSvg(b.done)}<b>${b.name}</b>${b.text}${b.done || b.goal === 1 ? '' : `<span>${b.goal >= 1000 ? usd(b.now) + ' of ' + usd(b.goal) : b.now + ' of ' + b.goal}</span><span class="bar"><i style="width:${(100 * b.now) / b.goal}%"></i></span>`}</li>`).join('') + '</ul>';
    $('page').innerHTML = `<h2>Your streak</h2><div class="facts"><div><b>${v.run}</b>streak</div><div><b>${st.longest}</b>longest</div><div><b>${st.days}</b>days played</div><div><b>${st.rest - v.resting}</b>rest days</div></div>
      <div class="dots" role="img" aria-label="The last 14 days">${Array.from({ length: 14 }, (_, i) => { const k = fromIndex(now - 13 + i); return `<i class="${played.has(k) ? 'on' : ''}${i === 13 ? ' today' : ''}"></i>`; }).join('')}</div>
      <p class="note">Any daily game on Boredknightly keeps your streak going. Miss a day and a rest day covers it by itself. Every ${REST_EVERY} days in a row earns another, up to ${REST_MAX}.</p>
      <h2>${G.NAME} badges</h2>${badges(G.BADGES)}<h2>Boredknightly badges</h2>${badges(SITE_BADGES)}`;
  }
  function drawRules() {
    const mode = modeOf(), other = mode === 'boom' ? 'classic' : 'boom';
    $('page').innerHTML = `<h2>How to play ${G.MODES[mode].name}</h2><p class="note">These are the rules of the match you’re in.</p>${listHtml(rulesFor(mode))}${mode === 'boom' ? `<h3>How a boom works</h3>${boomStrip()}` : ''}<h3>And ${G.MODES[other].name}</h3><p>${G.MODES[other].about}</p><button class="btn" data-do="choose">Choose a match</button>
      <h3>A new match every day</h3><p>Everyone gets the same Boomtown match: the same two starting places, the same rivals and the same dice waiting. Monday’s rivals are easy and Sunday’s are tough.</p>
      <div class="row"><button class="btn" style="flex:1" data-do="sound">Sound is ${profile.sound ? 'on' : 'off'}</button></div>${store.works ? '' : '<p class="note">This browser isn’t saving, so your progress ends when you close the page.</p>'}`;
  }
  function draw() {
    if (stopped) return;
    const v = viewStreak(read().streak, today()), st = shown;
    $('sub').innerHTML = `${game.kind === 'day' ? `<i>Day ${G.dayNumber(game.day)}</i><i class="roomy">&nbsp;· ${G.MODES[modeOf()].name}</i>` : `<i>${G.MODES[modeOf()].name}</i>`}<i>&nbsp;· round ${st.R.rounds < 999 ? Math.min(st.round, st.R.rounds) + '/' + st.R.rounds : st.round}</i>`;
    $('run').innerHTML = L.flameSvg() + `<span>${v.run}</span>`; $('run').setAttribute('aria-label', plural(v.run, 'day') + ' in a row. See your streak and badges');
    $('play').hidden = view !== 'play'; $('page').hidden = view === 'play'; $('back').hidden = view === 'play';
    for (const b of root.querySelectorAll('header button')) { if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    if (view === 'play') drawPlay(); else ({ table: drawTable, badges: drawBadges, rules: drawRules })[view]();
  }
  // On a short phone the board and the buttons don't fit under the header, so the page moves down to them.
  function frame() { const over = view === 'play' ? $('play').getBoundingClientRect().bottom + win.scrollY - win.innerHeight : 0; win.scrollTo(0, Math.max(0, Math.min(over, 60))); }
  const show = (v) => { view = v; closeDialogs(); draw(); if (!opts.fast) frame(); };

  // ---- Choosing a match ----
  const setup = () => ({ mode: 'classic', level: 2, ...store.read(G.ID + ':setup', {}) });
  function drawChoose() {
    const now = setup(), old = aside(), mine = game.kind === 'free' && !s.over && game.moves.length, back = mine ? null : old;
    $('choose').innerHTML = `<div class="pop"><h2>How do you want to play?</h2>${picker()}
      <button class="btn go day" data-do="today">Today’s match<small>${table.day(today()) ? 'Played today. Go again for fun.' : 'Boomtown, 24 rounds, the same for everyone'}</small></button>
      ${back ? `<button class="btn day" data-do="resume">Carry on your ${G.MODES[back.mode].name} match<small>${G.LEVELS[back.level]} rivals</small></button>` : ''}
      <h3>Or set up your own</h3><div class="modes">${Object.entries(G.MODES).map(([k, m]) => `<button class="mode" data-set="mode" data-to="${k}" aria-pressed="${now.mode === k}">${k === 'classic' ? L.dieSvg(4, 0) : L.districtSvg(5)}<b>${m.name}</b><em>${m.end}</em><small>${m.about}</small></button>`).join('')}</div>
      <fieldset><legend>Rivals</legend><div class="opts">${Object.entries(G.LEVELS).map(([k, t]) => `<button class="btn" data-set="level" data-to="${k}" aria-pressed="${String(now.level) === k}">${t}</button>`).join('')}</div></fieldset>
      <button class="btn go" data-do="start">Play ${G.MODES[now.mode].name}</button>
      ${back || mine ? `<p class="note">Starting a new one ends the ${G.MODES[(back || game).mode].name} match you have going.</p>` : ''}<button class="btn" data-do="close">Not now</button></div>`;
  }
  function startNew() {
    const { mode, level } = setup(), n = store.read(G.ID + ':free', 0) + 1;
    store.write(G.ID + ':free', n); if (game.kind === 'day') hold(); store.write(G.ID + ':aside', null);
    open(free(n, mode, level)); show('play');
  }
  const size = (to) => { const [min, max] = bidRange(); bid = Math.max(min, Math.min(max, to)); };
  const sent = (m) => { closeDialogs(); doMove(m); };
  const DO = {
    roll, try: tryOut, hurry: () => { hurry = true; if (nudge) nudge(); draw(); },
    end: async () => { const more = again(); await doMove(['end']); if (more && s.seat === YOU && s.phase === 'roll' && !busy) roll(); },
    bail: async () => { await doMove(['bail']); roll(); }, side: async () => { await doMove(['side']); roll(); }, wait: async () => { await doMove(['wait']); },
    buy: () => doMove(['buy']), pass: () => { bid = null; doMove(['pass']); },
    bid: () => { const n = bid; bid = null; if (!s.auction) return; if (s.auction.open) { limit = n; const q = s.auction, first = Math.max(10, round5(priceOf(s, q.lot) * 0.3)); doMove(['bid', Math.min(n, q.high ? q.high + 10 : first)]); } else doMove(['bid', n]); },
    nobid: () => { bid = null; limit = null; doMove(['bid', 0]); }, less: () => { size(bid - 10); draw(); }, more: () => { size(bid + 10); draw(); },
    yes: () => sent(['yes']), no: () => sent(['no']), counter: () => { const d = s.deal; openTrade(d.from, d.give.slice(), d.get.slice(), -d.cash, true); },
    places: () => { sheetNote = ''; showSheet('side', YOU); }, trade: () => openTrade(), log: () => showSheet('log'),
    tradewith: (b) => openTrade(+b.dataset.i), askfor: (b) => openTrade(s.owner[+b.dataset.i], [+b.dataset.i]),
    fair: (b) => { trade.cash = +b.dataset.i; drawSheet(); },
    offer: async () => { const t = trade; closeDialogs(); await doMove(t.back ? ['counter', t.give, t.get, t.cash] : ['offer', t.to, t.give, t.get, t.cash]); },
    today: () => { openToday(); show('play'); }, result: finish, table: () => show('table'), choose: () => { closeDialogs(); drawChoose(); openDialog('choose'); }, start: startNew, resume: () => { openAside(); show('play'); }, close: () => { closeDialogs(); draw(); },
    again: () => { open(game.kind === 'day' ? daily(true) : free(game.n, game.mode, game.level)); show('play'); },
    name: () => { profile.name = pickName(); store.write('profile', profile); draw(); }, sound: () => { profile.sound = !profile.sound; store.write('profile', profile); draw(); sound.play('add'); },
    begin: () => { store.write(G.ID + ':met2', true); closeDialogs(); if (!opts.fast) frame(); },
    share: (b) => { const text = shareText(); if (canShare) { win.navigator.share({ text }).catch(() => {}); return; } const say = (t) => { b.textContent = t; }; try { win.navigator.clipboard.writeText(text).then(() => say('Copied'), () => say('Couldn’t copy')); } catch { say('Couldn’t copy'); } },
  };
  const VERBS = { build: 'Built', sell: 'Sold', pawn: 'Mortgaged', lift: 'Paid off', raze: 'Sold a building in' };
  async function lotMove(what, i) {
    const before = s.cash[YOU], owing = s.phase === 'owe';
    await doMove([what, i]);
    if (busy) return;
    if (owing && s.phase !== 'owe') { closeDialogs(); draw(); return; }
    sheetNote = `${VERBS[what]}${what === 'build' ? ' in' : ''} ${placeName(i)}. ${owing ? '' : 'Cash: ' + usd(before) + ' to ' + usd(s.cash[YOU]) + '.'}`;
    if (what === 'sell' && sheet && sheet[0] === 'place') { showSheet('side', YOU); return; }
    drawSheet();
  }
  function onClick(e) {
    const el = e.target.closest('button,[data-space],[data-district]'); if (!el || !root.contains(el) || el.disabled) return;
    const d = el.dataset;
    if (d.lot) lotMove(d.lot, +d.i);
    else if (d.piece) { store.write(G.ID + ':piece', d.piece); board.pieces(L.piecesFor(d.piece)); sound.play('add'); for (const b of root.querySelectorAll('[data-piece]')) b.setAttribute('aria-pressed', String(b.dataset.piece === d.piece)); }
    else if (d.chip) { const l = trade[d.chip], i = +d.i; trade[d.chip] = l.includes(i) ? l.filter((x) => x !== i) : l.concat(i); drawSheet(); }
    else if (d.cash) { trade.cash = Math.max(-s.cash[trade.to], Math.min(s.cash[YOU], trade.cash + +d.cash)); drawSheet(); }
    else if (d.go) { marks = []; doMove(['go', +d.go]); }
    else if (d.talk) doMove(['talk', +d.talk]);
    else if (d.do) DO[d.do](el);
    else if (d.view) show(d.view);
    else if (d.side) showSheet('side', +d.side);
    else if (d.set) { store.write(G.ID + ':setup', { ...setup(), [d.set]: d.set === 'level' ? +d.to : d.to }); drawChoose(); root.querySelector(`#choose [data-to="${d.to}"]`).focus(); }
    else if (d.space !== undefined) {
      const i = +d.space, w = myTurn() && s.phase === 'roll' && rolled && !sheet && ways(s).find((x) => x.to === i);
      if (w) { marks = []; doMove(['go', w.n]); } else showSheet('place', i);
    } else if (d.district !== undefined) { if (myTurn() && s.phase === 'talk' && !sheet && s.mood[+d.district] === 'steady') doMove(['talk', +d.district]); else showSheet('district', +d.district); }
  }
  const onInput = (e) => { if (e.target.id !== 'many' || !s.auction) return; size(+e.target.value); const b = root.querySelector('[data-do=bid]'); if (b) b.textContent = (s.auction.open ? 'Bid up to ' : 'Bid ') + usd(bid); };
  const onKey = (e) => { const l = e.target.closest && e.target.closest('rect.hit'); if (l && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick({ target: l }); } };
  // Escape closes a dialog by itself, so the page has to hear about it.
  const onClose = (e) => { if (e.target.id === 'sheet' && !e.target.open) { sheet = null; trade = null; } };
  const onSize = () => { if (view === 'play') board.place(board.at); };
  const ears = [['click', onClick], ['input', onInput], ['keydown', onKey]];
  for (const [name, fn] of ears) root.addEventListener(name, fn);
  $('sheet').addEventListener('close', onClose); win.addEventListener('resize', onSize);
  function stop() { stopped = true; run++; if (nudge) nudge(); closeDialogs(); for (const [name, fn] of ears) root.removeEventListener(name, fn); win.removeEventListener('resize', onSize); }

  resume();
  // Closed during the last moments of a match: it still counts.
  if (s.over && !game.counted) finish(); else draw();
  if (!opts.fast) frame();
  if (!store.read(G.ID + ':met2', false)) {
    $('how').innerHTML = `<div class="pop"><h2>Own California</h2>${picker()}${listHtml(firstRules(modeOf()).slice(0, 2))}${modeOf() === 'boom' ? `<h3>Dots under a district lead to a boom</h3>${boomStrip()}` : ''}${listHtml(firstRules(modeOf()).slice(-1))}<p class="note">This is today’s Boomtown match. For Classic or another piece, tap the line under the name. The question mark has every rule.</p><button class="btn go" data-do="begin">Start playing</button></div>`;
    openDialog('how');
  }
  return { stop, get state() { return s; }, get game() { return game; }, get busy() { return busy; }, get rolled() { return rolled; }, DO, show, store, answer };
}
