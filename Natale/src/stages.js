// I cinque enigmi. Ognuno e' una funzione async che termina quando e' risolto.
import * as THREE from 'three';
import * as M from './models.js';
import * as audio from './audio.js';
import { $, ui } from './ui.js';
import { G, V3, clamp, outBack, ease, scene, camera, world, convoy, wait, tween, ticks, shot, frame, input, pick, burst, emit } from './engine.js';

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const tapOf = (list) => new Promise((r) => { input.tap = (e) => { const o = pick(e, list); if (o) { input.tap = null; r(o); } }; });

// 1. Campane: ripeti la melodia
export async function bells() {
  const g = new THREE.Group(); scene.add(g); g.position.set(0, 0, 4);
  const defs = [['C4', '#d8344a'], ['D4', '#f08a2c'], ['E4', '#f4c542'], ['F4', '#3fae7c'], ['G4', '#4b8fe0']];
  const bar = new M.Kit();
  for (const x of [-5.3, 5.3]) bar.add(new THREE.CylinderGeometry(0.16, 0.2, 5.2, 12), '#7a4c33', { p: [x, 2.6, 0] }).add(new THREE.SphereGeometry(0.3, 14, 10), '#f2b84b', { p: [x, 5.35, 0], k: 'g' });
  bar.add(new THREE.CylinderGeometry(0.13, 0.13, 10.8, 12), '#7a4c33', { p: [0, 4.9, 0], r: [0, 0, Math.PI / 2] }); g.add(bar.build());
  const B = defs.map(([n, c], i) => { const b = M.makeBell(c); b.position.set((i - 2) * 2.05, 4.8, 0); b.n = n; b.v = 0; b.a = 0; b.glow = 0; g.add(b); return b; });
  const upd = (dt) => B.forEach((b) => { b.v += (-b.a * 60 - b.v * 1.6) * dt; b.a += b.v * dt; b.sw.rotation.x = b.a; b.glow = Math.max(0, b.glow - dt * 2.4); b.mat.emissiveIntensity = 0.05 + b.glow * 0.9; }); ticks.add(upd);
  const ring = (b) => { b.v = 4.5; b.glow = 1; audio.fx('bell', b.n); burst(V3(b.position.x, 3.2, 4.8), 8, ['#ffcf70', '#fff'], 3, 0.25, 0.7, 2); };
  shot(frame(V3(0, 3.4, 4), 12.4, 7.6, 0, 0.06, 0.05), 2.4);
  await tween(1.1, (t) => { g.position.y = 9 * (1 - t); }, outBack); await wait(0.5);
  const rounds = ['E4 E4 E4', 'E4 G4 C4 D4 E4', 'G4 G4 F4 D4 C4'];
  for (let r = 0; r < rounds.length; r++) {
    const seq = rounds[r].split(' '); let ok = false, again = false;
    while (!ok) {
      ui.hint(null); ui.task('Ascolta bene', r, 3); await wait(0.9);
      for (const n of seq) { ring(B.find((b) => b.n === n)); await wait(r ? 0.5 : 0.62); }
      ui.task('Tocca a te: suona le campane nello stesso ordine', r, 3); again = false; let i = 0;
      ui.hint(() => { again = true; input.tap = null; go?.(null); }); let go;
      while (i < seq.length) {
        const b = await new Promise((res) => { go = res; tapOf(B).then(res); }); if (again) break;
        ring(b); if (b.n !== seq[i]) { await wait(0.25); audio.fx('bad'); ui.toast('Quasi! Riascoltala'); G.shake = 0.3; await wait(0.8); break; } i++;
        await wait(0.12);
      }
      ok = i === seq.length;
    }
    ui.hint(null); await wait(0.4); audio.fx('good'); ui.toast(['Così!', 'Che orecchio!', 'Perfetta!'][r]); await wait(0.9);
  }
  ui.task('');
  for (const n of 'E4 E4 E4 E4 E4 E4 E4 G4 C4 D4 E4'.split(' ')) { ring(B.find((b) => b.n === n)); await wait(0.22); }
  await tween(0.9, (t) => { g.position.y = 14 * t; }); ticks.delete(upd); scene.remove(g);
}

// 2. Costellazioni: ruota il cielo finche' le stelle compongono una figura
const FIG = {
  nota: { p: [[-2.6, -2.6], [-1.6, -2], [-1.7, -3.1], [-1.1, -2.3], [-1.1, 0], [-1.1, 2.4], [0.6, 2.9], [2.4, 3.4], [2.4, 1], [2.4, -1.4], [0.9, -1.7], [1.9, -1.1], [1.8, -2.2], [-1.1, 1.3], [2.4, 2.3]], l: [[0, 1], [1, 3], [3, 2], [2, 0], [3, 4], [4, 13], [13, 5], [5, 6], [6, 7], [7, 14], [14, 8], [8, 9], [9, 12], [12, 10], [10, 11], [11, 9], [13, 14]] },
  mic: { p: [[-1.2, 0.6], [-1.3, 2.2], [-0.8, 3.4], [0, 3.8], [0.8, 3.4], [1.3, 2.2], [1.2, 0.6], [0, -0.1], [-2.3, 0.8], [-1.8, -1], [0, -1.8], [1.8, -1], [2.3, 0.8], [0, -3.4], [-1.5, -3.6], [1.5, -3.6]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [1, 5], [0, 6], [8, 9], [9, 10], [10, 11], [11, 12], [10, 13], [14, 13], [13, 15]] },
};
export async function stars() {
  const C = V3(0, G.y + 8, -26); shot(frame(C, 13, 14, 0, -0.06, 0.02), 1.8);
  const tex = M.textTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const [cam] = frame(C, 13, 14, 0, -0.06, 0.02)(), D = cam.distanceTo(C); let n = 0;
  for (const key of ['nota', 'mic']) {
    const F = FIG[key], g = new THREE.Group(); g.position.copy(C); scene.add(g);
    // ogni stella e' spostata in profondita': solo da un punto di vista la figura torna
    const P = F.p.map(([x, y], i) => { const z = ((i * 7.3) % 9) - 4.5, k = 1.4 * (D - z) / D; return V3(x * k, y * k, z); });
    const sp = P.map((p) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: new THREE.Color('#ffe6ad').multiplyScalar(1.35), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); s.position.copy(p); g.add(s); return s; });
    const lg = new THREE.BufferGeometry().setFromPoints(F.l.flatMap(([a, b]) => [P[a], P[b]]));
    const lm = new THREE.LineBasicMaterial({ color: new THREE.Color('#8fe6ff').multiplyScalar(2), transparent: true, opacity: 0, fog: false, depthWrite: false }); g.add(new THREE.LineSegments(lg, lm));
    let yaw = n ? 1.75 : -1.45, pit = n ? -0.75 : 0.6, done = false, hold = 0;
    const upd = (dt, t) => {
      const err = Math.hypot(yaw, pit), a = clamp(1 - err / 1.1, 0, 1);
      g.rotation.set(pit, yaw, 0); lm.opacity = done ? 1 : 0.05 + a * a * 0.6;
      sp.forEach((s, i) => s.scale.setScalar(0.85 + 0.15 * Math.sin(t * 2.5 + i * 2)));
      if (!done && err < 0.17) { hold += dt; const k = Math.min(1, dt * 5); yaw -= yaw * k; pit -= pit * k; if (hold > 0.45) done = true; } else hold = 0;
    };
    ticks.add(upd); ui.task(n ? 'Ancora una: gira il cielo e trova la figura' : 'Trascina per ruotare le stelle: da un solo punto formano una figura', n, 2);
    input.drag = (dx, dy) => { if (done) return; yaw = clamp(yaw + dx * 3.2, -2, 2); pit = clamp(pit + dy * 3.2, -1.2, 1.2); };
    ui.hint(() => { const y0 = yaw, p0 = pit; tween(0.8, (t) => { if (!done) { yaw = y0 * (1 - 0.45 * t); pit = p0 * (1 - 0.45 * t); } }); });
    await new Promise((r) => { const k = () => { if (done) { ticks.delete(k); r(); } }; ticks.add(k); });
    input.drag = null; ui.hint(null); ui.task(''); yaw = pit = 0; audio.fx('win'); ui.toast(n ? 'Un microfono!' : 'Una nota musicale!');
    sp.forEach((s) => burst(s.getWorldPosition(V3()), 4, ['#ffe6ad', '#8fe6ff'], 3, 0.16, 1, 0)); await wait(2.4);
    await tween(0.8, (t) => { lm.opacity = 1 - t; g.position.y = C.y + t * 10; sp.forEach((s) => { s.material.opacity = 1 - t; }); }); ticks.delete(upd); scene.remove(g); n++;
  }
}

// 3. Radio nella bufera: sovrapponi le due onde
export async function radio() {
  const C = V3(0, G.y + 7, -16); shot(frame(C, 15, 14, 0, 0.02, 0.1), 1.8);
  await tween(1.5, (t) => { world.storm = Math.max(world.storm, t); });
  const NP = 160, mk = (color, w) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 6), 3)); const ix = []; for (let i = 0; i < NP - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, fog: false, depthTest: false })); m.frustumCulled = false; m.w = w; m.position.copy(C); scene.add(m); return m; };
  const T = mk(new THREE.Color('#ffffff').multiplyScalar(1), 0.42), Y = mk(new THREE.Color('#ffb03a').multiplyScalar(1.9), 0.17); T.material.opacity = 0.55; Y.renderOrder = 2; T.renderOrder = 1;
  const draw = (m, f, a, t, jit) => { const p = m.geometry.attributes.position; const y = (x) => Math.sin(x * f + t * 1.8) * a * Math.cos(x / 7.4 * Math.PI / 2) + jit * (Math.random() - 0.5); for (let i = 0; i < NP; i++) { const x = (i / (NP - 1) - 0.5) * 14.6, v = y(x), s = (Math.sin((x + 0.05) * f + t * 1.8) - Math.sin((x - 0.05) * f + t * 1.8)) * 10 * a, k = m.w * Math.min(2.6, Math.sqrt(1 + s * s)) / 2; p.setXYZ(i * 2, x, v + k, 0); p.setXYZ(i * 2 + 1, x, v - k, 0); } p.needsUpdate = true; };
  const MSG = ['Qui Radio Natale. Trasmettiamo per una passeggera speciale…', '…un cantautore romano. Canzoni che fanno male, ma benissimo.'], TG = [[1.7, 2.6], [0.75, 1.3]];
  let f = 0.6, a = 0.7, r = 0, q = 0, done = false, hold = 0, scr = 0, th = 2; const txt = $('#radiotxt'), met = $('#radio .meter i'); ui.show('#radio');
  const upd = (dt, t) => {
    const [tf, ta] = TG[r], e = Math.abs(f - tf) / 1.2 + Math.abs(a - ta) / 2.6; q = done ? 1 : clamp(1 - e, 0, 1);
    draw(T, tf, ta, t, (1 - q) * 0.12); draw(Y, f, a, t, 0); met.style.transform = `scaleX(${q})`; audio.radio(1 - q * 0.93);
    if ((scr += dt) > 0.09) { scr = 0; const k = q * q; let i = 0; txt.textContent = [...MSG[r]].map((c) => { i++; return c === ' ' || ((i * 37) % 100) / 100 < (q > 0.9 ? 1 : k * 0.85) ? c : '░▒#/*~'[Math.floor(Math.random() * 6)]; }).join(''); }
    if (!done && q > 0.9) { hold += dt; const k = Math.min(1, dt * 4); f += (tf - f) * k; a += (ta - a) * k; if (hold > 0.6) done = true; } else hold = 0;
    if ((th -= dt) < 0 && world.storm > 0.5) { th = 3 + Math.random() * 4; world.flash = 0.8; audio.fx('thunder'); G.shake = Math.max(G.shake, 0.35); }
  };
  ticks.add(upd);
  for (r = 0; r < 2; r++) {
    done = false; ui.task(r ? 'Seconda frequenza: sovrapponi di nuovo le onde' : 'Trascina: di lato stringi l’onda, in su e in giù la alzi. Portala su quella bianca', r, 2);
    input.drag = (dx, dy) => { if (done) return; f = clamp(f + dx * 2.2, 0.35, 2.4); a = clamp(a - dy * 5, 0.3, 3.4); };
    const rr = r; ui.hint(() => { const f0 = f, a0 = a; tween(0.8, (t) => { if (!done) { f = f0 + (TG[rr][0] - f0) * 0.5 * t; a = a0 + (TG[rr][1] - a0) * 0.5 * t; } }); });
    await new Promise((res) => { const k = () => { if (done) { ticks.delete(k); res(); } }; ticks.add(k); });
    input.drag = null; ui.hint(null); ui.task(''); audio.fx(r ? 'win' : 'good'); ui.toast('Segnale agganciato'); const s0 = world.storm; await tween(1.2, (t) => { world.storm = s0 + ((r ? 0 : 0.6) - s0) * t; }); await wait(2.4);
  }
  ticks.delete(upd); audio.radio(0); ui.hide('#radio'); await tween(0.5, (t) => { T.material.opacity = 0.55 * (1 - t); Y.material.opacity = 1 - t; }); scene.remove(T, Y);
}

// 4. L'impostora tra le renne, poi il gioco dei pacchi
export async function gazelle() {
  const g = new THREE.Group(); scene.add(g); G.tx = -13; await wait(0.2);
  const gaz = M.makeDeer({ g: true, nose: true }); gaz.name = 'gaz'; const idx = 1 + Math.floor(Math.random() * 3);
  const herd = Array.from({ length: 5 }, (_, i) => { const d = i === idx ? gaz : M.makeDeer({ nose: true }); d.position.set((i - 2) * 2.5, 0, -30); d.rotation.y = Math.PI; g.add(d); return d; });
  let pace = 1; const upd = (dt, t) => herd.forEach((d) => d.run(t, pace)); ticks.add(upd);
  shot(frame(V3(0, 1.9, 0), 11.8, 8.6, 0, 0.1, 0.06), 2.2);
  await tween(2.4, (t) => herd.forEach((d) => { d.position.z = -30 * (1 - t); })); await tween(0.4, (t) => { pace = 1 - t; });
  ui.task('Una di queste renne… non è una renna. Trovala!');
  ui.hint(() => { ui.toast('Guarda bene le corna'); tween(0.8, (t) => { gaz.rotation.z = Math.sin(t * 18) * 0.12 * (1 - t); }); });
  for (;;) { const o = await tapOf(herd); if (o === gaz) break; audio.fx('bad'); ui.toast(['Lei è una renna vera, e si è offesa', 'No: guarda le corna', 'Renna certificata, riprova'][Math.floor(Math.random() * 3)]); await tween(0.6, (t) => { o.rotation.y = Math.PI + Math.sin(t * 20) * 0.3 * (1 - t); }); }
  ui.hint(null); ui.task(''); audio.fx('win'); burst(gaz.position.clone().setY(2), 50); ui.toast('Beccata!');
  const x0 = gaz.position.x; await tween(0.9, (t) => { gaz.position.y = Math.sin(t * Math.PI) * 3; gaz.rotation.y = Math.PI + t * Math.PI * 2; });
  herd.splice(idx, 1); tween(1.6, (t) => herd.forEach((d) => { d.position.z = -40 * t; d.rotation.y = 0; })); pace = 1; await wait(0.7);
  await ui.say('Una clandestina a bordo! E ora scappa dentro i miei pacchi. Non perderla di vista!', 'Occhi aperti');
  const boxes = [['#b81d2c', '#ffe3a0'], ['#1f6a4b', '#fff4e2'], ['#29508f', '#ffcf70']].map(([a, b], i) => { const o = M.giftBox(2.9, a, b); o.position.set((i - 1) * 4, 0, 0); g.add(o); return o; });
  shot(frame(V3(0, 1.9, 0), 13, 8, 0, 0.16, 0.06), 2.2);
  await Promise.all([tween(0.8, (t) => { boxes.forEach((b, i) => b.position.y = 12 * (1 - t)); }, outBack), tween(0.8, (t) => { gaz.position.x = x0 * (1 - t); gaz.position.z = 5 * t; })]); audio.fx('drum'); G.shake = 0.4;
  let home = 1;
  for (let r = 0; r < 2; r++) {
    ui.task(r ? 'Ancora, più veloce!' : 'Segui il pacco giusto', r, 2); const B = boxes[home]; boxes.forEach((b) => { b.name = b === B ? 'right' : ''; });
    // entra nel pacco
    const from = gaz.position.clone(); gaz.visible = true; await tween(0.35, (t) => { B.lid.position.y = 2.32 + t * 2.4; });
    await tween(0.8, (t) => { gaz.position.lerpVectors(from, B.position, t); gaz.position.y = Math.sin(t * Math.PI) * 4.2 + t * 0.4; gaz.scale.setScalar(1 - t * 0.55); }); gaz.visible = false; audio.fx('pop'); await tween(0.3, (t) => { B.lid.position.y = 2.32 + (1 - t) * 2.4; });
    for (let n = 0; n < (r ? 8 : 5); n++) { const i = Math.floor(Math.random() * 3), j = (i + 1 + Math.floor(Math.random() * 2)) % 3, a = boxes[i], b = boxes[j], ax = a.position.x, bx = b.position.x; audio.fx('tap'); await tween(r ? 0.4 : 0.58, (t) => { a.position.x = ax + (bx - ax) * t; b.position.x = bx + (ax - bx) * t; a.position.z = Math.sin(t * Math.PI) * 2.2; b.position.z = -Math.sin(t * Math.PI) * 2.2; }); }
    ui.task('Dov’è finita?', r, 2); ui.hint(() => tween(0.6, (t) => { B.rotation.z = Math.sin(t * 25) * 0.07 * (1 - t); }));
    for (;;) { const o = await tapOf(boxes); if (o === B) break; audio.fx('bad'); ui.toast('Vuoto! Riprova'); await tween(0.7, (t) => { o.lid.position.y = 2.32 + Math.sin(t * Math.PI) * 1.4; }); }
    ui.hint(null); gaz.position.copy(B.position); gaz.visible = true; audio.fx('good'); burst(B.position.clone().setY(3), 60);
    tween(0.4, (t) => { B.lid.position.y = 2.32 + Math.sin(t * Math.PI) * 3; }); const bx = B.position.x;
    await tween(0.8, (t) => { gaz.scale.setScalar(0.45 + 0.55 * t); gaz.position.set(bx * (1 - t), Math.sin(t * Math.PI) * 4, 5 * t); }); ui.toast(r ? 'Presa!' : 'Trovata!'); await wait(0.6);
  }
  ui.task(''); shot(frame(V3(0, 1.8, 5), 5, 5, 0.35, 0.08, 0.1), 2); const G2 = M.sunglasses(); gaz.head.add(G2); await tween(0.7, (t) => { G2.position.y = 1.5 * (1 - t); }); audio.fx('pop'); await wait(1.4);
  return () => { ticks.delete(upd); scene.remove(g); };
}

// 5. Anagramma con le palline di Natale
export async function anagram(letters) {
  const WORD = 'GAZZELLE', g = new THREE.Group(); scene.add(g); g.position.set(0, 0, -9);
  const cols = ['#b81d2c', '#1f6a4b', '#c98a1e', '#29508f'];
  const two = camera.aspect < 0.8;
  const slot = (i) => V3((i - 3.5) * 1.5, 7.3 - 0.35 * Math.cos((i - 3.5) / 3.5 * 1.3), 0), rest = (i) => (two ? V3((i % 4 - 1.5) * 2.1, i < 4 ? 4.3 : 2.5, 0) : V3((i - 3.5) * 1.6, 3.6, 0));
  const wire = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => slot(i - 0.5).add(V3(0, 0.85, 0)))); const k = new M.Kit().add(new THREE.TubeGeometry(wire, 40, 0.04, 6), '#f2b84b', { k: 'g' });
  for (let i = 0; i < 8; i++) k.add(new THREE.TorusGeometry(0.66, 0.03, 8, 36), '#ffcf70', { p: slot(i).toArray(), k: 'e', i: 1.2 }); g.add(k.build());
  const balls = letters.map((l, i) => { const b = M.bauble(l, cols[i % 4]); b.home = i; b.scale.setScalar(two ? 1.15 : 1.05); b.position.copy(rest(i)).setY(16); g.add(b); return b; });
  const S = Array(8).fill(null); const fly = (b, to) => { const a = b.position.clone(); return tween(0.45, (t) => { b.position.lerpVectors(a, to, t); b.position.z = Math.sin(t * Math.PI) * 1.8; }); };
  const upd = (dt, t) => balls.forEach((b, i) => { b.rotation.z = Math.sin(t * 1.6 + i) * 0.07; }); ticks.add(upd);
  shot(frame(V3(0, 5.6, -9), 13, 12, 0, 0.02, 0.1), 2);
  for (let i = 0; i < 8; i++) { const b = balls[i], r = rest(i); tween(0.7, (t) => { b.position.y = 16 + (r.y - 16) * t; }, outBack); await wait(0.09); }
  await wait(0.8); ui.task('Appendi le lettere nell’ordine giusto: chi canta per te?');
  const helped = () => { let i = 0; while (i < 8 && S[i]?.letter === WORD[i]) i++; if (i > 7) return; for (let j = i; j < 8; j++) if (S[j]) { fly(S[j], rest(S[j].home)); S[j] = null; } const b = balls.find((o) => !S.includes(o) && o.letter === WORD[i]); S[i] = b; fly(b, slot(i)); audio.fx('bell', 'E4'); };
  let busy = false; ui.hint(() => { if (!busy) helped(); });
  await new Promise((res) => {
    const check = async () => {
      if (busy || S.includes(null)) return; busy = true; input.tap = null; await wait(0.6);
      if (S.map((b) => b.letter).join('') === WORD) { res(); return; }
      audio.fx('bad'); ui.toast('Suona strano… riprova'); await Promise.all(S.map((b, i) => tween(0.5, (t) => { b.position.x = slot(i).x + Math.sin(t * 25) * 0.15 * (1 - t); })));
      await Promise.all(S.map((b, i) => (b.letter === WORD[i] ? null : (S[i] = null, fly(b, rest(b.home)))))); busy = false; input.tap = tap;
    };
    const tap = (e) => { const b = pick(e, balls); if (!b || busy) return; const i = S.indexOf(b); if (i >= 0) { S[i] = null; fly(b, rest(b.home)); audio.fx('tap'); } else { const j = S.indexOf(null); S[j] = b; fly(b, slot(j)); audio.fx('bell', ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'][j]); } };
    input.tap = tap; const w = () => { if (!busy) check(); if (S.every(Boolean) && S.map((b) => b.letter).join('') === WORD && busy) ticks.delete(w); }; ticks.add(w);
  });
  ui.hint(null); ui.task(''); audio.fx('win'); balls.forEach((b) => { b.ball.material.emissiveIntensity = 1; });
  for (const b of S) { burst(b.getWorldPosition(V3()), 14, ['#ffcf70', '#fff', '#ff6a4a'], 4, 0.35, 1.2, 2); tween(0.35, (t) => { b.scale.setScalar(1.05 + Math.sin(t * Math.PI) * 0.35); }); await wait(0.12); }
  await wait(1.2);
  return () => tween(1, (t) => { g.position.y = 14 * t; }).then(() => { ticks.delete(upd); scene.remove(g); });
}

// Finale: pacco, concerto, biglietto
export async function concert(home) {
  shot(frame(V3(0, 8, -24), 19, 19, 0, 0.02, 0), 1.6);
  for (const w of shuffle([...home.windows])) { w.material.color.set('#ffb84f').multiplyScalar(1.1); audio.fx('tap'); await wait(0.07); }
  await wait(0.7);
  const box = M.giftBox(3.4, '#b81d2c', '#ffcf70'); box.position.set(0, 26, -12); box.name = 'gift'; scene.add(box); shot(frame(V3(0, 2.6, -12), 8, 8, 0, 0.12, 0.08), 2.2); await wait(0.5);
  await tween(0.9, (t) => { box.position.y = 26 * (1 - t); }, (t) => t * t); audio.fx('drum'); G.shake = 0.9; burst(V3(0, 0.4, -12), 60, ['#fff', '#cfe2ff'], 8, 0.5, 1, 3);
  await wait(0.5); ui.task('È per te. Toccalo tre volte per aprirlo'); let taps = 0;
  const wob = (dt, t) => { box.rotation.y = Math.sin(t * 2) * 0.05; }; ticks.add(wob);
  while (taps < 3) { await tapOf([box]); taps++; audio.fx('drum'); G.shake = 0.3 * taps; burst(V3(0, 3, -12), 25 * taps, ['#ffcf70', '#fff'], 5 + taps * 2, 0.4, 1, 3); const s = taps; await tween(0.35, (t) => { box.scale.set(1 + Math.sin(t * Math.PI) * 0.09 * s, 1 - Math.sin(t * Math.PI) * 0.13 * s, 1 + Math.sin(t * Math.PI) * 0.09 * s); }); }
  ui.task(''); ticks.delete(wob); const fl = $('#flash'); fl.style.opacity = 0.95; tween(1.4, (t) => { fl.style.opacity = 0.95 * (1 - t); });
  audio.play(null); audio.fx('thunder'); audio.fx('cheer'); audio.fx('win'); burst(V3(0, 3, -12), 320, ['#ffcf70', '#ff5a6a', '#7fd8ff', '#fff', '#c08aff'], 15, 0.6, 2.6, 5);
  tween(1.6, (t) => { box.lid.position.set(t * 6, 2.72 + Math.sin(t * Math.PI) * 9 - t * 2.5, t * -2); box.lid.rotation.set(t * 5, t * 3, t * 6.28); });
  // palco
  tween(0.6, (t) => { world.dim = 1 - 0.8 * t; }); home.windows.forEach((w, i) => w.material.color.set(['#ff5a78', '#5ac8ff', '#b06aff'][i % 3]).multiplyScalar(0.28)); home.children.forEach((c) => c.traverse((m) => { if (m.material?.isMeshBasicMaterial && m.material.map) m.material.color.setScalar(0.12); }));
  const gaz = M.makeDeer({ g: true }), gl = M.sunglasses(), mic = M.makeMic(); gaz.head.add(gl); gaz.rotation.y = Math.PI; gaz.position.set(0, 2.7, -12); gaz.base = 2.7; mic.position.set(0, 2.7, -10.3); mic.scale.setScalar(1.25); scene.add(gaz, mic);
  const beams = [], cg = new THREE.ConeGeometry(2.3, 26, 28, 1, true); cg.translate(0, -13, 0);
  const cl = ['#ff4a6a', '#ffb03a', '#5ac8ff', '#b06aff', '#ff4a6a', '#ffb03a'];
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(cl[i]) }, a: { value: 0 } }, vertexShader: 'varying float y; varying float f; void main(){ y=-position.y/26.; vec3 n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); f=abs(dot(n,normalize(-p.xyz))); gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform vec3 c; uniform float a; varying float y,f; void main(){ gl_FragColor=vec4(c*pow(f,1.8)*pow(1.-y,1.3)*a,1.); }' })); m.position.set((i - 2.5) * 5.2, 19, -19); scene.add(m); beams.push(m); }
  const spot = new THREE.SpotLight('#ffe2b0', 260, 40, 0.35, 0.6, 1.7); spot.position.set(3, 16, -1); spot.target = gaz; scene.add(spot);
  const crowd = new THREE.InstancedMesh(new M.Kit().add(new THREE.SphereGeometry(0.2, 12, 10), '#0b0a1c', { p: [0, 0.72, 0] }).add(new THREE.CapsuleGeometry(0.3, 0.7, 4, 10), '#0b0a1c').geo(), new THREE.MeshStandardMaterial({ color: '#0b0a1c', roughness: 1 }), 46), ph = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.26, 0.04), new THREE.MeshBasicMaterial({ color: new THREE.Color('#dff0ff').multiplyScalar(2.2) }), 46), mx = new THREE.Matrix4(), cw = Array.from({ length: 46 }, (_, i) => ({ x: (i % 23 - 11) * 0.85 + Math.random() * 0.4, z: -5.2 + Math.floor(i / 23) * 1.5, p: Math.random() * 6, h: Math.random() < 0.45 })); crowd.frustumCulled = ph.frustumCulled = false; scene.add(crowd, ph);
  let conf = 0;
  const upd = (dt, t) => {
    gaz.run(t * 0.9, 0.16); gaz.rotation.z = Math.sin(t * 4) * 0.05; gaz.head.rotation.x = 0.1 + Math.sin(t * 8) * 0.08;
    beams.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.9 + i * 1.1) * 0.42; b.rotation.x = Math.sin(t * 0.7 + i) * 0.18; b.material.uniforms.a.value = Math.min(0.5, b.material.uniforms.a.value + dt * 0.5) ; });
    cw.forEach((c, i) => { const y = 0.6 + Math.abs(Math.sin(t * 4 + c.p * 0.25)) * 0.28; mx.makeTranslation(c.x, y, c.z); crowd.setMatrixAt(i, mx); mx.makeTranslation(c.x + 0.4, c.h ? y + 1.15 : -5, c.z); ph.setMatrixAt(i, mx); }); crowd.instanceMatrix.needsUpdate = ph.instanceMatrix.needsUpdate = true;
    if ((conf -= dt) < 0) { conf = 0.05; emit((Math.random() - 0.5) * 24, 15, -14 + Math.random() * 8, (Math.random() - 0.5) * 2, -1, 0, cl[Math.floor(Math.random() * 6)], 0.4, 4, 0.6); }
  }; ticks.add(upd);
  gaz.scale.setScalar(1.3); shot(frame(V3(0, 4.6, -12), 7.6, 9.8, 0, 0.03, 0.02), 1.5); const S = window.CONFIG?.canzoneFinale; if (S) { const a = new Audio(S); a.volume = 0.9; a.muted = $('#mute').getAttribute('aria-pressed') === 'true'; a.play().catch(() => audio.play('jingle')); window.__song = a; } else audio.play('jingle', 0.6);
  await tween(0.8, (t) => { gaz.position.y = 2.7 * t; }); ui.toast('Gazzelle. Dal vivo.'); await wait(5.5);
}
