import * as THREE from '../vendor/three/three.module.min.js';
import { bloodTex, puffTex } from './look.js';
import { heightAt, stairAt } from './layout.js';
const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
const NB = 170, NT = 24, NP = 36, ND = 70;
export class Fx {
  constructor(scene, camera) {
    this.camera = camera; const inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); M.makeScale(0, 0, 0); for (let i = 0; i < n; i++) { o.setMatrixAt(i, M); o.setColorAt(i, C.set('#fff')); } o.frustumCulled = false; scene.add(o); return o; };
    this.bits = inst(new THREE.IcosahedronGeometry(0.6, 0), new THREE.MeshLambertMaterial(), NB); this.b = Array.from({ length: NB }, () => ({ t: 0 })); this.bi = 0;
    this.tr = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffd48a', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }), NT); this.t = Array.from({ length: NT }, () => ({ t: 0, a: new THREE.Vector3(), d: new THREE.Vector3(), len: 0 })); this.ti = 0;
    this.pf = inst(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0.85 }), NP); this.p = Array.from({ length: NP }, () => ({ t: 0 })); this.pi = 0;
    this.dec = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: bloodTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), ND); this.di = 0; this.live = false;
  }
  burst(x, y, z, n, color, speed = 3, size = 0.07) {
    C.set(color); const blood = C.r > C.g * 3;
    for (let i = 0; i < n; i++) {
      const p = this.b[this.bi]; Object.assign(p, { t: 0.45 + Math.random() * 0.35, x, y, z, s: size * (0.6 + Math.random() * 0.8), vx: (Math.random() - 0.5) * speed, vy: Math.random() * speed * 0.8, vz: (Math.random() - 0.5) * speed });
      this.bits.setColorAt(this.bi, C); this.bi = (this.bi + 1) % NB;
    }
    this.bits.instanceColor.needsUpdate = true; this.live = true; this.puff(x, y, z, blood ? '#6b0d0a' : '#8f877a', blood ? 0.55 : 0.7);
  }
  puff(x, y, z, color, size) { const p = this.p[this.pi]; Object.assign(p, { t: 1, x, y, z, s: size, r: Math.random() * 6 }); this.pf.setColorAt(this.pi, C.set(color)); this.pf.instanceColor.needsUpdate = true; this.pi = (this.pi + 1) % NP; this.live = true; }
  // blood that stays on the ground
  stain(x, y, z, size) {
    if (y < -0.5 || stairAt(x, z) || Math.abs(heightAt(x + 0.5, z) - heightAt(x - 0.5, z)) > 0.05 || Math.abs(heightAt(x, z + 0.5) - heightAt(x, z - 0.5)) > 0.05) return;
    this.dec.setMatrixAt(this.di, M.compose(V.set(x, heightAt(x, z) + 0.055 + this.di * 0.0003, z), Q.setFromAxisAngle(Y, Math.random() * 6.28), S.set(size, 1, size))); this.dec.instanceMatrix.needsUpdate = true; this.di = (this.di + 1) % ND;
  }
  clean() { M.makeScale(0, 0, 0); for (let i = 0; i < ND; i++) this.dec.setMatrixAt(i, M); this.dec.instanceMatrix.needsUpdate = true; }
  tracer(ax, ay, az, bx, by, bz) {
    const t = this.t[this.ti]; this.ti = (this.ti + 1) % NT; t.a.set(ax, ay, az); t.d.set(bx - ax, by - ay, bz - az); t.len = t.d.length() || 1; t.d.divideScalar(t.len); t.t = 0; t.on = true; this.live = true;
  }
  update(dt) {
    if (!this.live) return; let any = false;
    for (let i = 0; i < NB; i++) {
      const p = this.b[i]; if (p.t <= 0) continue; any = true; p.t -= dt; p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const s = p.t > 0 ? p.s * Math.min(1, p.t * 5) : 0; this.bits.setMatrixAt(i, M.makeScale(s, s * 1.6, s).setPosition(p.x, p.y, p.z));
    }
    for (let i = 0; i < NP; i++) {
      const p = this.p[i]; if (p.t <= 0) continue; any = true; p.t -= dt * 2.6; const k = p.t > 0 ? p.s * (0.35 + (1 - p.t) * 0.9) * Math.min(1, p.t * 3) : 0; p.y += dt * 0.15;
      this.pf.setMatrixAt(i, M.compose(V.set(p.x, p.y, p.z), Q.copy(this.camera.quaternion).multiply(QR.setFromAxisAngle(Z, p.r)), S.set(k, k, k)));
    }
    for (let i = 0; i < NT; i++) {
      const t = this.t[i]; if (!t.on) continue; any = true; t.t += dt; const head = Math.min(t.len, t.t * 180 + 2), tail = Math.max(Math.min(1.6, t.len * 0.5), head - 5);
      if (tail >= t.len - 0.05 || t.t > 0.6) { t.on = false; M.makeScale(0, 0, 0); } else M.compose(V.copy(t.a).addScaledVector(t.d, (head + tail) / 2), Q.setFromUnitVectors(Z, t.d), S.set(0.014, 0.014, Math.max(0.01, head - tail))); this.tr.setMatrixAt(i, M);
    }
    this.bits.instanceMatrix.needsUpdate = this.tr.instanceMatrix.needsUpdate = this.pf.instanceMatrix.needsUpdate = true; this.live = any;
  }
}
const QR = new THREE.Quaternion();
