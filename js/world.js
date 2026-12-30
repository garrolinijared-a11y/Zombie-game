import * as THREE from '../vendor/three/three.module.min.js';
import { Builder } from './geo.js';
import { DECK, RAMP, TREES, SLOTS, STAIRS, TUNNELS, TUNNEL_Y, TUNNEL_TOP, RIM_X, RIM_Z, SLOPE, heightAt, inTunnel, stairAt } from './layout.js';

export const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
const glow = new THREE.MeshBasicMaterial({ vertexColors: true });

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);

const GW = RIM_X * 2, GH = RIM_Z * 2;
function groundTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), kx = S / GW, kz = S / GH, X = (v) => (v + RIM_X) * kx, Z = (v) => (v + RIM_Z) * kz;
  const rect = (col, x0, z0, x1, z1) => { g.fillStyle = col; g.fillRect(X(x0), Z(z0), (x1 - x0) * kx, (z1 - z0) * kz); };
  const disc = (col, x, z, r) => { g.fillStyle = col; g.beginPath(); g.ellipse(X(x), Z(z), r * kx, r * kz, 0, 0, 7); g.fill(); };
  rect('#8d8a56', -RIM_X, -RIM_Z, RIM_X, RIM_Z);
  for (let i = 0; i < 260; i++) disc(rnd() > 0.5 ? '#7c7f4c' : '#9d9662', rr(-RIM_X, RIM_X), rr(-RIM_Z, RIM_Z), rr(0.5, 2));
  rect('#6d8f45', -26, -22, 26, 22); for (let x = -26; x < 26; x += 4) rect('#759a4c', x, -22, x + 2, 22);
  // service road round the wall, and the arrival road from the tram
  rect('#86807a', -31.5, 24.5, 31.5, 29.5); rect('#86807a', -31.5, -29.5, 31.5, -24.5); rect('#86807a', -33.5, -29.5, -28.5, 29.5); rect('#86807a', 28.5, -29.5, 33.5, 29.5); rect('#86807a', -3, 22, 3, RIM_Z);
  // travertine plaza
  const T = '#dccba8'; rect(T, -9.6, 3, 16, 14.5); rect(T, -4, 14, 4, 25); rect(T, 15, -17, 25, 3); rect(T, -21, -17, -15, 3); rect(T, -21, -21, 21, -15);
  disc('#c3b48f', -16, 9, 6.6); disc(T, -16, 9, 5.9);
  g.strokeStyle = 'rgba(110,88,55,.28)'; g.lineWidth = 1;
  const tiles = (x0, z0, x1, z1) => { for (let x = x0; x <= x1; x += 1.5) { g.beginPath(); g.moveTo(X(x), Z(z0)); g.lineTo(X(x), Z(z1)); g.stroke(); } for (let z = z0; z <= z1; z += 1.5) { g.beginPath(); g.moveTo(X(x0), Z(z)); g.lineTo(X(x1), Z(z)); g.stroke(); } };
  tiles(-9.6, 3, 16, 14.5); tiles(-4, 14.5, 4, 25); tiles(15, -17, 25, 3); tiles(-21, -17, -15, 3); tiles(-21, -21, 21, -15);
  const im = g.getImageData(0, 0, S, S), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function groundGeometry() { // the hilltop, with real holes where the stairs go down
  const box = (P, x0, z0, x1, z1) => P.moveTo(x0, -z0).lineTo(x1, -z0).lineTo(x1, -z1).lineTo(x0, -z1).closePath();
  const sh = box(new THREE.Shape(), -RIM_X, -RIM_Z, RIM_X, RIM_Z); for (const s of STAIRS) sh.holes.push(box(new THREE.Path(), s.x0, s.z0, s.x1, s.z1));
  const g = new THREE.ShapeGeometry(sh), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + RIM_X) / GW, (p.getY(i) + RIM_Z) / GH);
  return g.rotateX(-Math.PI / 2);
}
const OFF = [0, 4, 10, 20, 38, 65, 105, 160], DROP = [0, -4 * SLOPE, -10 * SLOPE, -14, -27, -45, -64, -78], CITY_Y = -74;
function hillGeometry() {
  const ring = [], pos = [], col = [], idx = [], c = new THREE.Color();
  const edge = (x0, z0, x1, z1, nx, nz, n) => { for (let i = 0; i < n; i++) ring.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, nx, nz]); };
  const corner = (x, z, a) => { for (let i = 0; i < 6; i++) { const b = a + i / 6 * Math.PI / 2; ring.push([x, z, Math.cos(b), Math.sin(b)]); } };
  edge(RIM_X, -RIM_Z, RIM_X, RIM_Z, 1, 0, 10); corner(RIM_X, RIM_Z, 0); edge(RIM_X, RIM_Z, -RIM_X, RIM_Z, 0, 1, 10); corner(-RIM_X, RIM_Z, Math.PI / 2);
  edge(-RIM_X, RIM_Z, -RIM_X, -RIM_Z, -1, 0, 10); corner(-RIM_X, -RIM_Z, Math.PI); edge(-RIM_X, -RIM_Z, RIM_X, -RIM_Z, 0, -1, 10); corner(RIM_X, -RIM_Z, -Math.PI / 2);
  const n = ring.length, cs = ['#8d8a56', '#79804a', '#6b7443', '#757847', '#62693f', '#6f7046', '#7a7450', '#6d6a55'];
  OFF.forEach((o, k) => ring.forEach(([x, z, nx, nz], i) => { const w = k > 2 ? Math.sin(i * 0.8 + k) * o * 0.09 : 0; pos.push(x + nx * (o + w), DROP[k] + (k > 2 && k < 7 ? Math.sin(i * 1.7 + k * 2) * o * 0.05 : 0), z + nz * (o + w)); c.set(cs[(k + (i % 5 === 0 ? 1 : 0)) % 8]); col.push(c.r, c.g, c.b); }));
  for (let k = 0; k < OFF.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n + i, b = k * n + j; idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

function treeGeometry() { // the Getty's plane trees and pines, simplified
  const b = new Builder(); b.cyl('#8b7a63', 0, 1.6, 0, 0.15, 0.24, 3.2, 6);
  for (const [x, y, z, r, c] of [[0, 4.3, 0, 1.6, '#5d8040'], [1, 3.8, 0.5, 1.05, '#527638'], [-0.9, 3.9, 0.6, 1.1, '#668a47'], [0.1, 3.8, -1, 1.1, '#4b6d34'], [0.2, 5.3, 0.1, 1, '#6f9450']]) b.ball(c, x, y, z, r, 7);
  return b.geometry();
}
const cypressGeometry = () => new Builder().cyl('#6b5a45', 0, 0.3, 0, 0.14, 0.18, 0.8, 5).cyl('#3d5a34', 0, 3.3, 0, 0.12, 0.72, 5.6, 7).cyl('#466639', 0.05, 1.7, 0, 0.6, 0.45, 2.2, 7).geometry();

const WHITE = '#f2f0e8', SEAM = '#c9c8bf', GLASS = '#35505b', STONE = ['#d9c6a0', '#cfba92', '#e2d2b0', '#d4bf98'];
// Richard Meier's gridded enamel panels: a white volume with thin seams
function panels(b, lit, x, y, z, w, h, d, glass = 0.5) {
  b.slab(WHITE, x, y, z, w, h, d); const s = 1.55;
  for (let k = 1; k * s < h; k++) b.box(SEAM, x, y + k * s, z, w + 0.05, 0.04, d + 0.05);
  const nx = Math.round(w / s), nz = Math.round(d / s);
  for (let i = 1; i < nx; i++) b.box(SEAM, x - w / 2 + i * w / nx, y + h / 2, z, 0.04, h, d + 0.05);
  for (let i = 1; i < nz; i++) b.box(SEAM, x, y + h / 2, z - d / 2 + i * d / nz, w + 0.05, h, 0.04);
  const pane = (px, pz, pw, pd) => { const on = rnd() < 0.45; (on ? lit : b).box(on ? '#ffe0a3' : GLASS, px, y + h * 0.48, pz, pw, h * 0.52, pd); };
  if (glass) for (const q of [1, -1]) { pane(x, z + q * (d / 2 + 0.03), w * glass, 0.06); pane(x + q * (w / 2 + 0.03), z, 0.06, d * glass); }
  b.slab(WHITE, x, y + h, z, w + 0.5, 0.18, d + 0.5);
}
function getty(b, lit) {
  const cz = (DECK.z0 + DECK.z1) / 2; b.slab('#cbb58c', 0, 0, cz, 29.9, 3.75, 17.9);
  // split-faced travertine cladding, with windows left open in it
  const clad = (n, at, windows) => { for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { if (windows(i) && j < 2) continue; const t = 0.05 + rnd() * 0.09; at(i, j, STONE[(rnd() * 4) | 0], t); } };
  for (const s of [1, -1]) {
    const z = s > 0 ? DECK.z1 : DECK.z0, open = (i) => i % 5 === 1 || i % 5 === 2 || (s > 0 && (i === 9 || i === 10 || i === 8 || i === 11));
    clad(20, (i, j, c, t) => b.box(c, -14.25 + i * 1.5, 0.62 + j * 1.25, z + s * (t / 2 - 0.06), 1.46, 1.21, t), open);
    for (let g = 0; g < 4; g++) { const x = -12 + g * 7.5; if (s > 0 && Math.abs(x) < 4.2) continue; const on = rnd() > 0.35; (on ? lit : b).box(on ? '#ffdc9c' : GLASS, x, 1.25, z, 2.9, 2.4, 0.08); b.box(WHITE, x, 1.25, z + s * 0.05, 0.08, 2.4, 0.08); }
  }
  for (const s of [1, -1]) clad(12, (i, j, c, t) => { const z = -14.25 + i * 1.5; b.box(c, s * (15 + t / 2 - 0.06), 0.62 + j * 1.25, z, t, 1.21, 1.46); }, () => false);
  // glass entrance under a white canopy
  lit.box('#ffe6b4', 0, 1.35, 3.0, 5.8, 2.6, 0.06); for (const x of [-2.9, -1.45, 0, 1.45, 2.9]) b.box(WHITE, x, 1.35, 3.05, 0.09, 2.7, 0.1); b.box(WHITE, 0, 1.9, 3.05, 5.8, 0.09, 0.1);
  b.slab(WHITE, 0, 3.0, 4.1, 6, 0.2, 2); for (const x of [-2.6, 2.6]) b.cyl(WHITE, x, 1.5, 5, 0.09, 0.09, 3, 8);
  // cornice and roof terrace
  b.slab(WHITE, 0, 3.74, cz, 30.5, 0.26, 18.5); b.box('#dccba8', 0, 4.015, cz, 29.6, 0.04, 17.6);
  for (let x = -13.5; x < 15; x += 1.5) b.box('#c4b189', x, 4.03, cz, 0.03, 0.02, 17.6); for (let z = -13.5; z < 3; z += 1.5) b.box('#c4b189', 0, 4.03, z, 29.6, 0.02, 0.03);
  // the rotunda and its square pavilion
  b.cyl(WHITE, -3, 6.6, -7, 4, 4, 5.2, 28); lit.cyl('#ffe3aa', -3, 6.2, -7, 4.03, 4.03, 1.5, 28); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; b.box(WHITE, -3 + Math.cos(a) * 4, 6.2, -7 + Math.sin(a) * 4, 0.1, 1.6, 0.16, 0, -a); }
  for (const y of [5.2, 7.6, 8.4]) b.cyl(SEAM, -3, y, -7, 4.03, 4.03, 0.05, 28); b.cyl(WHITE, -3, 9.3, -7, 4.35, 4.35, 0.2, 28); b.cyl(GLASS, -3, 9.6, -7, 1.4, 2.2, 0.6, 14);
  panels(b, lit, 4, 4, -7, 6, 3.7, 8, 0.6);
  // white pipe rails, open at the stairs
  const rail = (x, z, lx, lz) => { for (const y of [4.45, 4.7, 4.95]) b.box(WHITE, x, y, z, lx || 0.045, 0.045, lz || 0.045); const L = lx || lz, n = Math.round(L / 2); for (let i = 0; i <= n; i++) { const o = -L / 2 + i * L / n; b.box(WHITE, x + (lx ? o : 0), 4.48, z + (lz ? o : 0), 0.06, 0.95, 0.06); } };
  rail(0, 2.9, 29.8, 0); rail(0, -14.9, 29.8, 0); rail(-14.9, -6, 0, 17.8); rail(14.9, -10, 0, 9.8); rail(14.9, 2, 0, 1.8);
  for (const [x, z] of [[-11, -5], [11, -8]]) { b.slab('#bfae88', x, 4, z, 2.6, 0.5, 1); b.ball('#55763d', x - 0.6, 4.75, z, 0.45, 6); b.ball('#648747', x + 0.5, 4.7, z, 0.4, 6); }
  const n = 16, sw = (RAMP.x1 - RAMP.x0) / n; for (let i = 0; i < n; i++) b.slab(i % 2 ? '#e2d5bd' : '#cdbb97', RAMP.x1 - sw * (i + 0.5), 0, -2, sw, 0.125 + i * 0.25, 6);
}

function grounds(b, lit) {
  // Central Garden: the azalea maze floating in its round pool
  b.cyl('#cdb98f', -16, 0.2, 9, 4.9, 5.1, 0.4, 32); lit.cyl('#4f9fa8', -16, 0.41, 9, 4.5, 4.5, 0.02, 32);
  for (const [r, c, m] of [[3.6, '#c8406f', 26], [2.5, '#e0608a', 18], [1.4, '#b93562', 11]]) for (let i = 0; i < m; i++) { if (i % 9 === 4) continue; const a = i / m * Math.PI * 2; b.box(i % 3 ? c : '#5b7c3c', -16 + Math.cos(a) * r, 0.62, 9 + Math.sin(a) * r, 0.42, 0.42, r * 6.4 / m, 0, -a); }
  for (const [x, z] of [[-20, 6], [-12.2, 12.4], [-20.2, 12.4]]) { b.cyl('#7d5a3c', x, 1.5, z, 0.05, 0.1, 3, 5); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.cyl('#7d5a3c', x + Math.cos(a) * 0.5, 3.1, z + Math.sin(a) * 0.5, 0.03, 0.04, 1.2, 4, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); } b.ball('#d04c83', x, 3.8, z, 1, 7); }
  // boulder fountain
  b.cyl('#d9c6a0', 0, 0.22, 10, 2, 2.1, 0.44, 20); lit.cyl('#59aeb8', 0, 0.45, 10, 1.75, 1.75, 0.03, 20);
  for (const [x, z, r] of [[-0.5, 9.7, 0.7], [0.6, 10.3, 0.55], [0.4, 9.2, 0.38], [-0.4, 10.9, 0.4]]) b.ball('#a8a297', x, 0.55, z, r, 6);
  // bronze sculpture on a plinth
  b.slab('#cbb58c', 12, 0, 10, 4.8, 0.5, 2); b.box('#6b5238', 11, 1.5, 10, 0.5, 2.2, 0.5, 0, 0.3, 0.35); b.box('#7a5f40', 12.4, 1.7, 10, 0.5, 2.6, 0.5, 0, 0, -0.4); b.ball('#5e472f', 11.7, 2.7, 10, 0.5, 8);
  // the tram, stopped at the top of the hill
  b.slab('#9a958a', 32, 0, 27.5, 9.5, 0.25, 3.4); b.slab(WHITE, 32, 0.4, 27.5, 7.8, 2.5, 2.5); b.box(GLASS, 32, 1.95, 27.5, 7.4, 1, 2.56); b.slab('#dadbd6', 32, 2.9, 27.5, 7.4, 0.2, 2.2); for (const x of [29.6, 32, 34.4]) b.box(WHITE, x, 1.9, 27.5, 0.18, 1.3, 2.6); b.box('#5a5f60', 32, 0.35, 27.5, 7.4, 0.25, 2.1);
  for (const s of SLOTS) if (s.kind !== 'turret') b.slab('#cbb58c', s.x, 0, s.z, s.x1 - s.x0 + 0.1, 0.1, s.z1 - s.z0 + 0.1); else b.slab('#b3a37f', s.x, 0, s.z, 1.7, 0.07, 1.7);
  for (const s of SLOTS) if (s.kind === 'gate') for (const e of [-3.2, 3.2]) { b.slab('#d9c6a0', s.x + e, 0, s.z, 0.75, 2.6, 0.75); b.slab(WHITE, s.x + e, 2.6, s.z, 0.95, 0.14, 0.95); lit.ball('#fff0c8', s.x + e, 2.95, s.z, 0.2, 7); }
  // stairwells: steps, retaining walls, parapet and a green marker lamp
  for (const s of STAIRS) {
    const X = s.axis === 'x', cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, L = 8, n = 20;
    for (let i = 0; i < n; i++) { const o = (i + 0.5) / n * L * s.dir, x = X ? (s.dir > 0 ? s.x0 : s.x1) + o : cx, z = X ? cz : (s.dir > 0 ? s.z0 : s.z1) + o, y = -5 * (i + 0.5) / n; b.box(i % 2 ? '#d3c096' : '#bda97f', x, y - 0.4, z, X ? L / n : 2, 0.8, X ? 2 : L / n); }
    for (const q of [-1, 1]) { const ox = X ? 0 : q * 1.1, oz = X ? q * 1.1 : 0; b.box('#b9a57c', cx + ox, -2.6, cz + oz, X ? L : 0.2, 5.2, X ? 0.2 : L); b.box(WHITE, cx + ox, 0.45, cz + oz, X ? L : 0.2, 0.9, X ? 0.2 : L); }
    const ex = X ? (s.dir > 0 ? s.x1 : s.x0) : cx, ez = X ? cz : (s.dir > 0 ? s.z1 : s.z0), k = s.dir * 0.1;
    b.box(WHITE, ex + (X ? k : 0), 0.45, ez + (X ? 0 : k), X ? 0.2 : 2.4, 0.9, X ? 2.4 : 0.2); b.box('#b9a57c', ex + (X ? k : 0), (TUNNEL_TOP) / 2, ez + (X ? 0 : k), X ? 0.2 : 2.4, -TUNNEL_TOP, X ? 2.4 : 0.2);
    lit.box('#4be39a', ex - (X ? s.dir * 0.02 : 0), -1.75, ez - (X ? 0 : s.dir * 0.02), X ? 0.06 : 1.4, 0.22, X ? 1.4 : 0.06);
    const mx = X ? (s.dir > 0 ? s.x0 : s.x1) : cx, mz = X ? cz : (s.dir > 0 ? s.z0 : s.z1); for (const q of [-1, 1]) { const px = mx + (X ? 0 : q * 1.12), pz = mz + (X ? q * 1.12 : 0); b.slab(WHITE, px, 0, pz, 0.26, 2.3, 0.26); lit.slab('#4be39a', px, 2.3, pz, 0.28, 0.35, 0.28); }
  }
}

function tunnels(b, lit) {
  const lamps = [[0, -2.4], [-3.5, -9], [3.5, -9], [-10, -5.5], [8.5, -5.5], [16.5, -5.5], [12.5, 0], [12.5, 5.6], [10.5, -11], [10.5, -17], [-13.5, -11], [-15.5, -16.5]];
  for (const [x, z] of lamps) lit.box('#fff1cf', x, TUNNEL_TOP - 0.05, z, 1.1, 0.08, 0.35);
  // baked lighting: brightness falls off from the nearest lamps
  const base = new THREE.Color(), pos = [], nor = [], col = [], idx = [];
  const light = (x, y, z) => { let v = 0.2; for (const [a, c] of lamps) { const d = Math.hypot(x - a, z - c, y - TUNNEL_TOP); v += 1.5 / (1 + d * d * 0.32); } return Math.min(1.05, v); };
  const quad = (pts, n, c) => { const i = pos.length / 3; base.set(c); for (const p of pts) { pos.push(...p); nor.push(...n); const v = light(...p); col.push(base.r * v, base.g * v, base.b * v); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const s = 0.5, Y0 = TUNNEL_Y, Y1 = TUNNEL_TOP, YM = -4, seen = new Set(); const inside = (x, z) => inTunnel(x, z);
  for (const t of TUNNELS) for (let x = t.x0; x < t.x1; x += s) for (let z = t.z0; z < t.z1; z += s) {
    const key = x + ',' + z; if (seen.has(key)) continue; seen.add(key); const X = x + s, Z = z + s, mx = x + s / 2, mz = z + s / 2, chk = (Math.floor(x) + Math.floor(z)) & 1;
    quad([[x, Y0, Z], [X, Y0, Z], [X, Y0, z], [x, Y0, z]], [0, 1, 0], chk ? '#a99a7a' : '#9d8e6f'); quad([[x, Y1, z], [X, Y1, z], [X, Y1, Z], [x, Y1, Z]], [0, -1, 0], '#8f8c84');
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = mx + dx * s, nz = mz + dz * s; if (inside(nx, nz) || stairAt(nx, nz)) continue;
      const a = dx ? [dx > 0 ? X : x, dx > 0 ? Z : z] : [dz > 0 ? x : X, dz > 0 ? Z : z], c = dx ? [dx > 0 ? X : x, dx > 0 ? z : Z] : [dz > 0 ? X : x, dz > 0 ? Z : z];
      for (const [lo, hi, cc] of [[Y0, YM, '#47705d'], [YM, Y1, '#cfc7b4']]) quad([[c[0], lo, c[1]], [a[0], lo, a[1]], [a[0], hi, a[1]], [c[0], hi, c[1]]], [-dx, 0, -dz], cc);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  // the vault: crated art, shelving, cots
  for (const [x, z, w, h, d, c] of [[-5.3, -10.2, 1.2, 1.5, 1.2, '#a37c4e'], [-4, -10.4, 1, 1, 0.9, '#8f6b42'], [5.3, -10.2, 1.2, 1.9, 1.2, '#a37c4e'], [5.4, -1.6, 1, 1.1, 1, '#8f6b42'], [-5.4, -1.6, 1, 0.45, 1, '#5d7f74'], [-3.6, -1.5, 2, 0.45, 0.8, '#5d7f74']]) b.slab(c, x, TUNNEL_Y, z, w, h, d);
  for (const [x, w, h, f, a] of [[-2.2, 1.3, 1, '#7d3f35', '#d9a35b'], [0, 1.9, 1.3, '#31556b', '#e6c98a'], [2.3, 1.2, 1.1, '#4d6b45', '#e8dcc0']]) { lit.box('#c9a24e', x, -3.35, -10.97, w + 0.16, h + 0.16, 0.06); lit.box(f, x, -3.35, -10.94, w, h, 0.06); lit.box(a, x + w * 0.12, -3.5, -10.92, w * 0.45, h * 0.4, 0.06); }
  return g;
}

function cityTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#6f6a62'; g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 32) for (let y = 0; y < S; y += 64) { g.fillStyle = ['#8b8575', '#7c7a62', '#948a78', '#6f7756', '#9a9080'][(rnd() * 5) | 0]; g.fillRect(x + 3, y + 3, 26, 58); for (let i = 0; i < 9; i++) { g.fillStyle = ['#b9ae9b', '#a58f7a', '#5b6a45', '#c4bfb2'][(rnd() * 4) | 0]; g.fillRect(x + 4 + rnd() * 18, y + 4 + rnd() * 48, 6, 7); } }
  for (let i = 0; i < 1400; i++) { const v = rnd() > 0.5; g.fillStyle = rnd() > 0.25 ? '#ffd98f' : '#ff8d5c'; if (v) g.fillRect(((rnd() * 32) | 0) * 32, rnd() * S, 2, 2); else g.fillRect(rnd() * S, ((rnd() * 16) | 0) * 64, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 7); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function distance(b, lit) {
  // wings of the museum stepping down the ridge to the north
  panels(b, lit, -20, -14, -66, 18, 14, 12, 0.6); panels(b, lit, 6, -18, -74, 16, 20, 14, 0.5); panels(b, lit, 30, -16, -64, 13, 12, 11, 0.6); b.cyl(WHITE, -36, -8, -70, 6, 6, 14, 20);
  for (const [x, z, w, d] of [[-20, -66, 20, 14], [6, -74, 18, 16], [30, -64, 15, 13]]) b.slab('#cbb58c', x, -34, z, w, 20, d);
  // the 405, jammed solid
  b.box('#55534f', 205, CITY_Y + 1.2, 40, 16, 0.6, 900, 0, 0.12); for (let i = 0; i < 150; i++) { const v = rr(-330, 330), q = rnd() > 0.5 ? 1 : -1; lit.box(q > 0 ? '#ffb45c' : '#ff5238', 205 + v * 0.12 + q * rr(1.5, 6), CITY_Y + 2, 40 + v, 1.6, 0.9, 3); }
  // skylines: Westwood and Century City close, downtown far off
  const cols = ['#8b8783', '#9f9890', '#77757c', '#aaa39a'];
  const cluster = (cx, cz, n, R, lo, hi) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * R, h = lo + (hi - lo) * rnd() * (1.2 - q / R), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q, w = rr(7, 13); b.slab(cols[i % 4], x, CITY_Y, z, w, h, w); if (rnd() > 0.3) lit.box('#ffd691', x, CITY_Y + h * rr(0.4, 0.9), z, w + 0.4, 1.2, w + 0.4); } };
  cluster(290, 190, 20, 55, 25, 75); cluster(400, 330, 24, 60, 40, 115); cluster(840, 420, 44, 90, 70, 240); cluster(120, 420, 16, 60, 15, 45);
  for (let i = 0; i < 420; i++) { const x = rr(-420, 900), z = rr(120, 900); if (Math.hypot(x, z) < 230) continue; b.slab(cols[i % 4], x, CITY_Y, z, rr(8, 22), rr(4, 14), rr(8, 22)); }
  // ridges of the Santa Monica Mountains behind
  for (const [r, h, c, sp] of [[620, 130, '#6a6c55', 1.5], [430, 78, '#6f7350', 1.75]]) {
    const n = 48, pos = [], idx = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 - sp + i / n * sp * 2, k = Math.sin(i / n * Math.PI) ** 0.5, y = CITY_Y + (h + 40) * k * (0.74 + 0.2 * Math.sin(i * 0.9 + r) + 0.12 * Math.sin(i * 2.3)); pos.push(Math.cos(a) * (r - 190), CITY_Y - 2, Math.sin(a) * (r - 190), Math.cos(a) * r, y, Math.sin(a) * r); if (i < n) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); b.add(f, c);
  }
}

function textPanel(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Each wave shifts the light: golden hour, dusk, night, marine-layer morning.
const MOODS = [
  { name: 'Golden hour', top: '#4f7fa8', mid: '#f0b27a', low: '#f7d39c', fog: '#e8b98a', sun: '#ffd9a0', sunI: 2.5, sky: '#cfdcf0', gnd: '#8a7350', hemi: 1.35, dir: [-60, 38, 45] },
  { name: 'Dusk',        top: '#2c3a66', mid: '#c96f62', low: '#ee9c68', fog: '#9a6a68', sun: '#ff9a6a', sunI: 1.9, sky: '#a9b0dc', gnd: '#6a5550', hemi: 1.25, dir: [-70, 24, 30] },
  { name: 'Night',       top: '#0b1730', mid: '#1f3450', low: '#3b4f63', fog: '#22344a', sun: '#a9c6f2', sunI: 1.3, sky: '#7f9cc9', gnd: '#3d4650', hemi: 1.3, dir: [40, 60, 30] },
  { name: 'Morning haze', top: '#8fb0bd', mid: '#d5d8cb', low: '#e6dcc4', fog: '#ccd0c4', sun: '#fff0d0', sunI: 2.0, sky: '#e2ecee', gnd: '#8b8468', hemi: 1.5, dir: [60, 45, 40] },
];

export class World {
  constructor(scene) {
    this.scene = scene;
    scene.fog = new THREE.Fog('#e8b98a', 90, 1150);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x777777, 1); this.sun = new THREE.DirectionalLight(0xffffff, 2);
    const s = this.sun.shadow; s.mapSize.set(1024, 1024); Object.assign(s.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 }); s.bias = -0.0006; s.normalBias = 0.06;
    this.sun.castShadow = true; scene.add(this.hemi, this.sun, this.sun.target);

    this.skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1300, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top,mid,low,sun,sunC;
        void main(){ vec3 n=normalize(d); float h=max(n.y,0.); vec3 c=mix(low,mid,smoothstep(0.,.16,h)); c=mix(c,top,smoothstep(.1,.6,h));
        float s=max(dot(n,sun),0.); c+=sunC*(smoothstep(.9985,.9992,s)*.8+pow(s,24.)*.22); gl_FragColor=vec4(c,1.); 
        #include <colorspace_fragment>
        }`,
    })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky); this.sky = sky;

    const add = (g, m, cast) => { const o = new THREE.Mesh(g, m); o.castShadow = !!cast; o.receiveShadow = !!cast; scene.add(o); return o; };
    add(groundGeometry(), new THREE.MeshLambertMaterial({ map: groundTexture() })).receiveShadow = true;
    add(hillGeometry(), lambert);
    add(new THREE.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2).translate(0, CITY_Y, 0), new THREE.MeshLambertMaterial({ map: cityTexture() }));
    add(new THREE.PlaneGeometry(1400, 3200).rotateX(-Math.PI / 2).rotateY(-0.5).translate(-1150, CITY_Y + 0.8, 500), new THREE.MeshLambertMaterial({ color: '#4b7f93' })); // the Pacific

    const near = new Builder(), far = new Builder(), lit = new Builder(), under = new Builder(), vault = new Builder();
    getty(near, lit); grounds(near, lit); distance(far, lit); const tg = tunnels(vault, under);
    add(near.geometry(), lambert, true); add(far.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); add(lit.geometry(), glow);
    this.below = new THREE.Group(); this.below.add(new THREE.Mesh(tg, glow), new THREE.Mesh(under.geometry(), glow), new THREE.Mesh(vault.geometry(), lambert)); scene.add(this.below);

    const put = (geom, list, shadow, lo, hi) => {
      const im = new THREE.InstancedMesh(geom, lambert, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
      list.forEach(([x, z, y], i) => { const k = rr(lo, hi); im.setMatrixAt(i, M.compose(new THREE.Vector3(x, y ?? heightAt(x, z), z), q.setFromAxisAngle(Y, rr(0, 6.28)), new THREE.Vector3(k, k * rr(0.9, 1.15), k))); });
      im.castShadow = shadow; im.frustumCulled = false; scene.add(im);
    };
    put(treeGeometry(), TREES, true, 0.8, 1);
    const cy = [], brush = []; for (const s of [1, -1]) { for (let i = -3; i <= 3; i++) if (i) cy.push([i * 9 + 3, s * 32.4]); for (let i = -2; i <= 2; i++) cy.push([s * 36.4, i * 10 + 4]); } put(cypressGeometry(), cy, false, 0.7, 1);
    for (let i = 0; i < 150; i++) { const a = rr(0, 6.28), d = rr(6, 60), ex = Math.cos(a), ez = Math.sin(a), k = Math.min(RIM_X / Math.abs(ex), RIM_Z / Math.abs(ez)); let j = 1; while (j < OFF.length - 1 && OFF[j] < d) j++; const y = DROP[j - 1] + (DROP[j] - DROP[j - 1]) * (d - OFF[j - 1]) / (OFF[j] - OFF[j - 1]); const cd = Math.hypot(Math.max(0, Math.abs(ex * (k + d)) - RIM_X), Math.max(0, Math.abs(ez * (k + d)) - RIM_Z)); if (cd > d * 0.9) brush.push([ex * (k + d), ez * (k + d), y - 0.5]); }
    put(new Builder().ball('#56683a', 0, 0.4, 0, 1.1, 6).ball('#667645', 0.9, 0.3, 0.4, 0.8, 5).ball('#4d5e36', -0.7, 0.3, -0.5, 0.85, 5).geometry(), brush, false, 0.8, 2.2);

    const holly = textPanel(1024, 160, (g) => { g.fillStyle = '#fff'; g.font = '900 150px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...'HOLLYWOOD'].forEach((ch, i) => g.fillText(ch, 70 + i * 110, 82 + [5, -4, 2, 6, -3, 3, -5, 4, 0][i])); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(120, 19), new THREE.MeshLambertMaterial({ map: holly, alphaTest: 0.4, fog: false, emissive: '#ffffff', emissiveIntensity: 0.35, emissiveMap: holly })); sign.position.set(215, 6, -255); sign.lookAt(0, 0, 0); scene.add(sign);
    const mono = textPanel(1024, 128, (g) => { g.fillStyle = '#d9c6a0'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#4a3f2e'; g.font = '600 74px "Gill Sans", Optima, Futura, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('THE GETTY CENTER', 512, 68); });
    const stone = new THREE.MeshLambertMaterial({ color: '#d9c6a0' }), face = new THREE.MeshLambertMaterial({ map: mono }); const m = new THREE.Mesh(new THREE.BoxGeometry(7, 0.9, 0.5), [stone, stone, stone, stone, face, face]); m.position.set(8.5, 0.45, 23.9); m.castShadow = true; scene.add(m);
    this.setMood(1);
  }
  setMood(wave) {
    const m = MOODS[(wave - 1) % MOODS.length]; this.mood = m.name;
    this.skyU.top.value.set(m.top); this.skyU.mid.value.set(m.mid); this.skyU.low.value.set(m.low); this.skyU.sunC.value.set(m.sun);
    this.sun.position.set(...m.dir); this.skyU.sun.value.copy(this.sun.position).normalize();
    this.scene.fog.color.set(m.fog); this.sun.color.set(m.sun); this.sun.intensity = m.sunI; this.hemi.color.set(m.sky); this.hemi.groundColor.set(m.gnd); this.hemi.intensity = m.hemi; this.m = m; this.u = -1; this.setUnder(0);
  }
  // k: 0 above ground, 1 in the tunnels
  setUnder(k) { if (k === this.u) return; this.u = k; this.sun.intensity = this.m.sunI * (1 - 0.85 * k); this.hemi.intensity = this.m.hemi * (1 - 0.1 * k); }
}
