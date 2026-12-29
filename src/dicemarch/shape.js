// Turns the fair hexagon layout into land with natural edges. Every pair of
// neighbors shares one wandering border, so who touches whom never changes.
import { hashSeed, makeRng } from '../daily/rng.js';
const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
// The drawing area, in phone pixels.
export const WIDE = 374, TALL = 480;
// Lands that can't fight are kept this far apart while the map settles.
const WATER = 15;
const far = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[0] + a[1] - b[0] - b[1]));
const k = (q, r) => q + ',' + r;
const f1 = (n) => n.toFixed(1);
// A pointy hexagon's corners. Corner i sits between neighbors i and i + 1.
const H3 = Math.sqrt(3) / 2;
const HEX = [[H3, 0.5], [0, 1], [-H3, 0.5], [-H3, -0.5], [0, -1], [H3, -0.5]];

// Starts from the plain grid and lets it settle: lands swell to a size that suits
// a thumb, lakes shrink, and nobody gains or loses a neighbor.
function settle(map, tag) {
  const rng = makeRng(tag + 'settle');
  const lands = map.cells.length;
  const cells = map.cells.concat(map.lakes);
  const at = new Map(), xy = [];
  const ring = cells.map(([q, r]) => HEX.map((h, i) => {
    const near = (d) => [q + DIRS[d % 6][0], r + DIRS[d % 6][1]];
    const id = [[q, r], near(i), near(i + 1)].map((c) => k(...c)).sort().join('|');
    if (!at.has(id)) { at.set(id, xy.length); xy.push([48 * (q + r / 2) + 27 * h[0] + (rng.next() - 0.5) * 9, 42 * r + 27 * h[1] + (rng.next() - 0.5) * 9]); }
    return at.get(id);
  }));
  // Water keeps its shape too. If a lake is squashed flat, the lands on either side look like neighbors.
  const size = cells.map((_, i) => (i < lands ? 27.5 + rng.next() * 3 : 15 + rng.next() * 3));
  const pull = cells.map((_, i) => (i < lands ? 1 : 0.3));
  // Which corners must keep clear water between them and which edges: those of lands that can't fight.
  const has = xy.map(() => []);
  for (let c = 0; c < lands; c++) for (const i of ring[c]) has[i].push(c);
  const shores = [];
  has.forEach((own, i) => {
    if (!own.length) return;
    for (let c = 0; c < lands; c++) if (!own.includes(c) && own.some((a) => !map.near[a].includes(c) && far(cells[a], cells[c]) < 4)) shores.push([i, c]);
  });
  const clear = ([i, c]) => {
    // The nearest edge of the land, and whether the corner has slipped inside it.
    const p = xy[i], v = ring[c];
    let best = null, d = 1e9, inside = true;
    for (let j = 0; j < 6; j++) {
      const a = xy[v[j]], b = xy[v[(j + 1) % 6]], vx = b[0] - a[0], vy = b[1] - a[1], wx = p[0] - a[0], wy = p[1] - a[1];
      if (vx * wy - vy * wx < 0) inside = false;
      const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy || 1))), dx = wx - t * vx, dy = wy - t * vy, e = dx * dx + dy * dy;
      if (e < d) { d = e; best = [v[j], v[(j + 1) % 6], t, dx, dy, vx, vy]; }
    }
    d = Math.sqrt(d);
    if (!inside && d >= WATER) return;
    const [a, b, t, x, y, vx, vy] = best, l = Math.sqrt(vx * vx + vy * vy) || 1;
    const [ux, uy] = inside || d < 0.5 ? [vy / l, -vx / l] : [x / d, y / d], m = (WATER + (inside ? d : -d)) * 0.5;
    p[0] += ux * m; p[1] += uy * m;
    xy[a][0] -= ux * m * (1 - t); xy[a][1] -= uy * m * (1 - t);
    xy[b][0] -= ux * m * t; xy[b][1] -= uy * m * t;
  };
  for (let n = 0; n < 220; n++) {
    const sum = xy.map(() => [0, 0, 0]);
    ring.forEach((v, c) => {
      let x = 0, y = 0, dot = 0, cross = 0;
      for (const i of v) { x += xy[i][0] / 6; y += xy[i][1] / 6; }
      v.forEach((i, j) => { const a = xy[i][0] - x, b = xy[i][1] - y; dot += a * HEX[j][0] + b * HEX[j][1]; cross += b * HEX[j][0] - a * HEX[j][1]; });
      const l = Math.sqrt(dot * dot + cross * cross) || 1, cs = dot / l, sn = cross / l;
      v.forEach((i, j) => {
        const s = sum[i];
        s[0] += pull[c] * (x + size[c] * (HEX[j][0] * cs - HEX[j][1] * sn));
        s[1] += pull[c] * (y + size[c] * (HEX[j][0] * sn + HEX[j][1] * cs));
        s[2] += pull[c];
      });
    });
    const w = WIDE / 2 - 9, h = TALL / 2 - 9;
    sum.forEach(([x, y, t], i) => { xy[i] = [Math.max(-w, Math.min(w, x / t)), Math.max(-h, Math.min(h, y / t))]; });
    shores.forEach(clear);
    // Any land still too tight for a thumb pushes back harder.
    if (n % 5 === 4) for (let c = 0; c < lands; c++) {
      const v = ring[c];
      let x = 0, y = 0, near = 99;
      for (const i of v) { x += xy[i][0] / 6; y += xy[i][1] / 6; }
      v.forEach((i, j) => { const a = xy[i], b = xy[v[(j + 1) % 6]], dx = b[0] - a[0], dy = b[1] - a[1]; near = Math.min(near, Math.abs(dx * (a[1] - y) - dy * (a[0] - x)) / Math.sqrt(dx * dx + dy * dy || 1)); });
      size[c] += Math.max(-0.4, Math.min(1.1, (24.4 - near) * 0.45));
      if (size[c] < 26) size[c] = 26;
    }
  }
  return { xy, at };
}

// The roomiest point in a land and how far it is from the edge: where the token
// stands, and the size of the thumb target.
function roomiest(p) {
  const xs = p.map((c) => c[0]), ys = p.map((c) => c[1]);
  const gap = (x, y) => {
    let inside = false, d = 1e9;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [ax, ay] = p[i], [bx, by] = p[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
      d = Math.min(d, (x - ax - t * vx) ** 2 + (y - ay - t * vy) ** 2);
    }
    return inside ? Math.sqrt(d) : 0;
  };
  let best = [0, 0, 0], x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (const step of [6, 2, 0.7]) {
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) { const d = gap(x, y); if (d > best[2]) best = [x, y, d]; }
    [x0, x1, y0, y1] = [best[0] - step, best[0] + step, best[1] - step, best[1] + step];
  }
  return best;
}

// Keeps the wildest capes inside the drawing area.
const squeeze = (n, max) => (n > max ? max + (n - max) * 0.3 : n < -max ? -max + (n + max) * 0.3 : n);

const drawn = new WeakMap(); // one drawing per island, however often it's asked for
export const makeShape = (map) => drawn.get(map) || drawn.set(map, drawShape(map)).get(map);
function drawShape(map) {
  const tag = 'shape/3/' + map.seed + '/';
  const isLand = new Set(map.cells.map((c) => k(...c)));
  const { xy, at: where } = settle(map, tag);
  const corner = (a, b, c) => xy[where.get([a, b, c].map((x) => k(...x)).sort().join('|'))];
  const edges = new Map();
  const edge = (a, i) => {
    const at = (d) => [a[0] + DIRS[(d + 6) % 6][0], a[1] + DIRS[(d + 6) % 6][1]];
    const b = at(i), from = corner(a, at(i - 1), b), to = corner(a, b, at(i + 1));
    const flip = k(...a) > k(...b), id = flip ? k(...b) + '|' + k(...a) : k(...a) + '|' + k(...b);
    let line = edges.get(id);
    if (!line) {
      const g = makeRng(tag + id), coast = !(isLand.has(k(...a)) && isLand.has(k(...b)));
      // Shared borders wander a little and coasts a bit more, never enough to close a channel.
      const wild = coast ? 0.12 : 0.06;
      let p = flip ? [to, from] : [from, to];
      for (let step = 0, amp = wild; step < 3; step++, amp *= 0.6) {
        const next = [p[0]];
        for (let j = 1; j < p.length; j++) {
          const [x1, y1] = p[j - 1], [x2, y2] = p[j], s = (g.next() - 0.5) * 2 * amp;
          next.push([(x1 + x2) / 2 - (y2 - y1) * s, (y1 + y2) / 2 + (x2 - x1) * s], p[j]);
        }
        p = next;
      }
      // One round of corner cutting takes the points off.
      const soft = [p[0]];
      for (let j = 0; j < p.length - 1; j++) soft.push([p[j][0] * 0.75 + p[j + 1][0] * 0.25, p[j][1] * 0.75 + p[j + 1][1] * 0.25], [p[j][0] * 0.25 + p[j + 1][0] * 0.75, p[j][1] * 0.25 + p[j + 1][1] * 0.75]);
      soft.push(p[p.length - 1]);
      line = soft.map(([x, y]) => [squeeze(x, WIDE / 2 - 11), squeeze(y, TALL / 2 - 11)]);
      edges.set(id, line);
    }
    return flip ? line.slice().reverse() : line;
  };
  const text = (p) => p.map((c) => f1(c[0]) + ' ' + f1(c[1])).join('L');
  const index = new Map(map.cells.map((c, i) => [k(...c), i]));
  const borders = [];
  const polys = [];
  const lands = map.cells.map((c, i) => {
    let pts = [];
    for (let d = 0; d < 6; d++) {
      const e = edge(c, d);
      pts = pts.concat(e.slice(0, -1));
      const j = index.get(k(c[0] + DIRS[d][0], c[1] + DIRS[d][1]));
      if (j === undefined) borders.push({ a: i, b: -1, d: 'M' + text(e) });
      else if (j > i) borders.push({ a: i, b: j, d: 'M' + text(e), mid: e[e.length >> 1], ends: [e[0], e[e.length - 1]] });
    }
    polys.push(pts);
    return 'M' + text(pts) + 'Z';
  });
  const spots = polys.map(roomiest);
  const all = polys.flat();
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const box = [Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3];
  return { lands, borders, spots, polys, box, contours: contours(tag, box) };
}

// Height lines, like a night survey map: level curves of smooth noise.
function contours(tag, [x0, y0, x1, y1]) {
  const seed = hashSeed(tag);
  const rnd = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const ease = (t) => t * t * (3 - 2 * t);
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
    return (rnd(i, j) * (1 - u) + rnd(i + 1, j) * u) * (1 - v) + (rnd(i, j + 1) * (1 - u) + rnd(i + 1, j + 1) * u) * v;
  };
  const S = 6, w = Math.ceil((x1 - x0) / S) + 1, h = Math.ceil((y1 - y0) / S) + 1;
  const g = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (x0 + i * S) / 34, y = (y0 + j * S) / 34; g.push(noise(x + 90, y + 90) * 0.75 + noise(x * 2.1 + 40, y * 2.1 + 40) * 0.25); }
  let out = '';
  for (const level of [0.26, 0.36, 0.46, 0.56, 0.66, 0.76]) {
    // March over the grid, then join the little pieces into long lines.
    const next = new Map();
    const link = (a, b) => { (next.get(a) || next.set(a, []).get(a)).push(b); (next.get(b) || next.set(b, []).get(b)).push(a); };
    const cut = {};
    const at = (i, j, side) => {
      const [i2, j2] = side ? [i, j + 1] : [i + 1, j], a = g[j * w + i], b = g[j2 * w + i2];
      if (a > level === b > level) return null;
      const id = i + '_' + j + '_' + side, t = (level - a) / (b - a);
      cut[id] = f1(x0 + (i + (i2 - i) * t) * S) + ' ' + f1(y0 + (j + (j2 - j) * t) * S);
      return id;
    };
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
      const hit = [at(i, j, 0), at(i + 1, j, 1), at(i, j + 1, 0), at(i, j, 1)].filter(Boolean);
      for (let n = 0; n + 1 < hit.length; n += 2) link(hit[n], hit[n + 1]);
    }
    const used = new Set();
    const walk = (s) => { let line = cut[s], c = s; used.add(s); for (;;) { const n = next.get(c).find((x) => !used.has(x)); if (!n) break; used.add(n); line += 'L' + cut[n]; c = n; } if (next.get(c).includes(s) && c !== s) line += 'Z'; out += 'M' + line; };
    for (const [id, l] of next) if (l.length === 1 && !used.has(id)) walk(id);
    for (const id of next.keys()) if (!used.has(id)) walk(id);
  }
  return out;
}

// Apple's guide is a 44-pixel target: a circle of radius 22 must fit in every land.
export const THUMB = 22;
export const fitsThumb = (map, sh = makeShape(map)) => Math.min(...sh.spots.map((p) => p[2])) * Math.min(1, (WIDE + 2) / (sh.box[2] - sh.box[0])) >= THUMB;

// The narrowest water between two lands that can't fight each other.
export function narrowest(map, sh = makeShape(map)) {
  const far = sh.polys.map((p) => { const xs = p.map((c) => c[0]), ys = p.map((c) => c[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; });
  let best = 30;
  for (let i = 0; i < sh.polys.length; i++) for (let j = 0; j < sh.polys.length; j++) {
    if (i === j || map.near[i].includes(j) || far[i][0] - far[j][2] > best || far[j][0] - far[i][2] > best || far[i][1] - far[j][3] > best || far[j][1] - far[i][3] > best) continue;
    const q = sh.polys[j];
    for (const [x, y] of sh.polys[i]) for (let n = 0; n < q.length; n++) {
      const a = q[n], b = q[(n + 1) % q.length], vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1)));
      best = Math.min(best, Math.hypot(x - a[0] - t * vx, y - a[1] - t * vy));
    }
  }
  return best;
}
// An island is only used if every land fits a thumb and every gap reads as water.
export const CHANNEL = 10;
export const readsWell = (map) => { const sh = makeShape(map); return fitsThumb(map, sh) && narrowest(map, sh) >= CHANNEL; };
