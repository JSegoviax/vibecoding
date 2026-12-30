// Everything about how California Tycoon LOOKS: the square board, the eight districts standing on it,
// the dice and the small icons. The rules, rivals and saves don't know about any of it.
import { DISTRICTS, inDistrict, SIZE, SPACES } from './board.js';

export const SIDES = [
  { name: 'You', token: '#3e9bff', edge: '#1c5ca6', land: '#1b3a63', ink: '#06152a', lit: '#b9deff' },
  { name: 'Rust', token: '#f4512f', edge: '#8f2a14', land: '#5a2219', ink: '#1f0702', lit: '#ffc3b3' },
  { name: 'Gold', token: '#ffe07a', edge: '#b08f2c', land: '#5e5222', ink: '#241c02', lit: '#fff6d2' },
];
// Each district has its own color and picture, so a set can be told from its neighbors at a glance.
export const HUE = ['#7fd6cb', '#dcb48c', '#f3a5c4', '#93d69d', '#bcaaf5', '#f5b265', '#8fcdf0', '#efe6b2'];
const f1 = (n) => (+n).toFixed(1);
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const S = 1000, C = 132, T = (S - 2 * C) / 9;
// Eleven spaces a side. Payday is bottom right and play runs clockwise, so it leaves along the bottom.
export function placeOf(i) {
  const e = S - C;
  if (i === 0) return [e, e, C, C];
  if (i < 10) return [e - i * T, e, T, C];
  if (i === 10) return [0, e, C, C];
  if (i < 20) return [0, e - (i - 10) * T, C, T];
  if (i === 20) return [0, 0, C, C];
  if (i < 30) return [C + (i - 21) * T, 0, T, C];
  if (i === 30) return [e, 0, C, C];
  return [e, C + (i - 31) * T, C, T];
}
const mix = (a, b, t) => '#' + [1, 3, 5].map((k) => Math.round(parseInt(a.slice(k, k + 2), 16) * t + parseInt(b.slice(k, k + 2), 16) * (1 - t)).toString(16).padStart(2, '0')).join('');

// ---- Small drawings, all on a 24 by 24 square ----
const G = (d, more = '') => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${more}`;
const F = (d) => `<path d="${d}" fill="currentColor"/>`;
export const ICON = {
  d0: G('M12 8v13M5 14c0 4 3 7 7 7s7-3 7-7M8 11h8') + '<circle cx="12" cy="5" r="2.6" fill="none" stroke="currentColor" stroke-width="2"/>',
  d1: G('M2 20c4-7 7-7 10-3 3-6 6-6 10 3ZM8 10v-4l3.5-3L15 6v4'),
  d2: G('M12.5 21c-1-5-.8-8 0-12') + F('M12.6 9C9 5.5 5.500 6 3.500 9.500c3-1.300 6-1.300 9.100-.5ZM12.600 9c3.600-3.500 7-3 9 .5-3-1.300-6-1.300-9-.5ZM12.600 9C11.500 4.500 8.500 2.500 5 3c3.500 1 6 3 7.600 6ZM12.600 9c1-4.500 4-6.500 7.500-6-3.500 1-6 3-7.500 6Z'),
  d3: F('M12 2 6.500 10H9l-4.500 7h6v4h3v-4h6L15 10h2.500Z'),
  d4: G('M2 17h20M6 21V6M18 21V6M2 12c2 0 3.500-2 4-6 1.500 6 4 8 6 8s4.500-2 6-8c.5 4 2 6 4 6M10 14v3M14 14v3'),
  d5: '<circle cx="12" cy="14" r="7.500" fill="currentColor"/>' + F('M12.500 6c.5-3 3-4 6-3.500-.5 3-3 4.200-6 3.500Z'),
  d6: G('M2 9c3-4 6-4 8 0s5 4 7 0 3-3 5-2M2 16c3-4 6-4 8 0s5 4 7 0 3-3 5-2'),
  d7: '<circle cx="12" cy="13" r="4.600" fill="currentColor"/>' + G('M12 3v2.500M3 13h2.500M18.500 13H21M5.600 6.600l1.800 1.800M18.400 6.600l-1.800 1.800M4 20.500h16'),
  burger: '<path d="M3 10.500C3 6 7 3.500 12 3.500s9 2.500 9 7Z" fill="#eaa24a"/><path d="M2.500 12.200c1.600 0 1.600 1.600 3.200 1.600s1.600-1.600 3.200-1.600 1.600 1.600 3.200 1.600 1.600-1.600 3.200-1.600 1.600 1.600 3.200 1.600 1.600-1.600 3-1.600" fill="none" stroke="#63c26d" stroke-width="2.200" stroke-linecap="round"/><rect x="3" y="14.500" width="18" height="2.800" rx="1.400" fill="#8a4c33"/><path d="M3.500 18.300h17c0 1.800-1.200 2.700-3 2.700h-11c-1.800 0-3-.9-3-2.700Z" fill="#eaa24a"/><path d="M8 6.600h.1M12 5.800h.1M16 6.600h.1M10 8.600h.1M14 8.600h.1" stroke="#fff3d6" stroke-width="1.500" stroke-linecap="round"/>',
  lot: G('M3 9.500h18V20H3ZM3 9.500 20 4.500M6 8.600l1.500-3M11 7.200l1.500-3M16 5.800l1.500-2.500') + F('M10 12l5 2.700-5 2.800Z'),
  pier: G('M12 21 8 11.500M12 21l4-9.500M4 21h16') + '<circle cx="12" cy="9.500" r="7" fill="none" stroke="currentColor" stroke-width="2"/>' + G('M12 2.500v14M5 9.500h14M7 4.500l10 10M17 4.500l-10 10'),
  payday: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/>' + G('M15.500 9c-.5-1.300-1.800-2-3.500-2-2 0-3.400.9-3.400 2.400 0 3.600 7 1.700 7 5.200 0 1.500-1.500 2.400-3.600 2.400-1.900 0-3.200-.7-3.700-2M12 5v14'),
  jam: F('M4 9.500 5.500 6h7L14 9.500h1.500V14H14a2 2 0 0 1-4 0H8a2 2 0 0 1-4 0H2.500V9.500ZM10 16.500l1.200-2h6.300l1.500 2.500h2V21h-1.500a1.800 1.800 0 0 1-3.500 0h-2a1.800 1.800 0 0 1-3.500 0H9v-4.500Z'),
  beach: F('M3 12C4 6.500 8 3.500 13 4.500s8 5 7.500 10c-1.500-1.500-3-1.800-4.500-1-1.300-1.800-3-2.300-4.700-1.500-1.200-1.900-3-2.500-4.700-1.600C5.300 10.400 4 11 3 12Z') + G('m12 12-3.500 9M4 21h15'),
  detour: G('M6 21v-9c0-3 2-5 5-5h8M15 3l4 4-4 4'),
  news: G('M3 5h14v14a2 2 0 0 0 4 0V9h-4M3 5v14a2 2 0 0 0 2 2h14M6.500 9h7M6.500 13h7M6.500 17h4'),
  block: G('M2 5c6 4 14 4 20 0') + F('M4 6.500l1 5 3.500-3.600ZM10 8.200l2 5 2-5ZM15.500 7.900 19 11.500l1-5Z') + G('M5 21v-4M12 21v-5M19 21v-4M3 17h18'),
  fee: G('M6 3h12v18l-3-2-3 2-3-2-3 2ZM9.500 8h5M9.500 12h5'),
};
const iconFor = (sp) => (sp.kind === 'hood' ? 'd' + sp.d : sp.kind === 'draw' ? (sp.name.includes('Pier') ? 'pier' : 'lot') : sp.kind);
const TONE = { burger: '#ffd59a', draw: '#ffd98f', payday: '#7be0a5', jam: '#ff9d8a', beach: '#ffd98f', detour: '#ff9d8a', news: '#ffb3a6', block: '#ffc7dd', fee: '#aebbd0' };
export const toneOf = (sp) => (sp.kind === 'hood' ? HUE[sp.d] : TONE[sp.kind]);
export const iconSvg = (sp, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" style="color:${toneOf(sp)}">${ICON[iconFor(sp)]}</svg>`;
export const districtSvg = (d, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" style="color:${HUE[d]}">${ICON['d' + d]}</svg>`;

// Each side has a shape as well as a color.
const SIGIL = [
  (x, y, s) => `M${f1(x - s)} ${f1(y + s * 0.55)}L${f1(x)} ${f1(y - s * 0.75)}L${f1(x + s)} ${f1(y + s * 0.55)}V${f1(y + s)}L${f1(x)} ${f1(y - s * 0.1)}L${f1(x - s)} ${f1(y + s)}Z`,
  (x, y, s) => `M${f1(x)} ${f1(y - s)}L${f1(x + s)} ${f1(y)}L${f1(x)} ${f1(y + s)}L${f1(x - s)} ${f1(y)}Z`,
  (x, y, s) => `M${f1(x - s * 0.9)} ${f1(y)}a${f1(s * 0.9)} ${f1(s * 0.9)} 0 1 0 ${f1(s * 1.8)} 0a${f1(s * 0.9)} ${f1(s * 0.9)} 0 1 0 ${f1(-s * 1.8)} 0Z`,
];
function hex(x, y, r, round = 0.22) {
  const p = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i - Math.PI / 2; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
  const m = (a, b, t) => f1(a[0] + (b[0] - a[0]) * t) + ' ' + f1(a[1] + (b[1] - a[1]) * t);
  return p.map((q, i) => `${i ? 'L' : 'M'}${m(q, p[(i + 5) % 6], round)}Q${f1(q[0])} ${f1(q[1])} ${m(q, p[(i + 1) % 6], round)}`).join('') + 'Z';
}
const chip = (x, y, r, o, off) => (off ? `<path d="${hex(x, y, r - 2)}" fill="#111827" stroke="${SIDES[o].token}" stroke-width="${f1(r * 0.13)}"/><path d="${SIGIL[o](x, y, r * 0.4)}" fill="${SIDES[o].token}"/>` : `<path d="${hex(x, y + r * 0.16, r)}" fill="${SIDES[o].edge}"/><path d="${hex(x, y, r)}" fill="${SIDES[o].token}"/><path d="${SIGIL[o](x, y, r * 0.46)}" fill="${SIDES[o].ink}"/>`);
export const flagSvg = (o) => `<svg viewBox="0 0 24 24" aria-hidden="true">${chip(12, 11.4, 11, o)}</svg>`;

// ---- One district, standing on its own block of land. Its height is its price today. ----
const HW = 50, HH = 27, WALL = { slump: 12, steady: 30, boom: 66 };
const SPOTS = { 2: [[-26, -13], [26, 13]], 3: [[0, -27], [-52, 0], [52, 0]] };
const poly = (pts, fill, more = '') => `<path d="M${pts.map(([x, y]) => f1(x) + ' ' + f1(y)).join('L')}Z" fill="${fill}"${more}/>`;
function windows(x, y, w, h, slope, rows, cols, lit, skip) {   // lit windows on one wall; x,y is its top near corner
  let o = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (skip && (r * 7 + c * 3 + skip) % 5 === 0 && lit === 1) continue;
    const a = x + (c + 0.24) * (w / cols), b = y + (c + 0.24) * (w / cols) * slope + (r + 0.28) * (h / rows), ww = (w / cols) * 0.54, hh = (h / rows) * 0.5;
    o += `<path d="M${f1(a)} ${f1(b)}l${f1(ww)} ${f1(ww * slope)}v${f1(hh)}l${f1(-ww)} ${f1(-ww * slope)}Z"/>`;
  }
  return `<g fill="${lit === 2 ? '#ffd873' : lit ? '#d9c27e' : '#0d1320'}"${lit === 1 ? ' opacity=".8"' : ''}>${o}</g>`;
}
function house(x, y, k, o, lit) {
  const w = 17 * k, h = 14 * k, s = 0.52, c = SIDES[o], dim = lit ? 1 : 0.62;
  const L = [x - w, y - w * s], B = [x, y], R = [x + w, y - w * s], up = (p, n) => [p[0], p[1] - n], top = [x - w * 0.5, y - w * s * 0.5 - h - w * 0.62], back = [x + w * 0.5, y - w * s * 1.5 - h - w * 0.62];
  return poly([L, B, up(B, h), up(L, h)], mix('#9fb0cc', '#141b29', dim)) + poly([B, R, up(R, h), up(B, h)], mix('#6b7b98', '#141b29', dim))
    + windows(x - w, y - w * s - h, w, h, s, 1, 2, lit) + windows(x, y - h, w, h, -s, 1, 1, lit)
    + poly([up(L, h), up(B, h), top], mix(c.lit, c.edge, 0.25 * dim)) + poly([up(B, h), up(R, h), back, top], mix(c.token, '#141b29', dim));
}
function tower(x, y, k, o, lit, seed) {
  const w = 19 * k, h = 88 * k, s = 0.52, c = SIDES[o], dim = lit ? 1 : 0.62;
  const L = [x - w, y - w * s], B = [x, y], R = [x + w, y - w * s], up = (p, n) => [p[0], p[1] - n], K = [x, y - 2 * w * s];
  return poly([L, B, up(B, h), up(L, h)], mix('#7f90ae', '#141b29', dim)) + poly([B, R, up(R, h), up(B, h)], mix('#55647f', '#141b29', dim))
    + windows(x - w, y - w * s - h, w, h, s, 6, 2, lit, seed) + windows(x, y - h, w, h, -s, 6, 2, lit, seed + 2)
    + poly([up(L, h), up(B, h), up(R, h), up(K, h)], mix(c.token, '#141b29', dim)) + poly([[x - w * 0.45, y - w * s - h], [x, y - w * s * 0.55 - h], [x + w * 0.45, y - w * s - h], [x, y - w * s * 1.45 - h]], mix(c.lit, '#141b29', dim))
    + `<path d="M${f1(x)} ${f1(y - w * s - h)}v${f1(-16 * k)}" stroke="#dbe6f8" stroke-width="2"/><circle cx="${f1(x)}" cy="${f1(y - w * s - h - 17 * k)}" r="2.600" fill="${lit ? '#ff6d57' : '#56617a'}"/>`;
}
const HOMES = { 1: [[0, 10, 1.1]], 2: [[-17, 6, 0.95], [16, 9, 1.05]], 3: [[0, -3, 0.85], [-20, 7, 0.9], [18, 11, 0.95]], 4: [[0, -7, 0.8], [-24, 4, 0.8], [24, 4, 0.8], [0, 16, 0.85]] };
export const CELL = (S - 2 * C) / 3;
const RING = [[2, 2], [1, 2], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [2, 1]];
export const centerOf = (d) => [C + (RING[d][0] + 0.5) * CELL, C + (RING[d][1] + 0.5) * CELL];
export function districtArt(s, d, { label = true, x = centerOf(d)[0], y = centerOf(d)[1] } = {}) {
  const mood = s.mood[d], wall = WALL[mood], lit = mood === 'boom' ? 2 : mood === 'slump' ? 0 : 1, lots = inDistrict[d], n = lots.length, base = y + 50;
  let o = `<ellipse cx="${f1(x)}" cy="${f1(base - 6)}" rx="${n === 3 ? 118 : 92}" ry="${n === 3 ? 48 : 42}" fill="#05080f" opacity=".45"/>`;
  if (lit === 2) o = `<ellipse class="glow" cx="${f1(x)}" cy="${f1(y - 8)}" rx="128" ry="112" fill="url(#boom)"/>` + o;
  lots.forEach((i, k) => {
    const [dx, dy] = SPOTS[n][k], cx = x + dx, cy = base + dy - 27 - wall, own = s.owner[i], b = s.built[i], pawned = s.pawned[i];
    const P = [[cx, cy - HH], [cx + HW, cy], [cx, cy + HH], [cx - HW, cy]], hue = HUE[d];
    const a = lit === 2 ? '#8795b8' : lit ? '#4a5877' : '#28324a', c = lit === 2 ? '#62719a' : lit ? '#36425e' : '#1e2739';
    o += poly([P[3], P[2], [P[2][0], P[2][1] + wall], [P[3][0], P[3][1] + wall]], a) + poly([P[2], P[1], [P[1][0], P[1][1] + wall], [P[2][0], P[2][1] + wall]], c);
    let bands = '';
    for (let h = 12; h < wall - 2; h += 12) bands += `M${f1(P[3][0])} ${f1(P[3][1] + h)}L${f1(P[2][0])} ${f1(P[2][1] + h)}L${f1(P[1][0])} ${f1(P[1][1] + h)}`;
    o += `<path d="${bands}" fill="none" stroke="#fff" stroke-opacity="${lit === 2 ? 0.75 : 0.2}" stroke-width="${lit === 2 ? 2.4 : 1.6}"/>`;
    const land = own < 0 ? mix(hue, '#1a2333', lit ? 0.3 : 0.12) : mix(SIDES[own].token, '#121a29', pawned ? 0.18 : lit === 2 ? 0.62 : lit ? 0.46 : 0.26);
    o += poly(P, land, ` stroke="${own < 0 ? mix(hue, '#1a2333', lit ? 0.75 : 0.35) : SIDES[own].token}" stroke-width="${own < 0 ? 2 : 3}" stroke-linejoin="round"${pawned ? ' stroke-dasharray="7 6"' : ''}`);
    if (own >= 0 && b) {
      if (b === s.R.top) o += tower(cx - 5, cy + 14, 0.92, own, lit, i) + (s.R.top === 3 ? house(cx + 25, cy + 10, 0.72, own, lit) : '');
      else o += (HOMES[b] || []).map(([hx, hy, k2]) => house(cx + hx, cy + hy, k2, own, lit)).join('');
    } else if (own >= 0) o += `<path d="M${f1(cx)} ${f1(cy + 6)}v-30" stroke="#dbe6f8" stroke-width="3" stroke-linecap="round"/>` + chip(cx, cy - 32, 15, own, pawned);
    else if (own < 0) o += `<g opacity="${lit ? 0.9 : 0.5}"><path d="M${f1(cx - 13)} ${f1(cy + 7)}v-13M${f1(cx + 13)} ${f1(cy + 7)}v-13" stroke="#c8d3e6" stroke-width="2.600"/><rect x="${f1(cx - 24)}" y="${f1(cy - 24)}" width="48" height="20" rx="4" fill="#131b2b" stroke="#c8d3e6" stroke-width="2"/><text class="num" x="${f1(cx)}" y="${f1(cy - 9)}" font-size="14" fill="#eef2f8">SALE</text></g>`;
  });
  if (label) {
    o += `<text class="dname" x="${f1(x)}" y="${f1(base + 34)}" fill="${lit === 2 ? '#fff' : lit ? '#dfe7f4' : '#8f9bb3'}">${DISTRICTS[d].name}</text>`;
    if (s.R.booms) {
      if (mood === 'steady') for (let k = 0; k < s.R.hot; k++) o += `<circle cx="${f1(x + (k - 2) * 19)}" cy="${f1(base + 52)}" r="6.500" fill="${k < s.heat[d] ? '#ff9a3c' : '#101828'}" stroke="${k < s.heat[d] ? '#ffcf8a' : '#5b6a86'}" stroke-width="2"/>`;
      else o += `<g transform="translate(${f1(x)} ${f1(base + 53)})"><rect x="-46" y="-13" width="92" height="25" rx="12.500" fill="${lit === 2 ? '#ff9a3c' : '#39445c'}"/><text class="num" y="6.500" font-size="18.500" fill="${lit === 2 ? '#2a1200' : '#d6deed'}" dx="9">${lit === 2 ? 'BOOM' : 'CRASH'}</text><path d="${lit === 2 ? 'M-38 5l7-10 7 10Z' : 'M-41 -5l6 10 6-10Z'}" fill="${lit === 2 ? '#2a1200' : '#ff9d8a'}"/></g>`;
    }
  }
  return o;
}

// ---- One space on the edge ----
export function tileArt(s, i, { mark = '' } = {}) {
  const [x, y, w, h] = placeOf(i), sp = SPACES[i], own = sp.price ? s.owner[i] : -1, corner = w === h, tall = h > w, cx = x + w / 2, cy = y + h / 2, tone = toneOf(sp), pawned = s.pawned[i];
  const set = own >= 0 && sp.kind === 'hood' && inDistrict[sp.d].every((k) => s.owner[k] === own);
  const fill = own >= 0 ? mix(SIDES[own].token, '#111827', pawned ? 0.16 : set ? 0.5 : 0.34) : corner ? mix(tone, '#141c2c', 0.2) : sp.kind === 'hood' ? mix(tone, '#161e2f', 0.2) : mix(tone, '#161e2f', 0.13);
  let o = `<rect x="${f1(x + 2.5)}" y="${f1(y + 2.5)}" width="${f1(w - 5)}" height="${f1(h - 5)}" rx="${corner ? 20 : 11}" fill="${fill}" stroke="${own >= 0 ? SIDES[own].token : mix(tone, '#161e2f', 0.42)}" stroke-width="${own >= 0 ? (set ? 5 : 3.2) : 1.8}"${pawned ? ' stroke-dasharray="9 7"' : ''}/>`;
  const lift = own >= 0 ? mix(tone, '#ffffff', 0.7) : tone;
  const icon = (ix, iy, size, op = 1) => `<svg x="${f1(ix - size / 2)}" y="${f1(iy - size / 2)}" width="${f1(size)}" height="${f1(size)}" viewBox="0 0 24 24" style="color:${lift}"${op < 1 ? ` opacity="${op}"` : ''}>${ICON[iconFor(sp)]}</svg>`;
  const text = (tx, ty, t, size, fillc, cls = 'nm') => `<text class="${cls}" x="${f1(tx)}" y="${f1(ty)}" font-size="${size}" fill="${fillc}">${esc(t)}</text>`;
  if (corner) {
    const list = sp.name.split(' ');
    return o + icon(cx, cy - 14, 58) + list.map((t, k) => text(cx, y + h - 14 - (list.length - 1 - k) * 21, t, 22, '#eef2f8', 'cn')).join('');
  }
  // On a phone a space shows its picture and its owner. On a wide screen its name and price fit too.
  const words = sp.name === 'Quick Cali Burger' ? ['Quick Cali', 'Burger'] : tall ? sp.name.split(' ') : sp.name.length > 12 && sp.name.includes(' ') ? [sp.name.slice(0, sp.name.lastIndexOf(' ')), sp.name.slice(sp.name.lastIndexOf(' ') + 1)] : [sp.name];
  const b = s.built[i], ink = '#f2f6fc';
  if (tall) {
    o += `<g class="small">${own >= 0 ? icon(cx, y + 34, 38) + chip(cx, y + h - 43, 25, own, pawned) : icon(cx, cy, 50)}</g>`;
    o += `<g class="wide">${icon(cx, y + 24, 27)}${words.map((t, k) => text(cx, y + 54 + k * 16, t, t.length > 9 ? 13.4 : 15.2, ink)).join('')}${own >= 0 ? chip(cx, y + h - 25, 16, own, pawned) : sp.price ? text(cx, y + h - 14, '$' + sp.price + 'K', 14.5, '#b6c3d9') : ''}</g>`;
    if (b) o += levels(cx, y + h - 10, b, s.R.top, own, false);
  } else {
    o += `<g class="small">${own >= 0 ? icon(x + 34, cy, 38) + chip(x + w - 43, cy, 25, own, pawned) : icon(cx, cy, 50)}</g>`;
    o += `<g class="wide">${icon(x + 21, y + h - 22, 27)}${words.map((t, k) => text(x + 12, y + 22 + k * 17, t, 15.4, ink, 'nm l')).join('')}${own >= 0 ? chip(x + w - (b ? 37 : 24), y + h - 22, 16, own, pawned) : sp.price ? text(x + w - 10, y + h - 14, '$' + sp.price + 'K', 14.5, '#b6c3d9', 'nm r') : ''}</g>`;
    if (b) o += levels(x + w - 11, cy, b, s.R.top, own, true);
  }
  return o + mark;
}
// How built up a place is: one lit window a step, or a bar for a tower.
function levels(x, y, b, top, own, side) {
  if (b === top) return side ? `<rect x="${f1(x - 6)}" y="${f1(y - 27)}" width="9" height="54" rx="4" fill="${SIDES[own].lit}"/>` : `<rect x="${f1(x - 27)}" y="${f1(y - 5)}" width="54" height="9" rx="4" fill="${SIDES[own].lit}"/>`;
  return Array.from({ length: b }, (_, k) => { const off = (k - (b - 1) / 2) * 15; return side ? `<rect x="${f1(x - 6)}" y="${f1(y + off - 5)}" width="10" height="10" rx="2.500" fill="${SIDES[own].lit}"/>` : `<rect x="${f1(x + off - 5)}" y="${f1(y - 6)}" width="10" height="10" rx="2.500" fill="${SIDES[own].lit}"/>`; }).join('');
}
export const ring = (i, color = '#fff', cls = 'ring') => { const [x, y, w, h] = placeOf(i); return `<rect class="${cls}" x="${f1(x + 2)}" y="${f1(y + 2)}" width="${f1(w - 4)}" height="${f1(h - 4)}" rx="${w === h ? 20 : 11}" fill="${color}" fill-opacity=".14" stroke="${color}" stroke-width="7"/>`; };

// ---- The pieces ----
// Each one stands on the same shadow, wears its side's color and carries its side's sign, so it is
// clear whose it is whatever they picked. To add a piece, add a line here.
const DARK = '#070b14', TIRE = 'fill="#10161f" stroke="#cdd9ec" stroke-width="2.400"', GLASS = '#dff0ff';
const wheels = (a, b, y = 14, r = 7) => `<circle cx="${a}" cy="${y}" r="${r}" ${TIRE}/><circle cx="${b}" cy="${y}" r="${r}" ${TIRE}/>`;
const body = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${DARK}" stroke-width="3" stroke-linejoin="round"/>`;
export const PIECES = [
  { id: 'car', name: 'Car', art: (c, sign) => body('M-27 13V1c0-3 2-5 5-5l5-10c1-2 3-3 5-3H9c2 0 4 1 5 3l6 9c5 0 8 2 8 6v12c0 2-1 3-3 3h-49c-2 0-3-1-3-3Z', c.token) + `<path d="m-14-4 4-9h8v9ZM2-4v-9h7l6 9Z" fill="${GLASS}"/>${wheels(-15, 16)}${sign(0, 5, 6)}<circle cx="26" cy="4" r="2.600" fill="#fff6c9"/>` },
  { id: 'van', name: 'Surf van', art: (c, sign) => `<path d="M-31-21c8-5 50-5 60-1-10 5-52 5-60 1Z" fill="#fff3d6" stroke="${DARK}" stroke-width="2.600" stroke-linejoin="round"/><path d="M-27-21H25" stroke="${c.edge}" stroke-width="2"/>` + body('M-28 13V-9c0-4 3-7 7-7h34c4 0 7 1 9 5l5 10c1 2 1 3 1 5v9c0 2-1 3-3 3h-50c-2 0-3-1-3-3Z', c.token) + `<path d="M-23-3v-8h10v8ZM-9-3v-8H1v8ZM5-3v-8h9l5 8Z" fill="${GLASS}"/><path d="M-27 1H27" stroke="#fff" stroke-opacity=".75" stroke-width="2.400"/>${wheels(-15, 16)}${sign(0, 8.5, 5)}` },
  { id: 'truck', name: 'Food truck', art: (c, sign) => body('M-29 13v-33c0-2 1-3 3-3h38c2 0 3 1 3 3v9h7c2 0 3 1 4 3l3 8c1 1 1 2 1 4v6c0 2-1 3-3 3h-53c-2 0-3-1-3-3Z', c.token) + `<path d="M18-7h4l4 9h-8Z" fill="${GLASS}"/><path d="M-24-7H9v9h-33Z" fill="#241a10"/><path d="M-26-16H11l2 8h-41Z" fill="#fff"/><path d="M-20-16h7l-1 8h-8ZM-5-16h7v8h-7Z" fill="${c.edge}"/><path d="M-26 3H11" stroke="#fff" stroke-width="2.400"/>${wheels(-16, 17)}${sign(0, 9, 5)}` },
  { id: 'board', name: 'Skateboard', art: (c, sign) => `<g transform="rotate(-24)"><path d="M-19-14v28M19-14v28" stroke="#cdd9ec" stroke-width="7" stroke-linecap="round"/><path d="M-19-14v28M19-14v28" stroke="${DARK}" stroke-width="2.500" stroke-linecap="round" stroke-dasharray="0 28"/><rect x="-33" y="-11" width="66" height="22" rx="11" fill="${c.token}" stroke="${DARK}" stroke-width="3"/><path d="M-20-5h9M-20 0h9M-20 5h9M11-5h9M11 0h9M11 5h9" stroke="${c.edge}" stroke-width="2.200" stroke-linecap="round"/></g>${sign(0, 0, 7)}` },
  { id: 'skate', name: 'Roller skate', art: (c, sign) => body('M-17-25H3c1 0 2 1 2 2v11c0 3 2 5 6 6 9 2 15 4 15 11v3c0 1-1 2-2 2h-40c-2 0-3-1-3-3 1-11 0-20-1-29 0-2 1-3 3-3Z', c.token) + `<path d="M-18-19H5" stroke="#fff" stroke-width="4"/><path d="m1-12 6-3M2-7l6-4M7-3l5-5" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/>${wheels(-10, 15, 16, 6.5)}<circle cx="27" cy="11" r="3.200" fill="#ffb7a8" stroke="${DARK}" stroke-width="2"/>${sign(-7, -3, 6)}` },
  { id: 'hat', name: 'Sun hat', art: (c, sign) => `<ellipse cx="0" cy="8" rx="33" ry="11" fill="${c.token}" stroke="${DARK}" stroke-width="3"/><path d="M-26 9c10 6 42 6 52 0" fill="none" stroke="${c.edge}" stroke-width="2" stroke-dasharray="4 3"/>` + body('M-18 6c-2-22 5-29 18-29S20-16 18 6c-9 5-27 5-36 0Z', c.token) + `<path d="M-18.500 6c0-3 0-5 .3-8 9 4 27 4 36.400 0 .3 3 .3 5 .3 8-9 5-28 5-37 0Z" fill="#fff" stroke="${DARK}" stroke-width="2"/>${sign(0, -10, 6)}` },
];
export const pieceArt = (o, id = 'car') => { const c = SIDES[o], p = PIECES.find((x) => x.id === id) || PIECES[0]; return `<g><ellipse cx="0" cy="18" rx="29" ry="7" fill="#000" opacity=".5"/>${p.art(c, (x, y, r) => `<path d="${SIGIL[o](x, y, r)}" fill="${c.ink}"/>`)}</g>`; };
export const pieceSvg = (id, o = 0) => `<svg viewBox="-37 -31 74 60" aria-hidden="true">${pieceArt(o, id)}</svg>`;
// Your rivals take the first pieces you left.
export const piecesFor = (mine) => { const id = PIECES.some((p) => p.id === mine) ? mine : 'car'; return [id].concat(PIECES.map((p) => p.id).filter((x) => x !== id).slice(0, 2)); };
// Where a piece stops on a space, so three of them never hide each other or the owner's sign.
export function parkAt(i, seat, crowd, wide = false) {
  const [x, y, w, h] = placeOf(i), cx = x + w / 2, cy = y + h / 2, k = crowd.indexOf(seat), n = crowd.length;
  if (w === h) { const o = (k - (n - 1) / 2) * 34; return [cx + o, y + 42 + o * 0.12]; }   // over the picture, so a corner's name stays readable too
  if (wide) { const o = (k - (n - 1) / 2) * 24; return h > w ? [cx + o, y + h - 25 + o * 0.12] : [cx + 2 + o, y + h - 20 + o * 0.12]; }   // low, so the name stays readable
  const off = n > 1 ? (k - (n - 1) / 2) * 30 : 0;
  return h > w ? [cx, y + 46 + (n > 1 ? off * 0.9 + 8 : 0)] : [x + 44 + (n > 1 ? off * 0.8 + 8 : 0), cy + (n > 1 ? off * 0.45 : 0)];
}

// ---- Dice ----
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
export const dieArt = (n, o, size = 74) => { const c = o === null ? { token: '#eef2f8', edge: '#8d9ab3', ink: '#141b29' } : SIDES[o], h = size / 2; return `<rect x="${-h}" y="${-h + size * 0.08}" width="${size}" height="${size}" rx="${f1(size * 0.23)}" fill="${c.edge}"/><rect x="${-h}" y="${-h}" width="${size}" height="${size}" rx="${f1(size * 0.23)}" fill="${c.token}"/><rect x="${-h + 3}" y="${-h + 3}" width="${size - 6}" height="${size - 6}" rx="${f1(size * 0.2)}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2"/>` + PIPS[n].map(([a, b]) => `<circle cx="${f1(a * size * 0.26)}" cy="${f1(b * size * 0.26)}" r="${f1(size * 0.095)}" fill="${c.ink}"/>`).join(''); };
export const dieSvg = (n, o = null) => `<svg class="die" viewBox="-40 -40 80 86" aria-hidden="true">${dieArt(n, o)}</svg>`;

// ---- The whole board: the parts that never change, and a layer for each part that does ----
// Which way to go: a small arrow on the edge between Payday and the first space.
const START = `<g transform="translate(${f1(S - C)} ${f1(S - 50)})"><circle r="17" fill="#7be0a5" stroke="#0a0e18" stroke-width="4"/><path d="M8 0H-7M-1-6.500-7.500 0-1 6.500" fill="none" stroke="#06281a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
export function boardSvg() {
  const a = C, b = S - C, W = b - a, p = (u, v) => f1(a + u * W) + ' ' + f1(a + v * W);
  // The ocean along the left, by the Bay, Santa Cruz and Santa Monica, and a bay on the right for the beaches of Orange County.
  const shores = [
    [[[0.2, -0.03], [0.22, 0.07], [0.15, 0.17], [0.07, 0.25], [0.06, 0.315], [0.14, 0.343], [0.27, 0.355], [0.32, 0.42], [0.27, 0.5], [0.12, 0.57], [0.06, 0.62], [0.08, 0.665], [0.17, 0.68], [0.3, 0.695], [0.335, 0.78], [0.3, 0.9], [0.31, 1.03]], [[-0.1, 1.1], [-0.1, -0.1]]],
    [[[0.8, -0.03], [0.78, 0.08], [0.85, 0.17], [0.93, 0.25], [0.945, 0.31], [0.86, 0.343], [0.74, 0.355], [0.685, 0.42], [0.72, 0.52], [0.8, 0.6], [0.9, 0.655], [1.03, 0.67]], [[1.1, 0.67], [1.1, -0.1]]],
  ];
  // A smooth line through every point.
  const smooth = (list) => { const at = (i) => list[Math.max(0, Math.min(list.length - 1, i))], bend = (q, m, k) => [q[0] + (m[0] - k[0]) / 6, q[1] + (m[1] - k[1]) / 6]; return 'M' + p(...list[0]) + list.slice(1).map((q, i) => 'C' + p(...bend(at(i), q, at(i - 1))) + ' ' + p(...bend(q, at(i), at(i + 2))) + ' ' + p(...q)).join(''); };
  let o = `<defs><radialGradient id="boom"><stop offset="0" stop-color="#ffbe55" stop-opacity=".75"/><stop offset=".55" stop-color="#ff8a3c" stop-opacity=".28"/><stop offset="1" stop-color="#ff8a3c" stop-opacity="0"/></radialGradient><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26365a"/><stop offset=".55" stop-color="#1c2943"/><stop offset="1" stop-color="#182238"/></linearGradient><linearGradient id="sea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e4256"/><stop offset="1" stop-color="#0a2437"/></linearGradient><clipPath id="inner"><rect x="${a}" y="${a}" width="${W}" height="${W}" rx="16"/></clipPath></defs>`;
  o += `<rect width="${S}" height="${S}" rx="26" fill="#0a0e18"/><g clip-path="url(#inner)"><rect x="${a}" y="${a}" width="${W}" height="${W}" fill="url(#dusk)"/>`;
  // Hills, inland.
  for (const [u, v, r] of [[0.5, 0.4, 1.1], [0.46, 0.64, 0.9], [0.82, 0.74, 1], [0.6, 0.72, 0.8]]) { const x = a + u * W, y = a + v * W; o += `<path d="M${f1(x - 95 * r)} ${f1(y + 26 * r)}q${f1(48 * r)} ${f1(-70 * r)} ${f1(82 * r)} ${f1(-16 * r)}q${f1(34 * r)} ${f1(-46 * r)} ${f1(108 * r)} ${f1(16 * r)}Z" fill="#fff" opacity=".045"/>`; }
  for (const [list, far] of shores) {
    const line = smooth(list);
    o += `<path d="${line}${far.map((q) => 'L' + p(...q)).join('')}Z" fill="url(#sea)"/>`;
    for (const [w, q] of [[40, 0.06], [28, 0.09], [18, 0.14]]) o += `<path d="${line}" fill="none" stroke="#59cfe0" stroke-opacity="${q}" stroke-width="${w}" stroke-linejoin="round"/>`;
    o += `<path d="${line}" fill="none" stroke="#a9e6ea" stroke-width="4" stroke-linejoin="round"/>`;
  }
  for (const [u, v, n] of [[0.01, 0.35, 2], [0.18, 0.372, 1], [0.03, 0.96, 3], [0.2, 0.965, 2], [0.9, 0.36, 2], [0.88, 0.62, 2], [0.88, 0.04, 2]]) o += `<path d="M${p(u, v)}${'q9 -8 18 0t18 0'.repeat(n)}" fill="none" stroke="#7fdbe6" stroke-opacity=".32" stroke-width="3" stroke-linecap="round"/>`;
  o += '</g>';
  o += '<g id="tiles">' + SPACES.map((_, i) => `<g data-tile="${i}"></g>`).join('') + '</g>' + START + '<g id="towns">' + [4, 5, 6, 3, 7, 2, 1, 0].map((d) => `<g data-town="${d}"></g>`).join('') + '</g><g id="marks"></g><g id="dice"></g><g id="cars">' + [2, 1, 0].map((k) => `<g class="car" data-car="${k}">${pieceArt(k)}</g>`).join('') + '</g><g id="dots"></g>';
  o += '<g id="hits">' + DISTRICTS.map((n, d) => { const [x, y] = centerOf(d); return `<rect class="hit" role="button" tabindex="0" data-district="${d}" aria-label="${n.name}" x="${f1(x - CELL / 2 + 4)}" y="${f1(y - CELL / 2 + 4)}" width="${f1(CELL - 8)}" height="${f1(CELL - 8)}" rx="18"/>`; }).join('') + SPACES.map((sp, i) => { const [x, y, w, h] = placeOf(i); return `<rect class="hit" role="button" tabindex="0" data-space="${i}" aria-label="${sp.name}" x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"/>`; }).join('') + '</g>';
  return `<svg class="town" viewBox="0 0 ${S} ${S}" role="group" aria-label="The board: forty spaces around the edge, and the eight districts in the middle">${o}</svg>`;
}
// How a boom works, in three pictures: dots filling up, the boom, the crash. The same drawings as the board.
export function boomStrip(R) {
  const d = 5, lots = inDistrict[d], owner = SPACES.map(() => -1), built = SPACES.map(() => 0);
  lots.forEach((i, k) => { owner[i] = k === 1 ? 1 : 0; });
  const at = (mood, heat) => ({ R, owner, built, pawned: SPACES.map(() => false), mood: DISTRICTS.map(() => mood), heat: DISTRICTS.map(() => heat) });
  const one = (mood, heat, title, text) => `<li><svg viewBox="-128 -104 256 226" aria-hidden="true">${districtArt(at(mood, heat), d, { x: 0, y: 8 }).replace('url(#boom)', '#ff9a3c33')}</svg><b>${title}</b><span>${text}</span></li>`;
  return `<ol class="strip">${one('steady', 3, 'Dots fill up', 'Buying, building or paying rent there adds one.')}${one('boom', 5, 'Five dots: boom', 'Prices go up by half and rents double.')}${one('slump', 0, 'Then a crash', `Prices and rents drop for ${R.slump} rounds.`)}</ol>`;
}
// A note over a district's dots when some arrive or go.
export const dotNote = (d, n) => { const [x, y] = centerOf(d), t = `${n > 0 ? '+' : '−'}${Math.abs(n)} ${Math.abs(n) === 1 ? 'dot' : 'dots'}`; return `<g class="dotnote" transform="translate(${f1(x)} ${f1(y + 102)})"><g><rect x="-62" y="-19" width="124" height="38" rx="19" fill="${n > 0 ? '#ff9a3c' : '#39445c'}" stroke="#fff" stroke-width="2.500"/><text class="num" y="8.500" font-size="24" fill="${n > 0 ? '#2a1200' : '#fff'}">${t}</text></g></g>`; };
export function makeBoard(host, wide = () => false) {
  host.insertAdjacentHTML('afterbegin', boardSvg());
  const svg = host.querySelector('svg.town'), $ = (q) => svg.querySelector(q), had = new Map();
  const put = (key, el, html) => { if (had.get(key) !== html) { had.set(key, html); el.innerHTML = html; } };
  const tiles = SPACES.map((_, i) => $(`[data-tile="${i}"]`)), towns = DISTRICTS.map((_, d) => $(`[data-town="${d}"]`)), cars = [0, 1, 2].map((k) => $(`[data-car="${k}"]`)), hits = SPACES.map((_, i) => $(`[data-space="${i}"]`));
  let at = [0, 0, 0], gone = [];
  // Along the bottom everyone drives left, so the pieces turn to face that way.
  const park = () => at.forEach((i, k) => { const crowd = [0, 1, 2].filter((x) => at[x] === i && !gone.includes(x)), [x, y] = parkAt(i, k, crowd.length ? crowd : [k], wide()), size = i % 10 === 0 ? 0.86 : wide() ? 0.78 : 1; cars[k].style.transform = `translate(${f1(x)}px,${f1(y)}px)${i <= 10 ? ` scale(${-size},${size})` : ` scale(${size})`}`; cars[k].style.display = gone.includes(k) ? 'none' : ''; });
  return {
    svg,
    draw(s, { marks = [], dots = [], dice = null, label = (i) => SPACES[i].name } = {}) {
      SPACES.forEach((_, i) => { put('t' + i, tiles[i], tileArt(s, i)); const l = label(i); if (had.get('l' + i) !== l) { had.set('l' + i, l); hits[i].setAttribute('aria-label', l); } });
      DISTRICTS.forEach((_, d) => put('d' + d, towns[d], districtArt(s, d)));
      put('m', $('#marks'), marks.map(([i, color, cls]) => ring(i, color, cls)).join(''));
      put('dots', $('#dots'), dots.map(([d, n]) => dotNote(d, n)).join(''));
      this.dice(dice);
      gone = s.out; park();
    },
    dice(d) {
      put('dice', $('#dice'), !d ? '' : `<g transform="translate(500 ${d.note ? 486 : 500})">${d.list.map((n, k) => `<g transform="translate(${(k - (d.list.length - 1) / 2) * 92} 0)"><g class="${d.roll ? 'toss' : ''}" style="animation-delay:${k * 60}ms">${dieArt(n, d.seat)}</g></g>`).join('')}${d.note ? `<text class="dname" y="82" fill="#fff">${esc(d.note)}</text>` : ''}</g>`);
    },
    pieces(ids) { ids.forEach((id, k) => put('c' + k, cars[k], pieceArt(k, id))); },
    put(seat, i) { at = at.map((x, k) => (k === seat ? i : x)); park(); },
    place(list) { at = list.slice(); park(); },
    get at() { return at; },
  };
}

// ---- Bits for the pages ----
export const flameSvg = () => '<svg viewBox="0 0 16 21" aria-hidden="true"><path d="M8 0c1 4 7 6 7 13a7 7 0 0 1-14 0c0-3 2-4 2-7 2 1 3 2 3 4 2-3 3-6 2-10Z" fill="#ff8a4d"/><path d="M8 11c1 2 3 3 3 5a3 3 0 0 1-6 0c0-2 2-3 3-5Z" fill="#ffe07a"/></svg>';
export const starSvg = (on) => `<svg class="star${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.500 7 .8-5.200 4.800 1.400 7L12 17.600 5.800 21.100l1.400-7L2 9.300l7-.8Z"/></svg>`;
export const badgeSvg = (on) => `<svg class="medal${on ? ' on' : ''}" viewBox="0 0 40 46" aria-hidden="true"><path class="rib" d="M10 24 6 45l14-7 14 7-4-21Z"/><path class="disc" d="${hex(20, 18, 17)}"/>${on ? '<path class="tick" d="m12.500 18.500 5 5 10-11"/>' : '<circle class="dot" cx="20" cy="18" r="4"/>'}</svg>`;
export { SIZE };
