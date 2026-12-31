import * as THREE from '../vendor/three/three.module.min.js';
import { START_MONEY, BASE_HP, WEAPONS, WEAPON_ORDER, WEAPON_MAX_LEVEL, weaponUpgradeCost, waveInfo, MAX_CREW, CREW_JOBS } from './config.js';
import { SLOTS } from './layout.js';
import { Field, baseGoals, cellOf } from './nav.js';
import { World } from './world.js';
import { Fx } from './fx.js';
import { Crowd } from './crowd.js';
import { Structures, spec, nextLevel, repairCost, baseRepairCost } from './structures.js';
import { Horde } from './horde.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { makeSurvivor, freePost, hire, updateCrew } from './crew.js';
import { settings, saveGame, loadGame, setBest } from './save.js';
import { setLite } from './look.js';
import { sfx, unlock, suspend, ambience } from './audio.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: Math.min(devicePixelRatio, 2) < 2, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;

const G = {
  scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(65, 1, 0.06, 1600), state: 'menu', paused: false, time: 0,
  money: 0, wave: 1, baseHp: BASE_HP, zombies: [], crew: [], visitor: null, stats: { kills: 0, mine: 0, earned: 0 }, waveEarned: 0,
  baseField: new Field(), playerField: new Field(), dirty: true, fieldT: 0,
  playing: () => (G.state === 'prep' || G.state === 'wave') && !G.paused,
  changed() { G.dirty = true; renderer.shadowMap.needsUpdate = true; },

  setPaused(v) { G.paused = v; G.input.reset(); if (v && document.pointerLockElement) document.exitPointerLock(); G.ui.state(); },
  pause() { if (!G.playing()) return; G.setPaused(true); G.ui.pauseMenu(); },
  resume() { G.ui.close(); G.setPaused(false); },
  toTitle() { G.state = 'menu'; G.paused = false; G.zombies.length = 0; G.input.reset(); G.player.view.visible = false; G.ui.state(); G.ui.title(); },

  save() {
    if (G.state !== 'prep') return; const slots = {}; for (const s of SLOTS) if (s.level) slots[s.id] = [s.level, Math.round(s.hp)];
    const ok = saveGame({ v: 1, wave: G.wave, money: Math.floor(G.money), baseHp: Math.round(G.baseHp), slots, weapons: G.player.weapons, cur: G.player.cur, stats: G.stats, visitor: G.visitor, crew: G.crew.filter((c) => c.hp > 0).map(({ name, job, skin, shirt, post }) => ({ name, job, skin, shirt, post })) });
    if (!ok && !G.warned) { G.warned = true; G.ui.toast('Saves are blocked here, so progress lasts only until you close this page.', 'bad'); }
  },
  apply(s) {
    G.zombies.length = 0; G.fx.clean(); G.wave = s.wave; G.money = s.money; G.baseHp = Math.min(BASE_HP, s.baseHp || BASE_HP); G.stats = { kills: 0, mine: 0, earned: 0, ...s.stats };
    for (const q of SLOTS) { const v = s.slots?.[q.id], l = v ? Math.max(0, Math.min(3, v[0] | 0)) : 0; q.level = l; q.hp = l ? Math.max(0, Math.min(spec(q).hp, +v[1] || 0)) : 0; G.structs.refresh(q); }
    const w = { pistol: 1 }; for (const id of WEAPON_ORDER) if (s.weapons?.[id]) w[id] = Math.max(1, Math.min(WEAPON_MAX_LEVEL, s.weapons[id] | 0));
    G.player.weapons = w; G.player.ammo = {}; G.player.cur = w[s.cur] ? s.cur : 'pistol'; G.player.spawn();
    G.crew = (s.crew || []).filter((c) => CREW_JOBS[c.job] && c.post >= 0 && c.post < MAX_CREW).map((c) => hire(c, c.post, null, true)); G.visitor = s.visitor && CREW_JOBS[s.visitor.job] ? s.visitor : null;
    G.state = 'prep'; G.paused = false; G.player.view.visible = true; G.input.reset(); G.world.setMood(G.wave); G.changed(); G.ui.close(); G.ui.state(); G.save();
    if (G.visitor) G.showVisitor();
  },
  newGame() { G.goFull(); G.apply({ wave: 1, money: START_MONEY, baseHp: BASE_HP, slots: {}, weapons: {} }); G.ui.banner('Hold the Getty', `You have $${START_MONEY}. Green lamps mark the tunnel stairs. The dead can’t follow you down.`); },
  loadSave() { const s = loadGame(); if (!s) return G.newGame(); G.goFull(); G.apply(s); },
  goFull() { if (!matchMedia('(pointer:coarse)').matches || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch { /* iPhone Safari has no page fullscreen */ } },

  startWave() {
    if (G.state !== 'prep' || G.paused) return; G.save(); G.state = 'wave'; G.waveEarned = 0; G.clearT = 0; G.player.hp = 100; G.horde.begin(G.wave); const l = G.horde.info.lanes; G.ui.state(); sfx.horn();
    G.ui.banner(`Wave ${G.wave}`, `${G.world.mood}. ${G.horde.info.total} zombies from ${l.length === 4 ? 'every side' : 'the ' + l.map((x) => x.toLowerCase()).join(' and ').replace(/ and (?=.* and )/g, ', ')}`);
  },
  waveCleared() {
    const b = G.horde.info.bonus; G.money += b; G.stats.earned += b; setBest(G.wave); sfx.clear(); G.ui.banner('Wave cleared', `You earned $${(G.waveEarned + b).toLocaleString('en-US')}, including a $${b} bonus.`);
    G.wave++; G.state = 'prep'; for (const c of G.crew) if (c.hp > 0) c.hp = c.max;
    if (G.wave === 3 || (G.wave > 3 && Math.random() < 0.5)) G.visitor = makeSurvivor(G.crew.map((c) => c.name));
    G.world.setMood(G.wave); renderer.shadowMap.needsUpdate = true; G.ui.state(); G.save(); G.visitT = G.visitor ? 2.8 : 0;
  },
  gameOver(reason) {
    if (G.state !== 'wave') return; G.state = 'over'; G.input.reset(); if (document.pointerLockElement) document.exitPointerLock(); sfx.over(); const s = loadGame(), refund = Math.floor(G.waveEarned / 2);
    if (s) { s.money += refund; saveGame(s); } G.player.view.visible = false; G.ui.state(); G.overT = 1.6; G.overInfo = [reason, G.wave, refund];
  },
  wentUnder(on) { G.lastCell = -1; if (on && G.state === 'wave') G.ui.toast(G.tunnelSeen ? 'In the tunnels: healing fast' : 'They can’t follow you down here, but the museum is on its own.'); if (on && G.state === 'wave') G.tunnelSeen = true; },
  baseHit(d) { if (G.state !== 'wave') return; G.baseHp -= d; sfx.thud(8); if (G.baseHp < 300 && !G.baseWarn) { G.baseWarn = true; G.ui.toast('The museum is close to falling!', 'bad'); } if (G.baseHp >= 300) G.baseWarn = false; if (G.baseHp <= 0) { G.baseHp = 0; G.gameOver('They tore the museum apart.'); } },
  crewHit(c, d) { if (c.hp <= 0) return; c.hp -= d; c.flash = 0.7; if (c.hp <= 0) { c.hp = 0; c.down = 0; G.ui.toast(`${c.name} is dead.`, 'bad'); } },

  showVisitor() { G.setPaused(true); G.ui.visitor(); },
  accept(replace) { if (!G.visitor) return; if (replace !== undefined) G.crew = G.crew.filter((c) => c.post !== replace); const p = freePost(G.crew); if (p < 0) return; G.crew.push(hire(G.visitor, p)); G.ui.toast(`${G.visitor.name} joined your crew`); G.visitor = null; G.resume(); G.save(); },
  decline() { G.visitor = null; G.resume(); G.save(); },
  dismiss(post) { G.crew = G.crew.filter((c) => c.post !== post); G.save(); },

  pay(c) { if (G.state !== 'prep' || c <= 0 || G.money < c) { sfx.deny(); return false; } G.money -= c; sfx.buy(); return true; },
  build(s) { const n = nextLevel(s); if (!n || (s.level && s.hp <= 0) || !G.pay(n.cost)) return; G.structs.set(s, s.level + 1, n.hp); G.save(); },
  repair(s) { if (G.pay(repairCost(s))) { G.structs.set(s, s.level, spec(s).hp); G.save(); } },
  repairBase() { if (G.pay(baseRepairCost(G.baseHp))) { G.baseHp = BASE_HP; G.save(); } },
  repairAll() { const c = SLOTS.reduce((a, s) => a + repairCost(s), 0) + baseRepairCost(G.baseHp); if (!G.pay(c)) return; for (const s of SLOTS) if (s.level) G.structs.set(s, s.level, spec(s).hp); G.baseHp = BASE_HP; G.save(); },
  buyWeapon(id) { const P = G.player, l = P.weapons[id]; if (l >= WEAPON_MAX_LEVEL || !G.pay(l ? weaponUpgradeCost(id, l) : WEAPONS[id].cost)) return; P.weapons[id] = (l || 0) + 1; if (!l) P.equip(id); G.save(); },

  update(dt) {
    G.time += dt; G.fx.update(dt); G.world.update(dt, G); if (G.state !== 'menu') ambience(G.paused ? 0 : 1, G.player.y < -2, G.world.raining, G.state === 'wave' && G.player.hp < 40); if (G.paused) return; G.world.setUnder(G.state !== 'menu' && G.player.y < 0 ? Math.min(1, G.player.y / -4) : 0);
    G.fieldT -= dt;
    if (G.dirty) G.baseField.compute(baseGoals);
    if (G.state !== 'menu' && !G.player.layer && (G.fieldT <= 0 || G.dirty)) { const c = G.playerCell(); if (c !== G.lastCell || G.dirty) { G.playerField.compute([c]); G.lastCell = c; } G.fieldT = 0.35; }
    G.dirty = false;
    if (G.state === 'prep' || G.state === 'wave') G.player.update(dt);
    if (G.state === 'menu') return;
    G.horde.update(dt); G.structs.update(dt); updateCrew(G, dt);
    if (G.state === 'wave' && !G.horde.remaining) { G.clearT += dt; if (G.clearT > 1) G.waveCleared(); }
    if (G.state === 'prep' && G.visitT > 0) { G.visitT -= dt; if (G.visitT <= 0 && G.visitor) G.showVisitor(); }
    if (G.state === 'over') { G.camera.position.y += (0.4 + G.player.y - G.camera.position.y) * dt * 2; G.camera.rotation.z += dt * 0.25 * (G.camera.rotation.z < 0.7); if (G.overT > 0) { G.overT -= dt; if (G.overT <= 0) G.ui.over(...G.overInfo); } }
  },
  playerCell() { const p = G.player, c = cellOf(p.x, p.z); if (G.playerField.open(c)) return c; for (const r of [1, 2]) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = cellOf(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r); if (G.playerField.open(k)) return k; } return c; },
};

let pr = 1, auto = { t: 0, n: 0, prev: 0, fails: 0, done: false };
const cap = () => (settings.quality === 'high' ? 2 : settings.quality === 'low' ? 1 : 1.5);
G.applyQuality = () => { pr = Math.min(devicePixelRatio || 1, cap()); auto = { t: 0, n: 0, prev: 0, fails: 0, done: false }; G.world.sun.castShadow = settings.quality !== 'low'; G.world.spark.visible = settings.quality !== 'low'; setLite(settings.quality === 'low'); renderer.shadowMap.needsUpdate = true; resize(); };
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); const a = w / h;
  G.camera.aspect = a; G.camera.fov = a >= 1 ? 62 : 80; G.camera.updateProjectionMatrix();
}
// Lowers resolution until the frame rate holds. If that doesn't help (low-power mode caps at 30), it puts it back.
function adapt(raw) {
  if (settings.quality !== 'auto' || auto.done || !G.playing()) return; auto.t += raw; auto.n++; if (auto.t < 2) return;
  const fps = auto.n / auto.t; auto.t = auto.n = 0; if (fps > 52) { auto.prev = 0; auto.fails = 0; return; }
  if (auto.prev && fps < auto.prev * 1.06) { if (++auto.fails >= 2) { pr = Math.min(devicePixelRatio || 1, 1.5, pr + 0.4); auto.done = true; resize(); return; } } else auto.fails = 0;
  auto.prev = fps; if (pr > 1.1) { pr = Math.max(1.1, pr - 0.2); resize(); } else if (!auto.lite) { auto.lite = true; setLite(true); } else if (pr > 0.8) { pr = Math.max(0.8, pr - 0.15); resize(); } else { G.world.sun.castShadow = G.world.spark.visible = false; auto.done = true; }
}

G.scene.add(G.camera); G.world = new World(G.scene); G.fx = new Fx(G.scene, G.camera); G.ui = new UI(G); G.input = new Input(G); G.structs = new Structures(G); G.horde = new Horde(G); G.player = new Player(G); G.crewDraw = new Crowd(G.scene, MAX_CREW + 3, true);
const VIS = { x: 1.5, y: 0, z: 27, yaw: Math.PI, phase: 0, moving: 0, scale: 1, fall: 0, sink: 0, attack: 0, flash: 0, pants: '#2c3034', aim: false };
G.draw = () => {
  if (G.state === 'menu') { const a = Math.sin(G.time * 0.03) * 0.7 + 0.45; G.camera.position.set(Math.sin(a) * 40, 9, Math.cos(a) * 37); G.camera.lookAt(0, 5, 0); }
  G.world.sky.position.copy(G.camera.position); G.horde.draw(); G.crewDraw.draw(G.visitor && G.state === 'prep' ? [...G.crew, { ...VIS, skin: G.visitor.skin, shirt: G.visitor.shirt }] : G.crew);
  renderer.render(G.scene, G.camera);
};
let last = 0;
function loop(t) {
  requestAnimationFrame(loop); const raw = Math.min(1, (t - last) / 1000); last = t; if (document.hidden || G.manual) return; const dt = Math.min(0.05, raw);
  G.update(dt); if (G.state !== 'menu') G.ui.frame(dt); G.draw(); adapt(raw);
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
document.addEventListener('visibilitychange', () => { if (document.hidden) { G.pause(); suspend(); } else last = performance.now(); });
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlock, { passive: true, capture: true });
canvas.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = true; });
G.renderer = renderer; window.__game = G; // handy for testing from the console
G.applyQuality(); G.toTitle(); document.getElementById('boot').remove(); window.__ready = true; requestAnimationFrame((t) => { last = t; loop(t); });
