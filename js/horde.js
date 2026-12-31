import { ZOMBIES, waveInfo, MAX_ACTIVE } from './config.js';
import { DECK, POSTS_ROUND, SOLIDS, LANE_SPAWNS, BOUND_X, BOUND_Z, heightAt, floorFor, stairAt, coverDist, RIM_X, RIM_Z } from './layout.js';
import { cellOf, cellX, cellZ, slotAt } from './nav.js';
import { Crowd } from './crowd.js';
import { sfx } from './audio.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const SKIN = ['#8d9a78', '#9a9c84', '#7d8a78', '#a39a80', '#85908a'];
const SHIRT = ['#6d3a30', '#8f8877', '#33505a', '#7d6536', '#5e3445', '#3a4a60', '#48573f', '#7b7466'];
const PANTS = ['#2b3546', '#453829', '#26292c', '#57503f'];

// Movement shared by everyone: step limits, fixed solids, tree trunks. Only the player has a layer (0 above, 1 in the tunnels).
export function moveActor(a, dx, dz, r, dropOk = false) {
  const player = a.layer !== undefined; let hit = false;
  if (dx) { if (blocked(a, a.x + dx + Math.sign(dx) * r, a.z, 'x', player, dropOk)) hit = true; else a.x += dx; }
  if (dz) { if (blocked(a, a.x, a.z + dz + Math.sign(dz) * r, 'z', player, dropOk)) hit = true; else a.z += dz; }
  if (player && a.layer) return hit;
  for (const s of SOLIDS) if (!(player && s.stair) && a.y >= s.y0 - 0.5 && (s.y0 > 0 || a.y < 2)) pushBox(a, s, r);
  if (a.y < 1) for (const [x, z] of POSTS_ROUND) { const ex = a.x - x, ez = a.z - z, d2 = ex * ex + ez * ez, m = r + 0.25; if (d2 < m * m && d2 > 1e-6) { const k = m / Math.sqrt(d2); a.x = x + ex * k; a.z = z + ez * k; } }
  return hit;
}
function blocked(a, x, z, axis, player, dropOk) {
  let d;
  if (player) {
    const s0 = stairAt(a.x, a.z), s1 = stairAt(x, z); if (s0 !== s1 && (s0 || s1).axis !== axis) return true; // stairwells have side walls
    d = floorFor(a, x, z) - floorFor(a, a.x, a.z);
  } else d = heightAt(x, z) - heightAt(a.x, a.z);
  return d > 0.6 || (d < -0.9 && !dropOk);
}
export function pushBox(a, b, r) {
  const nx = Math.max(b.x0, Math.min(b.x1, a.x)), nz = Math.max(b.z0, Math.min(b.z1, a.z)); let dx = a.x - nx, dz = a.z - nz; const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  if (d2 > 1e-8) { const k = r / Math.sqrt(d2); a.x = nx + dx * k; a.z = nz + dz * k; return true; }
  const l = a.x - b.x0, R = b.x1 - a.x, t = a.z - b.z0, B = b.z1 - a.z, m = Math.min(l, R, t, B);
  if (m === l) a.x = b.x0 - r; else if (m === R) a.x = b.x1 + r; else if (m === t) a.z = b.z0 - r; else a.z = b.z1 + r; return true;
}

export class Horde {
  constructor(G) { this.G = G; this.crowd = new Crowd(G.scene, MAX_ACTIVE + 14); this.queue = []; this.timer = 0; }
  begin(wave) {
    this.info = waveInfo(wave); this.queue = []; const m = this.info.mix;
    for (const k in m) for (let i = 0; i < m[k]; i++) this.queue.push(k);
    for (let i = this.queue.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]]; }
    // big ones arrive in the second half
    this.queue.sort((a, b) => (b === 'titan') - (a === 'titan')); this.timer = 1;
  }
  get remaining() { let n = this.queue.length; for (const z of this.G.zombies) if (z.hp > 0) n++; return n; }
  place(z) { const [x0, x1, z0, z1] = LANE_SPAWNS[pick(this.info.lanes)]; z.x = x0 + Math.random() * (x1 - x0); z.z = z0 + Math.random() * (z1 - z0); z.y = 0; }
  spawn(kind) {
    const k = ZOMBIES[kind], i = this.info, z = {
      kind, hp: k.hp * i.hpMul, max: k.hp * i.hpMul, dmg: k.dmg * i.dmgMul, speed: k.speed * i.speedMul * (0.88 + Math.random() * 0.24), pay: k.pay, scale: k.scale * (0.95 + Math.random() * 0.1),
      x: 0, y: 0, z: 0, yaw: 0, phase: Math.random() * 6, moving: 1, fall: 0, sink: 1.8, attack: 0, flash: 0, t: 0, cool: 0, dead: 0, hunter: Math.random() < 0.45, off: Math.random() - 0.5, style: Math.random(), vt: (Math.random() * 2) | 0, vh: (Math.random() * 3) | 0, run: kind === 'runner', fallDir: Math.random() < 0.6 ? -1 : 1, stuck: 0, sx: 0, sz: 0, slow: 0,
      skin: kind === 'brute' ? '#8a8b70' : kind === 'titan' ? '#8d5f58' : pick(SKIN), shirt: kind === 'runner' ? '#7a241c' : kind === 'brute' ? '#4a4440' : kind === 'titan' ? '#3a2c30' : pick(SHIRT), pants: pick(PANTS),
    };
    this.place(z); this.G.zombies.push(z); return z;
  }
  damage(z, dmg, head, by) {
    if (z.hp <= 0) return; const G = this.G; z.hp -= dmg; z.flash = 0.7; z.slow = 0.18;
    G.fx.burst(z.x, z.y + z.scale * (head ? 1.65 : 1.15), z.z, by === 'player' ? 7 : 2, '#5c0a08');
    if (by === 'player' && Math.random() < 0.3) G.fx.stain(z.x + (Math.random() - 0.5) * 1.6, z.y, z.z + (Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 0.6);
    if (!head && !z.noArm && dmg > 14 && Math.random() < 0.1) { z.noArm = Math.random() < 0.5 ? -1 : 1; G.fx.burst(z.x, z.y + z.scale * 1.3, z.z, 8, '#5c0a08', 4, 0.09); }
    if (z.hp > 0) return;
    z.hp = 0; z.dead = 0.001; G.money += z.pay; G.stats.kills++; G.stats.earned += z.pay; G.waveEarned += z.pay;
    G.ui.earn(z.pay, by); if (by === 'player') { G.stats.mine++; sfx.kill(); } G.fx.stain(z.x, z.y, z.z, 1.6 + z.scale * 0.7); if (head) { z.noHead = true; G.fx.burst(z.x, z.y + z.scale * 1.6, z.z, 18, '#6b0d0a', 5, 0.11); G.fx.burst(z.x, z.y + z.scale * 1.75, z.z, 5, '#a89a78', 5, 0.08); sfx.gore(); } else if (by === 'player') sfx.gore();
  }
  update(dt) {
    const G = this.G, zs = G.zombies, p = G.player;
    if (G.state === 'wave' && this.queue.length) {
      this.timer -= dt; if (this.timer <= 0) { let alive = 0; for (const z of zs) if (z.hp > 0) alive++; if (alive < MAX_ACTIVE) this.spawn(this.queue.pop()); this.timer = this.info.interval * (0.7 + Math.random() * 0.6); }
    }
    for (let i = zs.length - 1; i >= 0; i--) {
      const z = zs[i]; z.t += dt; if (z.flash > 0) z.flash = Math.max(0, z.flash - dt * 6);
      if (z.dead) { z.dead += dt; z.fall = Math.min(1, z.dead * 3); z.moving *= 0.9; if (z.dead > 2) z.sink = (z.dead - 2) * 0.6; if (z.dead > 3) { zs[i] = zs[zs.length - 1]; zs.pop(); } continue; }
      if (z.t < 1) { if (z.sink > 1.75) G.fx.burst(z.x, z.y + 0.2, z.z, 5, '#3d3325', 3, 0.12); z.sink = 1.8 * (1 - z.t); z.phase += dt * 6; continue; } z.sink = 0;
      this.think(z, dt, p, i);
    }
  }
  think(z, dt, p, i) {
    const G = this.G, r = 0.36 * z.scale; z.cool -= dt; z.slow = Math.max(0, z.slow - dt); if (z.attack > 0) z.attack = Math.max(0, z.attack - dt * 2.5);
    let hitFn = null, fx = 0, fz = 0; const reach = 0.95 + r;
    const pd = Math.hypot(p.x - z.x, p.z - z.z), sameLevel = Math.abs(p.y - z.y) < 1.6;
    if (pd < reach + 0.25 && sameLevel && !G.structs.between(z.x, z.z, p.x, p.z)) { hitFn = () => G.player.hurt(z.dmg, z.x, z.z); fx = p.x; fz = p.z; }
    if (!hitFn) for (const c of G.crew) if (c.hp > 0 && Math.abs(c.y - z.y) < 1.6 && Math.hypot(c.x - z.x, c.z - z.z) < reach + 0.4 && !G.structs.between(z.x, z.z, c.x, c.z)) { hitFn = () => G.crewHit(c, z.dmg); fx = c.x; fz = c.z; break; }
    if (!hitFn) for (const t of G.structs.turrets) if (t.hp > 0 && z.y < 1 && Math.hypot(t.x - z.x, t.z - z.z) < reach + 0.75 && !G.structs.between(z.x, z.z, t.x, t.z)) { hitFn = () => G.structs.hit(t, z.dmg); fx = t.x; fz = t.z; break; }
    let tx = z.x, tz = z.z;
    if (!hitFn) {
      const hunt = !p.layer && (z.hunter || pd < 11), field = hunt ? G.playerField : G.baseField, cell = cellOf(z.x, z.z), nx = field.next[cell];
      if (hunt && pd < 3 && sameLevel && !G.structs.between(z.x, z.z, p.x, p.z)) { tx = p.x; tz = p.z; }
      else if (!hunt && field.dist[cell] === 0) {
        tx = Math.max(DECK.x0, Math.min(DECK.x1, z.x)); tz = Math.max(DECK.z0, Math.min(DECK.z1, z.z));
        if (Math.hypot(tx - z.x, tz - z.z) < reach) { hitFn = () => G.baseHit(z.dmg); fx = tx; fz = tz; }
      } else if (nx >= 0) {
        let s = slotAt[nx]; if (!s || s.hp <= 0) s = null;
        const cur = slotAt[cell]; if (!s && cur && cur.hp > 0) s = this.crossing(cur, z, nx) ? cur : null;
        if (s) {
          const ex = Math.max(s.x0, Math.min(s.x1, z.x)), ez = Math.max(s.z0, Math.min(s.z1, z.z));
          if (Math.hypot(ex - z.x, ez - z.z) < reach * 0.8) { hitFn = () => G.structs.hit(s, z.dmg); fx = ex; fz = ez; }
          tx = s.alongX ? cellX(nx) : ex; tz = s.alongX ? ez : cellZ(nx); if (s === cur) { tx = ex; tz = ez; }
        } else { const n2 = field.next[nx], aim = n2 >= 0 && !slotAt[n2]?.hp && !slotAt[nx]?.hp && z.y < 0.1 ? n2 : nx; tx = (cellX(nx) + cellX(aim)) / 2 + z.off; tz = (cellZ(nx) + cellZ(aim)) / 2 + z.off; }
      }
    }
    if (hitFn) {
      this.face(z, fx - z.x, fz - z.z, dt); z.moving += (0 - z.moving) * Math.min(1, dt * 8); z.stuck = 0;
      if (z.wind > 0) { z.wind -= dt; if (z.wind <= 0) { hitFn(); z.cool = 0.8; } } else if (z.cool <= 0) { z.attack = 1; z.wind = 0.3; }
    } else {
      z.wind = 0; const dx = tx - z.x, dz = tz - z.z, d = Math.hypot(dx, dz);
      if (d > 0.05) { const v = z.speed * (z.slow > 0 ? 0.55 : 1), step = Math.min(d, v * dt); moveActor(z, dx / d * step, dz / d * step, r * 0.7); this.face(z, dx, dz, dt); z.phase += v * dt * 3 / z.scale; z.moving += (1 - z.moving) * Math.min(1, dt * 6); }
      // anything wedged for a long time is sent round again, so a wave can always finish
      z.stuck += dt; if (Math.hypot(z.x - z.sx, z.z - z.sz) > 1.5) { z.sx = z.x; z.sz = z.z; z.stuck = 0; } else if (z.stuck > 9) { z.stuck = 0; this.place(z); z.t = 0; z.hunter = false; return; }
    }
    const zs = G.zombies;
    for (let j = 0; j < i; j++) { const o = zs[j]; if (o.hp <= 0 || Math.abs(o.y - z.y) > 1.5) continue; const dx = z.x - o.x, dz = z.z - o.z, m = r + 0.36 * o.scale, d2 = dx * dx + dz * dz; if (d2 < m * m && d2 > 1e-6) { const d = Math.sqrt(d2), k = (m - d) / d * 0.35; moveActor(z, dx * k, dz * k, r * 0.7); moveActor(o, -dx * k, -dz * k, r * 0.7); } }
    if (z.y < 1) for (const s of G.structs.barriers) if (s.hp > 0) pushBox(z, s, r);
    if (z.y < 1) for (const s of G.structs.turrets) if (s.hp > 0) pushBox(z, s, r * 0.8);
    z.x = Math.max(-BOUND_X, Math.min(BOUND_X, z.x)); z.z = Math.max(-BOUND_Z, Math.min(BOUND_Z, z.z)); z.y += (heightAt(z.x, z.z) - z.y) * Math.min(1, dt * 15);
    if (pd < 25 && Math.random() < dt * (z.run ? 0.3 : 0.14)) z.run && Math.random() < 0.6 ? sfx.scream(pd) : sfx.groan(pd);
  }
  // standing in a barrier's cell: does the next step take us through it?
  crossing(s, z, nx) { return s.kind !== 'turret' && (s.alongX ? Math.sign(z.z - s.z) !== Math.sign(cellZ(nx) - s.z) : Math.sign(z.x - s.x) !== Math.sign(cellX(nx) - s.x)); }
  face(z, dx, dz, dt) { let d = Math.atan2(dx, dz) - z.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); z.yaw += d * Math.min(1, dt * 7); }
  draw() { this.crowd.draw(this.G.zombies); }

  // Ray against every zombie: a head sphere and a body capsule. slop widens targets slightly for touch aim.
  raycast(o, d, range, slop) {
    // the ground stops bullets: from the stairwell you can only shoot out through its opening
    const g = d.y ? -o.y / d.y : -1; let ground = range + 1;
    if (g > 0 && g < range) { const gx = o.x + d.x * g, gz = o.z + d.z * g; if (o.y < 0 ? !stairAt(gx, gz) : Math.abs(gx) < RIM_X && Math.abs(gz) < RIM_Z && !stairAt(gx, gz)) ground = g; } else if (o.y < 0) ground = 9;
    let best = null, bt = Math.min(range, ground), head = false;
    for (const z of this.G.zombies) {
      if (z.hp <= 0 || z.t < 0.4) continue; const k = z.scale, cx = z.x - o.x, cz = z.z - o.z; const flat = d.x * d.x + d.z * d.z;
      if (cx * d.x + cz * d.z < 0 && cx * cx + cz * cz > 1) continue;
      // head
      const hy = z.y + 1.66 * k - o.y, th = cx * d.x + hy * d.y + cz * d.z;
      if (th > 0 && th < bt) { const q = cx * cx + hy * hy + cz * cz - th * th, R = 0.23 * k + slop * th * 0.6; if (q < R * R) { bt = th; best = z; head = true; continue; } }
      if (flat < 1e-6) continue; const t = (cx * d.x + cz * d.z) / flat; if (t <= 0 || t >= bt) continue;
      const ex = cx - d.x * t, ez = cz - d.z * t, y = o.y + d.y * t - z.y, R = 0.36 * k + slop * t; if (ex * ex + ez * ez < R * R && y > -0.05 && y < 1.55 * k) { bt = t; best = z; head = false; }
    }
    const c = coverDist(o.x, o.y, o.z, d.x * bt, d.y * bt, d.z * bt); if (c <= 1) return { z: null, t: bt * c, head: false, wall: true };
    return { z: best, t: bt, head, wall: !best && ground < range };
  }
}
