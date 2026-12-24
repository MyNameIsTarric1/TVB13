// Motore: renderer, ciclo di gioco, camera, input, particelle, volo.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWorld, SEG, HOOD } from './world.js';
import * as M from './models.js';
import { END, follow, relative, heading } from './quartiere.js';
import * as audio from './audio.js';
import { $, ui } from './ui.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ease = (t) => t * t * (3 - 2 * t);
export const outBack = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const touch = matchMedia('(pointer:coarse)').matches;

const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: touch ? 2 : 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.2, 0.22, 1.1);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

export const world = createWorld(scene, M.worldGeos(), touch ? 0.65 : 1);
export const convoy = M.makeConvoy(); scene.add(convoy);
export const G = { s: 0, speed: 0, t: 0, run: 0, notes: 0, total: 0, letters: [], shake: 0, flying: false, x: 0, y: 0, tx: 0, ty: 0, yaw: 0, steer: 0 };

// ---- oggetti ancorati a una distanza dal Polo ----
const fixed = []; let hood = null;
export const setHood = (g) => { hood = g; scene.add(g); };
export function anchor(o, d, x = 0) { o.position.x = x; o.userData.d = d; fixed.push(o); scene.add(o); return o; }
export function release(o) { const i = fixed.indexOf(o); if (i >= 0) fixed.splice(i, 1); scene.remove(o); }

// ---- particelle ----
const PN = 900, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 4), ps = new Float32Array(PN), pd = Array.from({ length: PN }, () => ({ l: 0 }));
let pi = 0;
const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('c', new THREE.BufferAttribute(pc, 4)); pg.setAttribute('z', new THREE.BufferAttribute(ps, 1));
const pmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 1 } }, vertexShader: 'attribute vec4 c; attribute float z; uniform float uPx; varying vec4 v; void main(){ v=c; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=z*uPx/max(-p.z,.5); }', fragmentShader: 'varying vec4 v; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(v.rgb,v.a*smoothstep(.5,.0,d)); }' });
const pts = new THREE.Points(pg, pmat); pts.frustumCulled = false; scene.add(pts);
const tc = new THREE.Color();
export function emit(x, y, z, vx, vy, vz, color, size = 0.3, life = 1, grav = 2) {
  const i = pi++ % PN; tc.set(color); pp.set([x, y, z], i * 3); ps[i] = size; pc.set([tc.r * 1.3, tc.g * 1.3, tc.b * 1.3, 1], i * 4); Object.assign(pd[i], { vx, vy, vz, l: life, m: life, g: grav });
}
export function burst(p, n = 60, colors = ['#ffcf70', '#ff6a4a', '#fff'], sp = 7, size = 0.4, life = 1.4, grav = 4) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), v = sp * (0.4 + Math.random() * 0.8); emit(p.x, p.y, p.z, Math.cos(a) * r * v, u * v + sp * 0.3, Math.sin(a) * r * v, colors[i % colors.length], size * (0.5 + Math.random()), life * (0.6 + Math.random() * 0.7), grav); }
}

// ---- tempo di gioco: attese e animazioni ----
const jobs = new Set();
export const wait = (s) => new Promise((r) => jobs.add({ t: 0, d: s, r }));
export const tween = (d, f, e = ease) => new Promise((r) => jobs.add({ t: 0, d, f, e, r }));
export const ticks = new Set(); // funzioni (dt, t) chiamate a ogni fotogramma
export const until = (f) => new Promise((r) => { const k = () => { if (f()) { ticks.delete(k); r(); } }; ticks.add(k); });

// ---- camera ----
const cp = V3(0, 6, 20), ct = V3(0, 3, 0); let rig = null, stiff = 2.2;
export function shot(fn, k = 2.2, cut = false) { rig = fn; stiff = k; if (cut) { const a = fn(); cp.copy(a[0]); ct.copy(a[1]); } }
// inquadra un rettangolo w x h centrato in c, qualunque sia il formato dello schermo
export function frame(c, w, h, yaw = 0, pitch = 0.1, drop = 0.08) {
  return () => {
    const f = Math.tan(camera.fov * Math.PI / 360), D = Math.max(h / 2 / f, w / 2 / (f * camera.aspect));
    const t = c.clone(); t.y -= D * f * (camera.aspect < 0.8 && drop <= 0.1 ? drop - 0.12 : drop);
    return [V3(c.x + Math.sin(yaw) * Math.cos(pitch) * D, Math.max(0.8, c.y + Math.sin(pitch) * D), c.z + Math.cos(yaw) * Math.cos(pitch) * D), t];
  };
}
export const chase = () => { const tall = camera.aspect < 0.8; return [V3(G.x * 0.72, G.y + (tall ? 7.2 : 5.4), tall ? 19 : 14.5), V3(G.x * 0.88, G.y + (tall ? 1.6 : 1.8), -20)]; };

// ---- input ----
const keys = {}; let down = null; export const input = { tap: null, drag: null };
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
export const pick = (e, list) => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(list, true)[0]; if (!h) return null; let o = h.object; while (o && !list.includes(o)) o = o.parent; return o; };
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, m: 0 }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down.x = e.clientX; down.y = e.clientY; down.m += Math.abs(dx) + Math.abs(dy);
  if (G.flying) { const k = 30 / Math.min(innerWidth, 620); G.tx += dx * k; G.ty -= dy * k; G.steer += (Math.abs(dx) + Math.abs(dy)) * k; }
  input.drag?.(dx / Math.min(innerWidth, 700), dy / Math.min(innerHeight, 700));
});
canvas.addEventListener('pointerup', (e) => { if (down && down.m < 14) input.tap?.(e); down = null; });
canvas.addEventListener('pointercancel', () => { down = null; });
const KM = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'u', w: 'u', arrowdown: 'd', s: 'd' };
addEventListener('keydown', (e) => { const k = KM[e.key.toLowerCase()]; if (k) { keys[k] = 1; if (G.flying || input.drag) e.preventDefault(); } });
addEventListener('keyup', (e) => { const k = KM[e.key.toLowerCase()]; if (k) keys[k] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });

// ---- volo ----
const noteG = M.noteGeo(), noteM = new THREE.MeshBasicMaterial({ vertexColors: true }), cloudP = M.cloud(), wreathP = M.wreath();
let items = [];
function layCourse(a, b) {
  items.forEach((i) => scene.remove(i.o)); items = [];
  const put = (o, k, d, x, y) => { scene.add(o); o.visible = false; items.push({ o, k, d, x, y, ph: Math.random() * 6 }); };
  let n = 0;
  for (let d = a + 190; d < b - 130; d += 82, n++) {
    const x0 = (Math.random() - 0.5) * 14, y0 = 9 + Math.random() * (d > HOOD - 60 ? 4 : 8), x1 = clamp(x0 + (Math.random() - 0.5) * 16, -9, 9), up = Math.random() * 3;
    for (let i = 0; i < 6; i++) { const f = i / 5; put(new THREE.Mesh(noteG, noteM), 'note', d + i * 8, x0 + (x1 - x0) * ease(f), y0 + Math.sin(f * Math.PI) * up); G.total++; }
    if (n % 3 === 1) put(wreathP.clone(), 'ring', d + 62, clamp(x1, -7, 7), clamp(y0, 9, 15));
    else for (let j = 0; j < (n > 4 ? 2 : 1); j++) put(cloudP.clone(), 'cloud', d + 56 + j * 9, clamp(j ? -x1 : x1 + (Math.random() - 0.5) * 5, -9, 9), 8 + Math.random() * (d > HOOD - 60 ? 6 : 9));
  }
}
let boost = 0, hurt = 0;
export async function fly(to, { onHalf, land = false, y1 = 11, marks = [] } = {}) {
  const from = G.s; layCourse(from, to); audio.fx('jingle'); audio.fx('whoosh');
  G.tx = G.x; G.ty = 12; G.flying = true; let half = false; shot(chase, 2.6);
  await until(() => {
    const left = to - G.s, dt = G.dt;
    const v = G.s > HOOD - 60 ? Math.min(38 + boost * 14, 4 + left * 0.42) : Math.min(46 + boost * 26, 4 + left * 0.75);
    while (marks.length && G.s > marks[0][0]) marks.shift()[1](); G.speed += (v - G.speed) * Math.min(1, dt * 1.3);
    boost = Math.max(0, boost - dt * 0.6); hurt = Math.max(0, hurt - dt);
    if (!half && G.s > (from + to) / 2) { half = true; onHalf?.(); }
    if (left < 90) { G.flying = false; G.tx = 0; G.ty = land ? Math.max(0, (left - 12) / 78 * y1) : y1; }
    for (const i of items) {
      const z = G.s - i.d; i.o.visible = z > -260 && z < 14 && !i.gone; if (!i.o.visible) continue;
      i.o.rotation.y = relative(i.o, G.s, i.d, i.x, i.y + Math.sin(G.t * 2 + i.ph) * 0.3);
      if (i.k === 'note') i.o.rotation.y = G.t * 2 + i.ph; else if (i.k === 'ring') i.o.rotation.z = Math.sin(G.t + i.ph) * 0.2;
      if (i.got) { // gia' toccato: continua a scorrere col mondo; la nuvola si dissolve
        if (i.k === 'cloud') { i.fade = (i.fade ?? 1) - dt / 0.35; i.o.scale.setScalar(Math.max(0.001, i.fade)); i.gone = i.fade <= 0; }
        continue;
      }
      const dx = i.x - G.x, dy = i.y - (G.y + 1.7), R = Math.hypot(dx, dy);
      if (i.k === 'note' && z > -13 && z < 3 && R < 3.1) { i.got = i.gone = true; i.o.visible = false; G.notes++; audio.pickup(); burst(i.o.position, 10, ['#ffcf70', '#fff'], 4, 0.35, 0.6, 0); }
      if (i.k === 'ring' && z > -6 && R < 4.3) { i.got = true; boost = 1; audio.fx('good'); burst(i.o.position, 50, ['#ff5a4a', '#7fe0a0', '#ffcf70'], 11, 0.5, 1, 1); ui.toast('Turbo!'); }
      if (i.k === 'cloud' && z > -5 && z < 3 && Math.abs(dx) < 3.6 && Math.abs(dy) < 2.6 && !hurt) { i.got = true; hurt = 1.2; hitEl.classList.remove('on'); void hitEl.offsetWidth; hitEl.classList.add('on'); burst(i.o.position, 45, ['#8f9cc8', '#cfd8f2', '#6f7cae'], 7, 0.9, 0.8, 0); const lost = Math.min(3, G.notes); G.notes -= lost; G.speed *= 0.45; G.shake = 1; world.flash = 0.5; audio.fx('thunder'); ui.toast(lost ? `Ahi! Perse ${lost} note` : 'Ahi, che botta!'); }
    }
    return left < 0.6;
  });
  G.s = to; G.speed = 0; G.flying = false; items.forEach((i) => scene.remove(i.o)); items = [];
}

// ---- ciclo ----
const km = $('#km'), prog = $('#prog'), nt = $('#notes span'), place = $('#place'), P = ['Polo Nord', 'Fiordi', 'Alpi', 'Toscana', 'Roma'];
const stops = [0, 1, 2, 3, 4].map((i) => SEG * i / END).concat(1).map((p) => { const b = document.createElement('b'); b.className = 'stop'; b.style.left = p * 100 + '%'; $('.line').append(b); return [p, b]; });
const speedEl = $('#speed'), hitEl = $('#hit'); let nStop = -1, sp0 = 0;
function step(dt) {
  G.dt = dt; G.t += dt; G.s += G.speed * dt;
  if (G.flying) { if (keys.l || keys.r || keys.u || keys.d) G.steer += dt * 20; G.tx += ((keys.r || 0) - (keys.l || 0)) * dt * 22; G.ty += ((keys.u || 0) - (keys.d || 0)) * dt * 18; G.tx = clamp(G.tx, -11, 11); G.ty = clamp(G.ty, 6, G.s > HOOD - 60 ? 14 : 19); }
  else if (input.drag) { const x = (keys.r || 0) - (keys.l || 0), y = (keys.d || 0) - (keys.u || 0); if (x || y) input.drag(x * dt * 0.4, y * dt * 0.4); }
  for (const j of [...jobs]) { j.t += dt; const k = Math.min(1, j.t / j.d); j.f?.(j.e(k)); if (k >= 1) { jobs.delete(j); j.r(); } }
  for (const f of [...ticks]) f(dt, G.t);
  const k = 1 - Math.exp(-dt * 5), ox = G.x, oy = G.y; G.x += (G.tx - G.x) * k; G.y += (G.ty - G.y) * k;
  const turn = clamp((heading(G.s + 4) - heading(G.s)) / 4 * G.speed, -1.2, 1.2), vx = (G.x - ox) / dt, vy = (G.y - oy) / dt, air = clamp(G.y / 5, 0, 1);
  convoy.position.set(G.x, G.y + Math.sin(G.t * 1.7) * 0.25 * air, G.z || 0);
  convoy.rotation.z += (clamp(-vx * 0.028 - turn * 0.3, -0.55, 0.55) - convoy.rotation.z) * k; convoy.rotation.x += (clamp(vy * 0.022, -0.35, 0.35) - convoy.rotation.x) * k; convoy.rotation.y += (clamp(-vx * 0.022, -0.4, 0.4) - turn * 0.25 + G.yaw - convoy.rotation.y) * k;
  G.run += (clamp(G.speed / 30, 0, 1) - G.run) * Math.min(1, dt * 3); convoy.deer.forEach((d) => d.run(G.t, G.run));
  if (G.speed > 8) for (let i = 0; i < 2; i++) emit(G.x + (Math.random() - 0.5) * 2.4, G.y + 0.2, 2.2, (Math.random() - 0.5) * 2, Math.random() - 0.3, G.speed * 0.5, i ? '#ffcf70' : '#9fd8ff', 0.32, 0.9, 1.5);
  if (hood) { hood.visible = G.s > HOOD - 420; if (hood.visible) follow(hood, G.s); }
  for (const o of fixed) { o.position.z = G.s - o.userData.d; o.visible = o.position.z < 60 && o.position.z > -420; }
  for (let i = 0; i < PN; i++) { const p = pd[i]; if (p.l <= 0) continue; p.l -= dt; p.vy -= p.g * dt; pp[i * 3] += p.vx * dt; pp[i * 3 + 1] += p.vy * dt; pp[i * 3 + 2] += p.vz * dt; pc[i * 4 + 3] = Math.max(0, p.l / p.m); }
  pg.attributes.position.needsUpdate = pg.attributes.c.needsUpdate = pg.attributes.z.needsUpdate = true;
  world.ground.visible = G.y < 6 && G.speed < 30; world.moonLight.castShadow = world.ground.visible;
  if (rig) { const [p, t] = rig(); const q = 1 - Math.exp(-dt * stiff); cp.lerp(p, q); ct.lerp(t, q); }
  G.shake = Math.max(0, G.shake - dt * 1.6); const s = calm ? 0 : G.shake * 0.5;
  camera.position.set(cp.x + (Math.random() - 0.5) * s, cp.y + (Math.random() - 0.5) * s, cp.z); camera.lookAt(ct);
  const tf = baseFov + (calm ? 0 : boost * 9); if (Math.abs(tf - camera.fov) > 0.05) { camera.fov += (tf - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
  world.update(G.s, dt, heading(G.s));
  const f = clamp(G.s / END, 0, 1); prog.style.width = f * 100 + '%';
  const ns = stops.filter(([p]) => p <= f + 0.002).length; if (ns !== nStop) { nStop = ns; stops.forEach(([, b], i) => b.classList.toggle('done', i < ns)); }
  const so = calm ? 0 : Math.round(boost * 10) / 10; if (so !== sp0) { sp0 = so; speedEl.style.opacity = so * 0.5; }
  const txt = f >= 0.9999 ? 'Arrivati' : Math.round(5350 * (1 - f)).toLocaleString('it-IT') + ' km'; if (km.textContent !== txt) km.textContent = txt;
  if (nt.textContent !== '' + G.notes) { nt.textContent = G.notes; const e = nt.parentElement; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } const pl = G.s > HOOD + 560 ? 'Via Val di Lanzo' : G.s > HOOD + 300 ? 'Conca d’Oro' : P[Math.min(4, Math.round(G.s / SEG))]; if (place.textContent !== pl) place.textContent = pl;
}

let baseFov = 50, dpr = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); composer.setPixelRatio(dpr); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h; baseFov = camera.aspect < 0.8 ? 64 : 50; camera.fov = baseFov; camera.updateProjectionMatrix();
  const px = h * dpr / (2 * Math.tan(baseFov * Math.PI / 360)); pmat.uniforms.uPx.value = px; world.snow.material.uniforms.uPx.value = px;
}
addEventListener('resize', resize); resize();

// abbassa la risoluzione se il telefono fatica
let slow = 0, n = 0;
function adapt(ms) { if (++n < 60 || ms > 250) return; slow = slow * 0.96 + ms * 0.04; if (slow > 27 && n % 90 === 0) { if (dpr > 1) { dpr = Math.max(1, dpr - 0.25); resize(); } else if (bloom.enabled && slow > 40) bloom.enabled = false; } }
let last = 0;
export function begin() { requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); const ms = now - last; last = now; if (G.hold) return; adapt(ms); step(clamp(ms / 1000, 0.001, 0.05)); composer.render(); }); }
document.addEventListener('visibilitychange', () => audio.pause(document.hidden));
export const debug = { G, chase: () => shot(chase, 2.6, true), items: () => items, camera, scene, renderer, advance(s) { for (let i = 0; i < s * 30; i++) step(1 / 30); }, async run(s) { for (let i = 0; i < s * 30; i++) { step(1 / 30); if (i % 3 === 0) await null; } }, render: () => composer.render(), input, cp, ct };
