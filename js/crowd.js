// Draws every humanoid with five instanced meshes, animated on the CPU.
import * as THREE from '../vendor/three/three.module.min.js';
import { Builder } from './geo.js';
import { lambert } from './world.js';

const torso = new Builder().box('#ffffff', 0, 1.18, 0, 0.5, 0.62, 0.28).box('#5a5a5a', 0, 0.86, 0, 0.44, 0.14, 0.26).box('#d8d8d8', 0, 1.42, 0, 0.56, 0.14, 0.26).geometry();
const headZ = new Builder().box('#ffffff', 0, 0.16, 0, 0.27, 0.32, 0.28).box('#2a211c', 0, 0.31, -0.03, 0.29, 0.08, 0.27).box('#2a211c', 0, 0.2, -0.14, 0.29, 0.2, 0.05)
  .box('#ffe23f', -0.065, 0.19, 0.143, 0.055, 0.04, 0.01).box('#ffe23f', 0.065, 0.19, 0.143, 0.055, 0.04, 0.01).box('#4a0f0f', 0, 0.06, 0.143, 0.13, 0.05, 0.01).box('#b8b8b8', 0, 0.0, 0, 0.12, 0.08, 0.12).geometry();
const headH = new Builder().box('#ffffff', 0, 0.16, 0, 0.26, 0.31, 0.27).box('#33251b', 0, 0.32, -0.02, 0.29, 0.09, 0.29).box('#33251b', 0, 0.2, -0.13, 0.28, 0.22, 0.05)
  .box('#1c1c1c', -0.06, 0.19, 0.138, 0.04, 0.035, 0.01).box('#1c1c1c', 0.06, 0.19, 0.138, 0.04, 0.035, 0.01).geometry();
const arm = new Builder().box('#ffffff', 0, -0.3, 0, 0.13, 0.62, 0.14).box('#d9d9d9', 0, -0.62, 0, 0.11, 0.12, 0.13).geometry();
const leg = new Builder().box('#ffffff', 0, -0.36, 0, 0.18, 0.74, 0.2).box('#2b2625', 0, -0.78, 0.04, 0.17, 0.12, 0.3).geometry();
const gun = new Builder().box('#26292b', 0, 0, 0.2, 0.06, 0.1, 0.62).box('#6d4b30', 0, -0.05, -0.12, 0.055, 0.14, 0.2).box('#26292b', 0, -0.12, 0.12, 0.045, 0.16, 0.07).geometry();

const R = new THREE.Matrix4(), L = new THREE.Matrix4(), O = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();

export class Crowd {
  constructor(scene, cap, human = false) {
    this.cap = cap; this.human = human;
    const mk = (g, n, mat = lambert) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.count = 0; for (let i = 0; i < n; i++) m.setColorAt(i, c.set('#fff')); scene.add(m); return m; };
    this.torso = mk(torso, cap); this.head = mk(human ? headH : headZ, cap); this.arm = mk(arm, cap * 2); this.leg = mk(leg, cap * 2);
    this.shadow = new THREE.InstancedMesh(new THREE.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cap);
    this.shadow.frustumCulled = false; this.shadow.count = 0; scene.add(this.shadow);
    this.all = [this.torso, this.head, this.arm, this.leg]; if (human) { this.gun = mk(gun, cap); this.all.push(this.gun); }
  }
  part(mesh, i, x, y, z, rx, rz, col, flash) {
    L.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, 0, rz)), one); O.multiplyMatrices(R, L); mesh.setMatrixAt(i, O);
    c.set(col); if (flash > 0) { c.r += flash; c.g += flash * 0.6; c.b += flash * 0.5; } mesh.setColorAt(i, c);
  }
  // a: x,y,z,yaw,scale,phase,moving(0..1),fall(0..1),sink,attack(0..1),flash,skin,shirt,pants,aim
  draw(list) {
    let n = 0;
    for (const a of list) {
      if (n >= this.cap) break;
      const k = a.scale, sw = Math.sin(a.phase) * a.moving, f = a.flash || 0;
      const bob = Math.abs(Math.cos(a.phase)) * 0.05 * a.moving;
      R.compose(p.set(a.x, a.y - a.sink * k + bob * k, a.z), q.setFromEuler(e.set(-a.fall * 1.5, a.yaw, this.human ? 0 : Math.sin(a.phase * 0.5) * 0.07, 'YXZ')), s.set(k, k, k));
      const lean = this.human ? 0.03 : 0.16 + a.attack * 0.2;
      this.part(this.torso, n, 0, 0, 0, lean, 0, a.shirt, f);
      this.part(this.head, n, 0, 1.5, lean * 1.4, lean * 0.6, this.human ? 0 : Math.sin(a.phase * 0.7) * 0.18, a.skin, f);
      this.part(this.leg, n * 2, -0.13, 0.83, 0, sw * 0.65, 0, a.pants, f);
      this.part(this.leg, n * 2 + 1, 0.13, 0.83, 0, -sw * 0.65, 0, a.pants, f);
      if (this.human) {
        const up = a.aim ? -1.5 : -0.75 + sw * 0.1, pit = a.aim ? a.pitch || 0 : 0.5;
        this.part(this.arm, n * 2, -0.28, 1.4, 0.03, up + pit * 0.5, 0.42, a.skin, f); this.part(this.arm, n * 2 + 1, 0.28, 1.4, 0.03, up + pit * 0.5, -0.12, a.skin, f);
        this.part(this.gun, n, 0.14, a.aim ? 1.42 : 1.12, 0.5, pit, 0, '#ffffff', 0);
      } else {
        const reach = -1.25 + Math.sin(a.phase * 0.8) * 0.14 - a.attack * 0.9;
        this.part(this.arm, n * 2, -0.31, 1.42, lean, reach + sw * 0.15, -0.06, a.skin, f);
        this.part(this.arm, n * 2 + 1, 0.31, 1.42, lean, reach - sw * 0.2 + 0.2, 0.06, a.skin, f);
      }
      const sh = a.fall > 0.95 ? 0.001 : k * 1.1; O.makeScale(sh, 1, sh).setPosition(a.x, a.y + 0.05, a.z); this.shadow.setMatrixAt(n, O);
      n++;
    }
    for (const m of this.all) { m.count = m === this.arm || m === this.leg ? n * 2 : n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.visible = n > 0; }
    this.shadow.count = n; this.shadow.instanceMatrix.needsUpdate = true; this.shadow.visible = n > 0;
  }
}
