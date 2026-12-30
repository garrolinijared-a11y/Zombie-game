import * as THREE from '../vendor/three/three.module.min.js';
import { Builder } from './geo.js';
import { lambert } from './world.js';
import { WEAPONS, WEAPON_ORDER, PLAYER_HP, weaponDamage } from './config.js';
import { floorFor, stairAt, stairY, DECK } from './layout.js';
import { moveActor, pushBox } from './horde.js';
import { settings } from './save.js';
import { sfx } from './audio.js';

const D = '#25292b', S = '#5d6669', W = '#7b5335', SK = '#c48f6c', CU = '#234c3a', BR = '#c9a24e';
const hand = (b, x, y, z, s = 1) => b.box(SK, x, y, z, 0.075, 0.08, 0.1).box(CU, x + 0.03 * s, y - 0.06, z + 0.2, 0.1, 0.11, 0.32, 0.3, 0.12 * s);
const MODELS = {
  pistol: [(b) => hand(b.box(S, 0, 0.05, -0.12, 0.05, 0.055, 0.3).box(D, 0, 0.005, -0.1, 0.045, 0.05, 0.24).box(W, 0, -0.07, 0.01, 0.045, 0.14, 0.07, 0.2).box(BR, 0, 0.085, -0.25, 0.01, 0.018, 0.02), 0, -0.08, 0.02), -0.28],
  smg: [(b) => { b.box(D, 0, 0.03, -0.12, 0.06, 0.09, 0.36).cyl(S, 0, 0.035, -0.36, 0.016, 0.016, 0.16, 7, Math.PI / 2).box(S, 0, -0.1, -0.16, 0.035, 0.2, 0.06, -0.1).box(D, 0, -0.06, 0.02, 0.045, 0.13, 0.06, 0.2).box(BR, 0, 0.09, -0.2, 0.03, 0.03, 0.12); hand(b, 0, -0.07, 0.03); hand(b, -0.02, -0.03, -0.27, -1); }, -0.46],
  shotgun: [(b) => { b.cyl(S, 0, 0.05, -0.38, 0.021, 0.021, 0.62, 8, Math.PI / 2).cyl(D, 0, 0.005, -0.34, 0.018, 0.018, 0.5, 8, Math.PI / 2).box(D, 0, 0.03, -0.02, 0.06, 0.09, 0.24).box(W, 0, -0.03, 0.17, 0.05, 0.1, 0.24, 0.2).box(W, 0, 0, -0.34, 0.065, 0.06, 0.2); hand(b, 0, -0.06, 0.08); hand(b, -0.01, -0.03, -0.34, -1); }, -0.7],
  rifle: [(b) => { b.box(D, 0, 0.03, -0.1, 0.06, 0.1, 0.42).box(W, 0, 0.03, -0.4, 0.055, 0.07, 0.24).cyl(S, 0, 0.04, -0.6, 0.014, 0.014, 0.22, 7, Math.PI / 2).box(D, 0, -0.1, -0.15, 0.04, 0.2, 0.08, -0.25).box(W, 0, -0.01, 0.18, 0.05, 0.11, 0.2, 0.1).cyl(D, 0, 0.125, -0.12, 0.024, 0.024, 0.16, 8, Math.PI / 2).box(BR, 0, 0.125, -0.2, 0.03, 0.03, 0.01); hand(b, 0, -0.07, 0.05); hand(b, -0.01, -0.02, -0.38, -1); }, -0.72],
  lmg: [(b) => { b.box(D, 0, 0.03, -0.1, 0.09, 0.13, 0.46).cyl(S, 0, 0.05, -0.52, 0.024, 0.024, 0.44, 8, Math.PI / 2).cyl(D, 0, 0.05, -0.74, 0.033, 0.026, 0.08, 8, Math.PI / 2).box(CU, 0.02, -0.11, -0.14, 0.13, 0.15, 0.17).box(BR, -0.05, 0.03, -0.14, 0.02, 0.05, 0.12).box(D, 0, -0.01, 0.2, 0.06, 0.13, 0.2); hand(b, 0, -0.08, 0.06); hand(b, -0.03, -0.04, -0.4, -1); }, -0.8],
};
const mv = { x: 0, z: 0 }, lk = { x: 0, y: 0 }, O = new THREE.Vector3(), F = new THREE.Vector3(), T = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ');

export class Player {
  constructor(G) {
    this.G = G; this.hp = PLAYER_HP; this.weapons = { pistol: 1 }; this.cur = 'pistol'; this.ammo = {}; this.view = new THREE.Group(); this.view.scale.setScalar(0.72); G.camera.add(this.view); this.models = {};
    for (const id of WEAPON_ORDER) { const b = new Builder(); MODELS[id][0](b); const m = new THREE.Mesh(b.geometry(), lambert); m.frustumCulled = false; m.visible = false; this.view.add(m); this.models[id] = m; }
    this.flash = new THREE.Mesh(new Builder().box('#fff2b8', 0, 0, 0, 0.05, 0.05, 0.16).box('#ffb545', 0, 0, 0.02, 0.15, 0.03, 0.07).box('#ffb545', 0, 0, 0.02, 0.03, 0.15, 0.07).geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })); this.flash.visible = false; this.view.add(this.flash);
    this.spawn();
  }
  spawn() { Object.assign(this, { layer: 0, x: 0, z: 5.5, y: 0, vy: 0, yaw: Math.PI, pitch: 0, hp: PLAYER_HP, sinceHit: 9, bob: 0, kick: 0, climb: 0, cool: 0, reloading: 0, swapT: 0.3, edge: 0, moving: 0 }); for (const id in this.weapons) this.ammo[id] = WEAPONS[id].mag; this.equip(this.cur); }
  equip(id) { if (!this.weapons[id]) id = 'pistol'; this.cur = id; this.ammo[id] ??= WEAPONS[id].mag; this.reloading = 0; this.swapT = 0.3; for (const k in this.models) this.models[k].visible = k === id; }
  cycle(n) { const own = WEAPON_ORDER.filter((w) => this.weapons[w]); if (own.length < 2) { this.G.ui.toast('Buy another weapon between waves'); return; } this.equip(own[(own.indexOf(this.cur) + n + own.length) % own.length]); sfx.tap(); }
  reload() { const w = WEAPONS[this.cur]; if (this.reloading > 0 || this.ammo[this.cur] >= w.mag) return; this.reloading = w.reload; sfx.reload(w.reload); }
  hurt(dmg, fx, fz) {
    if (this.hp <= 0 || this.G.state !== 'wave') return; this.hp -= dmg; this.sinceHit = 0; sfx.hurt(); this.kick += 0.02; const a = Math.atan2(fx - this.x, fz - this.z); this.G.ui.hurt(this.yaw - a); try { navigator.vibrate?.(40); } catch { /* not allowed */ }
    if (this.hp <= 0) { this.hp = 0; this.G.gameOver('You were overrun.'); }
  }
  update(dt) {
    const G = this.G, I = G.input; I.look(lk); I.move(mv);
    let assist = null;
    if (settings.assist) assist = this.nearestToAim(0.075);
    const slow = assist ? 0.55 : 1; this.yaw -= lk.x * slow; this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - lk.y * slow));
    if (assist && (Math.abs(lk.x) + Math.abs(lk.y) > 0.0005 || I.firing)) { const k = Math.min(1, dt * 2.2); this.yaw += assist.dy * k; this.pitch += assist.dp * k; }
    // movement
    const m = Math.hypot(mv.x, mv.z), sp = (m > 0.92 && !I.firing ? 6.3 : 4.7) * m, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.moving += (m - this.moving) * Math.min(1, dt * 10);
    if (m > 0) {
      const wx = (mv.x * c + mv.z * s) / m, wz = (-mv.x * s + mv.z * c) / m, ox = this.x, oz = this.z, onDeck = this.y > 3.5;
      const hit = moveActor(this, wx * sp * dt, wz * sp * dt, 0.42, this.edge > 0.45);
      const atRail = onDeck && hit && (this.x < DECK.x0 + 0.6 || this.x > DECK.x1 - 0.6 || this.z < DECK.z0 + 0.6 || this.z > DECK.z1 - 0.6);
      this.edge = atRail ? this.edge + dt : 0; if (atRail && this.edge > 0.45) { this.x = ox + wx * 1.1; this.z = oz + wz * 1.1; this.edge = 0; this.vy = 1.5; }
      this.bob += dt * sp * 1.9;
    } else this.edge = 0;
    if (this.y < 2 && !this.layer) { for (const b of G.structs.barriers) if (b.hp > 0 && b.kind === 'wall') pushBox(this, b, 0.42); for (const b of G.structs.turrets) if (b.hp > 0) pushBox(this, b, 0.4); }
    this.x = Math.max(-40, Math.min(40, this.x)); this.z = Math.max(-36, Math.min(36, this.z));
    const st = stairAt(this.x, this.z), was = this.layer; if (st) this.layer = stairY(st, this.x, this.z) < -2.5 ? 1 : 0; if (this.layer !== was) G.wentUnder(this.layer);
    const h = floorFor(this, this.x, this.z); if (this.y > h + 0.35) { this.vy -= 18 * dt; this.y = Math.max(h, this.y + this.vy * dt); } else { this.vy = 0; this.y += (h - this.y) * Math.min(1, dt * 14); }
    // health comes back once you break contact
    // and much faster in the tunnels
    this.sinceHit += dt; if (this.sinceHit > (this.layer ? 0.8 : 4) && this.hp > 0) this.hp = Math.min(PLAYER_HP, this.hp + dt * (this.layer ? 28 : 9));
    // weapon
    const w = WEAPONS[this.cur]; this.cool -= dt; this.swapT = Math.max(0, this.swapT - dt);
    if (this.reloading > 0) { this.reloading -= dt; if (this.reloading <= 0) { this.reloading = 0; this.ammo[this.cur] = w.mag; } }
    if (I.firing && this.cool <= 0 && !this.reloading && !this.swapT) { if (this.ammo[this.cur] > 0) this.shoot(w); else this.reload(); }
    if (this.ammo[this.cur] <= 0 && !this.reloading && this.cool <= 0) this.reload();
    this.kick *= Math.exp(-dt * 11); this.flashT -= dt; this.flash.visible = this.flashT > 0;
    this.camera(dt, w);
  }
  camera(dt, w) {
    const cam = this.G.camera, b = Math.sin(this.bob) * 0.035 * this.moving; cam.position.set(this.x, this.y + 1.68 + b, this.z); cam.quaternion.setFromEuler(E.set(this.pitch + this.kick * 0.6, this.yaw, 0)); 
    let dip = this.swapT * 0.9, rot = -this.swapT * 1.5; if (this.reloading > 0) { const k = Math.sin(Math.min(1, (1 - this.reloading / w.reload)) * Math.PI); dip += k * 0.14; rot -= k * 0.7; }
    this.view.position.set(this.viewX + Math.cos(this.bob * 0.5) * 0.008 * this.moving, -0.16 - dip + b * 0.25, -0.34 + this.kick * 1.6); this.view.rotation.set(rot + this.kick * 2.5, 0.05, 0);
  }
  nearestToAim(cone) { // angular offset to the zombie closest to the crosshair
    if (this.y < -1.5) return null;
    let best = null, ba = cone; const fy = this.yaw, y = this.y + 1.68;
    for (const z of this.G.zombies) {
      if (z.hp <= 0 || z.t < 0.6 || z.y < -1.2) continue; const dx = z.x - this.x, dz = z.z - this.z, d = Math.hypot(dx, dz); if (d > 45 || d < 0.6) continue;
      let dy = Math.atan2(-dx, -dz) - fy; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const lo = Math.atan2(z.y + 0.9 * z.scale - y, d), hi = Math.atan2(z.y + 1.7 * z.scale - y, d), dp = Math.max(lo, Math.min(hi, this.pitch)) - this.pitch, a = Math.hypot(dy, dp);
      if (a < ba) { ba = a; best = { dy, dp }; }
    } return best;
  }
  shoot(w) {
    const G = this.G, id = this.cur, cam = G.camera; this.ammo[id]--; this.cool = 1 / w.rate; this.kick += w.kick * 1.4; this.pitch = Math.min(1.35, this.pitch + w.kick * 0.12); this.flashT = 0.045; this.flash.rotation.z = Math.random() * 3; this.flash.position.set(0, 0.045, MODELS[id][1]); sfx.gun(id);
    O.copy(cam.position); const slop = settings.assist ? 0.012 : 0; let hit = false, head = false, kill = false; const dmg = weaponDamage(id, this.weapons[id]), sp = w.spread * (1 + this.moving * 0.35);
    T.set(this.viewX, -0.13, MODELS[id][1] * 0.72 - 0.35).applyQuaternion(cam.quaternion).add(O); const tx = T.x, ty = T.y, tz = T.z;
    for (let i = 0; i < w.pellets; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sp; F.set(Math.cos(a) * r, Math.sin(a) * r, -1).normalize().applyQuaternion(cam.quaternion);
      const h = G.horde.raycast(O, F, w.range, slop); const t = h.t;
      const ex = O.x + F.x * t, ey = O.y + F.y * t, ez = O.z + F.z * t; if (i < 5) G.fx.tracer(tx, ty, tz, ex, ey, ez);
      if (h.z) { hit = true; head ||= h.head; const fall = id === 'shotgun' ? Math.max(0.35, 1 - t / 34) : 1; G.horde.damage(h.z, dmg * fall * (h.head ? 2 : 1), h.head, 'player'); if (h.z.hp <= 0) kill = true; } else if (h.wall && i < 3) G.fx.burst(ex, ey, ez, 3, '#cbbf9f', 2, 0.05);
    }
    if (hit) { sfx.hit(head); G.ui.hitmark(kill, head); }
  }
  get viewX() { return this.G.camera.aspect > 1 ? 0.17 : 0.1; }
}
