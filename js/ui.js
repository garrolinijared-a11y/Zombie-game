import { WEAPONS, WEAPON_ORDER, WEAPON_MAX_LEVEL, weaponDamage, weaponUpgradeCost, BUILD, BASE_HP, PLAYER_HP, MAX_CREW, CREW_JOBS, waveInfo } from './config.js';
import { SLOTS, POSTS, STAIRS, TUNNELS } from './layout.js';
import { spec, nextLevel, repairCost, baseRepairCost } from './structures.js';
import { settings, saveSettings, loadGame, bestWave } from './save.js';
import { sfx } from './audio.js';
import { bloodScreen } from './look.js';
const $ = (id) => document.getElementById(id);
const usd = (n) => '$' + Math.floor(n).toLocaleString('en-US');

export class UI {
  constructor(G) {
    this.G = G; this.last = {}; this.panel = $('panel'); this.tab = 'build'; this.sel = 'SG'; this.radar = $('radar').getContext('2d'); this.radarT = 0;
    $('vignette').style.backgroundImage = `url(${bloodScreen()})`; const gc = document.createElement('canvas'); gc.width = gc.height = 128; const gx = gc.getContext('2d'), im = gx.createImageData(128, 128); for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.random() * 255; im.data[i + 3] = 255; } gx.putImageData(im, 0, 0); $('grain').style.backgroundImage = `url(${gc.toDataURL()})`;
    this.pops = Array.from({ length: 6 }, () => { const s = document.createElement('span'); $('pops').append(s); return s; }); this.pi = 0;
    $('pause').onclick = () => G.pause(); $('shopbtn').onclick = () => this.openShop(); $('start').onclick = () => G.startWave();
    this.panel.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) this.act(b.dataset.act, b.dataset.arg, e); });
    this.panel.addEventListener('input', (e) => { if (e.target.id === 'sens') { settings.sens = +e.target.value; saveSettings(); } });
  }
  txt(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } }
  scale(id, v) { v = Math.round(Math.max(0, Math.min(1, v)) * 200) / 200; if (this.last[id] !== v) { this.last[id] = v; document.querySelector(`#${id} i`).style.transform = `scaleX(${v})`; } }
  cls(id, c, on) { const k = id + c; if (this.last[k] !== on) { this.last[k] = on; $(id).classList.toggle(c, on); } }
  frame(dt) {
    const G = this.G, p = G.player, w = WEAPONS[p.cur];
    this.txt('money', usd(G.money)); this.scale('hpbar', p.hp / PLAYER_HP); this.scale('basebar', G.baseHp / BASE_HP);
    if (this.last.wv !== G.wave) { this.last.wv = G.wave; this.tally(G.wave); } this.txt('left', G.state === 'wave' ? `${G.horde.remaining} left` : `${waveInfo(G.wave).total} coming`);
    this.txt('ammo', p.reloading ? '…' : String(p.ammo[p.cur])); this.cls('reload', 'low', p.ammo[p.cur] <= w.mag * 0.25); this.cls('reload', 'busy', p.reloading > 0);
    if (this.last.wname !== p.cur) { this.last.wname = p.cur; $('swap').querySelector('b').textContent = w.name; }
    if (!this.learned && G.state === 'prep') { const I = G.input; if (I.mx || I.mz) this.moved = true; if (I.looks.size) this.looked = true; if (this.moved && this.looked) { this.learned = true; this.state(); } }
    const v = Math.round((p.sinceHit < 0.5 ? 1 - p.sinceHit : p.hp < 40 ? 0.45 : 0) * 20) / 20; if (this.last.vig !== v) { this.last.vig = v; $('vignette').style.opacity = v; }
    this.radarT -= dt; if (this.radarT <= 0) { this.radarT = 0.1; this.drawRadar(); }
  }
  // waves one to ten are scratched up as tally marks, after that a number
  tally(n) {
    const many = n > 10; $('tally').style.display = many ? 'none' : ''; $('wavelab').textContent = many ? `Wave ${n}` : 'Wave'; if (many) return; let d = '';
    for (let i = 0; i < n; i++) { const g = (i / 5) | 0, k = i % 5, x = 5 + g * 46; d += k < 4 ? `M${x + k * 8 + (i % 2)} ${3 + (i * 7) % 4}L${x + k * 8 - 1 + (i % 3)} ${33 + (i * 5) % 5}` : `M${x - 5} 29L${x + 31} 8`; }
    $('tally').innerHTML = `<path d="${d}" stroke="#c9261f" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  }
  drawRadar() {
    const G = this.G, g = this.radar, p = G.player, k = 100 / 40; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 200, 200); g.translate(100, 100); g.rotate(p.yaw); g.scale(k, k); g.translate(-p.x, -p.z);
    g.fillStyle = '#2b2f25cc'; g.fillRect(-26, -22, 52, 44); g.fillStyle = '#8f8a7ccc'; g.fillRect(-15, -15, 30, 18); g.fillStyle = '#6f6a5c'; g.fillRect(15, -5, 8, 6);
    if (p.layer) { g.fillStyle = '#17352ae0'; g.fillRect(-26, -22, 52, 44); g.fillStyle = '#d8c79c'; for (const t of TUNNELS) g.fillRect(t.x0, t.z0, t.x1 - t.x0, t.z1 - t.z0); }
    g.fillStyle = '#4be39a'; for (const t of STAIRS) g.fillRect(t.x0, t.z0, t.x1 - t.x0, t.z1 - t.z0);
    for (const s of SLOTS) if (s.hp > 0) { const f = s.hp / spec(s).hp; g.fillStyle = f > 0.6 ? '#ffffff' : f > 0.3 ? '#ffc84a' : '#ff6a4a'; g.fillRect(s.x0 - 0.4, s.z0 - 0.4, s.x1 - s.x0 + 0.8, s.z1 - s.z0 + 0.8); }
    const dot = (x, z, r) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), m = d > 37 ? 37 / d : 1; g.beginPath(); g.arc(p.x + dx * m, p.z + dz * m, r, 0, 7); g.fill(); };
    g.fillStyle = '#6fe0e8'; for (const c of G.crew) if (c.hp > 0) dot(c.x, c.z, 1.3);
    g.fillStyle = '#ff5a3c'; for (const z of G.zombies) if (z.hp > 0) dot(z.x, z.z, 1.2 * z.scale);
    g.setTransform(1, 0, 0, 1, 100, 100); g.fillStyle = '#ffe08a'; g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 7); g.lineTo(-7, 7); g.fill();
  }
  earn(n, by) { const s = this.pops[this.pi]; this.pi = (this.pi + 1) % this.pops.length; s.textContent = '+$' + n; s.className = by === 'player' ? '' : 'far'; s.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-34px)' }], { duration: 850 }); }
  hitmark(kill, head) { const h = $('hit'); h.style.color = kill ? '#ff6a4a' : head ? '#ffe08a' : '#fff'; h.getAnimations().forEach((a) => a.cancel()); h.animate([{ opacity: 1 }, { opacity: 0 }], { duration: kill ? 320 : 160 }); }
  hurt(a) { const h = $('hurtdir'); h.style.transform = `rotate(${a + Math.PI}rad)`; h.getAnimations().forEach((x) => x.cancel()); h.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900 }); }
  banner(t, s = '') { const b = $('banner'); b.children[0].textContent = t; b.children[1].textContent = s; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  toast(t, kind = '') { const e = $('toast'); e.textContent = t; e.className = 'show ' + kind; clearTimeout(this.tt); this.tt = setTimeout(() => { e.className = kind; }, 2200); }
  state() {
    const G = this.G; $('hud').hidden = G.state === 'menu'; $('prep').hidden = G.state !== 'prep' || G.paused; $('start').textContent = `Start wave ${G.wave}`;
    $('hints').hidden = !(G.state === 'prep' && G.wave === 1 && !this.learned); $('btns').style.visibility = $('cross').style.visibility = G.state === 'over' ? 'hidden' : '';
  }
  show(html, cls = 'dim') { this.panel.className = cls; this.panel.innerHTML = html; this.panel.hidden = false; }
  close() { this.panel.hidden = true; this.panel.innerHTML = ''; }

  title() {
    const s = loadGame(), b = bestWave();
    this.show(`<div class="titlewrap"><h1>Hold the Getty</h1><p>Los Angeles has fallen. The museum on the hill is next.${b ? ` Best: wave ${b}.` : ''}</p><div class="col">
      ${s ? `<button class="btn go" data-act="continue">Continue at wave ${s.wave}</button><button class="btn ghost" data-act="new">New game</button>` : '<button class="btn go" data-act="new">Play</button>'}
      <button class="btn ghost" data-act="settings" data-arg="title">Settings</button></div></div>`, 'title');
  }
  confirmNew() { this.show('<div class="center"><h2>Start over?</h2><p>This replaces your saved base, weapons and crew.</p><div class="col"><button class="btn go" data-act="newyes">Start a new game</button><button class="btn ghost" data-act="title">Keep my save</button></div></div>'); }
  pauseMenu() { this.show(`<div class="center"><h2>Paused</h2>${this.G.state === 'wave' ? '<p>Progress saves between waves. If you quit now, you restart this wave.</p>' : ''}<div class="col"><button class="btn go" data-act="resume">Resume</button><button class="btn ghost" data-act="settings" data-arg="pause">Settings</button><button class="btn ghost" data-act="quit">Quit to title</button></div></div>`); }
  settings(back) {
    this.back = back; const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-act="opt" data-arg="${k}:${v}" aria-pressed="${String(settings[k]) === v}">${l}</button>`).join('')}</div>`;
    this.show(`<div class="center"><h2>Settings</h2><div style="width:min(400px,88vw)">
      <label class="set">Aim speed<input id="sens" type="range" min="0.4" max="2.2" step="0.1" value="${settings.sens}"></label>
      <div class="set">Aim assist${seg('assist', [['true', 'On'], ['false', 'Off']])}</div><div class="set">Sound${seg('sound', [['true', 'On'], ['false', 'Off']])}</div>
      <div class="set">Graphics${seg('quality', [['auto', 'Auto'], ['low', 'Low'], ['high', 'High']])}</div></div><button class="btn" data-act="back">Done</button></div>`, 'solid');
  }
  over(reason, wave, refund) {
    const s = this.G.stats; this.show(`<div class="center"><h2>You are dead</h2><p>${reason} The Getty lasted to wave ${wave}, with ${s.kills} kills.</p><div class="col"><button class="btn go" data-act="retry">Retry wave ${wave}</button><button class="btn ghost" data-act="title">Quit to title</button></div>${refund ? `<p>You keep ${usd(refund)} from that attempt, so spend it before you go again.</p>` : ''}</div>`);
  }
  visitor() {
    const G = this.G, v = G.visitor, j = CREW_JOBS[v.job], full = G.crew.length >= MAX_CREW;
    this.show(`<div class="center"><h2>${v.name} is at your gate</h2><p>${j.job}, carrying a ${j.gun.toLowerCase()}. ${j.dmg} damage, ${j.rate} shots a second, ${Math.round(j.acc * 100)}% accurate, ${j.range} m range.</p>
      ${full ? '<p>Your crew is full. To take them in, someone has to go.</p>' : `<p>They’ll hold a post and fight for you. You have ${G.crew.length} of ${MAX_CREW} posts filled.</p>`}
      <div class="col">${full ? G.crew.map((c) => `<button class="btn" data-act="swapin" data-arg="${c.post}">Replace ${c.name} (${c.gun.toLowerCase()})</button>`).join('') : '<button class="btn go" data-act="accept">Let them in</button>'}<button class="btn ghost" data-act="decline">Turn them away</button></div></div>`);
  }
  openShop() { if (this.G.state !== 'prep') return; this.G.setPaused(true); this.shop(); }
  shop() {
    const G = this.G, tabs = [['build', 'Base'], ['weapons', 'Weapons'], ['crew', 'Crew']], keep = this.panel.scrollTop;
    const all = SLOTS.reduce((a, s) => a + repairCost(s), 0) + baseRepairCost(G.baseHp);
    this.show(`<div class="shophead"><div class="cash">${usd(G.money)}</div>${tabs.map(([k, l]) => `<button class="tab" data-act="tab" data-arg="${k}" aria-selected="${this.tab === k}">${l}</button>`).join('')}<button class="btn go" data-act="closeshop">Done</button></div>${this.tab === 'build' ? this.buildTab(all) : this.tab === 'weapons' ? this.weaponTab() : this.crewTab()}`, 'solid'); this.panel.scrollTop = keep;
  }
  buildTab(all) {
    const G = this.G, tone = (s) => (!s.level ? 'none' : s.hp <= 0 ? '#e2604a' : ['#c08b55', '#d9d2c3', '#8fb3c2'][s.level - 1]);
    const slot = (s) => { const w = s.x1 - s.x0, h = s.z1 - s.z0, g = s.kind === 'turret' ? 0.9 : 0.55, on = s.id === this.sel; const hurt = s.level && s.hp > 0 && s.hp < spec(s).hp * 0.6;
      const x = s.x0 - g, y = s.z0 - g, W = w + g * 2, H = h + g * 2, r = s.kind === 'turret' ? 1.6 : 0.4; return `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="${r}" fill="${tone(s) === 'none' ? '#10231a66' : tone(s)}" stroke="${on ? '#fff' : hurt ? '#ffb13c' : '#f7ecd2aa'}" stroke-width="${on ? 0.7 : 0.25}" ${s.level ? '' : 'stroke-dasharray="1 .7"'}/>${s.kind === 'turret' && !s.level ? `<path d="M${s.x - 0.9} ${s.z}h1.8M${s.x} ${s.z - 0.9}v1.8" stroke="#f7ecd2" stroke-width=".4"/>` : ''}`; };
    const map = `<svg viewBox="-30 -26 60 54" data-act="map" role="img" aria-label="Map of the hilltop. Tap a wall, gate, turret pad or the museum."><path d="M-3 12h6v16h-6z" fill="#5b5546"/><circle cx="-16" cy="9" r="4.6" fill="#3b1212"/><circle cx="-16" cy="9" r="2.6" fill="none" stroke="#6b1c26" stroke-width="1"/><circle cx="0" cy="10" r="2" fill="#3b1212" stroke="#8f8a7c" stroke-width=".5"/>
      <rect x="-15" y="-15" width="30" height="18" fill="#8f8a7c" stroke="${this.sel === 'base' ? '#fff' : '#a9803f'}" stroke-width="${this.sel === 'base' ? 0.9 : 0.4}"/><path d="M15-5h8v6h-8z" fill="#6f6a5c"/><rect x="-7" y="-11" width="14" height="8" fill="#b5b0a2"/>${STAIRS.map((q) => `<rect x="${q.x0}" y="${q.z0}" width="${q.x1 - q.x0}" height="${q.z1 - q.z0}" fill="#17352a" stroke="#6ff0b0" stroke-width=".3"/>`).join('')}
      ${SLOTS.map(slot).join('')}${G.crew.map((c) => `<circle cx="${POSTS[c.post][0]}" cy="${POSTS[c.post][1]}" r=".9" fill="#1f7f8a" stroke="#fff" stroke-width=".25"/>`).join('')}<text x="0" y="27.3" text-anchor="middle" font-size="2.4" font-weight="700" fill="#ddd5c6">Tram road</text></svg>`;
    let d; const btn = (act, l, c, cls = '') => `<button class="btn ${cls}" data-act="${act}" ${G.money < c ? 'disabled' : ''}><span>${l}</span><span>${usd(c)}</span></button>`;
    const meter = (f) => `<div class="meter"><i style="width:${Math.max(0, f * 100)}%"></i></div>`;
    if (this.sel === 'base') { const c = baseRepairCost(G.baseHp); d = `<h3>The museum</h3><p>${Math.ceil(G.baseHp)} of ${BASE_HP} health. If it falls, you lose.</p>${meter(G.baseHp / BASE_HP)}${c ? btn('repairbase', 'Repair', c) : ''}`; }
    else {
      const s = SLOTS.find((q) => q.id === this.sel), n = nextLevel(s), r = repairCost(s), K = BUILD[s.kind];
      const about = { wall: 'Slows zombies down. You and your crew shoot over it.', gate: 'Opens for you and your crew, never for zombies.', turret: 'Fires at anything in range on its own.' }[s.kind];
      const stat = (l) => (s.kind === 'turret' ? `${l.dmg} damage, ${l.rate} shots a second, ${l.range} m` : `${l.hp} health`);
      d = `<h3>${s.label}</h3>` + (!s.level ? `<p>${about}</p><p>${n.label} ${K.name.toLowerCase()}: ${stat(n)}.</p>${btn('build', `Build ${K.name.toLowerCase()}`, n.cost, 'go')}`
        : `<p>${s.hp <= 0 ? 'Destroyed. Repair it to bring it back.' : `${spec(s).label}: ${stat(spec(s))}. ${s.kind === 'turret' || s.hp < spec(s).hp ? `${Math.ceil(s.hp)} of ${spec(s).hp} health left.` : ''}`}</p>${meter(s.hp / spec(s).hp)}${r ? btn('repair', s.hp <= 0 ? 'Rebuild' : 'Repair', r, 'go') : ''}${n && s.hp > 0 ? `<p>${n.label}: ${stat(n)}. Upgrading also repairs it.</p>${btn('build', `Upgrade to ${n.label}`, n.cost)}` : !n ? '<p>Fully upgraded.</p>' : ''}`);
    }
    const lanes = waveInfo(G.wave).lanes.map((l) => l.toLowerCase());
    return `<div class="build">${map}<div class="detail">${d}${all ? btn('repairall', 'Repair everything', all) : ''}<p>Green marks are tunnel stairs. Zombies can’t use them.</p><p>Wave ${G.wave} comes from ${lanes.length === 4 ? 'every side' : 'the ' + lanes.join(', ').replace(/, ([^,]*)$/, ' and $1')}.</p></div></div>`;
  }
  weaponTab() {
    const G = this.G, P = G.player; return `<div class="list">${WEAPON_ORDER.map((id) => { const w = WEAPONS[id], l = P.weapons[id], c = l ? weaponUpgradeCost(id, l) : w.cost;
      const D = Math.round(weaponDamage(id, l || 1)); return `<div class="item"><h3>${w.name}${l ? `, level ${l}` : ''}</h3><p>${w.note}</p><p>${w.pellets > 1 ? `${w.pellets} × ` : ''}${D} damage, ${w.rate} shots a second, ${w.mag} rounds</p>
      ${l >= WEAPON_MAX_LEVEL ? '<p>Fully upgraded.</p>' : `<button class="btn ${l ? '' : 'go'}" data-act="weapon" data-arg="${id}" ${G.money < c ? 'disabled' : ''}>${l ? 'Upgrade damage' : 'Buy'} ${usd(c)}</button>`}</div>`; }).join('')}</div>`;
  }
  crewTab() {
    const G = this.G; if (!G.crew.length) return '<div class="center" style="min-height:50vh"><p>No crew yet. Survivors sometimes turn up at your gate after a wave.</p></div>';
    return `<div class="list">${G.crew.map((c) => `<div class="item"><h3>${c.name}</h3><p>${c.jobName}, ${c.gun.toLowerCase()}. Posted ${c.post < 4 ? 'on the deck' : 'by the front gate'}.</p><p>${c.dmg} damage, ${c.rate} shots a second, ${Math.round(c.acc * 100)}% accurate</p><button class="btn ghost" data-act="dismiss" data-arg="${c.post}">Send away</button></div>`).join('')}</div>`;
  }
  pickSlot(e) {
    const svg = e.target.closest('svg'), m = svg.getScreenCTM(), x = (e.clientX - m.e) / m.a, z = (e.clientY - m.f) / m.d; let best = null, bd = 3.6;
    for (const s of SLOTS) { const d = Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.z0 - z, 0, z - s.z1)); if (d < bd) { bd = d; best = s.id; } }
    if (!best && x > -15 && x < 15 && z > -15 && z < 3) best = 'base'; if (best) { this.sel = best; sfx.tap(); this.shop(); }
  }
  act(a, arg, e) {
    const G = this.G, s = SLOTS.find((q) => q.id === this.sel); if (a === 'map') return this.pickSlot(e); if (!['build', 'weapon', 'repair', 'repairall', 'repairbase'].includes(a)) sfx.tap();
    switch (a) {
      case 'continue': return G.loadSave(); case 'new': return loadGame() ? this.confirmNew() : G.newGame(); case 'newyes': return G.newGame(); case 'title': case 'quit': return G.toTitle();
      case 'resume': return G.resume(); case 'settings': return this.settings(arg); case 'back': return this.back === 'title' ? this.title() : this.pauseMenu();
      case 'opt': { const [k, v] = arg.split(':'); settings[k] = v === 'true' ? true : v === 'false' ? false : v; saveSettings(); G.applyQuality(); return this.settings(this.back); }
      case 'retry': return G.loadSave(); case 'accept': return G.accept(); case 'decline': return G.decline(); case 'swapin': return G.accept(+arg);
      case 'tab': this.tab = arg; this.panel.scrollTop = 0; return this.shop(); case 'closeshop': this.close(); return G.setPaused(false);
      case 'build': G.build(s); return this.shop(); case 'repair': G.repair(s); return this.shop(); case 'repairall': G.repairAll(); return this.shop(); case 'repairbase': G.repairBase(); return this.shop();
      case 'weapon': G.buyWeapon(arg); return this.shop(); case 'dismiss': G.dismiss(+arg); return this.shop();
    }
  }
}
