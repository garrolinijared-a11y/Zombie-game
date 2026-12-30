// Draws every humanoid with a handful of instanced meshes: jointed limbs, body variants, burning eyes.
import * as THREE from '../vendor/three/three.module.min.js';
import { Builder } from './geo.js';
import { grime, glowTex } from './look.js';

class Flesh extends Builder {
  // ellipsoid
  ell(c, x, y, z, a, b, d, seg = 8, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.SphereGeometry(1, seg, Math.max(5, seg - 2)).scale(a, b, d), c, x, y, z, rx, ry, rz); }
  // stacked rings: [y, halfWidth, halfDepth, zOffset]
  body(c, rings, seg = 10, tear = 0) {
    const n = rings.length, g = new THREE.CylinderGeometry(1, 1, 1, seg, n - 1, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = (i / (seg + 1)) | 0, q = i % (seg + 1), [y, w, d, z = 0] = rings[k], rag = tear && k === n - 1 ? ((q % seg) * 7 % 5) / 5 * tear : 0; p.setXYZ(i, p.getX(i) * w, y - rag, p.getZ(i) * d + z); }
    g.computeVertexNormals(); return this.add(g, c);
  }
}
const F = () => new Flesh(), DK = '#241a16', BLOOD = '#3d0705', BONE = '#a89a78', GUT = '#4f0d0a';

// ---- zombies. Torsos hinge at the hips (y = 0); limbs hang from their joint.
const zTorso = [
  // torn shirt, ribs showing through one side
  F().body('#ffffff', [[0.62, 0.1, 0.09], [0.57, 0.23, 0.13], [0.42, 0.235, 0.15], [0.22, 0.19, 0.13], [0.05, 0.19, 0.13]], 10, 0.1).body('#50463c', [[0.12, 0.165, 0.115], [-0.02, 0.18, 0.13], [-0.1, 0.15, 0.12]], 8)
    .ell(BLOOD, 0.13, 0.27, 0.075, 0.09, 0.13, 0.07, 7).box(BONE, 0.14, 0.34, 0.135, 0.12, 0.018, 0.02, 0, 0.5, 0.2).box(BONE, 0.14, 0.29, 0.135, 0.12, 0.018, 0.02, 0, 0.5, 0.15).box(BONE, 0.135, 0.24, 0.13, 0.11, 0.018, 0.02, 0, 0.5, 0.1).ell(GUT, 0.07, 0.1, 0.13, 0.06, 0.07, 0.035, 6),
  // open jacket over a ruined chest
  F().body('#ffffff', [[0.63, 0.12, 0.1], [0.57, 0.25, 0.145], [0.4, 0.25, 0.16], [0.18, 0.225, 0.15], [-0.08, 0.23, 0.15]], 10, 0.07).ell('#6f6a56', 0, 0.36, 0.085, 0.1, 0.24, 0.09, 7).ell(BLOOD, -0.02, 0.2, 0.1, 0.09, 0.14, 0.08, 7)
    .box('#2a2522', -0.1, 0.27, 0.155, 0.025, 0.55, 0.02, 0, 0, -0.06).box('#2a2522', 0.1, 0.27, 0.155, 0.025, 0.55, 0.02, 0, 0, 0.06).body('#50463c', [[0.05, 0.17, 0.12], [-0.1, 0.17, 0.12]], 8),
];
for (const t of zTorso) t.ell(BLOOD, 0, 0.64, 0, 0.065, 0.04, 0.065, 6); // stump, hidden until the head goes
const skull = () => F().ell('#ffffff', 0, 0.17, 0, 0.118, 0.145, 0.135, 10).ell('#e6e6e6', 0, 0.09, 0.045, 0.085, 0.07, 0.085, 8).cyl('#d0d0d0', 0, 0.02, -0.005, 0.05, 0.065, 0.14, 7)
  .ell('#120706', -0.048, 0.19, 0.112, 0.034, 0.028, 0.022, 6).ell('#120706', 0.048, 0.19, 0.112, 0.034, 0.028, 0.022, 6).ell('#2a0f0c', 0, 0.145, 0.133, 0.014, 0.02, 0.01, 5)
  .ell('#160303', 0, 0.075, 0.115, 0.05, 0.034, 0.028, 7).box(BONE, 0, 0.097, 0.136, 0.066, 0.014, 0.012).box(BONE, 0, 0.052, 0.132, 0.055, 0.012, 0.012).ell(BLOOD, 0.015, 0.02, 0.105, 0.045, 0.05, 0.03, 6);
const zHead = [
  skull().ell(DK, 0, 0.225, -0.035, 0.122, 0.115, 0.125, 8).box(DK, 0.07, 0.25, 0.09, 0.05, 0.1, 0.02, 0.3, 0, 0.5).box(DK, -0.09, 0.14, -0.07, 0.05, 0.2, 0.1),            // matted hair
  skull().ell(BLOOD, 0.045, 0.265, 0.01, 0.075, 0.06, 0.085, 7).ell(GUT, 0.05, 0.285, 0.005, 0.045, 0.045, 0.055, 6),                                                                       // split skull
  skull().ell('#4a4038', 0, 0.24, -0.05, 0.12, 0.1, 0.11, 8).body('#4a4038', [[0.24, 0.125, 0.1, -0.05], [0.1, 0.13, 0.08, -0.08], [-0.08, 0.12, 0.05, -0.1]], 8, 0.08),                    // long hair
];
const zUpper = F().ell('#dddddd', 0, -0.02, 0, 0.075, 0.08, 0.075, 7).cyl('#ffffff', 0, -0.15, 0, 0.062, 0.05, 0.3, 7).ell(BLOOD, 0.02, -0.29, 0.01, 0.04, 0.035, 0.04, 5);
const zFore = F().cyl('#ffffff', 0, -0.13, 0, 0.045, 0.033, 0.27, 7).ell('#cfcfcf', 0, -0.3, 0.005, 0.042, 0.055, 0.025, 6);
for (let i = 0; i < 4; i++) zFore.box('#9c9184', -0.033 + i * 0.022, -0.385, 0.012, 0.014, 0.1, 0.016, -0.25).box('#1c1512', -0.033 + i * 0.022, -0.44, 0.03, 0.01, 0.035, 0.01, -0.5);
const thigh = F().ell('#ffffff', 0, -0.02, 0, 0.092, 0.09, 0.095, 7).cyl('#ffffff', 0, -0.22, 0, 0.088, 0.062, 0.42, 7);
const shin = F().body('#ffffff', [[0.02, 0.064, 0.07], [-0.12, 0.07, 0.075], [-0.33, 0.055, 0.06]], 7, 0.07).cyl('#8d8d8d', 0, -0.32, 0, 0.035, 0.035, 0.16, 6).ell('#2b2320', 0, -0.4, 0.045, 0.052, 0.045, 0.125, 7);
// ---- the living
const hTorso = F().body('#ffffff', [[0.62, 0.1, 0.09], [0.57, 0.22, 0.125], [0.4, 0.225, 0.14], [0.15, 0.185, 0.125], [-0.08, 0.19, 0.13]]).body('#2e322c', [[0.55, 0.16, 0.14], [0.42, 0.235, 0.165], [0.14, 0.21, 0.155]], 10)
  .box('#1d201c', -0.1, 0.2, 0.16, 0.1, 0.12, 0.05).box('#1d201c', 0.04, 0.2, 0.165, 0.1, 0.12, 0.05).box('#22251f', 0, 0.36, -0.2, 0.3, 0.36, 0.14).cyl('#1d1a17', 0, -0.05, 0, 0.2, 0.2, 0.06, 9);
const hHead = F().ell('#ffffff', 0, 0.17, 0, 0.112, 0.14, 0.13, 10).ell('#f0f0f0', 0, 0.09, 0.04, 0.08, 0.06, 0.08, 8).cyl('#e0e0e0', 0, 0.02, 0, 0.05, 0.06, 0.12, 7).ell('#23201c', 0, 0.22, -0.02, 0.128, 0.115, 0.14, 9).box('#23201c', 0, 0.225, 0.14, 0.17, 0.018, 0.12, 0.15)
  .box('#131313', -0.045, 0.175, 0.119, 0.036, 0.018, 0.014).box('#131313', 0.045, 0.175, 0.119, 0.036, 0.018, 0.014).box('#55382b', 0, 0.075, 0.118, 0.05, 0.012, 0.01).ell('#e4e4e4', 0, 0.135, 0.128, 0.016, 0.03, 0.02, 5);
const hUpper = F().ell('#ffffff', 0, -0.02, 0, 0.075, 0.08, 0.075, 7).cyl('#ffffff', 0, -0.15, 0, 0.062, 0.052, 0.3, 7), hFore = F().cyl('#ffffff', 0, -0.12, 0, 0.05, 0.036, 0.26, 7).ell('#26231f', 0, -0.29, 0.005, 0.042, 0.055, 0.04, 6);
const gun = new Builder().box('#17191a', 0, 0, 0.16, 0.05, 0.08, 0.42).cyl('#101112', 0, 0.015, 0.48, 0.014, 0.016, 0.3, 6, Math.PI / 2).box('#3f2c1e', 0, -0.03, -0.14, 0.045, 0.1, 0.22, 0.15).box('#101112', 0, -0.1, 0.14, 0.035, 0.16, 0.06, -0.2).box('#101112', 0, 0.06, 0.12, 0.03, 0.035, 0.14);

const eyes = new THREE.SphereGeometry(1, 6, 5).scale(0.014, 0.012, 0.008), eyePair = new Builder().add(eyes, '#ffffff', -0.048, 0.19, 0.134).add(eyes, '#ffffff', 0.048, 0.19, 0.134).geometry();
const halo = (() => { const g = new THREE.PlaneGeometry(0.34, 0.2), a = g.clone().translate(-0.05, 0.19, 0.15), b = g.translate(0.05, 0.19, 0.15), m = new THREE.BufferGeometry(); for (const k of ['position', 'uv', 'normal']) m.setAttribute(k, new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array], a.attributes[k].itemSize)); m.setIndex([...a.index.array, ...[...b.index.array].map((i) => i + 4)]); return m; })();

const fleshMat = grime(new THREE.MeshLambertMaterial({ vertexColors: true }), { local: true, size: 0.9, bump: 0.012, amount: 0.75, blood: '1.35', fill: '.10', rim: 'vec3(.16,.19,.23)' });
const personMat = grime(new THREE.MeshLambertMaterial({ vertexColors: true }), { local: true, size: 0.9, bump: 0.006, amount: 0.4, fill: '.14', rim: 'vec3(.18,.2,.22)' });
const M4 = () => new THREE.Matrix4(), R = M4(), H = M4(), HD = M4(), A = M4(), B = M4(), L = M4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
const joint = (out, parent, x, y, z, rx, ry, rz) => out.multiplyMatrices(parent, L.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), one));

export class Crowd {
  constructor(scene, cap, human = false) {
    this.cap = cap; this.human = human; const mat = human ? personMat : fleshMat; this.all = [];
    const mk = (b, n, m = mat) => { const o = new THREE.InstancedMesh(b.geometry ? b.geometry() : b, m, n); o.frustumCulled = false; o.count = 0; for (let i = 0; i < n; i++) o.setColorAt(i, c.set('#fff')); scene.add(o); this.all.push(o); return o; };
    this.torso = (human ? [hTorso] : zTorso).map((g) => mk(g, cap)); this.head = (human ? [hHead] : zHead).map((g) => mk(g, cap));
    this.upper = mk(human ? hUpper : zUpper, cap * 2); this.fore = mk(human ? hFore : zFore, cap * 2); this.thigh = mk(thigh, cap * 2); this.shin = mk(shin, cap * 2);
    if (human) this.gun = mk(gun, cap); else {
      this.eyes = mk(eyePair, cap, new THREE.MeshBasicMaterial({ fog: false, toneMapped: false })); // embers in the fog
      this.halo = mk(halo, cap, new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, opacity: 0.8 }));
    }
    this.shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: 0, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cap);
    this.shadow.frustumCulled = false; scene.add(this.shadow); this.all.push(this.shadow);
  }
  put(mesh, m, col, flash) { const i = mesh.count++; mesh.setMatrixAt(i, m); c.set(col); if (flash > 0) { c.r += flash * 0.5; c.g += flash * 0.12; c.b += flash * 0.08; } mesh.setColorAt(i, c); }
  // a: x,y,z,yaw,scale,phase,moving,fall,sink,attack,flash,skin,shirt,pants; zombies add style,vt,vh,noHead,noArm,fallDir,run; people add aim,pitch
  draw(list) {
    for (const m of this.all) m.count = 0; const hu = this.human; let n = 0;
    for (const a of list) {
      if (n++ >= this.cap) break; const k = a.scale, ph = a.phase, mv = a.moving, f = a.flash || 0, st = a.style || 0, run = a.run ? 1 : 0, dir = a.fallDir || 1, limp = hu ? 0 : st;
      const bob = Math.abs(Math.cos(ph)) * (0.035 + limp * 0.05) * mv - (hu ? 0 : 0.05);
      R.compose(p.set(a.x, a.y - a.sink * k + (bob + a.fall * 0.1) * k, a.z), q.setFromEuler(e.set(a.fall * 1.48 * dir, a.yaw, 0, 'YXZ')), s.set(k, k, k));
      const heavy = a.kind === 'brute' || a.kind === 'titan', lean = hu ? 0.05 : run ? 0.5 + Math.sin(ph * 2) * 0.06 : 0.24 + st * 0.22 + a.attack * 0.25, roll = hu ? 0 : Math.sin(ph) * (0.07 + limp * 0.12) * mv, tw = hu ? 0 : Math.sin(ph) * 0.16 * mv;
      joint(H, R, 0, 0.87, 0, lean * (1 - a.fall * 0.7), tw, roll); if (heavy) H.scale(s.set(1.3, 1.05, 1.35));
      this.put(this.torso[(a.vt || 0) % this.torso.length], H, a.shirt, f);
      if (!a.noHead) {
        const jerk = hu ? 0 : Math.max(0, Math.sin(ph * 0.31 + st * 20) - 0.8) * 2.4 * Math.sin(ph * 5); joint(HD, H, 0, 0.62, 0.02, hu ? (a.aim ? (a.pitch || 0) * 0.5 : 0) : -lean * 0.75 + a.attack * -0.25, jerk * 0.4, hu ? 0 : (st - 0.5) * 0.7 + jerk * 0.5); if (heavy) HD.scale(s.set(0.85, 1, 0.85));
        this.put(this.head[(a.vh || 0) % this.head.length], HD, a.skin, f);
        if (!hu && !a.dead) { const g = 0.75 + Math.sin(ph * 3 + st * 9) * 0.25; c.set(a.kind === 'titan' ? '#ff2a12' : a.kind === 'brute' ? '#ff5a1c' : '#ffab2e'); this.eyes.setMatrixAt(this.eyes.count, HD); this.eyes.setColorAt(this.eyes.count++, c); c.multiplyScalar(g * 0.85); this.halo.setMatrixAt(this.halo.count, HD); this.halo.setColorAt(this.halo.count++, c); }
      }
      for (const d of [-1, 1]) {
        let ux, uz, fr; // shoulders, spread, elbow
        if (hu) { if (a.aim) { ux = -1.05 + (a.pitch || 0); uz = d < 0 ? 0.42 : -0.1; fr = d < 0 ? -0.5 : -0.75; } else { ux = -0.45 + Math.sin(ph) * 0.15 * mv * d; uz = d < 0 ? 0.45 : -0.1; fr = -1.1; } }
        else if (run) { ux = -0.9 + Math.sin(ph + (d > 0 ? 0 : Math.PI)) * 1.05 - a.attack * 0.9; uz = d * 0.3; fr = -0.75; }
        else { const reach = d > 0 ? 1 : st > 0.45 ? 0.95 : 0.25; ux = -lean - reach * 1.25 + Math.sin(ph * 0.7 + d * 1.3) * 0.16 - a.attack * 1.2; uz = d * (0.14 + st * 0.12) - d * a.attack * 0.25; fr = -0.3 - (1 - reach) * 0.4 + Math.sin(ph * 0.9 + d) * 0.12 - a.attack * 0.35; }
        if (a.dead) { ux = ux * 0.5 + d * 0.4; uz = d * 0.9; }
        joint(A, H, d * 0.245, 0.53, 0, ux, 0, uz); this.put(this.upper, A, a.noArm === d ? BLOOD : hu || st < 0.5 ? a.shirt : a.skin, f);
        if (a.noArm !== d) { joint(B, A, 0, -0.29, 0, fr, 0, 0); this.put(this.fore, B, a.skin, f); }
        const amp = run ? 0.95 : hu ? 0.6 : d > 0 ? 0.5 : 0.5 - limp * 0.32, w = Math.sin(ph + (d > 0 ? Math.PI : 0)); let th = -w * amp * mv - (hu ? 0 : 0.12), kn = Math.max(0, Math.cos(ph + (d > 0 ? Math.PI : 0))) * (run ? 1.3 : 0.75) * mv * (d < 0 ? 1 - limp * 0.6 : 1) + (hu ? 0.02 : 0.2);
        joint(A, R, d * 0.105, 0.87, 0, th, 0, d * (0.03 + (heavy ? 0.1 : 0))); if (heavy) A.scale(s.set(1.35, 1, 1.35)); this.put(this.thigh, A, a.pants, f); joint(B, A, 0, -0.42, 0, kn, 0, 0); this.put(this.shin, B, a.pants, f);
      }
      if (hu) { joint(A, H, 0.1, a.aim ? 0.52 : 0.28, a.aim ? 0.3 : 0.26, a.aim ? a.pitch || 0 : 0.6, a.aim ? 0 : -0.5, 0); this.put(this.gun, A, '#ffffff', 0); }
      const sh = a.fall > 0.9 || a.sink > 0.9 ? 0 : k; L.makeScale(sh, 1, sh).setPosition(a.x, a.y + 0.05, a.z); this.shadow.setMatrixAt(this.shadow.count++, L);
    }
    for (const m of this.all) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
  }
}
