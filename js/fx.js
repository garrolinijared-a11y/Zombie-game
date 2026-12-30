import * as THREE from '../vendor/three/three.module.min.js';
const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), C = new THREE.Color();
const NB = 150, NT = 24;
export class Fx {
  constructor(scene) {
    this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), NB);
    this.b = Array.from({ length: NB }, () => ({ t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0 })); this.bi = 0;
    this.tr = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0.75, depthWrite: false }), NT);
    this.t = Array.from({ length: NT }, () => ({ t: 0, a: new THREE.Vector3(), d: new THREE.Vector3(), len: 0 })); this.ti = 0;
    M.makeScale(0, 0, 0); for (let i = 0; i < NB; i++) { this.bits.setMatrixAt(i, M); this.bits.setColorAt(i, C.set('#fff')); } for (let i = 0; i < NT; i++) this.tr.setMatrixAt(i, M);
    this.bits.frustumCulled = this.tr.frustumCulled = false; scene.add(this.bits, this.tr); this.live = false;
  }
  burst(x, y, z, n, color, speed = 3, size = 0.07) {
    C.set(color);
    for (let i = 0; i < n; i++) {
      const p = this.b[this.bi]; p.t = 0.35 + Math.random() * 0.3; p.x = x; p.y = y; p.z = z; p.s = size * (0.6 + Math.random() * 0.8);
      p.vx = (Math.random() - 0.5) * speed; p.vy = Math.random() * speed * 0.8; p.vz = (Math.random() - 0.5) * speed;
      this.bits.setColorAt(this.bi, C); this.bi = (this.bi + 1) % NB;
    }
    this.bits.instanceColor.needsUpdate = true; this.live = true;
  }
  tracer(ax, ay, az, bx, by, bz) {
    const t = this.t[this.ti]; this.ti = (this.ti + 1) % NT; t.a.set(ax, ay, az); t.d.set(bx - ax, by - ay, bz - az); t.len = t.d.length() || 1; t.d.divideScalar(t.len); t.t = 0; t.on = true; this.live = true;
  }
  update(dt) {
    if (!this.live) return; let any = false;
    for (let i = 0; i < NB; i++) {
      const p = this.b[i]; if (p.t <= 0) continue; any = true; p.t -= dt; p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const s = p.t > 0 ? p.s * Math.min(1, p.t * 5) : 0; this.bits.setMatrixAt(i, M.makeScale(s, s, s).setPosition(p.x, p.y, p.z));
    }
    for (let i = 0; i < NT; i++) {
      const t = this.t[i]; if (!t.on) continue; any = true; t.t += dt; const head = Math.min(t.len, t.t * 180 + 2), tail = Math.max(0, head - 5);
      if (tail >= t.len - 0.05 || t.t > 0.6) { t.on = false; M.makeScale(0, 0, 0); } else M.compose(V.copy(t.a).addScaledVector(t.d, (head + tail) / 2), Q.setFromUnitVectors(Z, t.d), S.set(0.03, 0.03, head - tail));
      this.tr.setMatrixAt(i, M);
    }
    this.bits.instanceMatrix.needsUpdate = this.tr.instanceMatrix.needsUpdate = true; this.live = any;
  }
}
