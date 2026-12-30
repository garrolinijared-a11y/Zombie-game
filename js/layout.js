// The Getty hilltop, in metres. +x is east, +z is south (the street side).
// Everything that blocks movement sits on a 2 m grid so navigation stays cheap.
export const CELL = 2;
export const DECK = { x0: -15, x1: 15, z0: -15, z1: 3, h: 4 };   // ground floor; its roof is a deck you can walk on
export const TOWER = { x0: -7, x1: 7, z0: -11, z1: -3, h: 7.8 };  // upper floor
export const RAMP = { x0: 15, x1: 23, z0: -5, z1: 1 };            // stairs, rising westward
export const BOUND_X = 48, BOUND_Z = 45;

export const RIM_X = 38, RIM_Z = 34, SLOPE = 0.75;                    // the hilltop is flat out to here, then falls away
export const inRect = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

export function heightAt(x, z) {
  if (inRect(DECK, x, z)) return DECK.h;
  if (inRect(RAMP, x, z)) return DECK.h * (RAMP.x1 - x) / (RAMP.x1 - RAMP.x0);
  const ex = Math.abs(x) - RIM_X, ez = Math.abs(z) - RIM_Z;
  return ex <= 0 && ez <= 0 ? 0 : -SLOPE * Math.hypot(Math.max(0, ex), Math.max(0, ez));
}

// ---- Tunnels: a second level under the hilltop. Four stairwells lead down; the dead cannot use them.
export const TUNNEL_Y = -5, TUNNEL_TOP = -1.9;
// axis = direction of travel, dir = which way is down along it
export const STAIRS = [
  { name: 'Plaza stairs',   x0: 3, x1: 11, z0: 5, z1: 7, axis: 'x', dir: 1 },
  { name: 'North stairs',   x0: 1, x1: 9, z0: -19, z1: -17, axis: 'x', dir: 1 },
  { name: 'East stairs',    x0: 17, x1: 19, z0: -15, z1: -7, axis: 'z', dir: 1 },
  { name: 'West stairs',    x0: -19, x1: -17, z0: -15, z1: -7, axis: 'z', dir: -1 },
];
export const TUNNELS = [
  { x0: -6, x1: 6, z0: -11, z1: -1 },          // the vault
  { x0: -15, x1: 19.5, z0: -7, z1: -4 },       // main hall
  { x0: 11, x1: 14, z0: -7, z1: 7.5 },         // to the plaza
  { x0: 9, x1: 12, z0: -19.5, z1: -4 },        // to the north lawn
  { x0: -15, x1: -12, z0: -18, z1: -4 }, { x0: -19.5, x1: -12, z0: -18, z1: -15 }, // to the west garden
];
export const stairAt = (x, z) => { for (const s of STAIRS) if (inRect(s, x, z)) return s; return null; };
export const inTunnel = (x, z) => { for (const t of TUNNELS) if (inRect(t, x, z)) return true; return false; };
export function stairY(s, x, z) { const v = s.axis === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0); return TUNNEL_Y * (s.dir > 0 ? v : 1 - v); }
// Floor height for the player, who can be on either level
export function floorFor(a, x, z) { const s = stairAt(x, z); return s ? stairY(s, x, z) : a.layer ? (inTunnel(x, z) ? TUNNEL_Y : 99) : heightAt(x, z); }

// Fixed obstacles (h = how tall they are for bullets)
export const SOLIDS = [
  { x0: TOWER.x0, x1: TOWER.x1, z0: TOWER.z0, z1: TOWER.z1, y0: 4, h: TOWER.h },
  { x0: -21, x1: -11, z0: 5, z1: 13, y0: 0, h: 0 },
  { x0: -2, x1: 2, z0: 8, z1: 12, y0: 0, h: 1 },    // boulder fountain
  { x0: 9.6, x1: 14.4, z0: 9, z1: 11, y0: 0, h: 1.2 }, // sculpture
  { x0: 28, x1: 36, z0: 26, z1: 29, y0: 0, h: 3 },  // tram
  { x0: -15, x1: -9, z0: 26, z1: 28.4, y0: 0, h: 2.4 }, // ambulance
  { x0: 13.5, x1: 18, z0: 30, z1: 32, y0: 0, h: 1.4 },  // burnt-out car
  ...STAIRS.map((s) => ({ ...s, y0: 0, h: 0, stair: true })),
];
// What stops a bullet. Your own walls and gates never do.
export const COVER = [
  { x0: DECK.x0, x1: DECK.x1, z0: DECK.z0, z1: DECK.z1, y0: 0, y1: 4 },
  { x0: TOWER.x0, x1: TOWER.x1, z0: TOWER.z0, z1: TOWER.z1, y0: 4, y1: TOWER.h },
];

export const SLOTS = [];
const rangeCells = (a, b) => { const o = []; for (let v = a; v <= b; v += 2) o.push(v); return o; };
function barrier(id, kind, label, xs, zs) {
  const cells = []; for (const x of xs) for (const z of zs) cells.push([x, z]);
  const alongX = xs.length > 1;
  const x = (xs[0] + xs[xs.length - 1]) / 2, z = (zs[0] + zs[zs.length - 1]) / 2;
  const len = (alongX ? xs.length : zs.length) * 2;
  const hx = alongX ? len / 2 : 0.3, hz = alongX ? 0.3 : len / 2;
  SLOTS.push({ id, kind, label, cells, x, z, len, alongX, x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz });
}
for (const [side, z] of [['South', 22], ['North', -22]]) {
  const s = side[0];
  [[-26, -20], [-18, -12], [-10, -4]].forEach(([a, b], i) => barrier(`${s}W${i}`, 'wall', `${side} wall, west ${i + 1}`, rangeCells(a, b), [z]));
  barrier(`${s}G`, 'gate', `${side} gate`, rangeCells(-2, 2), [z]);
  [[4, 10], [12, 18], [20, 26]].forEach(([a, b], i) => barrier(`${s}E${i}`, 'wall', `${side} wall, east ${i + 1}`, rangeCells(a, b), [z]));
}
for (const [side, x] of [['East', 26], ['West', -26]])
  [[-20, -8], [-6, 6], [8, 20]].forEach(([a, b], i) => barrier(`${side[0]}${i}`, 'wall', `${side} wall ${i + 1}`, [x], rangeCells(a, b)));
[[-8, 18, 'Arrival plaza, west'], [8, 18, 'Arrival plaza, east'], [24, 8, 'East terrace'], [-24, 8, 'Central Garden'],
 [22, -10, 'East garden'], [-22, -10, 'West garden'], [10, -18, 'North lawn, east'], [-10, -18, 'North lawn, west']]
  .forEach(([x, z, label], i) => SLOTS.push({ id: `T${i}`, kind: 'turret', label, cells: [[x, z]], x, z, len: 2, alongX: true, x0: x - 0.7, x1: x + 0.7, z0: z - 0.7, z1: z + 0.7 }));

export const POSTS = [[-12, 1.5], [10, 1.5], [-13, -13], [13, -13], [-5, 17], [5, 17]];
export const TREES = [[-6, 14.5], [6, 14.5], [-22, 17], [21, 17], [-23, -3], [20, 12], [-22, -18], [21, -18], [-14, 18], [17, 5]];
// Burning oil drums, and everything round that people bump into
export const FIRES = [[-5, 20.3], [5, 20.3], [-5, -20.3], [5, -20.3], [24.4, 3.4], [-24.4, -14]];
export const POSTS_ROUND = [...TREES, ...FIRES];
export const LANE_SPAWNS = { South: [-34, 34, 41, 45], North: [-34, 34, -45, -41], East: [43, 48, -30, 30], West: [-48, -43, -30, 30] };

// segment vs box, returns entry distance 0..1 or -1
export function segBox(b, x0, y0, z0, dx, dy, dz) {
  let t0 = 0, t1 = 1;
  const ax = (lo, hi, o, d) => {
    if (Math.abs(d) < 1e-9) return o >= lo && o <= hi;
    let a = (lo - o) / d, c = (hi - o) / d; if (a > c) { const s = a; a = c; c = s; }
    if (a > t0) t0 = a; if (c < t1) t1 = c; return t0 <= t1;
  };
  return ax(b.x0, b.x1, x0, dx) && ax(b.z0, b.z1, z0, dz) && ax(b.y0, b.y1, y0, dy) ? t0 : -1;
}
export function coverDist(ox, oy, oz, dx, dy, dz) { // fraction of the segment until cover, or 2
  let best = 2;
  for (const b of COVER) { const t = segBox(b, ox, oy, oz, dx, dy, dz); if (t >= 0 && t < best) best = t; }
  return best;
}
