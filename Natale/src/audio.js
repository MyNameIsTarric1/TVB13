// Musica ed effetti sintetizzati (canti natalizi di pubblico dominio).
let ac, out, verb, music, timer, current, muted = false;
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const hz = (s) => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); return 440 * 2 ** ((N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] - 4) * 12 - 9) / 12); };

const SONGS = {
  silent: { bpm: 84, bar: 3, mel: 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 C4:6', ch: 'C C C C G G C C F F C C F F C C G G C C C G C C' },
  jingle: { bpm: 176, bar: 4, mel: 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4', ch: 'C C C C F C G G C C C C F C G C' },
  deck: { bpm: 168, bar: 4, mel: 'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1 E4:.5 F#4:.5 G4:1 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4:1 D4:1 C4:2', ch: 'C C G C C C G C G C C G C C F C' },
  bells: { bpm: 168, bar: 3, mel: Array(4).fill('Bb4:1 A4:.5 Bb4:.5 G4:1').join(' ') + ' ' + Array(4).fill('D5:1 C5:.5 D5:.5 Bb4:1').join(' ') + ' ' + Array(4).fill('Bb4:1 A4:.5 Bb4:.5 G4:1').join(' '), ch: 'Gm F Eb D Gm F Eb D Gm F Eb D' },
  adeste: { bpm: 104, bar: 4, mel: 'C4:1 C4:2 G3:1 C4:1 D4:2 G3:2 E4:1 D4:1 E4:1 F4:1 E4:2 D4:1 C4:1 C4:2 B3:1 A3:1 B3:1 C4:1 D4:1 E4:1 B3:2 A3:1.5 G3:.5 G3:3 G4:2 F4:1 E4:1 F4:2 E4:2 D4:1 E4:1 C4:1 D4:1 B3:1.5 A3:.5 G3:1 C4:1 C4:1 B3:1 C4:1 D4:1 C4:2 G3:1 E4:1 E4:1 D4:1 E4:1 F4:1 E4:2 D4:1 E4:1 F4:1 E4:1 D4:1 C4:1 B3:2 C4:1 F4:1 E4:2 D4:1.5 C4:.5 C4:4', ch: 'C G C C G G G G C G G C G C C G C C' },
};
const CH = { C: ['C3', 'E3', 'G3'], F: ['F2', 'A3', 'C4'], G: ['G2', 'B3', 'D4'], Gm: ['G2', 'Bb3', 'D4'], Eb: ['Eb3', 'G3', 'Bb3'], D: ['D3', 'F#3', 'A3'] };

export function start() {
  if (ac) { ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.8;
  const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
  const len = ac.sampleRate * 2.4, ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
  verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = 0.3; verb.connect(vg); vg.connect(out);
  music = ac.createGain(); music.gain.value = 0.5; music.connect(out); music.connect(verb);
}
export const setMuted = (m) => { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.05); };
export const pause = (p) => { if (ac) p ? ac.suspend() : ac.resume(); };

function tone(f, t, dur, vol, type = 'sine', dest = out, attack = 0.004) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o;
}
function chime(f, t, vol = 0.2, dest = out) { tone(f, t, 1.5, vol, 'sine', dest); tone(f * 2, t, 0.8, vol * 0.35, 'sine', dest); tone(f * 4.07, t, 0.3, vol * 0.18, 'sine', dest); if (dest !== music) tone(f, t, 1.4, vol * 0.7, 'sine', verb); }
function noise(t, dur, vol, type, freq, q = 1, dest = out, attack = 0.005) {
  const n = ac.sampleRate * dur, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t); return f;
}

export function play(name, vol = 0.5) {
  if (!ac) return; clearInterval(timer);
  music.gain.setTargetAtTime(0, ac.currentTime, 0.15); if (!name) { current = null; return; }
  const S = SONGS[name], b = 60 / S.bpm; current = name;
  const mel = S.mel.split(' ').map((x) => { const [n, d] = x.split(':'); return [n, +d]; }), ch = S.ch.split(' ');
  let t = ac.currentTime + 0.5, i = 0, mt = t, ct = t, c = 0;
  music.gain.setTargetAtTime(vol, t, 0.3);
  const tick = () => {
    const end = ac.currentTime + 1;
    if (mt < ac.currentTime - 0.5) { mt = ct = ac.currentTime + 0.1; i = c = 0; }
    while (mt < end) { const [n, d] = mel[i]; chime(hz(n) * 2, mt, 0.13, music); mt += d * b; if (++i >= mel.length) { i = 0; } }
    while (ct < end) {
      const [r, x, y] = CH[ch[c % ch.length]]; tone(hz(r), ct, b * S.bar * 1.2, 0.17, 'triangle', music, 0.02);
      for (let q = 1; q < S.bar; q++) for (const z of [x, y]) tone(hz(z), ct + q * b, b * 1.4, 0.05, 'triangle', music, 0.01);
      for (let q = 0; q < S.bar; q++) noise(ct + q * b, 0.09, 0.035, 'highpass', 7500, 1, music);
      ct += b * S.bar; c++;
    }
  };
  tick(); timer = setInterval(tick, 250);
}
const now = () => ac.currentTime + 0.01;
const sfx = {
  bell: (n) => { chime(hz(n) * 2, now(), 0.34); },
  tap: () => tone(620, now(), 0.12, 0.12, 'triangle'),
  bad: () => { tone(196, now(), 0.35, 0.2, 'triangle'); tone(185, now() + 0.12, 0.4, 0.2, 'triangle'); },
  good: () => ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => chime(hz(n), now() + i * 0.09, 0.2)),
  win: () => ['G4', 'C5', 'E5', 'G5', 'E5', 'G5', 'C6'].forEach((n, i) => chime(hz(n), now() + i * 0.12, 0.24)),
  jingle: () => { for (let i = 0; i < 6; i++) { noise(now() + i * 0.11, 0.13, 0.12, 'highpass', 6500); tone(3300 + (i % 2) * 420, now() + i * 0.11, 0.16, 0.025); } },
  thunder: () => { const f = noise(now(), 2.2, 0.8, 'lowpass', 260); f.frequency.exponentialRampToValueAtTime(50, now() + 2); },
  whoosh: () => { const f = noise(now(), 0.8, 0.3, 'bandpass', 500, 1.4, out, 0.2); f.frequency.exponentialRampToValueAtTime(2400, now() + 0.5); },
  pop: () => { const o = tone(240, now(), 0.16, 0.25); o.frequency.exponentialRampToValueAtTime(760, now() + 0.1); },
  drum: () => { const o = tone(120, now(), 0.45, 0.6); o.frequency.exponentialRampToValueAtTime(42, now() + 0.3); },
  cheer: () => { for (let i = 0; i < 5; i++) noise(now() + i * 0.35, 3.5, 0.13, 'bandpass', 900 + i * 260, 0.7, out, 0.8); for (let i = 0; i < 6; i++) { const o = tone(900 + Math.random() * 500, now() + 0.4 + Math.random() * 2, 0.5, 0.025); o.frequency.linearRampToValueAtTime(1800 + Math.random() * 500, now() + 2.6); } },
};
const MEL = SONGS.jingle.mel.split(' ').map((x) => x.split(':')[0]); let mi = 0;
export const pickup = () => { if (ac) chime(hz(MEL[mi++ % MEL.length]) * 2, now(), 0.2); };
export const fx = (n, a) => { if (ac) sfx[n](a); };
let hiss;
export function radio(v) { // fruscio della radio, 0 = spento
  if (!ac) return;
  if (!hiss) { const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; s.loop = true; hiss = ac.createGain(); hiss.gain.value = 0; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; s.connect(f); f.connect(hiss); hiss.connect(out); s.start(); }
  hiss.gain.setTargetAtTime(v * 0.09, ac.currentTime, 0.08);
}
