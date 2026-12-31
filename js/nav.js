// Flow fields: one Dijkstra pass serves every zombie. Barriers are passable at a
// price tied to their health, so the horde takes an opening unless the detour is too long.
import { CELL, DECK, TOWER, RAMP, SOLIDS, SLOTS, inRect } from './layout.js';

export const NX = 51, NZ = 47, N = NX * NZ;
export const cellX = (i) => (i % NX) * CELL - 50;
export const cellZ = (i) => ((i / NX) | 0) * CELL - 46;
export function cellOf(x, z) {
  const ix = Math.max(0, Math.min(NX - 1, Math.round((x + 50) / CELL)));
  const iz = Math.max(0, Math.min(NZ - 1, Math.round((z + 46) / CELL)));
  return iz * NX + ix;
}
const GROUND = 0, ONDECK = 1, STAIR = 2, SOLID = 3;
const type = new Uint8Array(N);
export const slotAt = new Array(N).fill(null);
for (let i = 0; i < N; i++) {
  const x = cellX(i), z = cellZ(i);
  type[i] = inRect(TOWER, x, z) ? SOLID : inRect(DECK, x, z) ? ONDECK : inRect(RAMP, x, z) ? STAIR : GROUND;
  if (type[i] === GROUND) for (const s of SOLIDS) if (inRect({ x0: s.x0 - 0.3, x1: s.x1 + 0.3, z0: s.z0 - 0.3, z1: s.z1 + 0.3 }, x, z)) type[i] = SOLID;
}
for (const s of SLOTS) for (const [x, z] of s.cells) slotAt[cellOf(x, z)] = s;

export const baseGoals = [];
for (let i = 0; i < N; i++) {
  const x = cellX(i), z = cellZ(i);
  if (type[i] === GROUND && inRect({ x0: DECK.x0 - 1.5, x1: DECK.x1 + 1.5, z0: DECK.z0 - 1.5, z1: DECK.z1 + 1.5 }, x, z)) baseGoals.push(i);
}
function linked(a, b, dx, dz) {
  const ta = type[a], tb = type[b];
  if (ta === SOLID || tb === SOLID) return false;
  if (ta === tb) return true;
  if (dz !== 0) return false;                       // levels only connect along the stairs
  if (ta === STAIR || tb === STAIR) {
    const other = ta === STAIR ? tb : ta, ox = ta === STAIR ? cellX(b) : cellX(a);
    return other === ONDECK ? ox < RAMP.x0 : ox > RAMP.x1;
  }
  return false;
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// Precomputed neighbour table; diagonals need both orthogonals open.
const nb = new Int16Array(N * 8).fill(-1);
for (let i = 0; i < N; i++) {
  const ix = i % NX, iz = (i / NX) | 0;
  DIRS.forEach(([dx, dz], k) => {
    const jx = ix + dx, jz = iz + dz;
    if (jx < 0 || jz < 0 || jx >= NX || jz >= NZ) return;
    const j = jz * NX + jx;
    if (k < 4) { if (linked(i, j, dx, dz)) nb[i * 8 + k] = j; return; }
    const a = iz * NX + jx, b = jz * NX + ix;
    if (type[i] === type[j] && type[a] === type[i] && type[b] === type[i] && type[i] !== SOLID) nb[i * 8 + k] = j;
  });
}

const heapC = new Int32Array(N * 9), heapD = new Float32Array(N * 9);
let hn = 0;
function push(c, d) {
  let i = hn++;
  while (i > 0) { const p = (i - 1) >> 1; if (heapD[p] <= d) break; heapC[i] = heapC[p]; heapD[i] = heapD[p]; i = p; }
  heapC[i] = c; heapD[i] = d;
}
function pop() {
  const c = heapC[0]; hn--;
  if (hn > 0) {
    const lc = heapC[hn], ld = heapD[hn]; let i = 0;
    for (;;) { let k = 2 * i + 1; if (k >= hn) break; if (k + 1 < hn && heapD[k + 1] < heapD[k]) k++; if (heapD[k] >= ld) break; heapC[i] = heapC[k]; heapD[i] = heapD[k]; i = k; }
    heapC[i] = lc; heapD[i] = ld;
  }
  return c;
}
const extra = new Float32Array(N);

export class Field {
  constructor() { this.dist = new Float32Array(N); this.next = new Int16Array(N); this.done = new Uint8Array(N); }
  open(c) { return type[c] !== SOLID; }
  // friend: people use gates but cannot cross walls
  compute(goals, friend = false) {
    const { dist, next, done } = this;
    dist.fill(1e9); next.fill(-1); done.fill(0);
    for (let i = 0; i < N; i++) {
      const s = slotAt[i]; extra[i] = 0;
      if (s && s.level > 0 && s.hp > 0) extra[i] = friend ? (s.kind === 'gate' ? 0 : 500) : 6 + s.hp / 60;
    }
    hn = 0;
    for (const g of goals) { dist[g] = 0; push(g, 0); }
    while (hn > 0) {
      const u = pop(); if (done[u]) continue; done[u] = 1;
      const eu = extra[u], ux = u % NX, uz = (u / NX) | 0;
      for (let k = 0; k < 8; k++) {
        const v = nb[u * 8 + k]; if (v < 0 || done[v]) continue;
        if (k > 3) { // no cutting corners around barriers
          const vx = v % NX, vz = (v / NX) | 0;
          if (eu || extra[v] || extra[uz * NX + vx] || extra[vz * NX + ux]) continue;
        }
        const d = dist[u] + (k > 3 ? 1.414 : 1) + eu;
        if (d < dist[v]) { dist[v] = d; next[v] = u; push(v, d); }
      }
    }
  }
}
