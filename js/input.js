import { settings } from './save.js';
const $ = (id) => document.getElementById(id);
export class Input {
  constructor(G) {
    this.G = G; this.mx = 0; this.mz = 0; this.fire = false; this.keys = {}; this.stick = null; this.looks = new Map(); this.dx = 0; this.dy = 0; this.mouseFire = false;
    this.R = 56; const layer = $('touch'), base = $('stick'), knob = $('knob'); this.base = base; this.knob = knob;
    const active = () => G.playing();
    layer.addEventListener('pointerdown', (e) => {
      if (!active()) return; e.preventDefault();
      if (e.pointerType === 'mouse') { if (document.pointerLockElement !== layer) { try { layer.requestPointerLock()?.catch?.(() => {}); } catch { /* unsupported */ } } else this.mouseFire = true; return; }
      if (e.clientX < innerWidth * 0.45 && !this.stick) {
        const m = this.R + 6, x = Math.max(m, e.clientX), y = Math.min(innerHeight - m, Math.max(m, e.clientY));
        this.stick = { id: e.pointerId, x, y }; base.style.transform = `translate(${x}px,${y}px)`; base.classList.add('on'); this.moveStick(e);
      } else this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    const hold = (el, fn, look) => el.addEventListener('pointerdown', (e) => { if (!active()) return; e.preventDefault(); e.stopPropagation(); fn(e); if (look) this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    hold($('fire'), (e) => { this.fireId = e.pointerId; this.fire = true; $('fire').classList.add('on'); }, true); // dragging off FIRE keeps aiming
    hold($('reload'), () => G.player.reload()); hold($('swap'), () => G.player.cycle(1));
    addEventListener('pointermove', (e) => {
      if (this.stick && e.pointerId === this.stick.id) this.moveStick(e);
      const l = this.looks.get(e.pointerId); if (l) { this.dx += e.clientX - l.x; this.dy += e.clientY - l.y; l.x = e.clientX; l.y = e.clientY; }
    });
    const up = (e) => {
      if (this.stick && e.pointerId === this.stick.id) this.endStick(); this.looks.delete(e.pointerId);
      if (e.pointerId === this.fireId) { this.fire = false; this.fireId = null; $('fire').classList.remove('on'); } if (e.pointerType === 'mouse') this.mouseFire = false;
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', () => this.reset());
    addEventListener('mousemove', (e) => { if (document.pointerLockElement === layer) { this.dx += e.movementX * 0.55; this.dy += e.movementY * 0.55; } });
    addEventListener('keydown', (e) => {
      if (!active() || e.repeat) return; const k = e.key.toLowerCase(); this.keys[k] = true;
      if (k === 'r') G.player.reload(); else if (k === 'q') G.player.cycle(1); else if (k === 'b' && G.state === 'prep') G.ui.openShop(); else if (k === 'enter' && G.state === 'prep') G.startWave(); else if (k === 'p') G.pause();
    });
    addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
    // keep the browser from zooming, scrolling or opening callouts mid-fight
    for (const t of ['gesturestart', 'contextmenu']) document.addEventListener(t, (e) => e.preventDefault());
    $('hud').addEventListener('touchstart', (e) => { if (!e.target.closest('.tapbtn')) e.preventDefault(); }, { passive: false });
    layer.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }
  moveStick(e) {
    let x = e.clientX - this.stick.x, y = e.clientY - this.stick.y; const d = Math.hypot(x, y), R = this.R; if (d > R) { x *= R / d; y *= R / d; }
    this.knob.style.transform = `translate(${x}px,${y}px)`; const m = Math.min(1, d / R), k = m < 0.14 ? 0 : (m - 0.14) / 0.86; this.mx = d ? x / Math.min(d, R) * k : 0; this.mz = d ? y / Math.min(d, R) * k : 0;
  }
  endStick() { this.stick = null; this.mx = this.mz = 0; this.base.classList.remove('on'); this.knob.style.transform = ''; }
  reset() { this.endStick(); this.looks.clear(); this.fire = this.mouseFire = false; this.fireId = null; this.keys = {}; this.dx = this.dy = 0; $('fire').classList.remove('on'); }
  get firing() { return this.fire || this.mouseFire || !!this.keys[' ']; }
  move(out) {
    let x = this.mx, z = this.mz; const k = this.keys;
    if (k.w || k.arrowup) z -= 1; if (k.s || k.arrowdown) z += 1; if (k.a || k.arrowleft) x -= 1; if (k.d || k.arrowright) x += 1;
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } out.x = x; out.z = z;
  }
  look(out) { const s = 0.0052 * settings.sens; out.x = this.dx * s; out.y = this.dy * s * 0.85; this.dx = this.dy = 0; }
}
