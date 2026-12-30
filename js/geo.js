// Merges many coloured primitives into one geometry, so whole scenes cost one draw call.
import * as THREE from '../vendor/three/three.module.min.js';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color(), _v = new THREE.Vector3(), _nm = new THREE.Matrix3();
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }
  add(geom, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const P = geom.attributes.position, Q = geom.attributes.normal, base = this.pos.length / 3;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s); _nm.getNormalMatrix(_m); _c.set(color);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); this.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(Q, i).applyMatrix3(_nm).normalize(); this.nor.push(_v.x, _v.y, _v.z);
      this.col.push(_c.r, _c.g, _c.b);
    }
    if (geom.index) for (let i = 0; i < geom.index.count; i++) this.idx.push(base + geom.index.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    return this;
  }
  box(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  // box given by its floor height
  slab(color, x, y0, z, w, h, d, ry = 0) { return this.box(color, x, y0 + h / 2, z, w, h, d, 0, ry); }
  cyl(color, x, y, z, r0, r1, h, seg = 8, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), color, x, y, z, rx, ry, rz); }
  ball(color, x, y, z, r, seg = 8) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), color, x, y, z); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx); return g;
  }
}
