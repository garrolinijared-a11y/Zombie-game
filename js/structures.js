import * as THREE from '../vendor/three/three.module.min.js';
import { Builder } from './geo.js';
import { lambert } from './world.js';
import { BUILD, BASE_HP } from './config.js';
import { SLOTS, segBox, coverDist } from './layout.js';
import { sfx } from './audio.js';

const cache = {};
function wallGeo(len, lvl) {
  return cache[`w${len}${lvl}`] ??= (() => {
    const b = new Builder(), H = 1.35;
    if (lvl === 1) { const n = Math.round(len / 0.5); for (let i = 0; i < n; i++) b.slab(i % 3 ? '#8d6a45' : '#7a5938', -len / 2 + (i + 0.5) * len / n, 0, 0, len / n - 0.04, H - 0.08 + (i * 7 % 5) * 0.035, 0.14); for (const y of [0.35, 1]) b.box('#5f452c', 0, y, 0.12, len, 0.13, 0.1); for (let x = -len / 2 + 1; x < len / 2; x += 2) b.box('#5f452c', x, 0.55, -0.32, 0.12, 1.25, 0.12, -0.5); }
    else if (lvl === 2) { b.slab('#b9b2a4', 0, 0, 0, len, H, 0.42); b.slab('#cfc8b8', 0, H, 0, len, 0.08, 0.54); b.slab('#9a9387', 0, 0, 0, len, 0.25, 0.56); for (let x = -len / 2 + 1; x < len / 2; x += 2) b.box('#a59e91', x, 0.7, 0, 0.06, 1.2, 0.46); }
    else { b.slab('#59666b', 0, 0, 0, len, H, 0.4); for (let x = -len / 2 + 0.5; x < len / 2; x += 1) b.box('#46525a', x, 0.7, 0, 0.14, 1.4, 0.54); b.slab('#d2a53f', 0, 0.95, 0, len, 0.12, 0.44); b.slab('#3a4449', 0, H, 0, len, 0.1, 0.56); for (let x = -len / 2 + 0.4; x < len / 2; x += 0.8) b.box('#7c898e', x, H + 0.12, 0.2, 0.05, 0.05, 0.5, -0.6); }
    return b.geometry();
  })();
}
function gateGeo(lvl) {
  return cache[`g${lvl}`] ??= (() => {
    const b = new Builder(), c = ['#2d3330', '#3d4b45', '#4f5c62'][lvl - 1], g = '#c9a24e';
    for (const y of [0.25, 1.15, 1.95]) b.box(c, 0, y, 0, 5.7, 0.12, 0.12);
    for (let i = 0; i <= 18; i++) { const x = -2.75 + i * 5.5 / 18, h = 1.9 + 0.35 * Math.cos((i - 9) / 9 * 1.4); b.slab(c, x, 0.1, 0, 0.07, h, 0.07); b.ball(g, x, 0.15 + h, 0, 0.07, 5); }
    if (lvl > 1) b.box(lvl === 2 ? '#55655d' : '#6a767b', 0, 0.68, 0, 5.6, 0.82, 0.16);
    if (lvl > 2) { b.box('#d2a53f', 0, 1.15, 0, 5.7, 0.16, 0.2); for (const x of [-2, 0, 2]) b.box('#3a4449', x, 0.7, 0, 0.2, 1.2, 0.26); }
    return b.geometry();
  })();
}
const rubbleGeo = (len) => cache[`r${len}`] ??= (() => { const b = new Builder(); for (let i = 0; i < len * 2; i++) b.box(['#7a6a55', '#8f8474', '#5d5145'][i % 3], (((i * 37) % 100) / 100 - 0.5) * len, 0.1, (((i * 61) % 100) / 100 - 0.5) * 1.1, 0.6, 0.16, 0.24, i, i * 2, i * 0.3); return b.geometry(); })();
const turretBase = (lvl) => cache[`tb${lvl}`] ??= new Builder().cyl('#5d645e', 0, 0.12, 0, 0.6, 0.7, 0.24, 8).cyl('#3b423e', 0, 0.65, 0, 0.16, 0.24, 0.9, 8).box('#c9a24e', 0, 0.27, 0, 0.9, 0.06, 0.9).geometry();
const turretHead = (lvl) => cache[`th${lvl}`] ??= (() => {
  const b = new Builder(), c = ['#50655a', '#44606e', '#7b4038'][lvl - 1]; b.box(c, 0, 0, 0, 0.62, 0.42, 0.7); b.box('#22282a', 0, 0.26, -0.05, 0.3, 0.12, 0.4); b.box('#e8b84a', 0, 0.02, 0.36, 0.22, 0.1, 0.03);
  const xs = lvl === 1 ? [0] : lvl === 2 ? [-0.16, 0.16] : [-0.2, 0, 0.2]; for (const x of xs) b.cyl('#1f2426', x, 0, 0.72, 0.05, 0.06, 0.85, 7, Math.PI / 2); if (lvl > 1) for (const x of [-0.4, 0.4]) b.box('#343b3d', x, -0.02, -0.05, 0.16, 0.34, 0.44); return b.geometry();
})();

export const spec = (s) => BUILD[s.kind].levels[s.level - 1];
export const nextLevel = (s) => BUILD[s.kind].levels[s.level];
export function repairCost(s) {
  if (!s.level) return 0; const m = 1 - s.hp / spec(s).hp; if (m < 0.005) return 0;
  let inv = 0; for (let i = 0; i < s.level; i++) inv += BUILD[s.kind].levels[i].cost; return Math.max(5, Math.ceil(m * inv * 0.5));
}
export const baseRepairCost = (hp) => (hp >= BASE_HP ? 0 : Math.max(5, Math.ceil((BASE_HP - hp) * 0.2)));

export class Structures {
  constructor(G) {
    this.G = G; this.barriers = SLOTS.filter((s) => s.kind !== 'turret'); this.turrets = SLOTS.filter((s) => s.kind === 'turret');
    for (const s of SLOTS) {
      s.level = 0; s.hp = 0; s.shake = 0; s.group = new THREE.Group(); s.group.position.set(s.x, 0, s.z); if (!s.alongX) s.group.rotation.y = Math.PI / 2;
      s.mesh = new THREE.Mesh(undefined, lambert); s.mesh.castShadow = s.mesh.receiveShadow = true; s.group.add(s.mesh);
      if (s.kind === 'turret') { s.headM = new THREE.Mesh(undefined, lambert); s.headM.castShadow = true; s.headM.position.y = 1.3; s.group.add(s.headM); s.cool = 0; s.yaw = Math.atan2(s.x, s.z); }
      s.group.visible = false; G.scene.add(s.group);
    }
  }
  refresh(s) {
    s.group.visible = s.level > 0; if (!s.level) { this.G.changed(); return; }
    const dead = s.hp <= 0; s.mesh.position.y = 0;
    if (s.kind === 'turret') { s.mesh.geometry = dead ? rubbleGeo(1) : turretBase(s.level); s.headM.visible = !dead; s.headM.geometry = turretHead(s.level); }
    else s.mesh.geometry = dead ? rubbleGeo(s.len) : s.kind === 'gate' ? gateGeo(s.level) : wallGeo(s.len, s.level);
    this.G.changed();
  }
  set(s, level, hp) { s.level = level; s.hp = hp; this.refresh(s); }
  hit(s, dmg) {
    if (s.hp <= 0) return; s.hp -= dmg; s.shake = 1; const p = this.G.player; sfx.thud(Math.hypot(p.x - s.x, p.z - s.z));
    if (s.hp <= 0) { s.hp = 0; sfx.crash(); this.G.fx.burst(s.x, 0.7, s.z, 22, '#5a5145', 5, 0.16); this.G.ui.toast(`${s.label} is down!`, 'bad'); this.refresh(s); }
  }
  // is a standing wall or gate between two points on the ground?
  between(x0, z0, x1, z1) {
    for (const s of this.barriers) if (s.hp > 0) { B.x0 = s.x0; B.x1 = s.x1; B.z0 = s.z0; B.z1 = s.z1; if (segBox(B, x0, 0.5, z0, x1 - x0, 0, z1 - z0) >= 0) return true; }
    return false;
  }
  update(dt) {
    const G = this.G, p = G.player;
    for (const s of SLOTS) {
      if (s.shake > 0) { s.shake = Math.max(0, s.shake - dt * 5); s.mesh.position.x = Math.sin(s.shake * 30) * 0.05 * s.shake; }
      if (s.kind === 'gate' && s.hp > 0) { // slides into the ground for friends
        let near = !p.layer && Math.hypot(p.x - s.x, p.z - s.z) < 4 && Math.abs(p.x - s.x) < 3.4;
        if (!near) for (const c of G.crew) if (!c.settled && Math.abs(c.x - s.x) < 3.4 && Math.abs(c.z - s.z) < 3) near = true;
        const t = near ? -1.9 : 0; s.mesh.position.y += (t - s.mesh.position.y) * Math.min(1, dt * 8);
      }
    }
    for (const t of this.turrets) {
      if (t.hp <= 0) continue; const k = spec(t); t.cool -= dt; t.scan = (t.scan || 0) - dt;
      if (t.scan <= 0 || !t.target || t.target.hp <= 0) {
        t.scan = 0.25 + Math.random() * 0.1; t.target = null; let best = k.range;
        for (const z of G.zombies) { if (z.hp <= 0 || z.t < 0.5 || z.y < -1.2) continue; const d = Math.hypot(z.x - t.x, z.z - t.z); if (d < best && coverDist(t.x, 1.4, t.z, z.x - t.x, z.y + z.scale - 1.4, z.z - t.z) > 1) { best = d; t.target = z; } }
      }
      const z = t.target; if (!z) { t.headM.rotation.y += Math.sin(G.time * 0.7 + t.x) * dt * 0.4; continue; }
      const dx = z.x - t.x, dz = z.z - t.z, want = Math.atan2(dx, dz); let da = want - t.headM.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
      t.headM.rotation.y += da * Math.min(1, dt * 12);
      if (t.cool <= 0 && Math.abs(da) < 0.25) { t.cool = 1 / k.rate; G.fx.tracer(t.x + Math.sin(want) * 1.1, 1.35, t.z + Math.cos(want) * 1.1, z.x, z.y + z.scale * 1.1, z.z); sfx.ally(Math.hypot(p.x - t.x, p.z - t.z)); G.horde.damage(z, k.dmg, false, 'turret'); }
    }
  }
}
const B = { x0: 0, x1: 0, z0: 0, z1: 0, y0: 0, y1: 2 };
