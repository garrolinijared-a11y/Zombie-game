import { CREW_JOBS, CREW_NAMES, MAX_CREW } from './config.js';
import { POSTS, heightAt, coverDist } from './layout.js';
import { Field, cellOf, cellX, cellZ } from './nav.js';
import { moveActor } from './horde.js';
import { sfx } from './audio.js';
const pick = (a) => a[(Math.random() * a.length) | 0];
const SK = ['#8d5a3b', '#c48f6c', '#e0b08c', '#6b4229', '#d39f78'], SH = ['#1f5a43', '#c9a24e', '#3d6f96', '#b0483a', '#e8ddc4', '#5c5470'];
export function makeSurvivor(taken) {
  const free = CREW_NAMES.filter((n) => !taken.includes(n)); return { name: pick(free.length ? free : CREW_NAMES), job: (Math.random() * CREW_JOBS.length) | 0, skin: pick(SK), shirt: pick(SH) };
}
export const freePost = (crew) => { for (let i = 0; i < MAX_CREW; i++) if (!crew.some((c) => c.post === i)) return i; return -1; };
export function hire(s, post, hp, atPost) {
  const j = CREW_JOBS[s.job], [px, pz] = POSTS[post], c = { ...s, ...j, jobName: j.job, job: s.job, post, max: j.hp, hp: hp ?? j.hp, x: atPost ? px : 1.5, z: atPost ? pz : 27, y: 0, yaw: atPost ? (pz > 0 ? 0 : Math.PI) : Math.PI, phase: 0, moving: 0, scale: 1, fall: 0, sink: 0, attack: 0, flash: 0, pants: '#39434a', aim: false, pitch: 0, cool: 1, scan: 0, settled: !!atPost, down: 0 };
  c.y = heightAt(c.x, c.z); if (!atPost) { c.path = new Field(); c.path.compute([cellOf(px, pz)], true); } return c;
}
export function updateCrew(G, dt) {
  for (let i = G.crew.length - 1; i >= 0; i--) {
    const c = G.crew[i]; c.flash = Math.max(0, c.flash - dt * 6);
    if (c.hp <= 0) { c.down += dt; c.fall = Math.min(1, c.down * 2.5); if (c.down > 3) G.crew.splice(i, 1); continue; }
    const [px, pz] = POSTS[c.post];
    if (!c.settled) {
      const cell = cellOf(c.x, c.z), n = c.path.next[cell]; let tx = px, tz = pz; if (n >= 0) { tx = cellX(n); tz = cellZ(n); } const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), s = Math.min(d, 4.5 * dt);
      if (n < 0 && d < 0.2) { c.settled = true; c.path = null; } else if (d > 0.001) { moveActor(c, dx / d * s, dz / d * s, 0.25); c.yaw = Math.atan2(dx, dz); c.phase += dt * 11; }
      c.moving = 1; c.walk = (c.walk || 0) + dt; if (c.walk > 40) { c.x = px; c.z = pz; c.settled = true; c.path = null; }
    } else c.moving *= 0.85;
    c.y += (heightAt(c.x, c.z) - c.y) * Math.min(1, dt * 14); c.cool -= dt; c.scan -= dt; const ey = c.y + 1.45;
    if (c.scan <= 0 || !c.target || c.target.hp <= 0) {
      c.scan = 0.3 + Math.random() * 0.1; c.target = null; let b = c.range;
      for (const z of G.zombies) { if (z.hp <= 0 || z.t < 0.6 || z.y < -1.2) continue; const d = Math.hypot(z.x - c.x, z.z - c.z); if (d < b && coverDist(c.x, ey, c.z, z.x - c.x, z.y + z.scale - ey, z.z - c.z) > 1) { b = d; c.target = z; } }
    }
    const z = c.target; c.aim = !!z && c.settled; if (!c.aim) continue;
    const dx = z.x - c.x, dz = z.z - c.z, d = Math.hypot(dx, dz), w = Math.atan2(dx, dz); let a = w - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * Math.min(1, dt * 9); c.pitch = Math.atan2(ey - z.y - z.scale * 1.1, d);
    if (c.cool <= 0 && Math.abs(a) < 0.25) {
      c.cool = (1 / c.rate) * (0.9 + Math.random() * 0.2); const ok = Math.random() < c.acc, m = ok ? 0 : 1.2; G.fx.tracer(c.x + Math.sin(w) * 0.8, ey, c.z + Math.cos(w) * 0.8, z.x + m * (Math.random() - 0.5) * 2, z.y + z.scale * 1.2, z.z + m * (Math.random() - 0.5) * 2);
      sfx.ally(Math.hypot(G.player.x - c.x, G.player.z - c.z)); if (ok) G.horde.damage(z, c.dmg, false, 'crew');
    }
  }
}
