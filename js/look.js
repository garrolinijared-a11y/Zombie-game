// Shared surface look: procedural grime and bumps, low-lying mist, blood and glow textures.
import * as THREE from '../vendor/three/three.module.min.js';

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; };

// Tileable noise. r: soft clouds, g: fine grain, b: cracks and streaks
export const noiseTex = (() => {
  const S = 256, d = new Uint8Array(S * S * 4); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const layer = (n) => { const g = Float32Array.from({ length: n * n }, rnd); return (x, y) => { const u = x / S * n, v = y / S * n, i = u | 0, j = v | 0, f = u - i, k = v - j, a = f * f * (3 - 2 * f), b = k * k * (3 - 2 * k), G = (p, q) => g[(q % n) * n + (p % n)]; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; }; };
  const L = [4, 8, 16, 32, 64, 128].map(layer), C = [8, 16, 32].map(layer);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, soft = L[0](x, y) * 0.42 + L[1](x, y) * 0.28 + L[2](x, y) * 0.18 + L[3](x, y) * 0.12, fine = L[3](x, y) * 0.35 + L[4](x, y) * 0.3 + L[5](x, y) * 0.35;
    const cr = Math.abs(C[0](x, y) * 0.55 + C[1](x, y) * 0.3 + C[2](x, y) * 0.15 - 0.5);
    d[i] = Math.max(0, Math.min(255, (soft - 0.5) * 430 + 128)); d[i + 1] = Math.max(0, Math.min(255, (fine - 0.5) * 380 + 128)); d[i + 2] = Math.min(255, cr * 2600); d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
export const time = { value: 0 }, flicker = { value: 1 };

// Mist that hugs the ground, added to three's own fog. Also hands each shader its world position (vFW).
const SC = THREE.ShaderChunk;
SC.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFW;\n#endif';
SC.fog_vertex = `#ifdef USE_FOG
  vFogDepth = -mvPosition.z; vFW = cameraPosition + vec3(dot(viewMatrix[0].xyz, mvPosition.xyz), dot(viewMatrix[1].xyz, mvPosition.xyz), dot(viewMatrix[2].xyz, mvPosition.xyz));
#endif`;
SC.fog_pars_fragment = SC.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFW;');
SC.fog_fragment = `#ifdef USE_FOG
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  float mist = (1.0 - exp(-vFogDepth * 0.022)) * exp(-max(vFW.y, 0.0) * 0.5) * smoothstep(-9.0, 0.0, vFW.y) * 0.5;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - (1.0 - fogFactor) * (1.0 - mist));
#endif`;

// Low graphics: one texture read instead of three, and no bumps
const grimy = []; let lite = false;
export function setLite(v) { if (v === lite) return; lite = v; for (const m of grimy) m.needsUpdate = true; }

// o.local: use object space (things that move). o.size: metres per texture tile. o.blood, o.rim, o.bake
export function grime(mat, o = {}) {
  const size = (1 / (o.size || 5)).toFixed(4), bump = (o.bump ?? 0.02).toFixed(4), amt = (o.amount ?? 0.6).toFixed(3);
  mat.onBeforeCompile = (s) => {
    s.uniforms.nT = { value: noiseTex }; s.uniforms.uFlick = flicker;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vL; ${o.bake ? 'attribute float bake; varying float vBake;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvL = position; ${o.bake ? 'vBake = bake;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D nT; uniform float uFlick; varying vec3 vL; ${o.bake ? 'varying float vBake;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gp = ${o.local ? 'vL' : 'vFW'}; vec3 gn = abs(normalize(cross(dFdx(gp), dFdy(gp)))); vec2 gu = gn.y > .62 ? gp.xz : (gn.x > gn.z ? gp.zy : gp.xy);
        vec3 g1 = texture2D(nT, gu * ${size}).rgb; vec3 g2 = ${lite ? 'g1.grb' : `texture2D(nT, gu * ${size} * 4.3 + .37).rgb`}; float gH = g2.g * .7 + g1.r * .6 - (1. - g1.b) * .35;
        float dirt = mix(1., .32 + g1.r * .75 + g2.g * .32, ${amt}); ${o.local || lite ? '' : `if (gn.y < .5) dirt *= mix(1., .5 + .7 * texture2D(nT, vec2(gu.x * .45, gu.y * .035)).g, ${amt}) * mix(.55, 1., smoothstep(-.1, 1.1, vFW.y + g1.r * .5));`}
        diffuseColor.rgb *= dirt; diffuseColor.rgb *= mix(1., .45, (1. - smoothstep(.0, .35, g1.b)) * ${amt});
        ${o.blood ? `float bl = smoothstep(${o.bloodAt || '.60, .68'}, texture2D(nT, gu * ${o.blood} + .13).r + g2.g * .12); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .005, .003), bl * .93);` : ''}
        ${o.fill ? `totalEmissiveRadiance += diffuseColor.rgb * ${o.fill};` : ''}
        ${o.bake ? 'totalEmissiveRadiance += diffuseColor.rgb * vBake * uFlick;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${lite ? '' : `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec3 r1 = cross(py, normal), r2 = cross(normal, px); float dt = dot(px, r1); vec2 dh = vec2(dFdx(gH), dFdy(gH)) * ${bump} * (1. - smoothstep(10., 26., vViewPosition.z));
          normal = normalize(abs(dt) * normal - sign(dt) * (dh.x * r1 + dh.y * r2)); }`}
        ${o.rim ? `totalEmissiveRadiance += ${o.rim} * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);` : ''}`);
  };
  mat.customProgramCacheKey = () => 'grime' + lite + JSON.stringify(o); grimy.push(mat); return mat;
}

const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export const glowTex = tex(canvas(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.45)'); r.addColorStop(0.5, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
export const puffTex = tex(canvas(64, 64, (g) => { for (let i = 0; i < 26; i++) { const a = i * 2.4, d = Math.sqrt(i / 26) * 17, x = 32 + Math.cos(a) * d, y = 32 + Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, 13); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } }));
export function splat(g, x, y, r, col, rnd = Math.random) { // one messy blood splash
  g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI * 2, d = r * (0.42 + rnd() * 0.24); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill();
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, d = r * (0.4 + rnd() * 0.6), s = r * (0.02 + rnd() * 0.07) * (1.4 - d / r); g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s * (1 + rnd() * 2.5), s, a, 0, 7); g.fill(); }
}
export const bloodTex = tex(canvas(256, 256, (g) => { splat(g, 128, 128, 124, 'rgba(58,3,3,.92)'); splat(g, 120, 134, 70, 'rgba(30,1,1,.9)'); }));
// blood round the edges of the screen when you are hurt
export const bloodScreen = () => canvas(960, 540, (g) => {
  for (let i = 0; i < 46; i++) { const s = i % 4, k = Math.random(), x = s === 0 ? k * 960 : s === 1 ? 960 - Math.random() * 70 : s === 2 ? k * 960 : Math.random() * 70, y = s === 0 ? Math.random() * 50 : s === 2 ? 540 - Math.random() * 50 : k * 540; splat(g, x, y, 30 + Math.random() * 90, `rgba(${90 + Math.random() * 40 | 0},4,4,.8)`); if (s === 0) { g.fillRect(x, y, 3 + Math.random() * 4, 40 + Math.random() * 130); } }
}).toDataURL('image/png');
