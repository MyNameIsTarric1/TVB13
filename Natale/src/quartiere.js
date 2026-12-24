// Ultimo tratto: Ponte delle Valli, Piazza Conca d'Oro, Via Val di Lanzo, portone.
// A differenza del resto del mondo qui la strada curva davvero: il gruppo viene
// spostato e ruotato in modo che la slitta resti sempre nell'origine.
import * as THREE from 'three';
import { Kit, textTexture } from './models.js';
import { HOOD } from './world.js';

const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), sph = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b);
const quad = (a, b) => new THREE.PlaneGeometry(a, b);
const tube = (p, r, n = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), n, r, 6);
let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pickOf = (a) => a[Math.floor(R() * a.length)];

// ---- percorso: [lunghezza, svolta in gradi] ----
function path(segs) {
  const P = [{ x: 0, z: 0, h: 0 }]; let x = 0, z = 0, h = 0;
  for (const [len, deg] of segs) { const n = Math.round(len), dh = deg * Math.PI / 180 / n; for (let i = 0; i < n; i++) { h += dh / 2; x += Math.sin(h); z -= Math.cos(h); h += dh / 2; P.push({ x, z, h }); } }
  const L = P.length - 1;
  const f = (u) => { const c = Math.min(L, Math.max(0, u)), i = Math.min(L - 1, Math.floor(c)), t = c - i, a = P[i], b = P[i + 1], hh = a.h + (b.h - a.h) * t, e = u - c; return { x: a.x + (b.x - a.x) * t + Math.sin(hh) * e, z: a.z + (b.z - a.z) * t - Math.cos(hh) * e, h: hh }; };
  f.L = L; return f;
}
const COMMON = [[345, 0], [44, 50], [110, 0], [78, -100]], LANZO = 577;
const road = path([...COMMON, [420, 0]]);
export const ride = path([...COMMON, [190, 0], [11, 40], [27, 0], [36, -130]]);
export const END = HOOD + ride.L, MARKS = { ponte: HOOD + 25, piazza: HOOD + 325, via: HOOD + LANZO - 25 };
export const heading = (s) => (s > HOOD ? ride(s - HOOD).h : 0);

const mat = (o, p) => { o.matrixAutoUpdate = false; o.matrix.makeRotationY(-p.h); o.matrix.setPosition(p.x, 0, p.z); return o.matrix; };
const A = new THREE.Object3D(), B = new THREE.Object3D(), M = new THREE.Matrix4();
export function follow(group, s) { group.matrixAutoUpdate = false; group.matrix.copy(mat(A, ride(s - HOOD))).invert(); group.matrixWorldNeedsUpdate = true; }
// posizione di un oggetto a distanza d visto dalla slitta che si trova a s
export function relative(o, s, d, x, y) {
  if (d < HOOD && s < HOOD) { o.position.set(x, y, s - d); return 0; }
  M.copy(mat(A, ride(s - HOOD))).invert().multiply(mat(B, ride(d - HOOD))); o.position.set(x, y, 0).applyMatrix4(M); return heading(s) - heading(d);
}

// ---- mattoni ----
const SHUT = ['#3f7a5c', '#7a5440', '#a9a294', '#d8d0c0'];
function win(k, x, y, z, w, h, ry = 0, lit = R() < 0.42) {
  const n = [Math.sin(ry) * 0.05, Math.cos(ry) * 0.05];
  k.add(quad(w + 0.24, h + 0.24), '#efe6d6', { p: [x + n[0], y, z + n[1]], r: [0, ry, 0] });
  k.add(quad(w, h), lit ? pickOf(['#ffb84f', '#ffcf86', '#ffa63d']) : '#1b2036', { p: [x + n[0] * 2, y, z + n[1] * 2], r: [0, ry, 0], k: lit ? 'e' : 'm' });
  if (R() < 0.6) { const s = h * (0.25 + R() * 0.45); k.add(quad(w, s), pickOf(SHUT), { p: [x + n[0] * 3, y + h / 2 - s / 2, z + n[1] * 3], r: [0, ry, 0] }); }
}
function balcony(k, x, y, z, w, c, open) {
  k.add(box(w, 0.16, 1.35), '#e9e1d2', { p: [x, y - 1.15, z + 0.67] });
  if (open) { k.add(box(w, 0.06, 0.06), '#59606a', { p: [x, y - 0.2, z + 1.3] }); for (let i = 0; i <= w / 0.6; i++) k.add(quad(0.07, 0.85), '#59606a', { p: [x - w / 2 + i * 0.6, y - 0.65, z + 1.3] }); }
  else k.add(box(w, 0.85, 0.08), c, { p: [x, y - 0.68, z + 1.3] });
  if (R() < 0.3) k.add(box(w * 0.9, 0.08, 1.5), pickOf(['#e8d9b8', '#d9b88a', '#5a8a6a']), { p: [x, y + 0.75, z + 0.7], r: [0.45, 0, 0] });
  if (R() < 0.45) for (let i = 0; i < 7; i++) k.add(sph(0.07, 6, 5), ['#ff4a3d', '#ffc14d', '#7fd8ff'][i % 3], { p: [x - w / 2 + 0.2 + i * (w - 0.4) / 6, y - 0.24, z + 1.38], k: 'e', i: 1.6 });
}
// palazzina romana: fronte verso +Z, base sul filo della facciata
function palazzo({ w = 20, d = 13, f = 6, c = '#d9a878', band, balc = [1, 3], bc = '#efe6d6', open = false, shop = false }) {
  const k = new Kit(), g = 3.9, FH = 3.05, H = g + f * FH, n = Math.round(w / 3.5);
  k.add(box(w, H, d), c, { p: [0, H / 2, -d / 2] }).add(box(w + 0.14, g - 0.5, d + 0.14), shop ? '#b9ad9b' : '#c9bfb0', { p: [0, (g - 0.5) / 2, -d / 2] })
    .add(box(w + 1.2, 0.3, d + 1.2), '#e9e1d2', { p: [0, H, -d / 2] }).add(box(w - 4, 2.4, d - 3), c, { p: [0, H + 1.2, -d / 2 - 0.5] }).add(box(w - 3.2, 0.25, d - 2.2), '#f4f8ff', { p: [0, H + 2.5, -d / 2 - 0.5] })
    .add(box(w + 1.1, 0.1, d + 1.1), '#f4f8ff', { p: [0, H + 0.2, -d / 2] }).add(cyl(0.04, 0.04, 3), '#556', { p: [w / 4, H + 4, -d / 2] }).add(box(1.4, 0.05, 0.05), '#556', { p: [w / 4, H + 5, -d / 2] });
  if (band) for (let i = 0; i <= f; i++) k.add(box(w + 0.16, 0.24, d + 0.16), band, { p: [0, g + i * FH - 0.25, -d / 2] });
  for (let i = 0; i < f; i++) {
    const y = g + i * FH + 1.35;
    for (let j = 0; j < n; j++) { const x = (j - (n - 1) / 2) * (w / n), b = balc.includes(j); win(k, x, y, 0.03, b ? 1.5 : 1.15, b ? 1.9 : 1.45); if (b) balcony(k, x, y, 0, w / n + 0.2, bc, open); }
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) win(k, s * (w / 2 + 0.03), y, -d * (0.2 + j * 0.3), 1.1, 1.4, s * Math.PI / 2);
  }
  for (let j = 0; j < n; j++) { const x = (j - (n - 1) / 2) * (w / n); if (shop) { const on = R() < 0.65; k.add(box(w / n - 0.6, 2.4, 0.1), on ? '#ffd596' : '#3a3f4c', { p: [x, 1.4, 0.1], k: on ? 'e' : 'm', i: 0.9 }).add(box(w / n - 0.5, 0.55, 0.16), pickOf(['#b81d2c', '#1f6a4b', '#29508f', '#3a3f4c']), { p: [x, 2.95, 0.12] }); } else win(k, x, 2, 0.1, 1.2, 1.1); }
  return k;
}
function car(c, short) {
  const k = new Kit(), L = short ? 2.6 : 4;
  k.add(box(1.75, 0.62, L), c, { p: [0, 0.68, 0] }).add(sph(1, 12, 8), c, { p: [0, 0.98, 0.1], s: [0.84, 0.62, L * 0.36] }).add(sph(1, 12, 8), '#141a28', { p: [0, 1.06, 0.1], s: [0.87, 0.4, L * 0.33] }).add(sph(1, 10, 6), '#c3cbdc', { p: [0, 1.5, 0.12], s: [0.6, 0.13, L * 0.24] });
  for (const x of [-0.82, 0.82]) for (const z of [-L * 0.31, L * 0.31]) k.add(cyl(0.34, 0.34, 0.22, 12), '#11131a', { p: [x, 0.34, z], r: [0, 0, Math.PI / 2] });
  for (const x of [-0.65, 0.65]) k.add(box(0.3, 0.2, 0.06), '#d8202a', { p: [x, 0.8, L / 2 + 0.01], k: 'e' }).add(box(0.3, 0.18, 0.06), '#fff0c8', { p: [x, 0.75, -L / 2 - 0.01], k: 'e' });
  return k;
}
function bus() {
  const k = new Kit().add(box(2.6, 2.9, 12), '#b3202c', { p: [0, 1.85, 0] }).add(box(2.66, 1.1, 11.4), '#ffdf9e', { p: [0, 2.3, 0], k: 'e', i: 0.8 }).add(box(2.7, 0.18, 12.05), '#e9e1d2', { p: [0, 1.5, 0] }).add(box(2.3, 1.5, 0.08), '#1b2436', { p: [0, 2.1, -6.02] }).add(box(1.6, 0.4, 0.1), '#ffb030', { p: [0, 3.05, -6.04], k: 'e' }).add(box(2.5, 0.12, 11.8), '#f4f8ff', { p: [0, 3.35, 0] });
  for (let i = -4; i <= 4; i++) k.add(box(2.7, 1.15, 0.14), '#7c1620', { p: [0, 2.3, i * 1.3] });
  for (const x of [-1.2, 1.2]) for (const z of [-3.8, 3.6]) k.add(cyl(0.5, 0.5, 0.3, 14), '#11131a', { p: [x, 0.5, z], r: [0, 0, Math.PI / 2] }); return k;
}
function platano(s) {
  const k = new Kit().add(cyl(0.2, 0.34, 5, 7), '#a99a86', { p: [0, 2.5, 0] });
  for (let i = 0; i < 5; i++) { const a = i * 1.26, r = 1.7; k.add(tube([[0, 4 + i * 0.3, 0], [Math.cos(a) * r * 0.6, 6, Math.sin(a) * r * 0.6], [Math.cos(a) * r, 8, Math.sin(a) * r]], 0.09, 6), '#a99a86').add(new THREE.IcosahedronGeometry(1.5, 0), ['#a88a3e', '#8f7f3a', '#b9973f'][i % 3], { p: [Math.cos(a) * r, 7.6 + (i % 2) * 0.9, Math.sin(a) * r], r: [i, i, 0] }); }
  k.add(new THREE.IcosahedronGeometry(1.7, 0), '#b9973f', { p: [0, 9.4, 0] });
  for (let i = 0; i < 16; i++) { const a = i * 2.4; k.add(sph(0.09, 6, 5), '#ffd27a', { p: [Math.cos(a) * 2.5, 6.6 + (i % 6) * 0.55, Math.sin(a) * 2.5], k: 'e', i: 1.6 }); }
  return k.scale(s);
}
function pino(s) {
  const k = new Kit().add(tube([[0, 0, 0], [0.15, 4, 0.1], [0, 8, 0]], 0.26, 8), '#6b4636');
  for (let i = 0; i < 4; i++) k.add(tube([[0, 6.4, 0], [Math.cos(i * 1.57) * 1.3, 7.7, Math.sin(i * 1.57) * 1.3], [Math.cos(i * 1.57) * 2.3, 8.7, Math.sin(i * 1.57) * 2.3]], 0.1, 6), '#6b4636');
  for (const [x, y, z, r] of [[0, 9.4, 0, 2.7], [2.1, 9, 0.4, 1.7], [-2, 9.1, -0.5, 1.8], [0.2, 9, 2, 1.7], [-0.3, 9.1, -2, 1.7]]) k.add(sph(1, 9, 6), r > 2 ? '#3a7049' : '#2f5f3f', { p: [x, y, z], s: [r, r * 0.42, r] });
  return k.scale(s);
}
const lamp = () => new Kit().add(tube([[0, 0, 0], [0, 6.4, 0], [0.4, 7.7, 0], [2.4, 8.2, 0]], 0.09, 20), '#b9bfc6').add(box(0.95, 0.14, 0.34), '#ffd9a0', { p: [2.6, 8.13, 0], k: 'e', i: 2 });
function semaforo() { // palo giallo a bandiera, come all'incrocio vero
  const k = new Kit().add(tube([[0, 0, 0], [0, 4.6, 0], [-0.9, 6.2, 0], [-4.6, 6.7, 0]], 0.12, 24), '#e2a21c');
  for (const [x, y] of [[-4.8, 6.6], [0, 2.7]]) k.add(box(0.55, 1.45, 0.4), '#15181f', { p: [x, y, 0.1] }).add(sph(0.16), '#4a1a1a', { p: [x, y + 0.45, 0.3] }).add(sph(0.16), '#4a3a12', { p: [x, y, 0.3] }).add(sph(0.19), '#3dffa0', { p: [x, y - 0.45, 0.3], k: 'e', i: 1.8 });
  return k;
}
const plane = (w, h, tex, dim = 0.6) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(dim, dim, dim) }));

export function makeQuartiere() {
  const g = new THREE.Group(), kits = {}, taken = []; g.matrixAutoUpdate = false;
  const kit = (u) => (kits[Math.floor(u / 95)] ??= new Kit());
  const at = (u, x) => { const p = road(u); return { x: p.x + Math.cos(p.h) * x, z: p.z + Math.sin(p.h) * x, h: p.h }; };
  const put = (sub, u, x, ry) => { const p = at(u, x); kit(u).merge(sub, new THREE.Matrix4().makeRotationY(ry ?? -p.h).setPosition(p.x, 0, p.z)); };
  const face = (u, x) => { const h = road(u).h; return x > 0 ? Math.atan2(-Math.cos(h), -Math.sin(h)) : Math.atan2(Math.cos(h), Math.sin(h)); };
  const obj = (o, u, x, y, ry) => { const p = at(u, x); o.position.set(p.x, y, p.z); o.rotation.y = ry ?? -p.h; g.add(o); return o; };
  // non costruisce mai sopra la strada o dentro un altro palazzo
  const pal = (u, x, o) => {
    const p = at(u, x), ry = face(u, x), w = o.w ?? 20, d = o.d ?? 13, c = Math.cos(ry), s = Math.sin(ry);
    for (let v = 0; v <= road.L; v += 3) { const q = road(v), dx = q.x - p.x, dz = q.z - p.z, lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < w / 2 + 11 && lz > -d - 11 && lz < 11) return; }
    const mx = p.x - s * d / 2, mz = p.z - c * d / 2, r = (w + d) / 4; if (taken.some((t) => Math.hypot(t.x - mx, t.z - mz) < (t.r + r) * 0.98)) return;
    taken.push({ x: mx, z: mz, r }); kit(u).merge(palazzo(o), new THREE.Matrix4().makeRotationY(ry).setPosition(p.x, 0, p.z));
  };
  const strip = (a, b, xa, xb, y, c, step = 4, f = road) => {
    for (let u = a; u < b; u += step) {
      const e = Math.min(b, u + step), v = [[u, xa], [e, xa], [e, xb], [u, xa], [e, xb], [u, xb]].flatMap(([t, x]) => { const p = f(t); return [p.x + Math.cos(p.h) * x, y, p.z + Math.sin(p.h) * x]; });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(xb > xa ? [...v.slice(0, 3), ...v.slice(6, 9), ...v.slice(3, 6), ...v.slice(9, 12), ...v.slice(15, 18), ...v.slice(12, 15)] : v, 3)); geo.computeVertexNormals();
      const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); kit(u).add(geo, c);
    }
  };
  const ASF = '#34343e', MARC = '#8f867e', BIA = '#d9d6cf';

  // carreggiate, marciapiedi e segnaletica
  strip(-6, 335, 12, -12, 0.06, ASF); strip(335, LANZO + 10, 11, -11, 0.06, ASF); strip(LANZO + 10, road.L, 9, -9, 0.06, ASF);
  for (const s of [-1, 1]) { strip(-6, 335, s > 0 ? 17 : -12, s > 0 ? 12 : -17, 0.24, MARC); strip(400, LANZO - 14, s > 0 ? 16 : -11, s > 0 ? 11 : -16, 0.24, MARC); strip(LANZO + 14, road.L, s > 0 ? 15.3 : -9, s > 0 ? 9 : -15.3, 0.24, MARC); strip(-6, 330, s * 11.6 + 0.12, s * 11.6 - 0.12, 0.1, '#d9b23c'); strip(LANZO + 16, road.L, s * 6.5 + 0.08, s * 6.5 - 0.08, 0.1, BIA); }
  strip(0, 318, 0.5, -0.5, 0.32, '#b3a78f'); // spartitraffico
  for (let u = 4; u < road.L; u += 9) { if (u < 312) for (const x of [-6, 6]) strip(u, u + 4, x + 0.1, x - 0.1, 0.1, BIA); else if (u > 350) strip(u, u + 4, 0.1, -0.1, 0.1, BIA); }
  for (const u of [326, 404, 492, LANZO + 8]) for (let x = -9; x <= 9; x += 1.8) strip(u, u + 4, x + 0.5, x - 0.5, 0.11, BIA);

  // Via delle Valli: platani, siepi, rete arancione del cantiere
  for (let u = 6; u < 320; u += 7) {
    const br = u > 48 && u < 172;
    if (!br) for (const s of [-1, 1]) kit(u).add(new THREE.IcosahedronGeometry(1.6, 0), pickOf(['#3f5f3c', '#4d6a3f', '#5d6d3c']), { p: [s * (19 + R()), 1, -u], s: [1, 0.9 + R() * 0.5, 2.3], r: [0, 0, 0] });
    if (!br && u < 262) for (const s of [-1, 1]) if (R() < 0.42) put(platano(0.9 + R() * 0.4), u, s * (15.2 + R()));
  }
  for (let u = 4; u < 46; u += 3) { kit(u).add(box(0.08, 1.7, 0.08), '#aeb4ba', { p: [12.6, 0.9, -u] }).add(box(0.05, 0.75, 2.9), '#f2742a', { p: [12.6, 1.15 + Math.sin(u) * 0.08, -u - 1.5] }).add(box(0.6, 0.16, 0.3), '#d8432c', { p: [12.6, 0.32, -u] }); }
  // Ponte delle Valli sull'Aniene
  for (const s of [-1, 1]) {
    kit(110).add(box(0.5, 1.5, 122), '#8f8a84', { p: [s * 17, -0.55, -110] }).add(box(0.16, 0.14, 122), '#b9c4bd', { p: [s * 16.7, 1.45, -110] }).add(box(0.1, 0.1, 122), '#b9c4bd', { p: [s * 16.7, 0.5, -110] });
    for (let u = 50; u < 171; u += 1.1) kit(110).add(box(0.06, 1, 0.06), '#b9c4bd', { p: [s * 16.7, 0.95, -u] });
    for (let u = 60; u < 170; u += 36) kit(110).add(box(3, 8, 2), '#8f8a84', { p: [s * 11, -4.3, -u] });
    for (let i = 0; i < 26; i++) { const z = R() < 0.5 ? 20 + R() * 24 : 176 + R() * 40; kit(110).add(new THREE.IcosahedronGeometry(2.4 + R() * 1.6, 0), pickOf(['#3a5a3c', '#4d6a3f', '#6b6a3a']), { p: [s * (26 + R() * 60), 1.4, -z], s: [1, 1.3, 1] }); }
  }
  for (const x of [-3, 3, 0]) kit(110).add(cyl(0.05, 0.16, 0.7), '#e8452f', { p: [1.6, 0.4, -100 - x * 8] });

  // palazzi verso l'incrocio, come nelle foto: crema a sinistra, bianco d'angolo a destra
  const CR = '#eadfca', PE = '#dfa67c', OC = '#d99f62', MA = '#9c7558', RO = '#c65a49', BI = '#e8e4dc';
  [[232, OC], [256, RO], [280, BI]].forEach(([u, c]) => { pal(u, -27, { c, f: 5, balc: [0, 2, 4] }); pal(u, 27, { c: u === 256 ? CR : PE, f: 5, balc: [1, 3], open: true }); });
  pal(306, -27, { c: CR, w: 25, f: 6, balc: [1, 2, 4, 5], bc: '#7fa08c', shop: true }); pal(306, 26, { c: BI, w: 25, f: 6, balc: [0, 6], shop: true, band: '#cfc8ba' });
  for (let u = 288; u < 322; u += 2.6) for (const x of [-0.45, 0.45]) kit(u).add(tube([[x, 0.3, -u], [x, 1.1, -u - 0.1], [x, 1.2, -u - 1.1], [x, 1.1, -u - 2.1], [x, 0.3, -u - 2.2]], 0.06, 8), '#eee').add(box(0.14, 0.22, 0.14), '#d8202a', { p: [x, 0.75, -u] });
  put(semaforo(), 324, 12.8); put(semaforo(), 324, 0.4); put(bus(), 300, -5.5, Math.PI); put(car('#24386b'), 308, 3.4); put(car('#9aa3b5'), 300, 7);

  // Piazza Conca d'Oro: giardino a sinistra, pini e palazzo crema a destra
  const C0 = at(446, -44), garden = new THREE.CircleGeometry(31, 40); garden.rotateX(-Math.PI / 2);
  kit(446).add(garden, '#52663f', { p: [C0.x, 0.12, C0.z] }); const inner = new THREE.CircleGeometry(12, 28); inner.rotateX(-Math.PI / 2); kit(446).add(inner, MARC, { p: [C0.x, 0.2, C0.z] });
  const tree = new Kit(); { for (let i = 0; i < 6; i++) { tree.add(new THREE.ConeGeometry(4.6 - i * 0.7, 3.6, 12), i % 2 ? '#1f6a4b' : '#195a40', { p: [0, 3 + i * 2, 0] }); for (let j = 0; j < 14 - i; j++) { const a = j / (14 - i) * 6.283 + i; tree.add(sph(0.22, 7, 5), ['#ff4a3d', '#ffc14d', '#7fd8ff'][(i + j) % 3], { p: [Math.cos(a) * (4.2 - i * 0.66), 1.5 + i * 2, Math.sin(a) * (4.2 - i * 0.66)], k: 'e', i: 1.8 }); } } tree.add(new THREE.OctahedronGeometry(1), '#ffd86b', { p: [0, 15.4, 0], s: [1, 1.4, 0.5], k: 'e', i: 2.4 }); }
  kit(446).merge(tree, new THREE.Matrix4().setPosition(C0.x, 0.2, C0.z));
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; kit(446).add(new THREE.IcosahedronGeometry(1.5, 0), pickOf(['#4d6a3f', '#5d7040']), { p: [C0.x + Math.cos(a) * 27, 0.9, C0.z + Math.sin(a) * 27], s: [1.3, 0.8, 1.3] }); }
  // muretto con i manifesti e rete della metro
  put(new Kit().add(box(0.5, 2.7, 26), '#e4ded2', { p: [0, 1.35, 0] }).add(box(0.2, 1.2, 26), '#5a5f66', { p: [0, 3.3, 0] }), 414, -16.4);
  const poster = textTexture(1024, 256, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#3a2fae' : '#4438c4'; c.fillRect(i * 128, 0, 128, h); c.fillStyle = '#ff7fb4'; c.fillRect(i * 128 + 8, 10, 112, 66); c.fillStyle = '#fff'; c.font = '700 23px Figtree'; c.textAlign = 'center'; c.fillText('CONCERTO', i * 128 + 64, 40); c.font = '600 16px Figtree'; c.fillText('sotto le stelle', i * 128 + 64, 63); c.font = '120px "Berkshire Swash"'; c.fillStyle = '#ffd86b'; c.fillText('♪', i * 128 + 64, 190); c.fillStyle = '#fff'; c.font = '600 18px Figtree'; c.fillText('indovina chi', i * 128 + 64, 236); } });
  obj(plane(20, 2.3, poster, 0.75), 414, -16.1, 1.4, -road(414).h + Math.PI / 2);
  // ingresso della metro
  const metro = textTexture(256, 256, (c) => { c.fillStyle = '#d8202a'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff'; c.font = '800 210px Figtree'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('M', 128, 142); });
  const mname = textTexture(1024, 160, (c, w, h) => { c.fillStyle = '#d8202a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '700 96px Figtree'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Conca d’Oro', w / 2, h / 2 + 6); });
  for (const [u, x] of [[380, -17], [458, -17.5]]) { const ry = -road(u).h; put(new Kit().add(box(7, 0.35, 4), '#5a5f66', { p: [0, 3.7, 0] }).add(box(7, 1.1, 0.2), '#cfd6da', { p: [0, 0.75, -2] }).add(box(0.2, 1.1, 4), '#cfd6da', { p: [-3.4, 0.75, 0] }).add(box(5.6, 0.1, 3.4), '#1a1c26', { p: [0, 0.32, 0] }).add(box(5.8, 0.14, 0.4), '#fff0cc', { p: [0, 3.45, 0], k: 'e', i: 1.4 }).add(cyl(0.12, 0.12, 6.4), '#5a5f66', { p: [4.4, 3.2, 1.6] }), u, x); for (const [m, dx, y, dz] of [[plane(2, 2, metro, 0.95), 4.4, 6.7, 1.8], [plane(6.4, 1, mname, 0.9), 0, 4.4, 2.05]]) { m.material.side = THREE.DoubleSide; const p = at(u, x); m.position.set(p.x + Math.cos(ry) * dx + Math.sin(ry) * dz, y, p.z - Math.sin(ry) * dx + Math.cos(ry) * dz); m.rotation.y = ry; g.add(m); } }
  [[398, CR, 0], [424, CR, 1], [450, PE, 0], [476, BI, 0]].forEach(([u, c, b]) => pal(u, b ? 27 : 28, { c, w: 24, f: 6, balc: [1, 2, 4], open: true, shop: true, bc: '#efe6d6' }));
  for (let u = 402; u < 496; u += 15) put(pino(0.95 + R() * 0.35), u, 18.5 + R() * 2);
  for (let u = 408; u < 488; u += 5.6) { put(car(pickOf(['#1d212b', '#e9ebee', '#3a4256', '#b3202c', '#8f98a6']), R() < 0.25), u, 9.2); if (u > 432) put(car(pickOf(['#1d212b', '#e9ebee', '#5a2028', '#56606e']), u < 438), u, -9.2); }
  put(car('#e07a1c'), 398, 7.6);
  // fondale oltre la piazza
  for (let u = 392; u < 500; u += 23) pal(u, -92, { c: pickOf([OC, PE, BI, RO]), f: 6, balc: [0, 2, 4], bc: '#e9e1d2' });
  for (let u = 350; u < 392; u += 24) pal(u, 30, { c: PE, f: 5, w: 18 });
  for (let u = 505; u < LANZO; u += 22) pal(u, 32, { c: pickOf([PE, OC, CR]), f: 5, balc: [0, 4], open: true });
  // palazzo corallo ad angolo con i balconi bianchi, autobus e cartelloni
  pal(LANZO + 22, -16.5, { c: RO, w: 23, d: 15, f: 6, balc: [0, 1, 4, 5], bc: '#f1ece2', band: '#f1ece2', shop: true }); put(bus(), LANZO - 6, -16, -road(LANZO).h + 1.2); put(semaforo(), LANZO + 4, 10.8); put(platano(1.35), LANZO + 6, 19); put(platano(1.1), LANZO - 12, 17);
  const bill = (t, c1) => textTexture(512, 256, (c, w, h) => { c.fillStyle = c1; c.fillRect(0, 0, w, h); c.fillStyle = '#fff4e2'; c.font = '78px "Berkshire Swash"'; c.textAlign = 'center'; t.forEach((l, i) => c.fillText(l, w / 2, h / 2 + 26 + (i - (t.length - 1) / 2) * 84, w - 40)); });
  [[['Buone', 'notizie!'], '#b81d2c', 17], [['Manca', 'pochissimo'], '#1f6a4b', 26]].forEach(([t, c, x], i) => { const u = LANZO - 4 + i * 3, p = at(u, x); obj(plane(7, 3.5, bill(t, c), 0.8), u, x, 4.6); kit(u).add(box(7.4, 3.9, 0.2), '#555b66', { p: [p.x + Math.sin(-p.h) * -0.16, 4.6, p.z - Math.cos(p.h) * 0.16], r: [0, -p.h, 0] }).add(cyl(0.12, 0.12, 3), '#555b66', { p: [p.x, 1.4, p.z] }); });

  // Via Val di Lanzo: marrone con le fasce bianche, pesca, bianco; auto in sosta fitte
  const HOME = LANZO + 190 + 57, L = [[MA, '#efe6d6', []], [PE, '#f1ece2', [0, 5]], [CR, 0, [1, 4]], [OC, 0, [0, 2, 4]], [BI, 0, [1, 4]]], RR = [[PE, 0, [0, 3]], [OC, 0, [1, 2, 4]], [BI, 0, [2]], [PE, 0, [0, 1, 4]], [OC, '#e9d9bd', [1, 4]]];
  for (let i = 0, u = LANZO + 47; u < road.L - 10; u += 24.5, i++) {
    const [c, band, b] = L[i % 5], [c2, band2, b2] = RR[i % 5];
    if (Math.abs(u - HOME) > 40) pal(u, -15.4, { c, w: 23, f: 6 + (i % 2), band, balc: b, open: i % 2 === 0, shop: i % 3 === 2 });
    pal(u, u > HOME - 62 && u < HOME + 48 ? 46 : 15.4, { c: c2, w: 23, f: 6 + ((i + 1) % 2), band: band2, balc: b2, bc: c2, open: i % 2 === 1, shop: i % 4 === 3 });
  }
  strip(HOME - 60, HOME + 46, 46, 9, 0.05, ASF);
  for (let u = HOME - 52; u < HOME + 42; u += 3.1) { if (R() < 0.8) put(car(pickOf(['#14161d', '#e9ebee', '#2a3145', '#b3202c', '#9aa3ad']), R() < 0.3), u, 37, -road(u).h + Math.PI / 2); strip(u + 1.5, u + 1.6, 40, 34, 0.1, BIA); }
  for (let u = HOME - 50; u < HOME + 42; u += 13) put(u % 2 < 1 ? pino(1 + R() * 0.3) : platano(1.1), u, 42);
  for (let u = LANZO + 26; u < road.L - 20; u += 5.4) {
    const near = Math.abs(u - HOME) < 26; const cc = () => pickOf(['#14161d', '#e9ebee', '#2a3145', '#b3202c', '#9aa3ad', '#14161d']);
    if (!near && R() < 0.88) put(car(cc(), R() < 0.3), u, -7.9); if (!(u > HOME - 62 && u < HOME + 48) && R() < 0.85) put(car(cc(), R() < 0.3), u, 7.9);
    if (!near && R() < 0.2) kit(u).merge(new Kit().add(cyl(0.1, 0.14, 2), '#5b4335', { p: [0, 1, 0] }).add(new THREE.IcosahedronGeometry(1.5, 1), '#4a7046', { p: [0, 3, 0] }), new THREE.Matrix4().setPosition(at(u, -12.6).x, 0.2, at(u, -12.6).z));
  }
  for (let u = LANZO + 60; u < HOME - 66; u += 36) { // luminarie sopra la strada
    for (let i = 0; i <= 24; i++) { const x = (i / 24 - 0.5) * 29, p = at(u, x), y = 21.5 - Math.cos(x / 14.5 * 1.5) * 2; kit(u).add(sph(0.13, 6, 5), i % 2 ? '#ffd27a' : '#fff0cc', { p: [p.x, y, p.z], k: 'e', i: 2 }); }
    const p = at(u, 0); kit(u).add(new THREE.OctahedronGeometry(1.1), '#ffd86b', { p: [p.x, 18.6, p.z], s: [1, 1.5, 1], k: 'e', i: 1.8 });
  }
  put(pino(1.3), road.L - 6, 3);

  // lampioni con pozza di luce
  const spots = []; const lam = (u, x) => { put(lamp(), u, x, x > 0 ? -road(u).h + Math.PI : undefined); spots.push([u, x - Math.sign(x) * 2.6]); };
  for (let u = 14; u < 322; u += 34) { lam(u, -13.4); lam(u + 17, 13.4); } for (let u = 412; u < 500; u += 28) lam(u, -12.4); for (let u = LANZO + 30; u < road.L - 20; u += 32) if (Math.abs(u - HOME) > 24) lam(u, -10);
  const glow = textTexture(128, 128, (c) => { const r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,110,.5)'); r.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), spots.length);
  spots.forEach(([u, x], i) => { const p = at(u, x); pool.setMatrixAt(i, new THREE.Matrix4().setPosition(p.x, 0.36, p.z)); }); pool.frustumCulled = false; g.add(pool);

  for (const k of Object.values(kits)) { const o = k.build(); o.traverse((m) => { m.castShadow = false; }); g.add(o); }
  // il palazzo di lei sta 24 unita' davanti al punto di arrivo della slitta
  const e = ride(ride.L), home = makePortone(); home.rotation.y = -e.h; home.position.set(e.x + Math.sin(e.h) * 24, 0, e.z - Math.cos(e.h) * 24); g.add(home); g.home = home;
  return g;
}

// Cancello carrabile al centro, portoncino con pergolato a destra, due palazzi ai lati
function makePortone() {
  const k = new Kit(), o = new THREE.Group(), OC = '#d9a56c', CR = '#e6d8bd', TR = '#c4b7a2'; o.windows = [];
  const w = (x, y, z, a, b, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(a, b), new THREE.MeshBasicMaterial({ color: '#1a1a2c' })); m.position.set(x + Math.sin(ry) * 0.1, y, z + Math.cos(ry) * 0.1); m.rotation.y = ry; o.add(m); o.windows.push(m); k.add(box(a + 0.26, b + 0.26, 0.1), '#efe6d6', { p: [x, y, z], r: [0, ry, 0] }); };
  const rail = (x, y, z, L, ry = 0) => { const s = Math.sin(ry), c = Math.cos(ry); k.add(box(L, 0.07, 0.07), '#4a4f58', { p: [x, y + 0.95, z], r: [0, ry, 0] }); for (let i = 0; i <= L / 0.4; i++) { const t = -L / 2 + i * 0.4; k.add(box(0.04, 0.95, 0.04), '#4a4f58', { p: [x + t * c, y + 0.47, z - t * s] }); } };
  // palazzo a destra: ocra, balconi d'angolo, negozi sotto
  const FH = 3.1, G = 4.6;
  k.add(box(17, G + 7 * FH, 44), OC, { p: [13.4, (G + 7 * FH) / 2, -22] }).add(box(18, 0.35, 45), '#e9e1d2', { p: [13.4, G + 7 * FH, -22] }).add(box(18, 0.12, 45), '#f4f8ff', { p: [13.4, G + 7 * FH + 0.24, -22] }).add(box(17.4, 0.45, 1.6), '#cfc2ac', { p: [13.6, G - 0.35, 0.5] });
  for (let f = 0; f < 7; f++) {
    const y = G + f * FH + 1.5;
    w(7, y - 0.15, 0.02, 1.3, 2.1); w(11.2, y, 0.02, 1.1, 1.4); w(14.4, y, 0.02, 1.8, 1.4); w(19, y - 0.15, 0.02, 1.3, 2.1);
    for (const x of [6.9, 19.2]) { k.add(box(4.2, 0.2, 1.7), '#ece4d6', { p: [x, y - 1.35, 0.85] }); rail(x, y - 1.25, 1.62, 4.1); for (const e of [-1, 1]) rail(x + e * 2.05, y - 1.25, 0.85, 1.5, Math.PI / 2); }
    if (f === 0) for (const [x, a] of [[11.2, 1.1], [14.4, 1.8]]) for (let i = 1; i < 6; i++) k.add(box(0.05, 1.4, 0.05), '#f4f1ea', { p: [x - a / 2 + i * a / 6, y, 0.16] });
    if (f === 2 || f === 5) k.add(box(4, 0.08, 1.8), f === 2 ? '#8a6f56' : '#5a8a6a', { p: [6.9, y + 1.15, 0.8], r: [0.4, 0, 0] });
    for (let j = 0; j < 7; j++) { const z = -3.5 - j * 5.6; if (j % 2) { k.add(box(1.3, 0.18, 3.4), '#ece4d6', { p: [4.3, y - 1.35, z] }); rail(3.7, y - 1.25, z, 3.4, Math.PI / 2); } win(k, 4.88, y, z, 1.2, 1.5, -Math.PI / 2); }
  }
  for (const x of [5.6, 9.3, 13, 16.7, 20.6]) k.add(box(0.8, 4, 0.5), TR, { p: [x, 2, 0.2] });
  for (const [x, c] of [[7.45, '#ffdca4'], [11.15, '#ffdca4'], [14.85, '#2b303c'], [18.6, '#ffc98a']]) k.add(box(2.8, 2.9, 0.1), c, { p: [x, 1.6, 0.08], k: c === '#2b303c' ? 'm' : 'e', i: 0.8 }).add(box(0.09, 2.9, 0.14), '#e9e4da', { p: [x, 1.6, 0.12] }).add(box(2.8, 0.1, 0.14), '#e9e4da', { p: [x, 2.4, 0.12] });
  // palazzo a sinistra: chiaro, lungo fianco sul vialetto, terrazza sopra il porticato
  k.add(box(17, 28, 44), CR, { p: [-17.6, 14, -26] }).add(box(18, 0.35, 45), '#efe6d6', { p: [-17.6, 28, -26] }).add(box(18, 0.12, 45), '#f4f8ff', { p: [-17.6, 28.25, -26] });
  for (let f = 0; f < 7; f++) {
    const y = 7.2 + f * 2.95; k.add(box(17.2, 0.16, 44.2), '#f3ecdf', { p: [-17.6, y - 1.35, -26] });
    for (let j = 0; j < 8; j++) (j < 3 ? w : (x, yy, z, a, b, r) => win(k, x, yy, z, a, b, r))(-9.07, y, -6.5 - j * 5, j % 2 ? 1.9 : 1.1, 1.4, Math.PI / 2);
    w(-12, y, -3.98, 1.3, 1.6); w(-17, y, -3.98, 1.3, 1.6); k.add(box(9, 0.2, 1.9), '#ece4d6', { p: [-16, y - 1.35, -3.1] }).add(box(9, 0.85, 0.08), '#8fa6a6', { p: [-16, y - 0.85, -2.2] });
  }
  k.add(box(20, 0.9, 6), '#e4dac6', { p: [-15.6, 4.1, -2.6] }); rail(-15.6, 4.5, 0.3, 20); rail(-5.7, 4.5, -2.6, 5.8, Math.PI / 2);
  for (const x of [-5.95, -9.8, -13.6, -17.4]) k.add(box(0.75, 3.7, 0.75), TR, { p: [x, 1.85, 0] }).add(box(0.75, 3.7, 0.75), TR, { p: [x, 1.85, -5] });
  for (const x of [-7.9, -11.7, -15.5]) { k.add(box(3.1, 3.4, 0.1), '#2a3550', { p: [x, 1.8, -0.35] }); for (let i = 0; i < 8; i++) k.add(box(0.06, 3.2, 0.06), '#12141b', { p: [x - 1.4 + i * 0.4, 1.7, -0.2] }); }
  // vialetto e cancello grigio
  k.add(box(9, 0.1, 40), '#a08d74', { p: [-2.3, 0.2, -20] });
  for (let i = 0; i <= 17; i++) k.add(box(0.07, 2.15, 0.07), '#a4adb3', { p: [-5.4 + i * 0.31, 1.3, 0.1] });
  for (const y of [0.4, 1.3, 2.3]) k.add(box(5.4, 0.1, 0.1), '#a4adb3', { p: [-2.75, y, 0.1] });
  for (const x of [-5.45, -2.75, -0.1]) k.add(box(0.2, 2.5, 0.2), '#8a9298', { p: [x, 1.35, 0.1] });
  for (let i = 0; i < 6; i++) k.add(new THREE.IcosahedronGeometry(1.1, 0), '#37583c', { p: [i % 2 ? 1.2 : -7.4, 1, -9 - i * 4] });
  for (let i = 0; i < 9; i++) k.add(sph(0.12, 6, 5), i % 2 ? '#ffd27a' : '#ff6a4a', { p: [-5.2 + i * 0.6, 2.62 - Math.sin(i / 8 * Math.PI) * 0.3, 0.22], k: 'e', i: 1.6 });
  // portoncino con gradini, grata illuminata e pergolato
  k.add(box(4.9, 0.7, 6), '#e6c79a', { p: [2.45, 3.95, -2.6] }).add(box(0.6, 3.7, 6), '#e0b783', { p: [0.3, 1.85, -2.6] }).add(box(4.5, 3.6, 0.2), '#e0b783', { p: [2.5, 1.8, -3.4] })
    .add(box(2, 3, 0.1), '#ffe0ab', { p: [3.1, 1.95, -3.2], k: 'e', i: 0.9 }).add(box(1.1, 1.3, 0.1), '#ffe0ab', { p: [1.3, 2.5, -3.2], k: 'e', i: 0.9 }).add(box(4.3, 0.2, 3.6), '#d6cbb8', { p: [2.5, 0.32, -1.2] }).add(box(4.3, 0.2, 2.4), '#d6cbb8', { p: [2.5, 0.5, -2] });
  for (let i = 0; i <= 6; i++) k.add(box(0.07, 3, 0.07), '#1c1e26', { p: [2.1 + i * 0.33, 1.95, -3.1] }); for (const y of [0.6, 1.9, 3.4]) k.add(box(2.1, 0.09, 0.09), '#1c1e26', { p: [3.1, y, -3.08] });
  k.add(new THREE.TorusGeometry(0.5, 0.15, 8, 22), '#2b8059', { p: [3.1, 2.4, -2.95] }).add(sph(0.13), '#ff4a3d', { p: [3.1, 1.92, -2.8], k: 'e', i: 1.4 });
  for (let i = 0; i < 8; i++) for (const e of [-1, 1]) k.add(box(0.07, 2.3, 0.05), '#7a5136', { p: [1 + i * 0.5, 5.7, 0.2], r: [0, 0, e * 0.7] });
  for (const x of [0.4, 4.6]) k.add(box(0.13, 2.8, 0.13), '#6d4630', { p: [x, 5.6, 0.2] }); k.add(box(4.6, 0.1, 3.6), '#e0a35c', { p: [2.5, 7.1, -1.5], r: [0.12, 0, 0] });
  k.add(new THREE.IcosahedronGeometry(0.95, 0), '#37583c', { p: [4.75, 1.3, 0.9] });
  // marciapiede, lampione, auto delle foto
  k.add(box(46, 0.2, 5.4), '#a79d92', { p: [-1, 0.14, 2.9] }).add(cyl(0.09, 0.13, 11), '#9aa1a8', { p: [0.55, 5.5, 2.6] }).add(box(0.4, 0.8, 0.5), '#ffd9a0', { p: [0.55, 11.2, 2.7], k: 'e', i: 1.6 });
  k.merge(car('#b3202c'), new THREE.Matrix4().makeRotationY(1.25).setPosition(-10.5, 0, 6.6)); k.merge(car('#171a22'), new THREE.Matrix4().makeRotationY(-1.3).setPosition(8.6, 0, 6.6)); k.merge(car('#c9d0d6'), new THREE.Matrix4().makeRotationY(-1.57).setPosition(15.4, 0, 6.6));
  o.add(k.build());
  const t = textTexture(1024, 300, (c, W, H) => { c.fillStyle = '#efe9dc'; c.fillRect(0, 0, W, H); c.strokeStyle = '#8f1f24'; c.lineWidth = 9; c.strokeRect(14, 14, W - 28, H - 28); c.fillStyle = '#1b1a1a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 108px Georgia, "Times New Roman", serif'; c.fillText('VIA', W / 2, H * 0.29); c.fillText('VAL DI LANZO', W / 2, H * 0.68, W - 90); });
  const s = plane(4.4, 1.3, t, 0.62); s.position.set(2.5, 4.0, 0.52); o.add(s); return o;
}
