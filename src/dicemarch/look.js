// Everything about how the game LOOKS lives here, in shape.js and in dicemarch.css.
// Look: Night map. The rules, rivals and saves don't know about any of it.
import { makeShape } from './shape.js';

export const SIDES = [
  { name: 'You', token: '#3e9bff', edge: '#1c5ca6', land: '#1b3a63', ink: '#06152a', lit: '#b9deff' },
  { name: 'Rust', token: '#f4512f', edge: '#8f2a14', land: '#5a2219', ink: '#1f0702', lit: '#ffc3b3' },
  { name: 'Gold', token: '#ffe07a', edge: '#b08f2c', land: '#5e5222', ink: '#241c02', lit: '#fff6d2' },
];
export const OPEN = { token: '#8a94a8', edge: '#161c2a', land: '#222a3a', ink: '#d5dce8' };
export const side = (o) => (o < 0 ? OPEN : SIDES[o]);
const f1 = (n) => (+n).toFixed(1);

// Each side has a shape as well as a color.
const SIGIL = [
  (x, y, s) => `M${f1(x - s)} ${f1(y + s * 0.55)}L${f1(x)} ${f1(y - s * 0.75)}L${f1(x + s)} ${f1(y + s * 0.55)}V${f1(y + s)}L${f1(x)} ${f1(y - s * 0.1)}L${f1(x - s)} ${f1(y + s)}Z`,
  (x, y, s) => `M${f1(x)} ${f1(y - s)}L${f1(x + s)} ${f1(y)}L${f1(x)} ${f1(y + s)}L${f1(x - s)} ${f1(y)}Z`,
  (x, y, s) => `M${f1(x - s * 0.9)} ${f1(y)}a${f1(s * 0.9)} ${f1(s * 0.9)} 0 1 0 ${f1(s * 1.8)} 0a${f1(s * 0.9)} ${f1(s * 0.9)} 0 1 0 ${f1(-s * 1.8)} 0Z`,
];
// A pointy hexagon with rounded corners: the game's piece.
export function hex(x, y, r, round = 0.22) {
  const p = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i - Math.PI / 2; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
  const mix = (a, b, t) => f1(a[0] + (b[0] - a[0]) * t) + ' ' + f1(a[1] + (b[1] - a[1]) * t);
  return p.map((q, i) => `${i ? 'L' : 'M'}${mix(q, p[(i + 5) % 6], round)}Q${f1(q[0])} ${f1(q[1])} ${mix(q, p[(i + 1) % 6], round)}`).join('') + 'Z';
}
const MARKS = {
  town: 'M-7 4v-5l4-3.5 4 3.5v5ZM2 4V0l3-2.5L8 0v4Z',
  hill: 'M-9 4-3-5 0 0 3-3 9 4Z',
  keep: 'M-6 4V-5h2.5v2h2v-2h3v2h2v-2H6V4Z',
  crown: 'M-8 4-9-4-4 0 0-6 4 0 9-4 8 4Z',
};
export const markFor = (map, i) => (i === map.crown ? 'crown' : map.homes.includes(i) ? 'keep' : map.towns.has(i) ? 'town' : map.hills.has(i) ? 'hill' : null);

function token(o, n, x, y) {
  const c = side(o), r = 14.5;
  if (o < 0) return `<path d="${hex(x, y, 12.5)}" fill="${c.edge}" stroke="${c.token}" stroke-opacity=".75" stroke-width="1.3"/><text class="num" x="${f1(x)}" y="${f1(y + 4.9)}" font-size="14" fill="${c.ink}">${n}</text>`;
  const high = n >= 8 ? 3 : n >= 4 ? 2 : 1;
  let t = `<ellipse cx="${f1(x + 1.5)}" cy="${f1(y + r * 0.85)}" rx="${r}" ry="5" fill="#000" opacity=".45"/>`;
  for (let i = 0; i < high; i++) t += `<path d="${hex(x, y + 3 - i * 3, r)}" fill="${c.edge}"/><path d="${hex(x, y - i * 3, r)}" fill="${c.token}"/>`;
  const top = y - (high - 1) * 3;
  return t + `<path d="${hex(x, top, r - 1.2)}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1"/><path d="${SIGIL[o](x, top - 8.2, 3)}" fill="${c.ink}"/><text class="num" x="${f1(x)}" y="${f1(top + 8)}" font-size="${n > 99 ? 11 : n > 9 ? 13.8 : 15}" fill="${c.ink}">${n}</text>`;
}

// The board is drawn once per island. After that only what changed is touched,
// so a tap stays quick on a phone.
export function boardSvg(map) {
  const sh = makeShape(map);
  const [x0, y0, x1, y1] = sh.box;
  const box = `viewBox="${f1(x0)} ${f1(y0)} ${f1(x1 - x0)} ${f1(y1 - y0)}"`;
  // Two sheets: the glowing land, redrawn only when it changes hands, and the live pieces above it.
  let o = `<svg class="base" ${box} aria-hidden="true"><defs>`;
  o += sh.lands.map((d, i) => `<path id="p${i}" d="${d}"/><clipPath id="c${i}"><use href="#p${i}"/></clipPath>`).join('') + `<clipPath id="all">${sh.lands.map((_, i) => `<use href="#p${i}"/>`).join('')}</clipPath></defs>`;
  const coast = sh.borders.filter((b) => b.b < 0).map((b) => b.d).join('');
  // Water is unmistakably water: a lit channel with a pale shoreline. Lands across it can't fight.
  for (const [w, a] of [[34, 0.06], [26, 0.1], [19, 0.2]]) o += `<path d="${coast}" fill="none" stroke="#2a8ca0" stroke-opacity="${a}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  o += `<path d="${coast}" fill="none" stroke="#12586b" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/><path d="${coast}" fill="none" stroke="#a9e6ea" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round"/>`;
  o += '<g id="lands">' + sh.lands.map((_, i) => `<g clip-path="url(#c${i})">${`<use href="#p${i}"/>`.repeat(6)}</g>`).join('') + '</g>';
  o += `<g clip-path="url(#all)"><path d="${sh.contours}" fill="none" stroke="#fff" stroke-opacity=".15" stroke-width="1" stroke-linejoin="round"/></g>`;
  // Shared borders are dotted, like borders on a map: you can cross them.
  o += '<path id="thin" fill="none" stroke="#c9d3e6" stroke-opacity=".6" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="0.1 4.2"/><path id="thick" fill="none" stroke="#080c15" stroke-width="5" stroke-linejoin="round"/><path id="others" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="4 5"/><path id="line" fill="none" stroke="#fff" stroke-width="2.2" stroke-dasharray="5.5 3.5"/>';
  o += `</svg><svg class="live" ${box} role="group" aria-label="The island">`;
  o += '<g id="hits">' + sh.lands.map((_, i) => `<use class="hit" data-land="${i}" href="#p${i}"/>`).join('') + '</g>';
  o += '<g id="over"></g><g id="marks">' + map.cells.map((_, i) => { const m = markFor(map, i), [x, y] = sh.spots[i]; return m ? `<path class="mark" data-mark="${i}" transform="translate(${f1(x)} ${f1(y - 15)})" d="${MARKS[m]}"/>` : ''; }).join('') + '</g>';
  o += '<g id="tokens">' + map.cells.map((_, i) => `<g data-token="${i}"></g>`).join('') + '</g><g id="top"></g><g id="dice3"></g></svg>';
  return { html: o, shape: sh };
}

// ---- A battle on the board: each side's dice land beside its own token ----
const SIZE = 29;
const overlap = (p, q, pad = 0) => Math.max(0, (p[2] + q[2]) / 2 + pad - Math.abs(p[0] - q[0])) * Math.max(0, (p[3] + q[3]) / 2 + pad - Math.abs(p[1] - q[1]));
// What must stay in sight on a land: its token, and the icon of its terrain. Boxes are [x, y, w, h].
export const facts = (map, shape, spot) => map.cells.map((_, i) => { const [x, y] = spot(i), box = [[x, y - 1, 31, 35]]; if (markFor(map, i)) box.push([x, shape.spots[i][1] - 20, 21, 21]); return box; });
// The clearest place for both sides' dice: never over either land's token or icon, off each
// other, on the island's sheet, and away from other lands' numbers where there's room.
function placeDice(shape, seen, f, spot, na, nb) {
  const [x0, y0, x1, y1] = shape.box, size = (n) => [Math.max(86, Math.min(n, 3) * (SIZE + 2) + 8), Math.ceil(n / 3) * (SIZE + 2) + 21];
  const a = spot(f.a), b = spot(f.b), keep = seen[f.a].concat(seen[f.b]), rest = seen.filter((_, i) => i !== f.a && i !== f.b).flat();
  const spots = (c, away, [w, h]) => {
    const out = [];
    for (let i = 0; i < 24; i++) for (const d of [0, 8, 18, 32, 50, 75]) {
      const t = (Math.PI * i) / 12, x = c[0] + Math.cos(t) * (w / 2 + 17 + d), y = c[1] + Math.sin(t) * (h / 2 + 19 + d), p = [x, y, w, h];
      if (x - w / 2 < x0 || x + w / 2 > x1 || y - h / 2 < y0 || y + h / 2 > y1 || keep.some((q) => overlap(p, q, 1))) continue;
      out.push([...p, d * 2 + rest.reduce((m, q) => m + overlap(p, q), 0) * 0.06 + Math.hypot(x - c[0], y - c[1]) - Math.hypot(x - away[0], y - away[1]) * 0.5]);
    }
    return out.sort((p, q) => p[4] - q[4]).slice(0, 70);
  };
  let best = [[...a, ...size(na)], [...b, ...size(nb)]], bv = 1e9;
  const other = spots(b, a, size(nb));
  for (const p of spots(a, b, size(na))) for (const q of other) { const v = p[4] + q[4]; if (v < bv && !overlap(p, q, 3)) { bv = v; best = [p, q]; } }
  return best;
}
// Where a chance label goes: near its land, but never over the icon or number of a land it's about.
function placeTag(shape, seen, i, from, spot, w, taken) {
  const [x, y] = spot(i), [x0, y0, x1, y1] = shape.box, h = 17, keep = seen[i].concat(from === null ? [] : seen[from]), rest = seen.filter((_, k) => k !== i && k !== from).flat();
  let best = [x, y + 26, w, h], bv = 1e9;
  const near = [[0, 27, 0], [w / 2 + 17, 0, 3], [-w / 2 - 17, 0, 3]];
  for (let k = 0; k < 24; k++) for (const d of [0, 6, 13, 22]) { const q = (Math.PI * k) / 12; near.push([Math.cos(q) * (w / 2 + 17 + d), Math.sin(q) * (27 + d), 2 + d * 0.5 + (Math.sin(q) < 0 ? 2 : 0)]); }
  for (const [dx, dy, c] of near) {
    const p = [Math.max(x0 + w / 2 + 1, Math.min(x1 - w / 2 - 1, x + dx)), Math.max(y0 + h / 2 + 1, Math.min(y1 - h / 2 - 1, y + dy)), w, h];
    const v = c + keep.reduce((m, q) => m + overlap(p, q), 0) * 100 + taken.reduce((m, q) => m + overlap(p, q, 1), 0) * 20 + rest.reduce((m, q) => m + overlap(p, q), 0) * 0.3;
    if (v < bv) { bv = v; best = p; }
  }
  return best;
}
// f: { a, b, sides: [attacker, defender], dice: [[..], [..]], plus: [march, base], sums, win, stage, lost: [n, n] }
// stage 'roll' tumbles, 'sum' shows the totals, 'done' shows who won and what was lost.
// With `pairs`, dice are matched instead of added: `used` says how many of each side's count,
// `took` which of those won, and `caps` what's affecting each side's roll.
function fightSvg(f, shape, seen, spot) {
  const at = [spot(f.a), spot(f.b)], places = placeDice(shape, seen, f, spot, f.dice[0].length, Math.max(1, f.dice[1].length));
  let o = '';
  f.dice.forEach((dice, k) => {
    if (!dice.length && f.stage === 'roll') return;
    const [x, y, w, h] = places[k], rows = Math.ceil(dice.length / 3), done = f.stage === 'done', beat = !f.pairs && done && (k === 0) !== f.win, lit = done && !beat && !f.pairs;
    o += `<g><rect x="${f1(x - w / 2)}" y="${f1(y - h / 2)}" width="${f1(w)}" height="${f1(h)}" rx="9" fill="#0b1020" fill-opacity=".95" stroke="${lit ? '#7be0a5' : side(f.sides[k]).token}" stroke-width="${lit ? 2.4 : 1.4}"/>`;
    dice.forEach((n, i) => {
      const row = Math.floor(i / 3), inRow = Math.min(3, dice.length - row * 3), cx = x + ((i % 3) - (inRow - 1) / 2) * (SIZE + 2), cy = y - h / 2 + 3 + (row + 0.5) * (SIZE + 2);
      const p = done && f.pairs ? f.pairs[i] : null, took = p && p.won === (k === 0), dim = beat || (done && f.pairs && (!p || !took));
      o += `<g transform="translate(${f1(cx)} ${f1(cy)})">${took ? `<rect x="-15" y="-15.5" width="30" height="30" rx="7.5" fill="none" stroke="#7be0a5" stroke-width="2.4"/>` : ''}<g ${dim ? `opacity="${f.pairs && !p ? 0.22 : 0.5}" ` : ''}class="${f.stage === 'roll' ? 'toss' : ''}" style="--x:${f1(at[k][0] - cx)}px;--y:${f1(at[k][1] - cy)}px;animation-delay:${i * 45}ms"><g transform="scale(${SIZE / 40})" data-face="${f.sides[k]}">${dieArt(n, f.sides[k])}</g></g></g>`;
    });
    const words = f.pairs ? f.caps[k] || 'No extras' : !dice.length ? '' + f.plus[k] : f.stage === 'roll' ? f.plus[k] + ' + ?' : f.plus[k] + ' + ' + dice.reduce((p, q) => p + q, 0) + ' = ' + f.sums[k];
    o += `<text class="num" x="${f1(x)}" y="${f1(y + h / 2 - 5)}" font-size="${f.pairs ? Math.min(11.5, (w - 8) / (words.length * 0.56)).toFixed(1) : 13}" fill="${beat || (f.pairs && !f.caps[k]) ? '#a3afc4' : '#fff'}">${words}</text></g>`;
  });
  if (f.stage === 'done') f.lost.forEach((n, k) => {
    if (!n) return;
    const t = '−' + n, w = t.length * 7.5 + 9, right = at[k][0] + 14 + w < shape.box[2], x = at[k][0] + (right ? 1 : -1) * (13 + w / 2), y = at[k][1] + 3;
    o += `<g class="hurt"><rect x="${f1(x - w / 2)}" y="${f1(y - 8)}" width="${f1(w)}" height="18" rx="9" fill="#fff" stroke="#080c15" stroke-width="1.8"/><text class="num" x="${f1(x)}" y="${f1(y + 5.4)}" font-size="13.5" fill="#080c15">${t}</text></g>`;
  });
  return o;
}

export function makeBoard(host, map) {
  const { html, shape } = boardSvg(map);
  host.innerHTML = html;
  const $ = (q) => host.querySelector(q);
  const lands = [...$('#lands').children], hits = [...$('#hits').children], tokens = [...$('#tokens').children];
  const had = map.cells.map(() => ({}));
  let bordersFor = '', fightFor = null;
  const spot = (i) => { const [x, y] = shape.spots[i]; return [x, y + (markFor(map, i) ? 4 : 1)]; };
  const seen = facts(map, shape, spot);
  // Where your lands meet somebody else's: a bright edge along your side of it, and an arrow
  // pointing in wherever a rival could attack. Lands with nothing to fear step back.
  function borderSvg(s, me) {
    const c = side(me), edges = new Map();
    let o = '', arrows = '';
    for (const b of shape.borders) {
      if (b.b < 0 || (s.owner[b.a] === me) === (s.owner[b.b] === me)) continue;
      const [i, n] = s.owner[b.a] === me ? [b.a, b.b] : [b.b, b.a], who = s.owner[n];
      edges.set(i, (edges.get(i) || '') + b.d);
      if (who < 0) continue;
      // It crosses the border square on, from their side to yours.
      const [x, y] = b.mid, [p, q] = shape.spots[n], [v, w] = shape.spots[i], [e, f] = b.ends, up = [e[1] - f[1], f[0] - e[0]];
      const way = up[0] * (v - p) + up[1] * (w - q) < 0 ? -1 : 1, turn = (Math.atan2(up[1] * way, up[0] * way) * 180) / Math.PI;
      arrows += `<path class="threat" data-at="${i}" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(turn)})" d="M-9-3H.5V-7.5L11.5 0 .5 7.5V3H-9Z" fill="${side(who).token}" stroke="#080c15" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/>`;
    }
    s.owner.forEach((w, i) => {
      if (w !== me) return;
      const d = edges.get(i);
      o += d ? `<g class="edge" data-edge="${i}" clip-path="url(#c${i})" fill="none" stroke="${c.lit}" stroke-linejoin="round" stroke-linecap="round">${[[26, 0.16], [19, 0.28], [13, 0.95]].map(([k, a]) => `<path d="${d}" stroke-width="${k}" stroke-opacity="${a}"/>`).join('')}</g>` : `<use class="inner" data-inner="${i}" href="#p${i}" fill="#0b1020" fill-opacity=".5"/>`;
    });
    return o + arrows;
  }
  return {
    shape, facts: seen,
    draw(s, ui) {
      const me = ui.me || 0, owners = s.owner.join() + '/' + me;
      if (owners !== bordersFor) {
        bordersFor = owners;
        const inner = shape.borders.filter((b) => b.b >= 0);
        const front = inner.filter((b) => s.owner[b.a] !== s.owner[b.b]), yours = (b) => s.owner[b.a] === me || s.owner[b.b] === me, path = (l) => l.map((b) => b.d).join('');
        $('#thin').setAttribute('d', inner.filter((b) => s.owner[b.a] === s.owner[b.b]).map((b) => b.d).join(''));
        $('#thick').setAttribute('d', path(front));
        // Your own border is the bold one. Everyone else's is there, but quieter.
        $('#line').setAttribute('d', path(front.filter(yours)));
        $('#others').setAttribute('d', path(front.filter((b) => !yours(b))));
      }
      for (let i = 0; i < map.cells.length; i++) {
        const o = s.owner[i], was = had[i], c = side(o);
        if (was.o !== o) {
          const [fill, ...glow] = lands[i].children;
          fill.setAttribute('fill', c.land);
          const marks = o < 0 ? [[0, 0], [0, 0], [0, 0], [8, 0.08], [2, 0.16]] : [[26, 0.09], [19, 0.11], [13, 0.15], [8, 0.22], [4, 0.75]];
          glow.forEach((p, n) => { p.setAttribute('fill', 'none'); p.setAttribute('stroke', c.token); p.setAttribute('stroke-width', marks[n][0]); p.setAttribute('stroke-opacity', marks[n][1]); });
          const m = $(`[data-mark="${i}"]`);
          if (m) { m.setAttribute('fill', o < 0 ? '#b9c5da' : c.token); m.setAttribute('stroke', '#080c15'); m.setAttribute('stroke-width', '2.4'); m.setAttribute('paint-order', 'stroke'); }
        }
        if (was.o !== o || was.n !== s.troops[i]) {
          const [x, y] = shape.spots[i], n = s.troops[i];
          tokens[i].innerHTML = token(o, n, ...spot(i));
          $(`[data-mark="${i}"]`)?.setAttribute('transform', `translate(${f1(x)} ${f1(y - 15 - (o < 0 ? -1 : n >= 8 ? 6 : n >= 4 ? 3 : 0))})`);
        }
        const ready = ui.can.has(i), label = ui.label(i);
        const cls = ui.eager.has(i) && ui.from === null && !ui.quiet ? 'ready' : '';
        if (was.cls !== cls) tokens[i].setAttribute('class', cls);
        if (was.ready !== ready) { hits[i].setAttribute('role', ready ? 'button' : 'img'); if (ready) hits[i].setAttribute('tabindex', '0'); else hits[i].removeAttribute('tabindex'); hits[i].setAttribute('class', ready ? 'hit can' : 'hit'); }
        if (was.label !== label) hits[i].setAttribute('aria-label', label);
        had[i] = { o, n: s.troops[i], cls, ready, label };
      }
      let over = '', top = '';
      s.walls.forEach((w, i) => { if (w >= 0) over += `<g clip-path="url(#c${i})"><use href="#p${i}" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="4 3" stroke-opacity=".55"/></g>`; });
      if (ui.border) over += borderSvg(s, me);
      // The lands your cards name.
      for (const [i, own] of ui.named || []) over += `<g class="named" clip-path="url(#c${i})"><use href="#p${i}" fill="#b79cff" fill-opacity="${own ? 0.34 : 0.2}" stroke="#b79cff" stroke-width="9"/></g>`;
      if (ui.flash !== null && ui.flash !== undefined) over += `<use class="flash" href="#p${ui.flash}" fill="#fff"/>`;
      for (const i of ui.can) if (s.owner[i] !== me) over += `<g clip-path="url(#c${i})"><use href="#p${i}" fill="#fff" fill-opacity=".17" stroke="#fff" stroke-width="5" stroke-dasharray="5 4"/></g>`;
      if (ui.from !== null) over += `${[[14, 0.1], [10, 0.16], [7, 0.25]].map(([w, a]) => `<use href="#p${ui.from}" fill="none" stroke="#fff" stroke-opacity="${a}" stroke-width="${w}" stroke-linejoin="round"/>`).join('')}<use href="#p${ui.from}" fill="#fff" fill-opacity=".2"/><use href="#p${ui.from}" fill="none" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"/>`;
      // A small arrowhead on every border the chosen land can attack across.
      if (ui.from !== null) for (const b of shape.borders) {
        const to = b.a === ui.from ? b.b : b.b === ui.from ? b.a : -1;
        if (to < 0 || !ui.tags.has(to)) continue;
        const [x, y] = b.mid, [p, q] = spot(ui.from), [m, n] = spot(to), turn = (Math.atan2(n - q, m - p) * 180) / Math.PI;
        over += `<path class="reach" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(turn)})" d="M-3.5-7 5.5 0-3.5 7Z" fill="#fff" stroke="#080c15" stroke-width="2.2" stroke-linejoin="round"/>`;
      }
      if (ui.arrow) {
        const [a, b] = ui.arrow.map(spot), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), u = [dx / l, dy / l];
        const p = (t, q = 0) => f1(a[0] + u[0] * t - u[1] * q) + ' ' + f1(a[1] + u[1] * t + u[0] * q);
        // It stops short of a terrain icon, which sits above its number.
        const go = markFor(map, ui.arrow[0]) && u[1] < -0.45 ? 34 : 15, end = markFor(map, ui.arrow[1]) && u[1] > 0.45 ? 33 : 14;
        const d = l - end - 9 > go ? `M${p(go)}L${p(l - end - 9)}` : '', head = `M${p(l - end)}L${p(l - end - 11, 7)}L${p(l - end - 11, -7)}Z`;
        top += `<g class="arrow"><path d="${d}" stroke="#080c15" stroke-width="9" stroke-linecap="round"/><path d="${head}" fill="#080c15" stroke="#080c15" stroke-width="5" stroke-linejoin="round"/><path d="${d}" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><path d="${head}" fill="#fff"/></g>`;
      }
      const taken = [];
      for (const [i, t] of ui.tags) {
        if (ui.arrow && ui.arrow[1] === i) continue; // the arrow sits there now, and the panel says the chance
        const w = t.text.length * 7 + 11, [x, y] = placeTag(shape, seen, i, ui.from, spot, w, taken);
        taken.push([x, y, w, 17]);
        top += `<g class="tag ${t.kind}" data-tag="${i}"><rect x="${f1(x - w / 2)}" y="${f1(y - 8.5)}" width="${f1(w)}" height="17" rx="8.5" fill="${t.kind === 'win' ? '#7be0a5' : '#ffffff'}" stroke="#080c15" stroke-width="1.6"/><text class="num" x="${f1(x)}" y="${f1(y + 4.2)}" font-size="12" fill="#080c15">${t.text}</text></g>`;
      }
      $('#over').innerHTML = over;
      $('#top').innerHTML = top;
      const f = ui.fight || null;
      if (f !== fightFor) { fightFor = f; $('#dice3').innerHTML = f ? fightSvg(f, shape, seen, spot) : ''; }
    },
    // While dice tumble only their faces change, so the throw stays smooth.
    faces(list) { $('#dice3').querySelectorAll('[data-face]').forEach((g, i) => { g.innerHTML = dieArt(list[i], +g.dataset.face); }); },
    // A tap in the sea goes to the land beside it, if one is close.
    nearest(x, y) {
      let best = null, bd = 34;
      shape.spots.forEach(([a, b], i) => { const d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; best = i; } });
      return best;
    },
  };
}

const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
function dieArt(n, o = 0) {
  const c = side(o), ink = o < 0 ? '#161c2a' : c.ink;
  return `<rect x="-18" y="-16" width="36" height="35" rx="8" fill="${o < 0 ? '#566076' : c.edge}"/><rect x="-18" y="-19" width="36" height="35" rx="8" fill="${o < 0 ? '#c3ccdd' : c.token}"/><rect x="-16.8" y="-17.8" width="33.6" height="32.6" rx="7" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.4"/>${PIPS[n].map(([a, b]) => `<circle cx="${a * 9}" cy="${b * 9 - 1.5}" r="3.6" fill="${ink}"/>`).join('')}`;
}
export const dieSvg = (n, o = 0) => `<svg viewBox="-20 -20 40 40" aria-hidden="true">${dieArt(n, o)}</svg>`;
export const flagSvg = (o) => `<svg viewBox="-13 -14 26 28" aria-hidden="true"><path d="${hex(0, 0, 13)}" fill="${side(o).token}"/><path d="${SIGIL[o](0, 0, 5)}" fill="${side(o).ink}"/></svg>`;
export const flameSvg = () => '<svg viewBox="0 0 20 26" aria-hidden="true"><path d="M10.500 0c1.300 5 8.500 7.700 8.500 15.600a9.300 9.300 0 0 1-18.600 0c0-3.600 1.700-6.200 3.700-8.200.3 1.900 1.100 3 2.300 3.700C6 6.700 7.500 2.800 10.500 0Z" fill="#ff6a45"/><path d="M10 13c.8 2.800 4.200 3.700 4.200 7.300a4.200 4.200 0 0 1-8.500 0c0-3 3-4 4.300-7.300Z" fill="#ffd34d"/></svg>'.replace(/(\.\d)00/g, '$1');
export const starSvg = (on) => `<svg class="star${on ? ' on' : ''}" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-11 3.2-3.8 11-3.2 5 1.9 7 9.5 0 5.4-7 9.5-5 1.9-11-3.2-3.2-3.8Z"/></svg>`;
export const badgeSvg = (on) => `<svg class="medal${on ? ' on' : ''}" viewBox="-20 -20 40 40" aria-hidden="true"><path class="rib" d="M-9 4-12 19-5 15 0 19 5 15 12 19 9 4Z"/><path class="disc" d="${hex(0, -3, 15)}"/>${on ? '<path class="tick" d="M-6-3-1 2 7-8"/>' : '<circle class="dot" cy="-3" r="3"/>'}</svg>`;
const CARD_ART = {
  foot: '<path d="M-8.500-10h2.200V10h-2.200Z"/><circle cx="2" cy="-6" r="3.700"/><path d="M-4 10V4.500a6 6 0 0 1 12 0V10Z"/>'.replace(/(\.\d)00/g, '$1'),
  horse: '<path fill-rule="evenodd" d="M-6 10C-6 4-1.500 2-2.500-1.500L-7.500 1-10-2.500-3-9.500-2-11.500 0-9.500C6-9 9-3.500 8.500 10ZM-2.800-6.600a1.300 1.300 0 1 0 .1 0Z"/>'.replace(/(\.\d)00/g, '$1'),
  cannon: '<path d="M-11-1.500 7.500-9.500 10.500-3-6 5Z"/><circle cx="-2" cy="4.500" r="5" fill="none" stroke="currentColor" stroke-width="2.400"/><circle cx="-2" cy="4.500" r="1.700"/>'.replace(/(\.\d)00/g, '$1'),
  wild: '<path d="M0-10.500 3-3.600 10.400-3 4.800 1.800 6.700 9 0 5.100-6.700 9-4.800 1.800-10.400-3-3-3.600Z"/>',
  levy: '<path d="M-9 9V1l4-3 4 3v8ZM1 9V1l4-3 4 3v8Z"/><circle cx="-5" cy="-6" r="3"/><circle cx="5" cy="-6" r="3"/>',
  charm: '<path fill-rule="evenodd" d="M-9-9H9V9H-9ZM-5-5.5v3h3v-3Zm7 0v3h3v-3ZM-5-1.500v3h3v-3Zm7 0v3h3v-3ZM-5 2.500v3h3v-3Zm7 0v3h3v-3Z"/>'.replace(/(\.\d)00/g, '$1'),
  walls: '<path d="M-10 9V-6h4v3h4v-3h4v3h4v-3h4V9Z"/>',
  gust: '<path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M-10-3H4a3.5 3.5 0 1 0-3-5M-10 2H7a3.5 3.5 0 1 1-3 5M-10 7h7"/>',
};
export const markSvg = (m) => `<svg viewBox="-10 -9 20 15" aria-hidden="true"><path d="${MARKS[m]}" fill="currentColor"/></svg>`;
export const cardSvg = (name) => `<svg viewBox="-12 -12 24 24" fill="currentColor" aria-hidden="true">${CARD_ART[name]}</svg>`;
