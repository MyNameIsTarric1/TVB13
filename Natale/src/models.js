// Modelli 3D costruiti da codice: ogni modello viene fuso in poche mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAT = {
  m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.35 }),
  g: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.85, envMapIntensity: 1.1 }),
  e: new THREE.MeshBasicMaterial({ vertexColors: true }),
};
const col = new THREE.Color(), mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler();
const sph = (r = 1, a = 18, b = 14) => new THREE.SphereGeometry(r, a, b);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cyl = (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
const cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n);
const cap = (r, h) => new THREE.CapsuleGeometry(r, h, 6, 14);
const tor = (r, t, n = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, n, arc);
const tube = (pts, r, n = 24, k = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, k);

export class Kit {
  constructor() { this.l = { m: [], g: [], e: [] }; }
  // k: classe materiale (m opaco, g metallo, e luminoso), i: intensita'
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], k = 'm', i = 1 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    if (typeof s === 'number') s = [s, s, s];
    g.applyMatrix4(mtx.compose(new THREE.Vector3(...p), qt.setFromEuler(eu.set(...r)), new THREE.Vector3(...s)));
    if (k === 'e' && i > 1) i = 1 + (i - 1) * 0.3; // luci accese ma non abbaglianti
    col.set(color).multiplyScalar(i);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) { c[j * 3] = col.r; c[j * 3 + 1] = col.g; c[j * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.l[k].push(g); return this;
  }
  merge(o, m) { for (const c of ['m', 'g', 'e']) for (const g of o.l[c]) this.l[c].push(g.clone().applyMatrix4(m)); return this; }
  scale(s) { const m = new THREE.Matrix4().makeScale(s, s, s); for (const c of ['m', 'g', 'e']) this.l[c].forEach((g) => g.applyMatrix4(m)); return this; }
  geo() { return mergeGeometries([...this.l.m, ...this.l.g, ...this.l.e]); }
  build() {
    const o = new THREE.Group();
    for (const k of ['m', 'g', 'e']) if (this.l[k].length) {
      const mesh = new THREE.Mesh(mergeGeometries(this.l[k]), MAT[k]);
      mesh.castShadow = k !== 'e'; mesh.receiveShadow = k === 'm'; o.add(mesh);
    }
    return o;
  }
}

const RED = '#c8202f', CREAM = '#fff4e2', GOLD = '#f2b84b', SKIN = '#f3b795', DARK = '#2a1c1c';

export function textTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---- vegetazione e case per il mondo ripetuto ----
export function worldGeos() {
  const pine = new Kit().add(cyl(0.12, 0.17, 0.7, 6), '#4a3128', { p: [0, 0.3, 0] });
  [[0.95, 1.3, 1.1], [0.75, 1.15, 1.8], [0.5, 1, 2.45]].forEach(([r, h, y], i) => {
    pine.add(cone(r, h, 7), ['#1d4b46', '#22584f', '#2b665a'][i], { p: [0, y, 0], r: [0, i, 0] });
    pine.add(cone(r * 0.68, h * 0.62, 7), '#eef5ff', { p: [0, y + h * 0.215, 0], r: [0, i, 0] });
  });
  const cypress = new Kit().add(cyl(0.08, 0.1, 0.4, 6), '#4a3128', { p: [0, 0.2, 0] })
    .add(sph(1, 7, 8), '#24443a', { p: [0, 2, 0], s: [0.42, 1.85, 0.42] });
  const umbrella = new Kit().add(cyl(0.1, 0.17, 3.2, 6), '#5b3d30', { p: [0, 1.6, 0] })
    .add(sph(1, 9, 6), '#2c5a3f', { p: [0, 3.5, 0], s: [1.5, 0.55, 1.5] })
    .add(sph(1, 8, 6), '#356a48', { p: [0.35, 3.85, 0.2], s: [0.95, 0.4, 0.95] });
  const house = new Kit().add(box(2.4, 1.7, 2), '#a63a30', { p: [0, 0.85, 0] });
  const roof = new THREE.CylinderGeometry(0.01, 1.75, 1.3, 4, 1); 
  house.add(roof, '#eef4ff', { p: [0, 2.3, 0], r: [0, Math.PI / 4, 0], s: [1.15, 1, 1] })
    .add(box(0.3, 0.9, 0.3), '#6d4038', { p: [0.6, 2.5, 0.2] });
  for (const z of [1.01, -1.01]) for (const x of [-0.65, 0.65]) house.add(box(0.5, 0.6, 0.06), '#ffb347', { p: [x, 0.95, z], i: 2.4 });
  for (const x of [1.21, -1.21]) house.add(box(0.06, 0.6, 0.5), '#ffb347', { p: [x, 0.95, 0], i: 2.4 });
  const block = new Kit().add(box(1, 1, 1), '#ffffff', { p: [0, 0.5, 0] });
  return { pine: pine.geo(), cypress: cypress.geo(), umbrella: umbrella.geo(), house: house.geo(), block: block.geo() };
}

// ---- personaggi (guardano verso -Z) ----
export function makeSanta() {
  const k = new Kit();
  k.add(sph(), RED, { p: [0, 0.85, 0], s: [0.72, 0.82, 0.62] })
    .add(cyl(0.7, 0.75, 0.2, 20), CREAM, { p: [0, 0.28, 0] })
    .add(tor(0.67, 0.075), DARK, { p: [0, 0.78, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.88, 1] })
    .add(box(0.26, 0.2, 0.06), GOLD, { p: [0, 0.78, -0.63], k: 'g' })
    .add(sph(0.42), SKIN, { p: [0, 1.75, -0.03] })
    .add(sph(0.09), '#ef8f7c', { p: [0, 1.74, -0.46] })
    .add(cyl(0.44, 0.46, 0.17, 20), CREAM, { p: [0, 2.0, 0], r: [0.08, 0, 0] })
    .add(sph(0.4), RED, { p: [0, 2.08, 0], s: [1, 0.8, 1] })
    .add(cone(0.33, 0.75), RED, { p: [0.12, 2.42, 0.1], r: [0.25, 0, -0.35] })
    .add(cone(0.17, 0.5), RED, { p: [0.4, 2.55, 0.22], r: [0.3, 0, -1.75] })
    .add(sph(0.14), CREAM, { p: [0.66, 2.46, 0.26] });
  for (const x of [-1, 1]) {
    k.add(sph(0.045), DARK, { p: [x * 0.15, 1.83, -0.41] })
      .add(sph(0.08), CREAM, { p: [x * 0.16, 1.93, -0.38], s: [1.4, 0.5, 0.6] })
      .add(sph(0.12), CREAM, { p: [x * 0.12, 1.64, -0.42], s: [1.5, 0.6, 0.8], r: [0, 0, x * -0.3] })
      .add(sph(0.11), CREAM, { p: [x * 0.39, 1.7, 0.02], s: [0.7, 1.7, 1.2] });
  }
  for (const [x, y, z, s] of [[0, 1.42, -0.36, 0.27], [-0.2, 1.52, -0.32, 0.21], [0.2, 1.52, -0.32, 0.21], [0, 1.22, -0.42, 0.21], [-0.13, 1.32, -0.42, 0.18], [0.13, 1.32, -0.42, 0.18]]) k.add(sph(s), CREAM, { p: [x, y, z] });
  const o = k.build();
  o.arms = [-1, 1].map((x) => {
    const a = new Kit().add(cap(0.18, 0.5), RED, { p: [0, -0.33, 0] }).add(cyl(0.21, 0.21, 0.13), CREAM, { p: [0, -0.64, 0] })
      .add(sph(0.18), '#245a45', { p: [0, -0.8, 0] }).build();
    a.position.set(x * 0.62, 1.28, -0.05); a.rotation.set(1.05, 0, x * 0.12); o.add(a); return a;
  });
  return o;
}

export function makeSleigh() {
  const k = new Kit();
  const sh = new THREE.Shape();
  sh.moveTo(-1.9, 0.5); sh.quadraticCurveTo(-2.35, 1.4, -1.95, 1.95); sh.quadraticCurveTo(-1.6, 1.5, -0.9, 1.35);
  sh.quadraticCurveTo(0.4, 1.15, 0.9, 1.6); sh.quadraticCurveTo(1.3, 2.35, 1.95, 2.3); sh.quadraticCurveTo(1.75, 1.3, 1.5, 0.5); sh.closePath();
  const side = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 14 });
  for (const x of [-1, 0.9]) k.add(side, '#a81226', { p: [x, 0, 0], r: [0, -Math.PI / 2, 0] });
  k.add(box(1.95, 0.12, 3.3), '#7c0d1c', { p: [0, 0.52, -0.1] })
    .add(box(1.95, 1.5, 0.12), '#a81226', { p: [0, 1.45, 1.6], r: [0.2, 0, 0] })
    .add(box(1.95, 1.1, 0.12), '#a81226', { p: [0, 1.1, -1.85], r: [-0.15, 0, 0] })
    .add(box(1.8, 0.4, 0.8), '#5b2a22', { p: [0, 0.85, 0.2] });
  for (const x of [-1, 1]) {
    k.add(tube([[x, 0.02, 2.2], [x, 0, 0], [x, 0.02, -2], [x, 0.4, -2.7], [x, 0.95, -2.6], [x, 1.05, -2.25]], 0.065, 40), GOLD, { k: 'g' });
    k.add(tube([[x * 1.02, 1.98, -1.95], [x * 1.02, 1.45, -1.2], [x * 1.02, 1.28, 0], [x * 1.02, 1.62, 0.9], [x * 1.02, 2.33, 1.95]], 0.055, 40), GOLD, { k: 'g' });
    for (const z of [-1.3, 1]) k.add(cyl(0.05, 0.05, 0.55), GOLD, { p: [x, 0.27, z], k: 'g' });
    k.add(tor(0.28, 0.04, 28, 5), GOLD, { p: [x * 1.06, 0.98, -0.4], r: [0, Math.PI / 2, 0], k: 'g' });
  }
  k.add(sph(), '#7a4a2c', { p: [0, 1.35, 0.98], s: [0.86, 0.72, 0.5] });
  k.add(new THREE.OctahedronGeometry(0.34), GOLD, { p: [0, 1.5, 1.72], s: [1, 1, 0.3], r: [0.2, 0, 0], k: 'g' }).add(tor(0.5, 0.045, 32), GOLD, { p: [0, 1.5, 1.7], r: [0.2, 0, 0], k: 'g' });
  for (const x of [-1, 1]) k.add(sph(0.09), GOLD, { p: [x * 0.78, 2.02, 1.82], k: 'g' });
  gift(k, 0.55, '#1f7a5c', '#ffe3a0', [0.05, 2.1, 1.15], 0.4); gift(k, 0.42, '#f3e8d4', '#c8202f', [-0.55, 2.05, 1.1], 0.9); gift(k, 0.4, '#29508f', '#f2f2f2', [0.6, 2.02, 1.1], 0.2);
  k.add(cyl(0.1, 0.12, 0.26, 8), '#ffc766', { p: [0, 1.95, -1.95], k: 'e', i: 4 }).add(cone(0.17, 0.14, 8), GOLD, { p: [0, 2.14, -1.95], k: 'g' }).add(cyl(0.15, 0.15, 0.05, 8), GOLD, { p: [0, 1.8, -1.95], k: 'g' });
  return k.build();
}

function gift(k, s, c1, c2, [x, y, z], ry = 0) {
  const at = (dx, dy, dz) => [x + dx * Math.cos(ry) + dz * Math.sin(ry), y + dy, z - dx * Math.sin(ry) + dz * Math.cos(ry)];
  k.add(box(s, s, s), c1, { p: at(0, 0, 0), r: [0, ry, 0] })
    .add(box(s * 1.03, s * 1.03, s * 0.18), c2, { p: at(0, 0, 0), r: [0, ry, 0] })
    .add(box(s * 0.18, s * 1.03, s * 1.03), c2, { p: at(0, 0, 0), r: [0, ry, 0] });
  for (const d of [-1, 1]) k.add(tor(s * 0.17, s * 0.05, 14), c2, { p: at(d * s * 0.17, s * 0.62, 0), r: [0, ry, d * 0.5], s: [1.2, 0.8, 1.6] });
}

// g = true costruisce la gazzella
export function makeDeer({ g = false, nose = false, antlers = true } = {}) {
  const k = new Kit(), C1 = g ? '#d59550' : '#8a5a3c', C2 = g ? '#fff3df' : '#d9b48f', D = g ? '#4a2a1c' : '#4b2e22';
  const w = g ? 0.33 : 0.42;
  k.add(sph(), C1, { p: [0, 1.5, 0], s: [w, g ? 0.4 : 0.46, 0.88] })
    .add(sph(), C2, { p: [0, 1.4, 0], s: [w * 0.9, 0.36, 0.78] })
    .add(sph(0.13), C2, { p: [0, 1.68, 0.9], r: [0.6, 0, 0], s: [0.8, 1.4, 0.8] });
  if (g) for (const x of [-1, 1]) k.add(sph(), D, { p: [x * 0.075, 1.47, 0], s: [w * 0.83, 0.085, 0.72] });
  const neckTop = g ? 2.45 : 2.2;
  k.add(cap(g ? 0.15 : 0.22, g ? 0.75 : 0.5), C1, { p: [0, (1.65 + neckTop) / 2 - 0.02, -0.86], r: [-0.42, 0, 0] });
  if (!g) k.add(sph(0.27), C2, { p: [0, 1.75, -0.86], s: [0.95, 1.25, 0.8] })
    .add(tor(0.26, 0.07), RED, { p: [0, 1.92, -0.86], r: [Math.PI / 2 - 0.42, 0, 0] }).add(sph(0.09), GOLD, { p: [0, 1.76, -1.15], k: 'g' });
  else k.add(tor(0.2, 0.09), RED, { p: [0, 1.98, -0.86], r: [Math.PI / 2 - 0.42, 0, 0] }).add(box(0.16, 0.5, 0.07), RED, { p: [0.16, 1.72, -1.02], r: [0.1, 0, 0.2] });
  const o = k.build();
  const h = new Kit();
  h.add(sph(g ? 0.23 : 0.27), C1, { s: [0.88, 0.95, 1.1] }).add(sph(g ? 0.15 : 0.19), g ? C2 : C2, { p: [0, -0.08, -0.27], s: [0.88, 0.8, 1.25] })
    .add(sph(nose ? 0.115 : 0.07), nose ? '#ff2a22' : DARK, { p: [0, -0.03, -0.5], k: nose ? 'e' : 'm', i: nose ? 3.2 : 1 });
  for (const x of [-1, 1]) {
    h.add(sph(g ? 0.055 : 0.05), '#140c0c', { p: [x * 0.18, 0.06, -0.17] }).add(sph(0.017), '#fff', { p: [x * 0.215, 0.085, -0.2] })
      .add(sph(0.12), C1, { p: [x * (g ? 0.32 : 0.31), 0.13, 0.04], s: [1.6, 0.6, 0.45], r: [0, 0, x * 0.45] });
    if (g) {
      h.add(sph(0.05), D, { p: [x * 0.12, -0.05, -0.27], s: [0.5, 0.6, 2.4] });
      h.add(tube([[x * 0.09, 0.15, 0], [x * 0.13, 0.45, 0.1], [x * 0.26, 0.75, 0.2], [x * 0.24, 1.02, 0.16], [x * 0.15, 1.2, 0.05]], 0.042, 24), D);
      for (let i = 0; i < 6; i++) h.add(tor(0.045, 0.014, 10), '#7a4a2c', { p: [x * (0.1 + i * 0.026), 0.26 + i * 0.085, 0.04 + i * 0.026], r: [Math.PI / 2, 0, 0] });
    } else if (antlers) {
      const A = '#e9cfa2';
      h.add(tube([[x * 0.1, 0.2, 0.03], [x * 0.3, 0.5, 0.14], [x * 0.52, 0.8, 0.08], [x * 0.5, 1.12, -0.06]], 0.045), A)
        .add(tube([[x * 0.28, 0.46, 0.12], [x * 0.3, 0.68, -0.1], [x * 0.26, 0.84, -0.18]], 0.034, 10), A)
        .add(tube([[x * 0.5, 0.76, 0.08], [x * 0.72, 0.95, 0.06], [x * 0.78, 1.1, 0]], 0.034, 10), A);
    }
  }
  o.head = h.build(); o.head.position.set(0, neckTop + 0.12, -1.1); o.add(o.head);
  o.legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => {
    const l = new Kit().add(cyl(g ? 0.085 : 0.12, g ? 0.045 : 0.065, 1.2, 9), C1, { p: [0, -0.6, 0] }).add(cyl(g ? 0.06 : 0.08, 0.09, 0.14, 9), DARK, { p: [0, -1.22, 0] }).build();
    l.position.set(x * w * 0.58, 1.3, z * 0.55); o.add(l); return l;
  });
  o.phase = Math.random() * 6; o.base = 0;
  o.run = (t, a) => {
    o.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 9 + o.phase + (i > 1 ? 1.9 : 0) + (i % 2) * 0.35) * 0.85 * a + (i > 1 ? 0.35 : -0.35) * a; });
    o.head.rotation.x = Math.sin(t * 9 + o.phase + 1) * 0.12 * a + Math.sin(t * 1.3 + o.phase) * 0.05 * (1 - a);
    o.head.rotation.y = Math.sin(t * 0.7 + o.phase * 2) * 0.25 * (1 - a);
    o.position.y = o.base + Math.abs(Math.sin(t * 4.5 + o.phase)) * 0.22 * a;
  };
  return o;
}

export function sunglasses() {
  const k = new Kit();
  for (const x of [-1, 1]) k.add(sph(0.12, 14, 10), '#0b0b10', { p: [x * 0.13, 0.06, -0.24], s: [1, 0.8, 0.35], r: [0, x * -0.35, 0], k: 'g' });
  return k.add(box(0.12, 0.025, 0.03), '#0b0b10', { p: [0, 0.09, -0.28] }).build();
}

export function makeMic() {
  return new Kit().add(cyl(0.03, 0.03, 2.1, 8), '#aab', { p: [0, 1.05, 0], k: 'g' }).add(cyl(0.32, 0.36, 0.07, 18), '#334', { p: [0, 0.03, 0], k: 'g' })
    .add(cyl(0.05, 0.035, 0.36, 10), '#223', { p: [0, 2.2, 0.08], r: [0.5, 0, 0], k: 'g' }).add(sph(0.095), '#ccd', { p: [0, 2.37, 0.18], k: 'g' }).build();
}

export function makeConvoy() {
  const c = new THREE.Group();
  c.sleigh = makeSleigh(); c.santa = makeSanta(); c.santa.position.set(0, 0.85, 0.05); c.santa.scale.setScalar(0.92);
  c.add(c.sleigh, c.santa); c.deer = [];
  [[-0.95, -4.7], [0.95, -4.7], [-0.95, -7.7], [0.95, -7.7], [0, -10.6]].forEach(([x, z], i) => {
    const d = makeDeer({ nose: i === 4 }); d.position.set(x, 0, z); d.home = [x, z]; c.deer.push(d); c.add(d);
  });
  const r = new Kit();
  for (const x of [-1, 1]) r.add(tube([[x * 0.35, 1.75, -0.8], [x * 0.5, 1.5, -2.6], [x * 0.52, 1.7, -5], [x * 0.45, 1.75, -7.7], [x * 0.35, 1.75, -10.4]], 0.028, 40, 5), GOLD, { k: 'g' });
  for (const z of [-4.7, -7.7]) r.add(cyl(0.035, 0.035, 2.2, 6), GOLD, { p: [0, 1.72, z + 0.1], r: [0, 0, Math.PI / 2], k: 'g' });
  c.reins = r.build(); c.add(c.reins);
  const l = new THREE.PointLight('#ffb45e', 6, 14, 1.6); l.position.set(0, 2.9, -2); c.add(l);
  return c;
}

export function giftBox(size, c1, c2) {
  const o = new THREE.Group();
  const b = new Kit().add(box(size, size * 0.8, size), c1, { p: [0, size * 0.4, 0] })
    .add(box(size * 1.02, size * 0.8, size * 0.18), c2, { p: [0, size * 0.401, 0] }).add(box(size * 0.18, size * 0.8, size * 1.02), c2, { p: [0, size * 0.401, 0] }).build();
  const L = new Kit().add(box(size * 1.1, size * 0.2, size * 1.1), c1, { p: [0, size * 0.1, 0] })
    .add(box(size * 1.12, size * 0.205, size * 0.19), c2, { p: [0, size * 0.1, 0] }).add(box(size * 0.19, size * 0.205, size * 1.12), c2, { p: [0, size * 0.1, 0] });
  for (const d of [-1, 1]) L.add(tor(size * 0.16, size * 0.045, 18), c2, { p: [d * size * 0.17, size * 0.32, 0], r: [0, 0, d * 0.5], s: [1.3, 0.85, 1.8] });
  L.add(sph(size * 0.07), c2, { p: [0, size * 0.25, 0] });
  o.lid = L.build(); o.lid.position.y = size * 0.8; o.add(b, o.lid); return o;
}

export function makeBell(color) {
  const pts = [[0, 1.5], [0.16, 1.48], [0.4, 1.32], [0.52, 1.0], [0.6, 0.55], [0.78, 0.18], [0.95, 0], [0.86, -0.02], [0.7, 0.1]].map((p) => new THREE.Vector2(...p));
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.75, emissive: color, emissiveIntensity: 0.12, side: THREE.DoubleSide, envMapIntensity: 0.8 });
  const o = new THREE.Group(), sw = new THREE.Group();
  const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), mat); b.position.y = -1.6; b.castShadow = true;
  const c = new Kit().add(sph(0.2), GOLD, { p: [0, -1.62, 0], k: 'g' }).add(tor(0.14, 0.04), GOLD, { p: [0, 0, 0], k: 'g' }).build();
  sw.add(b, c); o.add(sw); o.sw = sw; o.mat = mat; return o;
}

export function noteGeo() {
  return new Kit().add(sph(0.36, 12, 8), '#ffc34d', { p: [-0.55, -0.6, 0], s: [1.2, 0.85, 0.6], r: [0, 0, 0.35], i: 1.5 })
    .add(sph(0.36, 12, 8), '#ffc34d', { p: [0.55, -0.45, 0], s: [1.2, 0.85, 0.6], r: [0, 0, 0.35], i: 1.5 })
    .add(box(0.11, 1.4, 0.14), '#ffc34d', { p: [-0.2, 0.1, 0], i: 1.5 }).add(box(0.11, 1.4, 0.14), '#ffc34d', { p: [0.9, 0.25, 0], i: 1.5 })
    .add(box(1.2, 0.3, 0.16), '#ffc34d', { p: [0.35, 0.86, 0], r: [0, 0, 0.13], i: 1.5 }).geo();
}
export function cloud() {
  const k = new Kit();
  for (const [x, y, z, s] of [[0, 0, 0, 1.7], [-1.7, -0.3, 0.2, 1.2], [1.7, -0.25, 0, 1.3], [0.7, 0.8, -0.2, 1.2], [-0.8, 0.6, 0.3, 1.1], [2.9, -0.5, 0.1, 0.75], [-2.8, -0.5, 0, 0.75]]) k.add(new THREE.IcosahedronGeometry(s, 1), '#4d587e', { p: [x, y, z] });
  k.add(box(0.26, 1.3, 0.12), '#ffe07a', { p: [0.1, -1.9, 0.6], r: [0, 0, -0.5], k: 'e', i: 2.4 }).add(box(0.26, 1.3, 0.12), '#ffe07a', { p: [-0.1, -2.7, 0.6], r: [0, 0, -0.5], k: 'e', i: 2.4 });
  return k.build();
}
export function wreath() {
  const k = new Kit().add(tor(4.2, 0.45, 40), '#1f6a4b');
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; k.add(cone(0.4, 1.1, 5), i % 2 ? '#2b8059' : '#195a40', { p: [Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0.2], r: [0.5, 0, a + 0.5] }); }
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; k.add(sph(0.2, 10, 8), ['#ff4a3d', '#ffc14d', '#7fd8ff'][i % 3], { p: [Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0.6], k: 'e', i: 2.1 }); }
  for (const d of [-1, 1]) k.add(tor(0.6, 0.17, 18), RED, { p: [d * 0.65, -4.3, 0.6], r: [0, 0, d * 0.5], s: [1.3, 0.8, 1] });
  return k.build();
}

// ---- luoghi ----
function snowHouse(k, x, z, w, h, d, c, ry = 0) {
  const s = Math.sin(ry), co = Math.cos(ry), at = (a, y, b) => [x + a * co + b * s, y, z - a * s + b * co];
  k.add(box(w, h, d), c, { p: at(0, h / 2, 0), r: [0, ry, 0] });
  const tri = new THREE.Shape(); tri.moveTo(-w * 0.64, 0); tri.lineTo(0, w * 0.62); tri.lineTo(w * 0.64, 0); tri.closePath();
  k.add(new THREE.ExtrudeGeometry(tri, { depth: d * 0.98, bevelEnabled: false }), c, { p: at(0, h - 0.05, -d * 0.49), r: [0, ry, 0], s: [0.8, 0.8, 1] });
  for (const e of [-1, 1]) k.add(cap(0.2, w * 0.68), '#f5f9ff', { p: at(e * w * 0.31, h + w * 0.31, 0), r: [0, ry, e * 0.77], s: [1, 1, d * 2.8] });
  for (const e of [-1, 1]) k.add(box(w * 0.2, h * 0.32, 0.08), '#ffb84f', { p: at(e * w * 0.29, h * 0.58, d / 2 + 0.03), r: [0, ry, 0], k: 'e', i: 2 }).add(box(0.06, h * 0.32, 0.1), '#5b2a22', { p: at(e * w * 0.29, h * 0.58, d / 2 + 0.05), r: [0, ry, 0] });
  k.add(box(w * 0.22, h * 0.6, 0.1), '#5b2a22', { p: at(0, h * 0.3, d / 2 + 0.03), r: [0, ry, 0] })
    .add(tor(w * 0.07, w * 0.022, 16), '#2b8059', { p: at(0, h * 0.42, d / 2 + 0.12), r: [0, ry, 0] })
    .add(cyl(w * 0.07, w * 0.07, w * 0.16, 14), '#ffc14d', { p: at(0, h + w * 0.2, d / 2), r: [Math.PI / 2, 0, 0], k: 'e', i: 1.8, s: [1, 0.25, 1] })
    .add(box(w * 0.14, w * 0.45, w * 0.14), '#7b4b40', { p: at(w * 0.3, h + w * 0.42, -d * 0.2), r: [0, ry, 0] });
}
export function bigTree(k, x, z, s) {
  k.add(cyl(0.3 * s, 0.4 * s, 1 * s, 10), '#4a3128', { p: [x, 0.5 * s, z] });
  for (let i = 0; i < 5; i++) {
    const r = (2.1 - i * 0.38) * s, y = (1.5 + i * 0.95) * s;
    k.add(cone(r, 1.7 * s, 12), i % 2 ? '#1f6a4b' : '#195a40', { p: [x, y, z], r: [0, i * 0.4, 0] });
    for (let j = 0; j < 11 - i; j++) { const a = j / (11 - i) * 6.283 + i; k.add(sph(0.11 * s, 8, 6), ['#ff4a3d', '#ffc14d', '#7fd8ff', '#ff8ad0'][(i + j) % 4], { p: [x + Math.cos(a) * r * 0.9, y - 0.72 * s, z + Math.sin(a) * r * 0.9], k: 'e', i: 2.2 }); }
  }
  k.add(new THREE.OctahedronGeometry(0.42 * s), '#ffd86b', { p: [x, 6.55 * s, z], s: [1, 1.4, 0.5], k: 'e', i: 3 });
}
function sign(text, w, h, tex) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: textTexture(1024, Math.round(1024 * h / w), tex), roughness: 0.8, emissive: '#fff', emissiveIntensity: 0.0 }));
  return m;
}
export function makeVillage() {
  const k = new Kit();
  snowHouse(k, -18, -23, 6.5, 3.8, 5, '#a63a30', 0.5); snowHouse(k, 17, -22, 7.5, 4.2, 5.5, '#2f6b5e', -0.5);
  snowHouse(k, -10, -36, 6, 3.4, 5, '#c98a3a', 0.2); snowHouse(k, 11, -38, 5.5, 3.2, 5, '#a63a30', -0.2);
  bigTree(k, 0, -34, 2);
  for (const [x, z] of [[-7.5, -7], [7.5, -7], [-6, -21], [6, -21]]) for (let i = 0; i < 9; i++) k.add(cyl(0.17, 0.17, 0.36, 12), i % 2 ? RED : CREAM, { p: [x, 0.18 + i * 0.36, z] });
  for (const [x, z] of [[-7.5, -7], [7.5, -7], [-6, -21], [6, -21]]) k.add(sph(0.36), '#ffcf7a', { p: [x, 3.6, z], k: 'e', i: 2.2 });
  // pupazzo di neve
  k.add(sph(0.95), '#fff', { p: [9.4, 0.8, -4] }).add(sph(0.66), '#fff', { p: [9.4, 2.05, -4] }).add(sph(0.47), '#fff', { p: [9.4, 2.98, -4] }).add(cone(0.09, 0.6), '#f08a2c', { p: [9.25, 2.98, -3.35], r: [Math.PI / 2, 0, -0.2] })
    .add(cyl(0.34, 0.34, 0.5), DARK, { p: [9.4, 3.6, -4] }).add(cyl(0.55, 0.55, 0.06), DARK, { p: [9.4, 3.37, -4] }).add(tor(0.48, 0.13), RED, { p: [9.4, 2.52, -4], r: [Math.PI / 2, 0, 0] });
  for (const x of [-0.16, 0.16]) k.add(sph(0.055), DARK, { p: [9.4 + x, 3.1, -3.56] });
  k.add(cyl(0.12, 0.14, 3, 10), '#6d4632', { p: [-9.6, 1.5, -3.5] });
  const o = k.build();
  const s = sign('', 3.6, 1.2, (c, w, h) => { c.fillStyle = '#7a4c33'; c.fillRect(0, 0, w, h); c.fillStyle = '#8b5a3d'; for (let i = 0; i < 5; i++) c.fillRect(0, i * 70, w, 60); c.fillStyle = '#fff4e2'; c.font = '170px "Berkshire Swash"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Polo Nord', w / 2, h / 2); });
  s.position.set(-9.6, 2.7, -3.33); s.rotation.y = 0.35; o.add(s); return o;
}

function arch(w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.closePath(); return new THREE.ShapeGeometry(s, 8); }
export function makeColosseum() {
  const k = new Kit(), N = 40, A = arch(1.75, 3.7), ST = '#cfa57a';
  for (let t = 0; t < 4; t++) for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2; if (t >= 2 && a > 0.5 && a < 2.7) continue;
    const rx = 23, rz = 19, x = Math.cos(a) * rx, z = Math.sin(a) * rz, ry = -a + Math.PI / 2;
    k.add(box(3.9, 5, 1), ST, { p: [x, t * 5 + 2.5, z], r: [0, ry, 0] }).add(box(4.1, 0.4, 1.6), '#e2bf92', { p: [x, t * 5 + 4.9, z], r: [0, ry, 0] });
    const ox = Math.cos(a) * (rx + 0.56), oz = Math.sin(a) * (rz + 0.56);
    if (t < 3) k.add(A, '#ff9a3c', { p: [ox, t * 5 + 0.4, oz], r: [0, ry, 0], k: 'e', i: 1.5 }); else k.add(box(0.9, 1.1, 0.1), '#ff9a3c', { p: [ox, t * 5 + 2.4, oz], r: [0, ry, 0], k: 'e', i: 1.3 });
    const b = a + Math.PI / N; k.add(cyl(0.28, 0.28, 4.8, 8), '#e2bf92', { p: [Math.cos(b) * (rx + 0.5), t * 5 + 2.4, Math.sin(b) * (rz + 0.5)] });
    if (t < 2) k.add(box(3.2, 4.4, 1), '#a97e5c', { p: [Math.cos(a) * 17, t * 4 + 2, Math.sin(a) * 13.5], r: [0, ry, 0] });
  }
  return k.build();
}
export function makeDome() {
  const k = new Kit(), S = '#dcc7a6';
  k.add(box(40, 13, 16), S, { p: [0, 6.5, 0] }).add(box(42, 1.2, 18), '#efdcbc', { p: [0, 13, 0] });
  for (let i = -4; i <= 4; i++) { k.add(cyl(0.7, 0.75, 12, 12), '#efdcbc', { p: [i * 4.3, 6, 8.5] }); if (i < 4) k.add(arch(2, 5), '#ffae55', { p: [i * 4.3 + 2.15, 1, 8.05], k: 'e', i: 1.5 }).add(arch(1.4, 2.6), '#ffae55', { p: [i * 4.3 + 2.15, 8.5, 8.05], k: 'e', i: 1.3 }); }
  k.add(cyl(9.6, 9.8, 6, 32), S, { p: [0, 16.5, 0] });
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; k.add(cyl(0.4, 0.4, 5.4, 8), '#efdcbc', { p: [Math.cos(a) * 9.9, 16.4, Math.sin(a) * 9.9] }).add(box(1.3, 2.8, 0.2), '#ffae55', { p: [Math.sin(a + 0.2) * 9.75, 16.5, Math.cos(a + 0.2) * 9.75], r: [0, a + 0.2, 0], k: 'e', i: 1.5 }); }
  k.add(new THREE.SphereGeometry(9.3, 32, 16, 0, 6.283, 0, Math.PI / 2), '#8fa3ad', { p: [0, 19.4, 0], s: [1, 1.22, 1] });
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, p = []; for (let j = 0; j <= 6; j++) { const f = j / 6 * 1.45; p.push([Math.cos(a) * Math.cos(f) * 9.4, 19.4 + Math.sin(f) * 11.45, Math.sin(a) * Math.cos(f) * 9.4]); } k.add(tube(p, 0.2, 12, 5), '#c9d4d6'); }
  k.add(cyl(1.5, 1.7, 3, 12), S, { p: [0, 32, 0] }).add(cyl(1.2, 1.2, 1.8, 12), '#ffc46b', { p: [0, 32, 0], k: 'e', i: 2, s: [1.45, 1, 1.45] }).add(cone(1.5, 2.2, 12), '#8fa3ad', { p: [0, 34.6, 0] }).add(sph(0.4), GOLD, { p: [0, 36, 0], k: 'g' }).add(box(0.18, 1.8, 0.18), GOLD, { p: [0, 37.2, 0], k: 'g' }).add(box(1, 0.18, 0.18), GOLD, { p: [0, 37.4, 0], k: 'g' });
  return k.build();
}
export function makePisa() {
  const k = new Kit(), S = '#efe2cc';
  for (let t = 0; t < 8; t++) { const top = t === 7, r = top ? 2.5 : 3.1; k.add(cyl(r, r, 2.9, 24), S, { p: [0, t * 3 + 1.5, 0] }).add(cyl(r + 0.75, r + 0.75, 0.28, 24), '#fff6e6', { p: [0, t * 3 + 3, 0] }); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; k.add(cyl(0.12, 0.12, 2.7, 6), '#fff6e6', { p: [Math.cos(a) * (r + 0.55), t * 3 + 1.5, Math.sin(a) * (r + 0.55)] }).add(arch(0.6, 1.7), '#ffb765', { p: [Math.sin(a) * (r + 0.05), t * 3 + 0.5, Math.cos(a) * (r + 0.05)], r: [0, a, 0], k: 'e', i: 1.2 }); } }
  const o = k.build(); o.rotation.z = -0.075; return o;
}

export function bauble(letter, color) {
  const t = textTexture(256, 256, (c) => { c.fillStyle = color; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff8e8'; c.font = '165px "Berkshire Swash"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letter, 128, 136); });
  const o = new THREE.Group(), g = new THREE.SphereGeometry(0.64, 32, 24);
  const u = g.attributes.uv, p = g.attributes.position; // proiezione frontale, cosi' la lettera guarda la camera
  for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 1.28 + 0.5, p.getY(i) / 1.28 + 0.5);
  o.ball = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, metalness: 0.25, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.2 }));
  o.add(o.ball, new Kit().add(cyl(0.14, 0.17, 0.17, 12), GOLD, { p: [0, 0.69, 0], k: 'g' }).add(tor(0.09, 0.025, 14), GOLD, { p: [0, 0.83, 0], k: 'g' }).build());
  o.letter = letter; return o;
}
