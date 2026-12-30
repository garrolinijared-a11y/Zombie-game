import * as THREE from '../vendor/three/three.module.min.js';
import { Builder } from './geo.js';
import { sfx } from './audio.js';
import { noiseTex, time, flicker, grime, glowTex, puffTex, splat } from './look.js';
import { FIRES, SOLIDS, DECK, RAMP, TREES, SLOTS, STAIRS, TUNNELS, TUNNEL_Y, TUNNEL_TOP, RIM_X, RIM_Z, SLOPE, heightAt, inTunnel, stairAt } from './layout.js';

export const lambert = grime(new THREE.MeshLambertMaterial({ vertexColors: true }), { size: 5, bump: 0.02, amount: 0.8 });
const glow = new THREE.MeshBasicMaterial({ vertexColors: true });

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);

const GW = RIM_X * 2, GH = RIM_Z * 2;
function groundTexture() {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), kx = S / GW, kz = S / GH, X = (v) => (v + RIM_X) * kx, Z = (v) => (v + RIM_Z) * kz;
  const rect = (col, x0, z0, x1, z1) => { g.fillStyle = col; g.fillRect(X(x0), Z(z0), (x1 - x0) * kx, (z1 - z0) * kz); };
  const disc = (col, x, z, r) => { g.fillStyle = col; g.beginPath(); g.ellipse(X(x), Z(z), r * kx, r * kz, 0, 0, 7); g.fill(); };
  rect('#3f3b29', -RIM_X, -RIM_Z, RIM_X, RIM_Z);
  for (let i = 0; i < 260; i++) disc(rnd() > 0.5 ? '#35341f' : '#4a4430', rr(-RIM_X, RIM_X), rr(-RIM_Z, RIM_Z), rr(0.5, 2));
  rect('#39402a', -26, -22, 26, 22); for (let i = 0; i < 700; i++) disc(['#2f3622', '#434631', '#4a4430', '#2a2a1c'][(rnd() * 4) | 0], rr(-26, 26), rr(-22, 22), rr(0.2, 1.1));
  // service road round the wall, and the arrival road from the tram
  rect('#3b3a39', -31.5, 24.5, 31.5, 29.5); rect('#3b3a39', -31.5, -29.5, 31.5, -24.5); rect('#3b3a39', -33.5, -29.5, -28.5, 29.5); rect('#3b3a39', 28.5, -29.5, 33.5, 29.5); rect('#3b3a39', -3, 22, 3, RIM_Z);
  // travertine plaza
  const T = '#8f8468'; rect(T, -9.6, 3, 16, 14.5); rect(T, -4, 14, 4, 25); rect(T, 15, -17, 25, 3); rect(T, -21, -17, -15, 3); rect(T, -21, -21, 21, -15);
  disc('#6f664e', -16, 9, 6.6); disc(T, -16, 9, 5.9);
  g.strokeStyle = 'rgba(20,16,10,.6)'; g.lineWidth = 2;
  const tiles = (x0, z0, x1, z1) => { for (let x = x0; x <= x1; x += 1.5) { g.beginPath(); g.moveTo(X(x), Z(z0)); g.lineTo(X(x), Z(z1)); g.stroke(); } for (let z = z0; z <= z1; z += 1.5) { g.beginPath(); g.moveTo(X(x0), Z(z)); g.lineTo(X(x1), Z(z)); g.stroke(); } };
  tiles(-9.6, 3, 16, 14.5); tiles(-4, 14.5, 4, 25); tiles(15, -17, 25, 3); tiles(-21, -17, -15, 3); tiles(-21, -21, 21, -15);
  // drag marks, pools and handprints of whoever was here first
  const pool = (x, z, r) => { splat(g, X(x), Z(z), r * kx, 'rgba(50,4,4,.88)', rnd); splat(g, X(x), Z(z), r * kx * 0.55, 'rgba(26,1,1,.9)', rnd); };
  for (const [x, z, r] of [[-2, 16.5, 1.7], [3.4, 13.4, 1.2], [-7, 5.2, 1.5], [1.2, 4.4, 1.3], [0.6, 26, 2], [-12, 24.8, 1.6], [16.5, 1.8, 1.2], [-17.5, -5, 1.3], [2, -16.3, 1.4], [20, -16.5, 1.1], [9, 28, 1.6], [-20, -20, 1.2], [23, 14, 1.5]]) pool(x, z, r);
  const drag = (pts) => { for (const [w, o] of [[0.55, 0.45], [0.2, 0.6]]) { g.strokeStyle = `rgba(48,4,4,${o})`; g.lineWidth = w * kx; g.lineCap = 'round'; g.setLineDash([w * kx * 3, w * kx * 0.9, w * kx * 7, w * kx * 0.5]); g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.stroke(); } g.setLineDash([]); };
  drag([[0.6, 26], [-0.4, 21], [-2, 16.5], [-3.4, 9], [-1.6, 6], [0.4, 3.2]]); drag([[-7, 5.2], [-9, 7], [-9.4, 12], [-7, 16]]); drag([[2, -16.3], [5, -16], [12, -16.6]]); drag([[-12, 24.8], [-7, 24], [-2, 22]]);
  g.strokeStyle = 'rgba(12,10,8,.75)'; g.lineWidth = 2.5; for (let i = 0; i < 40; i++) { let x = rr(-RIM_X, RIM_X), z = rr(-RIM_Z, RIM_Z); g.beginPath(); g.moveTo(X(x), Z(z)); for (let k = 0; k < 9; k++) { x += rr(-0.8, 0.8); z += rr(-0.8, 0.8); g.lineTo(X(x), Z(z)); } g.stroke(); }
  const im = g.getImageData(0, 0, S, S), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0);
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
  const n = ring.length, cs = ['#3f3b29', '#37361f', '#303220', '#33321f', '#2b2d1e', '#302e20', '#34301f', '#2c2a20'];
  OFF.forEach((o, k) => ring.forEach(([x, z, nx, nz], i) => { const w = k > 2 ? Math.sin(i * 0.8 + k) * o * 0.09 : 0; pos.push(x + nx * (o + w), DROP[k] + (k > 2 && k < 7 ? Math.sin(i * 1.7 + k * 2) * o * 0.05 : 0), z + nz * (o + w)); c.set(cs[(k + (i % 5 === 0 ? 1 : 0)) % 8]); col.push(c.r, c.g, c.b); }));
  for (let k = 0; k < OFF.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n + i, b = k * n + j; idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

function treeGeometry() { // what is left of the plane trees
  const b = new Builder(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), e = new THREE.Euler();
  const limb = (p, dir, len, r, depth) => {
    const end = p.clone().addScaledVector(dir, len), m = p.clone().lerp(end, 0.5); e.setFromQuaternion(q.setFromUnitVectors(up, dir), 'YXZ'); b.cyl(depth > 2 ? '#2e261d' : '#251f18', m.x, m.y, m.z, r * 0.62, r, len * 1.04, depth > 1 ? 6 : 4, e.x, e.y, e.z);
    if (!depth) return; const n = depth > 2 ? 4 : depth > 1 ? 3 : 2; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rnd() * 1.4, d = dir.clone().multiplyScalar(0.8).add(new THREE.Vector3(Math.cos(a), rr(-0.15, 0.5), Math.sin(a)).multiplyScalar(rr(0.55, 0.95))).normalize(); limb(end, d, len * rr(0.52, 0.72), r * 0.55, depth - 1); }
  };
  limb(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(0.06, 1, 0.04).normalize(), 2.5, 0.23, 3); return b.geometry();
}
const cypressGeometry = () => new Builder().cyl('#2f271d', 0, 0.3, 0, 0.14, 0.18, 0.8, 5).cyl('#1b2418', 0, 3.3, 0, 0.12, 0.72, 5.6, 7).cyl('#20291b', 0.05, 1.7, 0, 0.6, 0.45, 2.2, 7).geometry();

const WHITE = '#a9a79c', SEAM = '#57564f', GLASS = '#0d1416', STONE = ['#93866a', '#857859', '#9c8f73', '#8a7c5f'];
// Richard Meier's gridded enamel panels: a white volume with thin seams
function panels(b, lit, x, y, z, w, h, d, glass = 0.5) {
  b.slab(WHITE, x, y, z, w, h, d); const s = 1.55;
  for (let k = 1; k * s < h; k++) b.box(SEAM, x, y + k * s, z, w + 0.05, 0.04, d + 0.05);
  const nx = Math.round(w / s), nz = Math.round(d / s);
  for (let i = 1; i < nx; i++) b.box(SEAM, x - w / 2 + i * w / nx, y + h / 2, z, 0.04, h, d + 0.05);
  for (let i = 1; i < nz; i++) b.box(SEAM, x, y + h / 2, z - d / 2 + i * d / nz, w + 0.05, h, 0.04);
  const pane = (px, pz, pw, pd) => { const on = rnd() < 0.1; (on ? lit : b).box(on ? '#8a5a22' : GLASS, px, y + h * 0.48, pz, pw, h * 0.52, pd); };
  if (glass) for (const q of [1, -1]) { pane(x, z + q * (d / 2 + 0.03), w * glass, 0.06); pane(x + q * (w / 2 + 0.03), z, 0.06, d * glass); }
  b.slab(WHITE, x, y + h, z, w + 0.5, 0.18, d + 0.5);
}
function getty(b, lit) {
  const cz = (DECK.z0 + DECK.z1) / 2; b.slab('#7f7357', 0, 0, cz, 29.9, 3.75, 17.9);
  // split-faced travertine cladding, with windows left open in it
  const clad = (n, at, windows) => { for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { if (windows(i) && j < 2) continue; const t = 0.05 + rnd() * 0.09; at(i, j, STONE[(rnd() * 4) | 0], t); } };
  for (const s of [1, -1]) {
    const z = s > 0 ? DECK.z1 : DECK.z0, open = (i) => i % 5 === 1 || i % 5 === 2 || (s > 0 && (i === 9 || i === 10 || i === 8 || i === 11));
    clad(20, (i, j, c, t) => b.box(c, -14.25 + i * 1.5, 0.62 + j * 1.25, z + s * (t / 2 - 0.06), 1.46, 1.21, t), open);
    for (let g = 0; g < 4; g++) { const x = -12 + g * 7.5; if (s > 0 && Math.abs(x) < 4.2) continue; const on = rnd() > 0.8; (on ? lit : b).box(on ? '#8a5a22' : GLASS, x, 1.25, z, 2.9, 2.4, 0.08); b.box(WHITE, x, 1.25, z + s * 0.05, 0.08, 2.4, 0.08); }
  }
  for (const s of [1, -1]) clad(12, (i, j, c, t) => { const z = -14.25 + i * 1.5; b.box(c, s * (15 + t / 2 - 0.06), 0.62 + j * 1.25, z, t, 1.21, 1.46); }, () => false);
  // glass entrance under a white canopy
  lit.box('#4d3212', 0, 1.35, 3.0, 5.8, 2.6, 0.06); for (const [x, y, a] of [[-2, 0.8, 0.1], [-1.9, 1.7, -0.14], [0.3, 1.1, 0.08], [0.1, 2, -0.1], [2.1, 0.7, -0.06], [2, 1.5, 0.16], [2.2, 2.2, -0.05]]) b.box(rnd() > 0.5 ? '#4b3a26' : '#3b2d1d', x, y, 3.16, 2.1, 0.24, 0.05, 0, 0, a); for (const x of [-2.9, -1.45, 0, 1.45, 2.9]) b.box(WHITE, x, 1.35, 3.05, 0.09, 2.7, 0.1); b.box(WHITE, 0, 1.9, 3.05, 5.8, 0.09, 0.1);
  b.slab(WHITE, 0, 3.0, 4.1, 6, 0.2, 2); for (const x of [-2.6, 2.6]) b.cyl(WHITE, x, 1.5, 5, 0.09, 0.09, 3, 8);
  // cornice and roof terrace
  b.slab(WHITE, 0, 3.74, cz, 30.5, 0.26, 18.5); b.box('#857a60', 0, 4.015, cz, 29.6, 0.04, 17.6);
  for (let x = -13.5; x < 15; x += 1.5) b.box('#4a4434', x, 4.03, cz, 0.03, 0.02, 17.6); for (let z = -13.5; z < 3; z += 1.5) b.box('#4a4434', 0, 4.03, z, 29.6, 0.02, 0.03);
  // the rotunda and its square pavilion
  b.cyl(WHITE, -3, 6.6, -7, 4, 4, 5.2, 28); b.cyl(GLASS, -3, 6.2, -7, 4.03, 4.03, 1.5, 28); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; b.box(WHITE, -3 + Math.cos(a) * 4, 6.2, -7 + Math.sin(a) * 4, 0.1, 1.6, 0.16, 0, -a); }
  for (const y of [5.2, 7.6, 8.4]) b.cyl(SEAM, -3, y, -7, 4.03, 4.03, 0.05, 28); b.cyl(WHITE, -3, 9.3, -7, 4.35, 4.35, 0.2, 28); b.cyl(GLASS, -3, 9.6, -7, 1.4, 2.2, 0.6, 14);
  panels(b, lit, 4, 4, -7, 6, 3.7, 8, 0.6);
  // white pipe rails, open at the stairs
  const rail = (x, z, lx, lz) => { for (const y of [4.45, 4.7, 4.95]) b.box(WHITE, x, y, z, lx || 0.045, 0.045, lz || 0.045); const L = lx || lz, n = Math.round(L / 2); for (let i = 0; i <= n; i++) { const o = -L / 2 + i * L / n; b.box(WHITE, x + (lx ? o : 0), 4.48, z + (lz ? o : 0), 0.06, 0.95, 0.06); } };
  rail(0, 2.9, 29.8, 0); rail(0, -14.9, 29.8, 0); rail(-14.9, -6, 0, 17.8); rail(14.9, -10, 0, 9.8); rail(14.9, 2, 0, 1.8);
  for (const [x, z] of [[-11, -5], [11, -8]]) { b.slab('#6c624a', x, 4, z, 2.6, 0.5, 1); b.ball('#38321f', x - 0.6, 4.75, z, 0.45, 6); b.ball('#2f2b1b', x + 0.5, 4.7, z, 0.4, 6); }
  const n = 16, sw = (RAMP.x1 - RAMP.x0) / n; for (let i = 0; i < n; i++) b.slab(i % 2 ? '#958a70' : '#7d7259', RAMP.x1 - sw * (i + 0.5), 0, -2, sw, 0.125 + i * 0.25, 6);
}

function grounds(b, lit) {
  // Central Garden: the azalea maze floating in its round pool
  b.cyl('#7a6f55', -16, 0.2, 9, 4.9, 5.1, 0.4, 32); b.cyl('#1c0606', -16, 0.41, 9, 4.5, 4.5, 0.02, 32);
  for (const [r, c, m] of [[3.6, '#5a1420', 26], [2.5, '#481019', 18], [1.4, '#64161f', 11]]) for (let i = 0; i < m; i++) { if (i % 9 === 4) continue; const a = i / m * Math.PI * 2; b.box(i % 3 ? c : '#272a19', -16 + Math.cos(a) * r, 0.62, 9 + Math.sin(a) * r, 0.42, 0.42, r * 6.4 / m, 0, -a); }
  for (const [x, z] of [[-20, 6], [-12.2, 12.4], [-20.2, 12.4]]) { b.cyl('#7d5a3c', x, 1.5, z, 0.05, 0.1, 3, 5); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.cyl('#7d5a3c', x + Math.cos(a) * 0.5, 3.1, z + Math.sin(a) * 0.5, 0.03, 0.04, 1.2, 4, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); } }
  // boulder fountain
  b.cyl('#7f7459', 0, 0.22, 10, 2, 2.1, 0.44, 20); b.cyl('#220707', 0, 0.45, 10, 1.75, 1.75, 0.03, 20);
  for (const [x, z, r] of [[-0.5, 9.7, 0.7], [0.6, 10.3, 0.55], [0.4, 9.2, 0.38], [-0.4, 10.9, 0.4]]) b.ball('#5d5a53', x, 0.55, z, r, 6);
  // bronze sculpture on a plinth
  b.slab('#7f7357', 12, 0, 10, 4.8, 0.5, 2); b.box('#6b5238', 11, 1.5, 10, 0.5, 2.2, 0.5, 0, 0.3, 0.35); b.box('#7a5f40', 12.4, 1.7, 10, 0.5, 2.6, 0.5, 0, 0, -0.4); b.ball('#5e472f', 11.7, 2.7, 10, 0.5, 8);
  // the tram, stopped at the top of the hill
  b.slab('#454340', 32, 0, 27.5, 9.5, 0.25, 3.4); b.slab(WHITE, 32, 0.4, 27.5, 7.8, 2.5, 2.5); b.box(GLASS, 32, 1.95, 27.5, 7.4, 1, 2.56); b.slab('#7d7d78', 32, 2.9, 27.5, 7.4, 0.2, 2.2); for (const x of [29.6, 32, 34.4]) b.box(WHITE, x, 1.9, 27.5, 0.18, 1.3, 2.6); b.box('#5a5f60', 32, 0.35, 27.5, 7.4, 0.25, 2.1);
  for (const s of SLOTS) if (s.kind !== 'turret') b.slab('#7f7357', s.x, 0, s.z, s.x1 - s.x0 + 0.1, 0.1, s.z1 - s.z0 + 0.1); else b.slab('#6b6149', s.x, 0, s.z, 1.7, 0.07, 1.7);
  for (const s of SLOTS) if (s.kind === 'gate') for (const e of [-3.2, 3.2]) { b.slab('#857a60', s.x + e, 0, s.z, 0.75, 2.6, 0.75); b.slab(WHITE, s.x + e, 2.6, s.z, 0.95, 0.14, 0.95); lit.ball(e > 0 ? '#ffb54d' : '#241a0c', s.x + e, 2.95, s.z, 0.2, 7); }
  // oil drums, sandbags and barbed trestles
  for (const [x, z] of FIRES) { b.cyl('#4a2a1c', x, 0.45, z, 0.3, 0.3, 0.9, 12); for (const y of [0.3, 0.6]) b.cyl('#33201a', x, y, z, 0.315, 0.315, 0.04, 12); b.cyl('#0c0807', x, 0.905, z, 0.27, 0.27, 0.02, 12); }
  // ambulance, doors open
  b.slab('#8f9088', -12.6, 0.5, 27.2, 4.4, 2, 2.2); b.slab('#85867e', -9.9, 0.5, 27.2, 1.4, 1.25, 2.1); b.box(GLASS, -9.75, 1.75, 27.2, 1, 0.6, 1.9, 0, 0, -0.35); b.box('#5e1512', -12.6, 1.25, 27.2, 4.45, 0.26, 2.24); b.box('#1a1a1a', -12, 0.45, 27.2, 5.6, 0.2, 1.9); b.box('#3a0f0c', -12, 2.62, 27.2, 1.1, 0.2, 1.5);
  for (const x of [-13.8, -10]) for (const z of [26.2, 28.2]) b.cyl('#0e0e0e', x, 0.42, z, 0.42, 0.42, 0.28, 12, Math.PI / 2); for (const q of [-1, 1]) b.box('#8f9088', -15.2, 1.5, 27.2 + q * 1.5, 0.08, 1.9, 1, 0, q * 0.5);
  // burnt-out car
  b.box('#1a1512', 15.7, 0.62, 31, 4.3, 0.6, 1.8, 0, 0.05); b.box('#120e0c', 15.5, 1.15, 31, 2.1, 0.5, 1.55, 0, 0.05); for (const x of [14.3, 17.1]) for (const z of [30.1, 31.9]) b.cyl('#080808', x, 0.3, z, 0.3, 0.3, 0.2, 9, Math.PI / 2);
  // the ones nobody buried
  for (const [x, z, r] of [[-9, 4.4, 0.1], [-7.9, 4.5, -0.05], [-6.8, 4.35, 0.12], [-5.7, 4.5, 0]]) { b.add(new THREE.CapsuleGeometry(0.26, 1.15, 3, 8).scale(1, 1, 0.8), '#1a1c1d', x, 0.2, z, Math.PI / 2, r, 0); b.box('#3a3d3e', x, 0.41, z, 0.03, 0.02, 1.3, 0, r); }
  for (const [x, z, r, c] of [[-2.2, 16.6, 0.8, '#4a3a34'], [3.6, 13.6, 2.4, '#2f3a42'], [20.2, -16.4, 1.2, '#40382c'], [-17.6, -5.2, 2.9, '#3b2c2c']]) { const cs = Math.cos(r), sn = Math.sin(r); b.add(new THREE.CapsuleGeometry(0.2, 0.5, 3, 8), c, x, 0.17, z, Math.PI / 2, r, 0).ball('#6d6654', x + sn * 0.62, 0.14, z + cs * 0.62, 0.13, 7); for (const q of [-0.13, 0.13]) b.add(new THREE.CapsuleGeometry(0.075, 0.62, 2, 6), '#22252b', x - sn * 0.72 + cs * q, 0.09, z - cs * 0.72 - sn * q, Math.PI / 2, r + q * 1.6, 0); b.add(new THREE.CapsuleGeometry(0.05, 0.45, 2, 6), c, x + sn * 0.3 + cs * 0.38, 0.07, z + cs * 0.3 - sn * 0.38, Math.PI / 2, r + 0.9, 0); }
  // stairwells: steps, retaining walls, parapet and a green marker lamp
  for (const s of STAIRS) {
    const X = s.axis === 'x', cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, L = 8, n = 20;
    for (let i = 0; i < n; i++) { const o = (i + 0.5) / n * L * s.dir, x = X ? (s.dir > 0 ? s.x0 : s.x1) + o : cx, z = X ? cz : (s.dir > 0 ? s.z0 : s.z1) + o, y = -5 * (i + 0.5) / n; b.box(i % 2 ? '#857b62' : '#6b624c', x, y - 0.4, z, X ? L / n : 2, 0.8, X ? 2 : L / n); }
    for (const q of [-1, 1]) { const ox = X ? 0 : q * 1.1, oz = X ? q * 1.1 : 0; b.box('#5f563f', cx + ox, -2.6, cz + oz, X ? L : 0.2, 5.2, X ? 0.2 : L); b.box(WHITE, cx + ox, 0.45, cz + oz, X ? L : 0.2, 0.9, X ? 0.2 : L); }
    const ex = X ? (s.dir > 0 ? s.x1 : s.x0) : cx, ez = X ? cz : (s.dir > 0 ? s.z1 : s.z0), k = s.dir * 0.1;
    b.box(WHITE, ex + (X ? k : 0), 0.45, ez + (X ? 0 : k), X ? 0.2 : 2.4, 0.9, X ? 2.4 : 0.2); b.box('#5f563f', ex + (X ? k : 0), (TUNNEL_TOP) / 2, ez + (X ? 0 : k), X ? 0.2 : 2.4, -TUNNEL_TOP, X ? 2.4 : 0.2);
    lit.box('#0fd060', ex - (X ? s.dir * 0.02 : 0), -1.75, ez - (X ? 0 : s.dir * 0.02), X ? 0.06 : 1.4, 0.22, X ? 1.4 : 0.06);
    const mx = X ? (s.dir > 0 ? s.x0 : s.x1) : cx, mz = X ? cz : (s.dir > 0 ? s.z0 : s.z1); for (const q of [-1, 1]) { const px = mx + (X ? 0 : q * 1.12), pz = mz + (X ? q * 1.12 : 0); b.slab(WHITE, px, 0, pz, 0.26, 2.3, 0.26); lit.slab('#0fd060', px, 2.3, pz, 0.28, 0.35, 0.28); }
  }
}

function tunnels(b, lit) {
  const lamps = [[0, -2.4], [-3.5, -9], [3.5, -9], [-10, -5.5], [8.5, -5.5], [16.5, -5.5], [12.5, 0], [12.5, 5.6], [10.5, -11], [10.5, -17], [-13.5, -11], [-15.5, -16.5]];
  for (const [x, z] of lamps) lit.box('#d8c48a', x, TUNNEL_TOP - 0.05, z, 1.1, 0.08, 0.35);
  // baked lighting: brightness falls off from the nearest lamps
  const base = new THREE.Color(), pos = [], nor = [], col = [], idx = [], bake = [];
  const light = (x, y, z) => { let v = 0.015; for (const [a, c] of lamps) { const d = Math.hypot(x - a, z - c, y - TUNNEL_TOP); v += 0.95 / (1 + d * d * 0.5); } return Math.min(0.9, v); };
  const quad = (pts, n, c) => { const i = pos.length / 3; base.set(c); for (const p of pts) { pos.push(...p); nor.push(...n); bake.push(light(...p)); col.push(base.r, base.g, base.b); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const s = 0.5, Y0 = TUNNEL_Y, Y1 = TUNNEL_TOP, YM = -4, seen = new Set(); const inside = (x, z) => inTunnel(x, z);
  for (const t of TUNNELS) for (let x = t.x0; x < t.x1; x += s) for (let z = t.z0; z < t.z1; z += s) {
    const key = x + ',' + z; if (seen.has(key)) continue; seen.add(key); const X = x + s, Z = z + s, mx = x + s / 2, mz = z + s / 2, chk = (Math.floor(x) + Math.floor(z)) & 1;
    quad([[x, Y0, Z], [X, Y0, Z], [X, Y0, z], [x, Y0, z]], [0, 1, 0], chk ? '#6d675a' : '#5c574c'); quad([[x, Y1, z], [X, Y1, z], [X, Y1, Z], [x, Y1, Z]], [0, -1, 0], '#57544d');
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = mx + dx * s, nz = mz + dz * s; if (inside(nx, nz) || stairAt(nx, nz)) continue;
      const a = dx ? [dx > 0 ? X : x, dx > 0 ? Z : z] : [dz > 0 ? x : X, dz > 0 ? Z : z], c = dx ? [dx > 0 ? X : x, dx > 0 ? z : Z] : [dz > 0 ? X : x, dz > 0 ? Z : z];
      for (const [lo, hi, cc] of [[Y0, YM, '#33463c'], [YM, Y1, '#7d7768']]) quad([[c[0], lo, c[1]], [a[0], lo, a[1]], [a[0], hi, a[1]], [c[0], hi, c[1]]], [-dx, 0, -dz], cc);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.setAttribute('bake', new THREE.Float32BufferAttribute(bake, 1));
  // the vault: crated art, shelving, cots
  for (const [x, z, w, h, d, c] of [[-5.3, -10.2, 1.2, 1.5, 1.2, '#a37c4e'], [-4, -10.4, 1, 1, 0.9, '#8f6b42'], [5.3, -10.2, 1.2, 1.9, 1.2, '#a37c4e'], [5.4, -1.6, 1, 1.1, 1, '#8f6b42'], [-5.4, -1.6, 1, 0.45, 1, '#5d7f74'], [-3.6, -1.5, 2, 0.45, 0.8, '#5d7f74']]) b.slab(c, x, TUNNEL_Y, z, w, h, d);
  for (const [x, w, h, f, a] of [[-2.2, 1.3, 1, '#7d3f35', '#d9a35b'], [0, 1.9, 1.3, '#31556b', '#e6c98a'], [2.3, 1.2, 1.1, '#4d6b45', '#e8dcc0']]) { lit.box('#3a2f16', x, -3.35, -10.97, w + 0.16, h + 0.16, 0.06); lit.box('#0f0c0a', x, -3.35, -10.94, w, h, 0.06); lit.box('#2c1812', x + w * 0.12, -3.5, -10.92, w * 0.45, h * 0.4, 0.06); }
  return g;
}

function cityTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#15161a'; g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 32) for (let y = 0; y < S; y += 64) { g.fillStyle = ['#1d1e21', '#191b1c', '#222022', '#171a18', '#201f20'][(rnd() * 5) | 0]; g.fillRect(x + 3, y + 3, 26, 58); for (let i = 0; i < 9; i++) { g.fillStyle = ['#2b2a2b', '#262324', '#1b1f1a', '#302d2c'][(rnd() * 4) | 0]; g.fillRect(x + 4 + rnd() * 18, y + 4 + rnd() * 48, 6, 7); } }
  for (let i = 0; i < 420; i++) { const v = rnd() > 0.5; g.fillStyle = rnd() > 0.25 ? '#8a6a35' : '#a53c14'; if (v) g.fillRect(((rnd() * 32) | 0) * 32, rnd() * S, 2, 2); else g.fillRect(rnd() * S, ((rnd() * 16) | 0) * 64, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 7); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function distance(b, lit) {
  // wings of the museum stepping down the ridge to the north
  panels(b, lit, -20, -14, -66, 18, 14, 12, 0.6); panels(b, lit, 6, -18, -74, 16, 20, 14, 0.5); panels(b, lit, 30, -16, -64, 13, 12, 11, 0.6); b.cyl(WHITE, -36, -8, -70, 6, 6, 14, 20);
  for (const [x, z, w, d] of [[-20, -66, 20, 14], [6, -74, 18, 16], [30, -64, 15, 13]]) b.slab('#7f7357', x, -34, z, w, 20, d);
  // the 405, jammed solid
  b.box('#1b1b1d', 205, CITY_Y + 1.2, 40, 16, 0.6, 900, 0, 0.12); for (let i = 0; i < 150; i++) { const v = rr(-330, 330), q = rnd() > 0.5 ? 1 : -1; lit.box(q > 0 ? '#6b3d12' : '#8f1408', 205 + v * 0.12 + q * rr(1.5, 6), CITY_Y + 2, 40 + v, 1.6, 0.9, 3); }
  // skylines: Westwood and Century City close, downtown far off
  const cols = ['#1f2126', '#26262a', '#1a1c21', '#2b2a2c'];
  const cluster = (cx, cz, n, R, lo, hi) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * R, h = lo + (hi - lo) * rnd() * (1.2 - q / R), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q, w = rr(7, 13); b.slab(cols[i % 4], x, CITY_Y, z, w, h, w); if (rnd() > 0.82) lit.box('#c2541a', x, CITY_Y + h * rr(0.4, 0.9), z, w + 0.4, 1.2, w + 0.4); } };
  cluster(290, 190, 20, 55, 25, 75); cluster(400, 330, 24, 60, 40, 115); cluster(840, 420, 44, 90, 70, 240); cluster(120, 420, 16, 60, 15, 45);
  for (let i = 0; i < 420; i++) { const x = rr(-420, 900), z = rr(120, 900); if (Math.hypot(x, z) < 230) continue; b.slab(cols[i % 4], x, CITY_Y, z, rr(8, 22), rr(4, 14), rr(8, 22)); }
  // ridges of the Santa Monica Mountains behind
  for (const [r, h, c, sp] of [[620, 130, '#17191b', 1.5], [430, 78, '#1b1d1c', 1.75]]) {
    const n = 48, pos = [], idx = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 - sp + i / n * sp * 2, k = Math.sin(i / n * Math.PI) ** 0.5, y = CITY_Y + (h + 40) * k * (0.74 + 0.2 * Math.sin(i * 0.9 + r) + 0.12 * Math.sin(i * 2.3)); pos.push(Math.cos(a) * (r - 190), CITY_Y - 2, Math.sin(a) * (r - 190), Math.cos(a) * r, y, Math.sin(a) * r); if (i < n) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); b.add(f, c);
  }
}

function textPanel(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Each wave is a different night. storm: rain and lightning. moon: size of the moon's glow.
const MOODS = [
  { name: 'The city burns', top: '#07090f', mid: '#2a1512', low: '#9a3c12', fog: '#54200f', sun: '#ff8a4a', sunI: 3, sky: '#8a7480', gnd: '#4a3024', hemi: 1.5, dir: [-60, 34, 45], moon: 0, far: 760 },
  { name: 'Dead of night',  top: '#04070c', mid: '#0c1a22', low: '#1c3036', fog: '#15262b', sun: '#8fb8d8', sunI: 3, sky: '#5f8698', gnd: '#2a3632', hemi: 1.5, dir: [-45, 48, 40], moon: 1, far: 420 },
  { name: 'Storm',          top: '#030507', mid: '#0a1013', low: '#182024', fog: '#12191d', sun: '#7f99ad', sunI: 1.9, sky: '#647d8a', gnd: '#28323a', hemi: 1.6, dir: [50, 60, 30], moon: 0, far: 260, storm: true },
  { name: 'Blood moon',     top: '#0a0305', mid: '#2a080a', low: '#5e1410', fog: '#2c0c0c', sun: '#ff5a48', sunI: 3.2, sky: '#8f5c66', gnd: '#3c1a1a', hemi: 1.5, dir: [40, 42, 48], moon: 1.6, far: 520 },
];

// Camera-facing flames (or smoke) that share one draw call. list: [x, y, z, width, height]
function plumes(list, smoke) {
  const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv; g.instanceCount = list.length;
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.slice(0, 3))), 3)); g.setAttribute('sz', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => [l[3], l[4]])), 2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { t: time, nT: { value: noiseTex } },
    vertexShader: `attribute vec3 at; attribute vec2 sz; varying vec2 u; varying float k; varying float dist; void main(){ u=uv; k=fract(at.x*.137+at.z*.311); vec3 r=normalize(vec3(viewMatrix[0].x,0.,viewMatrix[2].x)); vec3 p=at+r*position.x*sz.x+vec3(0.,position.y*sz.y,0.); vec4 v=viewMatrix*vec4(p,1.); dist=-v.z; gl_Position=projectionMatrix*v; }`,
    fragmentShader: smoke ? `uniform float t; uniform sampler2D nT; varying vec2 u; varying float k; varying float dist; void main(){ float w=mix(.16,.5,u.y); float n=texture2D(nT,vec2(u.x*.7+k,u.y*.9-t*.012)).r; float x=abs(u.x-.5+(n-.5)*.18-(u.y*u.y)*.1); float a=smoothstep(w,w*.2,x)*smoothstep(1.,.45,u.y)*(.35+n*.75); gl_FragColor=vec4(mix(vec3(.16,.06,.025),vec3(.022,.022,.026),smoothstep(0.,.4,u.y)),a*.85); }`
      : `uniform float t; uniform sampler2D nT; varying vec2 u; varying float k; varying float dist; void main(){ float sp=dist>60.?.25:1.; float n=texture2D(nT,vec2(u.x*.55+k*3.,u.y*.5-t*.85*sp-k)).r; float n2=texture2D(nT,vec2(u.x*1.3-k,u.y*1.1-t*1.5*sp)).g; float x=abs(u.x-.5+(n-.5)*.3*u.y)*2.; float f=(1.-u.y)*1.25-x*(1.+u.y*.6)+(n-.5)*.9+(n2-.5)*.45*u.y; f*=smoothstep(0.,.08,u.y); float a=smoothstep(.05,.75,f); vec3 c=mix(vec3(.75,.09,.01),vec3(1.,.42,.06),smoothstep(.1,.5,f)); c=mix(c,vec3(1.,.86,.45),smoothstep(.55,1.,f)); gl_FragColor=vec4(c*a*1.15,a); }` }));
  m.frustumCulled = false; m.renderOrder = smoke ? 1 : 2; return m;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    scene.fog = new THREE.Fog('#223', 30, 900);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x777777, 1); this.sun = new THREE.DirectionalLight(0xffffff, 2);
    const s = this.sun.shadow; s.mapSize.set(1024, 1024); Object.assign(s.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 }); s.bias = -0.0006; s.normalBias = 0.06;
    this.sun.castShadow = true; scene.add(this.hemi, this.sun, this.sun.target);

    const V3 = (n) => ({ value: new THREE[n]() });
    this.skyU = { top: V3('Color'), mid: V3('Color'), low: V3('Color'), sun: V3('Vector3'), sunC: V3('Color'), moon: { value: 0 }, bolt: { value: 0 }, t: time, nT: { value: noiseTex } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1300, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top,mid,low,sun,sunC; uniform float moon,bolt,t; uniform sampler2D nT;
        void main(){ vec3 n=normalize(d); float h=max(n.y,0.); vec3 c=mix(low,mid,smoothstep(0.,.15,h)); c=mix(c,top,smoothstep(.08,.5,h));
        vec2 p=n.xz/(h+.22); float a=texture2D(nT,p*.07+t*.0011).r, b=texture2D(nT,p*.19-t*.0016).r, cl=smoothstep(.35,.8,a*.62+b*.45)*smoothstep(.0,.12,h);
        float s=max(dot(n,sun),0.); vec3 q=n-sun*s; float disc=smoothstep(.9982,.9986,s)*min(moon,1.); float pit=.62+.5*texture2D(nT,q.xy*7.+.3).r;
        float star=step(.985,texture2D(nT,n.xz/(h+.4)*3.1).g)*smoothstep(.15,.5,h)*(1.-cl)*.6;
        c+=star; c+=sunC*(disc*pit*1.3+pow(s,220.)*.55*moon+pow(s,14.)*.13*moon)*(1.-cl*.75);
        vec3 cc=mix(low*.55,top*1.6,smoothstep(0.,.45,h))+sunC*pow(s,6.)*.1*moon; c=mix(c,cc*(.45+b*.8),cl*.85);
        c+=vec3(.55,.68,.9)*bolt*(.12+cl*b*1.3); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })); sky.frustumCulled = false; sky.renderOrder = 1; /* after everything solid, so hidden sky costs nothing */ scene.add(sky); this.sky = sky;

    const add = (g, m, cast) => { const o = new THREE.Mesh(g, m); o.castShadow = !!cast; o.receiveShadow = !!cast; scene.add(o); return o; };
    add(groundGeometry(), grime(new THREE.MeshLambertMaterial({ map: groundTexture() }), { size: 4, bump: 0.035, amount: 0.55 })).receiveShadow = true;
    add(hillGeometry(), lambert);
    add(new THREE.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2).translate(0, CITY_Y, 0), new THREE.MeshLambertMaterial({ map: cityTexture() }));
    add(new THREE.PlaneGeometry(1400, 3200).rotateX(-Math.PI / 2).rotateY(-0.5).translate(-1150, CITY_Y + 0.8, 500), new THREE.MeshLambertMaterial({ color: '#111a22' })); // the Pacific

    const near = new Builder(), far = new Builder(), lit = new Builder(), under = new Builder(), vault = new Builder();
    getty(near, lit); grounds(near, lit); distance(far, lit); const tg = tunnels(vault, under);
    add(near.geometry(), lambert, true); add(far.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); add(lit.geometry(), glow);
    this.below = new THREE.Group(); this.below.add(new THREE.Mesh(tg, grime(new THREE.MeshLambertMaterial({ vertexColors: true }), { size: 3.5, bump: 0.03, amount: 0.95, blood: '.11', bloodAt: '.86, .92', bake: true })), new THREE.Mesh(under.geometry(), glow), new THREE.Mesh(vault.geometry(), lambert)); scene.add(this.below);

    const put = (geom, list, shadow, lo, hi) => {
      const im = new THREE.InstancedMesh(geom, lambert, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
      list.forEach(([x, z, y], i) => { const k = rr(lo, hi); im.setMatrixAt(i, M.compose(new THREE.Vector3(x, y ?? heightAt(x, z), z), q.setFromAxisAngle(Y, rr(0, 6.28)), new THREE.Vector3(k, k * rr(0.9, 1.15), k))); });
      im.castShadow = shadow; im.frustumCulled = false; scene.add(im);
    };
    put(treeGeometry(), TREES, true, 0.8, 1);
    const cy = [], brush = []; for (const s of [1, -1]) { for (let i = -3; i <= 3; i++) if (i) cy.push([i * 9 + 3, s * 32.4]); for (let i = -2; i <= 2; i++) cy.push([s * 36.4, i * 10 + 4]); } put(cypressGeometry(), cy, false, 0.7, 1);
    for (let i = 0; i < 150; i++) { const a = rr(0, 6.28), d = rr(6, 60), ex = Math.cos(a), ez = Math.sin(a), k = Math.min(RIM_X / Math.abs(ex), RIM_Z / Math.abs(ez)); let j = 1; while (j < OFF.length - 1 && OFF[j] < d) j++; const y = DROP[j - 1] + (DROP[j] - DROP[j - 1]) * (d - OFF[j - 1]) / (OFF[j] - OFF[j - 1]); const cd = Math.hypot(Math.max(0, Math.abs(ex * (k + d)) - RIM_X), Math.max(0, Math.abs(ez * (k + d)) - RIM_Z)); if (cd > d * 0.9) brush.push([ex * (k + d), ez * (k + d), y - 0.5]); }
    put(new Builder().ball('#2a2a1a', 0, 0.4, 0, 1.1, 6).ball('#33301f', 0.9, 0.3, 0.4, 0.8, 5).ball('#232415', -0.7, 0.3, -0.5, 0.85, 5).geometry(), brush, false, 0.8, 2.2);

    const holly = textPanel(1024, 160, (g) => { g.fillStyle = '#fff'; g.font = '900 150px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...'HOLLYWOOD'].forEach((ch, i) => g.fillText(ch, 70 + i * 110, 82 + [5, -4, 2, 6, -3, 3, -5, 4, 0][i])); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(120, 19), new THREE.MeshLambertMaterial({ map: holly, color: '#3c322c', alphaTest: 0.4, fog: false, emissive: '#ffffff', emissiveIntensity: 0.05, emissiveMap: holly })); sign.position.set(215, 6, -255); sign.lookAt(0, 0, 0); scene.add(sign);
    const mono = textPanel(1024, 128, (g) => { g.fillStyle = '#857a60'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#2b2418'; g.font = '600 74px "Gill Sans", Optima, Futura, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('THE GETTY CENTER', 512, 68); g.fillStyle = 'rgba(92,6,4,.95)'; g.font = '92px "Rubik Dirt", Impact, sans-serif'; g.rotate(-0.03); g.fillText('NO ONE LEFT', 520, 76); for (const x of [300, 420, 545, 700, 760]) g.fillRect(x, 95, 5, 33); });
    const stone = new THREE.MeshLambertMaterial({ color: '#857a60' }), face = new THREE.MeshLambertMaterial({ map: mono }); const m = new THREE.Mesh(new THREE.BoxGeometry(7, 0.9, 0.5), [stone, stone, stone, stone, face, face]); m.position.set(8.5, 0.45, 23.9); m.castShadow = true; scene.add(m);
    // fire: drums and the car up close, the whole basin in the distance
    const near2 = FIRES.map(([x, z]) => [x, 0.82, z, 0.8, 1.35]); near2.push([15.2, 1.2, 31, 2.2, 2.6], [16.8, 0.8, 31, 1.5, 1.8], [14.2, 0.8, 30.8, 1.2, 1.4]);
    const cityFire = [[840, 60, 420, 34, 60], [800, 20, 380, 40, 55], [880, 90, 450, 26, 44], [400, 10, 330, 26, 40], [420, -10, 300, 30, 44], [290, -28, 190, 20, 32]], smoke = [[840, 60, 420, 210, 420], [400, 5, 330, 130, 300], [290, -35, 190, 90, 220], [120, -60, 420, 110, 260], [15.7, 1.4, 31, 5, 15]];
    for (let i = 0; i < 34; i++) { const a = rr(-0.5, 3.4), q = rr(240, 760); cityFire.push([Math.cos(a) * q, CITY_Y + 3, Math.sin(a) * q, rr(10, 26), rr(10, 28)]); if (i % 6 === 0) smoke.push([Math.cos(a) * q, CITY_Y + 6, Math.sin(a) * q, rr(50, 90), rr(140, 260)]); }
    for (let i = 0; i < 10; i++) { const a = -1.57 + rr(-0.9, 0.9); cityFire.push([Math.cos(a) * 400, rr(-25, -5), Math.sin(a) * 400, rr(14, 30), rr(12, 24)]); }
    scene.add(plumes(smoke, true), plumes([...cityFire, ...near2], false));
    const pools = [...FIRES.map(([x, z]) => [x, z, 7]), [15.7, 31, 11]], gl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: '#8a3408', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), pools.length);
    pools.forEach(([x, z, k], i) => gl.setMatrixAt(i, new THREE.Matrix4().makeScale(k, 1, k).setPosition(x, 0.07, z))); gl.frustumCulled = false; scene.add(gl); this.pools = gl;
    this.spark = new THREE.PointLight('#ff8a3c', 0, 15, 1.4); scene.add(this.spark); this.shot = 0;
    // ambulance beacon that never stopped
    this.beacon = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ff1a10', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.beacon.position.set(-12, 2.8, 27.2); scene.add(this.beacon);
    // rain falls in a box that follows the camera
    const N = 700, rp = new Float32Array(N * 6), re = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = rnd() * 24, y = rnd() * 14, z = rnd() * 24; rp.set([x, y, z, x, y, z], i * 6); re[i * 2 + 1] = 1; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.BufferAttribute(re, 1));
    this.rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time }, vertexShader: 'attribute float e; uniform float t; varying float a; void main(){ vec3 b=vec3(24.,14.,24.); vec3 p=mod(position+vec3(-t*2.,-t*21.,0.)-cameraPosition,b)-b*.5; a=(1.-e)*.32*smoothstep(12.,3.,length(p.xz)); p+=cameraPosition+e*vec3(.05,.6,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.62,.72,.8,a); }' })); this.rain.frustumCulled = false; scene.add(this.rain);
    this.bolt = 0; this.nextBolt = 5; this.setMood(1);
  }
  setMood(wave) {
    const m = MOODS[(wave - 1) % MOODS.length], U = this.skyU; this.mood = m.name; this.m = m;
    for (const k of ['top', 'mid', 'low']) U[k].value.set(m[k]); U.sunC.value.set(m.sun); U.moon.value = m.moon; this.sun.position.set(...m.dir); U.sun.value.copy(this.sun.position).normalize();
    this.scene.fog.color.set(m.fog); this.scene.fog.far = m.far; this.sun.color.set(m.sun); this.hemi.color.set(m.sky); this.hemi.groundColor.set(m.gnd); this.rain.visible = !!m.storm; this.u = 0; this.light();
  }
  get raining() { return !!this.m.storm; }
  light() { const k = this.u, m = this.m; this.sun.intensity = m.sunI * (1 - 0.97 * k); this.hemi.intensity = (m.hemi * 1.5 + this.bolt * 5) * (1 - 0.8 * k); this.rain.visible = !!m.storm && k < 0.4; }
  setUnder(k) { if (k !== this.u) { this.u = k; this.light(); } }
  muzzle() { this.shot = 1; }
  update(dt, G) {
    time.value = G.time % 3600; const t = G.time, n = Math.sin(t * 11) * Math.sin(t * 7.3) * 0.5 + Math.sin(t * 23) * 0.2; flicker.value = Math.sin(t * 1.7) * Math.sin(t * 0.63) > 0.86 ? 0.25 + 0.6 * (Math.sin(t * 60) > 0) : 1 + n * 0.06;
    this.pools.material.opacity = 0.8 + n * 0.3; this.beacon.quaternion.copy(G.camera.quaternion); this.beacon.material.opacity = Math.max(0, Math.sin(t * 5.2)) ** 3 * 0.8;
    if (this.m.storm || this.bolt > 0) {
      this.nextBolt -= dt; if (this.nextBolt <= 0 && this.m.storm) { this.nextBolt = 6 + Math.random() * 11; this.bolt = 1; this.again = 0.13; sfx.thunder(0.4 + Math.random() * 1.6); }
      if (this.again > 0) { this.again -= dt; if (this.again <= 0) this.bolt = 0.85; } this.bolt = Math.max(0, this.bolt - dt * 3.4); this.skyU.bolt.value = this.bolt; this.light();
    }
    // one small light does double duty: muzzle flash, otherwise the nearest fire
    const c = G.camera.position, L = this.spark; if (this.shot > 0) { this.shot -= dt * 18; G.camera.getWorldDirection(D3); L.position.copy(c).addScaledVector(D3, 1.4); L.color.set('#ffc36b'); L.intensity = 11 * Math.max(0, this.shot); L.distance = 16; return; }
    let b = 1e9, f = FIRES[0]; for (const p of FIRES) { const d = (p[0] - c.x) ** 2 + (p[1] - c.z) ** 2; if (d < b) { b = d; f = p; } } L.position.set(f[0] + n * 0.15, 1.7, f[1]); L.color.set('#ff7a2c'); L.distance = 13; L.intensity = c.y < -1 ? 0 : 15 * (1 + n * 0.45);
  }
}
const D3 = new THREE.Vector3();
