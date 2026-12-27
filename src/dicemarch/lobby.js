// Playing with friends: setting up a match, waiting for people, then the match itself (see ui.js).
// Works in two places: the page for a new match, and the page behind a match's link.
import { makeStore } from '../daily/store.js';
import { loadProfile } from '../daily/profile.js';
import { AWAY, cleanCode, joinMatch, makeApi, makeKeys, newKey, newSeed } from './match.js';
import { ONLINE } from './online.js';
import { CLASSIC, OMEN } from './rulesets.js';
import { listHtml, ONLINE_RULES } from './rules.js';
import { PAGE } from './page.js';
import { start } from './ui.js';

const ID = 'dicemarch';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ways = (m) => `${m.rules === 'omen' ? 'Omen' : 'Classic'} rules, ${m.death ? 'death match' : CLASSIC.modes.rounds.rounds + ' rounds'}`;

// opts: call(name, args), line(code, onNews), code (from the address, or null), link(code), and what
// the page does next: open(code or null), solo(). Also storage, track, title, and for tests fast,
// wait and seed.
export function startOnline(root, opts) {
  const win = root.ownerDocument.defaultView, doc = root.ownerDocument;
  const store = makeStore(opts.storage), keys = makeKeys(store), api = makeApi(opts.call), profile = loadProfile(store);
  const track = opts.track || (() => {}), title = opts.title || (() => {});
  const pause = opts.wait || ((ms) => new Promise((done) => { setTimeout(done, ms); }));
  const canShare = !!win.navigator.share && win.matchMedia('(pointer: coarse)').matches;
  let stopped = false, game = null, view = null, trouble = '', busy = '', code = opts.code ? cleanCode(opts.code) : null, line = null, drawn = '';
  const myName = () => store.read('name', '') || profile.name;
  const setup = () => ({ end: 'rounds', rules: 'classic', ...store.read(ID + ':friends', {}) });

  // The game's own header, with a plain page under it.
  function frame(html) {
    if (!root.querySelector('.friends')) {
      root.innerHTML = PAGE;
      const $ = (q) => root.querySelector(q);
      $('#sub').textContent = 'Play with friends'; $('#which').disabled = true; $('#which svg').remove();
      $('#run').remove(); $('header nav').remove(); $('#play').remove();
      $('#page').hidden = false; $('#page').classList.add('friends');
      drawn = '';
    }
    if (html === drawn) return; // leaves what's being typed alone
    const box = root.querySelector('.friends'), typing = doc.activeElement && doc.activeElement.id === 'name';
    box.innerHTML = drawn = html;
    const f = box.querySelector('#name');
    if (f) { f.value = myName(); if (typing) f.focus(); }
  }
  const nameField = () => `<label class="field"><span>Your name</span><input id="name" maxlength="16" autocomplete="nickname" enterkeyhint="done"></label><p class="note">The people you play with see this.</p>`;
  function keepName() { const f = root.querySelector('#name'); const n = f ? f.value.trim() : ''; if (n) store.write('name', n); return n || myName(); }
  const oops = () => (trouble ? `<p class="oops" role="alert">${trouble}</p>` : '');
  const REST = 'Online matches aren’t answering right now. Check your connection, or try again in a few minutes.';

  // ---- Setting one up ----
  function drawNew() {
    title('Play with friends');
    const now = setup(), mine = keys.list();
    const group = (name, legend, options, about) => `<fieldset><legend>${legend}</legend><div class="opts">${options.map(([v, t]) => `<button class="btn" data-set="${name}" data-to="${v}" aria-pressed="${now[name] === v}">${t}</button>`).join('')}</div><p class="note">${about}</p></fieldset>`;
    frame(`<h2>Play with friends</h2>
      <p>Set up a match, then send the link to one or two people. Each of you plays on your own screen.</p>
      ${mine.length ? `<h3>Your matches</h3><ol class="list">${mine.slice(0, 5).map((m) => `<li><span><b>${m.who ? 'With ' + esc(m.who) : 'Match ' + m.code}</b><small>${m.what || m.code}</small></span><button class="btn p" data-go="open" data-code="${m.code}">Open</button></li>`).join('')}</ol><h3>Or start a new one</h3>` : ''}
      ${nameField()}
      ${group('end', 'How it ends', [['rounds', CLASSIC.modes.rounds.rounds + ' rounds'], ['death', 'Death match']], now.end === 'death' ? 'No round limit. The last one standing wins.' : 'The most points at the end wins.')}
      ${group('rules', 'Rules', [['classic', 'Classic'], ['omen', 'Omen rules']], (now.rules === 'omen' ? OMEN : CLASSIC).about)}
      ${oops()}
      <button class="btn go" data-go="create" ${busy ? 'disabled' : ''}>${busy || 'Get a link to send'}</button>
      <h3>Got a code?</h3>
      <div class="row"><label class="field" style="flex:1"><span class="hide">Match code</span><input id="code" maxlength="80" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="6 letters and numbers"></label><button class="btn" data-go="join-code">Go</button></div>
      <h3>How it works</h3>${listHtml(ONLINE_RULES)}
      <button class="btn" data-go="solo">Play on your own instead</button>`);
  }
  // ---- Waiting for people ----
  function drawLobby() {
    const people = view.people, me = view.you !== null, host = people.find((p) => p.host), iHost = me && host && host.seat === view.you, full = people.length > 2;
    title(people.length > 1 ? 'Ready to start' : 'Waiting for players');
    const seats = [0, 1, 2].map((i) => people[i] ? `<li class="${people[i].seat === view.you ? 'you' : ''}"><span><b>${esc(people[i].name)}</b><small>${people[i].seat === view.you ? 'You' : people[i].away > AWAY ? 'Not here right now' : 'Here'}${people[i].host ? ', set this up' : ''}</small></span></li>` : `<li class="open"><span><b>${i < 2 ? 'Waiting for someone…' : 'Open seat'}</b><small>${i < 2 ? 'A match needs at least 2 people' : 'The computer plays this side if nobody joins'}</small></span></li>`).join('');
    const link = opts.link(view.code);
    frame(`<h2>${me ? (people.length < 2 ? 'Send this link' : iHost ? 'Ready when you are' : 'You’re in') : esc(host ? host.name : 'A friend') + ' wants to play'}</h2>
      <p>${ways(view)}.</p>
      ${me ? `<div class="link"><code id="link">${esc(link.replace(/^https?:\/\//, ''))}</code><button class="btn go" data-go="send">${canShare ? 'Share the link' : 'Copy the link'}</button></div><p class="note">Or tell them the code: <b class="code">${view.code}</b></p>` : ''}
      <ol class="list">${seats}</ol>
      ${me || full ? '' : nameField()}
      ${oops()}
      ${iHost ? `<button class="btn go" data-go="start" ${people.length < 2 || busy ? 'disabled' : ''}>${busy || (people.length < 2 ? 'Waiting for one more' : 'Start with ' + people.length + ' people')}</button>` : me ? `<p class="wait">${esc(host ? host.name : 'The host')} starts the match. Keep this page open.</p>` : full ? '<p class="wait">This match is full. You can stay and watch once it starts.</p>' : `<button class="btn go" data-go="join" ${busy ? 'disabled' : ''}>${busy || 'Join the match'}</button>`}
      ${me ? '<button class="btn" data-go="leave">Leave</button>' : '<button class="btn" data-go="new">Set up a match of my own</button>'}
      ${me ? '' : `<h3>New to Dicemarch?</h3><p>It’s a Risk-style battle for an island: place troops, roll dice, take land. The game shows you how when it starts.</p>`}`);
  }
  function drawGone(head, text, more = '') {
    title(head);
    frame(`<h2>${head}</h2><p>${text}</p>${more}<button class="btn go" data-go="new">Set up a new match</button><button class="btn" data-go="solo">Play on your own</button>`);
  }
  const draw = () => { if (stopped || game) return; if (!code) drawNew(); else if (view) drawLobby(); else frame(`<h2>Match ${code}</h2>${oops() || '<p class="wait">Looking for the match…</p>'}${trouble ? '<button class="btn go" data-go="retry">Try again</button>' : ''}`); };

  // ---- Keeping up while waiting ----
  function got(next) {
    if (stopped || game) return;
    if (!next) { keys.drop(code); view = null; if (line) line.stop(); line = null; drawGone('That match is gone', 'It may have been called off, or nobody played it for two weeks. Check the link, or set up a new one.'); code = null; return; }
    view = next; trouble = '';
    if (next.v !== ONLINE) { drawGone(next.v > ONLINE ? 'One reload needed' : 'This match is from an older version', next.v > ONLINE ? 'Dicemarch was updated since you opened this page.' : 'Dicemarch has changed since it began, so it can’t be finished.', next.v > ONLINE ? '<button class="btn go" data-go="reload">Reload the page</button>' : ''); stopped = next.v > ONLINE ? stopped : true; return; }
    if (next.started) { catchUp(); return; }
    draw();
  }
  // An answer asked for before you had a seat here says you have none, so it's dropped.
  async function look() {
    const asked = code, key = keys.get(asked);
    try { const next = await api.look(asked, key, 0); if (code === asked && keys.get(asked) === key) got(next); } catch { if (!view) { trouble = REST; draw(); } }
  }
  async function wait() {
    const mine = code;
    if (opts.line && !line) line = opts.line(code, look);
    while (!stopped && !game && code === mine) { await pause(win.document.hidden ? 8000 : 2500); if (!stopped && !game && code === mine && view && !view.started) await look(); }
  }
  // ---- The match itself ----
  // A long match comes in pieces, so the game starts once all of it is here.
  let catching = false;
  async function catchUp() {
    if (catching) return;
    catching = true;
    try {
      const log = view.log.slice();
      while (log.length < view.rows) { const more = await api.look(code, keys.get(code), log.length); if (!more || !more.log.length) throw new Error('gone'); log.push(...more.log); view = more; }
      view = { ...view, log };
    } catch { catching = false; trouble = REST; view = null; draw(); return; }
    if (!stopped && !game) play();
  }
  function play() {
    if (line) line.stop();
    line = null;
    const key = keys.get(code), others = view.people.filter((p) => p.seat !== view.you).map((p) => p.name).join(' and ');
    if (view.you !== null) keys.put(code, key, { who: others, what: ways(view) });
    const net = joinMatch({ api, code, key, view, line: opts.line, wait: opts.wait, hidden: () => win.document.hidden, still: opts.still });
    if (view.you !== null) track('game_started', 'online');
    game = start(root, {
      storage: opts.storage, online: net, link: opts.link(code), title, fast: opts.fast, wait: opts.wait,
      track: (event, kind) => { if (event === 'game_finished') { if (view.you !== null) { keys.put(code, key, { over: true }); track(event, kind); } } },
      left: () => { keys.drop(code); opts.open(null); }, solo: opts.solo,
      async rematch() { const k = newKey(), next = await net.again(k, opts.seed ? opts.seed() : newSeed()); if (!next) throw new Error('gone'); keys.put(next.code, k, { what: ways(next) }); opts.open(next.code); },
    });
  }

  // ---- Buttons ----
  const during = async (words, job) => {
    if (busy) return;
    busy = words; trouble = ''; draw();
    try { await job(); } catch (e) { trouble = /busy/.test(e && e.message) ? 'A lot of matches are starting right now. Try again in a minute.' : REST; }
    busy = ''; draw();
  };
  const GO = {
    create: () => { const name = keepName(); return during('Setting it up…', async () => { const { end, rules } = setup(), key = newKey(); const next = await api.create(key, name, { rules, death: end === 'death', seed: opts.seed ? opts.seed() : newSeed() }); keys.put(next.code, key, { what: ways(next) }); opts.open(next.code); }); },
    join: () => { const name = keepName(); return during('Joining…', async () => { const key = keys.get(code) || newKey(), next = await api.join(code, key, name); if (next && next.you !== null) keys.put(code, key, { what: ways(next) }); busy = ''; got(next); if (line) line.send(); }); },
    start: () => during('Starting…', async () => { const next = await api.start(code, keys.get(code)); busy = ''; if (line) line.send(); got(next); }),
    leave: () => during('Leaving…', async () => { await api.quit(code, keys.get(code)); keys.drop(code); if (line) line.send(); opts.open(null); }),
    send: (b) => {
      const url = opts.link(view.code), say = (t) => { b.textContent = t; };
      if (canShare) { win.navigator.share({ title: 'Dicemarch', text: 'Play Dicemarch with me', url }).catch(() => {}); return; }
      try { win.navigator.clipboard.writeText(url).then(() => say('Copied'), () => say('Couldn’t copy. Select it above')); } catch { say('Couldn’t copy. Select it above'); }
    },
    'join-code': () => { const c = cleanCode(root.querySelector('#code').value); if (c) opts.open(c); else { trouble = 'A code is 6 letters and numbers.'; draw(); } },
    open: (b) => opts.open(b.dataset.code), new: () => opts.open(null), solo: () => opts.solo(), retry: () => { trouble = ''; draw(); look(); }, reload: () => win.location.reload(),
  };
  function onClick(e) {
    if (game) return;
    const b = e.target.closest('[data-go],[data-set]');
    if (!b || b.disabled) return;
    if (b.dataset.go) GO[b.dataset.go](b);
    else { keepName(); store.write(ID + ':friends', { ...setup(), [b.dataset.set]: b.dataset.to }); draw(); const again = root.querySelector(`[data-to="${b.dataset.to}"]`); if (again) again.focus(); }
  }
  const onInput = (e) => { if (!game && e.target.id === 'name') store.write('name', e.target.value.trim()); };
  const onKey = (e) => { if (game || e.key !== 'Enter') return; if (e.target.id === 'code') GO['join-code'](); };
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKey);
  root.addEventListener('input', onInput);
  draw();
  if (opts.code && !code) drawGone('That link doesn’t look right', 'A match link ends in a code of 6 letters and numbers.');
  else if (code) { look(); wait(); }
  return { stop() { stopped = true; if (line) line.stop(); root.removeEventListener('click', onClick); root.removeEventListener('keydown', onKey); root.removeEventListener('input', onInput); if (game) game.stop(); }, get game() { return game; }, get view() { return view; }, GO };
}
