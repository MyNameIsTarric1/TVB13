import { $, ui } from './ui.js';
import * as audio from './audio.js';
import * as M from './models.js';
import { SEG } from './world.js';
import { G, V3, world, convoy, anchor, wait, tween, ticks, shot, frame, setHood, chase, fly, begin, debug, camera } from './engine.js';
import { makeQuartiere, END, MARKS } from './quartiere.js';
import * as stage from './stages.js';

const CFG = window.CONFIG || {}, nome = (CFG.nome || '').trim();
const KEY = 'missione-natale'; const store = { get: () => { try { return +localStorage.getItem(KEY) || 0; } catch { return 0; } }, set: (v) => { try { localStorage.setItem(KEY, v); } catch { /* navigazione privata */ } } };
const LET = [['L', 'E'], ['Z', 'A'], ['E', 'Z'], ['L', 'G']];
let home;

function give(i) { G.letters.push(...LET[i]); ui.letters(G.letters); store.set(i + 1); }
const wave = (on) => { const a = convoy.santa.arms[1]; const f = (dt, t) => { a.rotation.set(Math.PI - 0.2, 0, 0.55 + Math.sin(t * 7) * 0.35); }; if (on) { wave.f = f; ticks.add(f); } else { ticks.delete(wave.f); a.rotation.set(1.05, 0, 0.12); } };

// Solo prima del primo volo: scheda animata, poi un promemoria finche' non guida davvero
let taught = false;
async function tutorial() {
  if (taught) return; taught = true;
  shot(chase, 2.6); ui.show('#how'); $('#how button').focus({ preventScroll: true }); await ui.click('#how button'); ui.hide('#how');
  G.steer = 0; ui.show('#cue'); let t = 0;
  const f = (dt) => { t += dt; if (G.steer > 6 || t > 15) { ticks.delete(f); ui.hide('#cue'); } }; ticks.add(f);
}

const legs = [
  async () => { // Polo Nord
    ui.chapter('Capitolo 1', 'Polo Nord'); shot(frame(V3(0, 2.6, -1), 8, 6.5, Math.PI - 0.55, 0.12, 0.14), 1.3); wave(true); await wait(2.6);
    await ui.say(`${nome ? `${nome}, meno` : 'Meno'} male che ci sei! È la notte di Natale e devo fare un’ultima consegna, la più importante: Via Val di Lanzo, Roma.`);
    await ui.say('Il pacco è misterioso anche per me: l’etichetta si è strappata e le sue otto lettere sono volate via lungo il percorso. Aiutami a ritrovarle e scoprirai che cos’è.');
    wave(false); await ui.say('Primo guaio: le renne dormono in piedi. Si svegliano solo con la loro canzone preferita. Ci pensi tu alle campane?', 'Pronta');
    audio.play(null); await stage.bells(); audio.play('jingle', 0.4); shot(frame(V3(0, 2.4, -5), 13, 7, 2.5, 0.16, 0.1), 2); audio.fx('jingle'); await wait(1.6);
    give(0); await ui.clue(1, 'ear', 'Non si indossa.\nNon si mangia.\nSi ascolta.', LET[0]);
    await tutorial(); await fly(SEG, { onHalf: () => ui.chapter('Capitolo 2', 'I fiordi della Norvegia') });
  },
  async () => { // Fiordi
    audio.play('silent', 0.4); await wait(0.6);
    await ui.say('Che meraviglia… ma con quest’aurora non riconosco più le stelle, e senza stelle non so da che parte sia Roma. Prova a girare il cielo.', 'Ci provo');
    await stage.stars(); give(1); await ui.clue(2, 'mic', 'Chi lo tiene in mano\nha migliaia di persone\nche cantano con lui.', LET[1]);
    audio.play('bells', 0.45); await tutorial(); await fly(SEG * 2, { onHalf: () => { ui.chapter('Capitolo 3', 'Bufera sulle Alpi'); tween(8, (t) => { world.storm = 0.75 * t; }); } });
  },
  async () => { // Alpi
    await wait(0.3); await ui.say('Non si vede a un palmo dal naso! Nemmeno da quello di Rudolph. Proviamo con la radio di bordo: serve qualcuno che la sintonizzi.', 'Dammi la radio');
    audio.play(null); await stage.radio(); give(2); await ui.clue(3, 'radio', 'È di Roma, come te.\nE le sue canzoni\nle conosci a memoria.', LET[2]);
    audio.play('deck', 0.42); await tutorial(); await fly(SEG * 3, { land: true, onHalf: () => ui.chapter('Capitolo 4', 'Le colline toscane') });
  },
  async () => { // Toscana
    await wait(0.3); await ui.say('Pausa biscotti. Aspetta un attimo… ho contato le renne di riserva e i conti non tornano. Qui c’è un’intrusa.', 'La trovo io');
    const clean = await stage.gazelle(); give(3); await ui.clue(4, 'horns', 'Da sola è una gazzella.\nMa il tuo regalo\nè al plurale.', LET[3]);
    clean(); audio.play('adeste', 0.45); await tutorial(); await fly(END, { land: true, marks: [[SEG * 3 + 420, () => ui.chapter('Ultimo capitolo', 'Roma')], [MARKS.ponte, () => ui.chapter('Ci siamo quasi', 'Ponte delle Valli')], [MARKS.piazza, () => ui.chapter('Riconosci?', 'Piazza Conca d’Oro')], [MARKS.via, () => ui.chapter('Casa tua', 'Via Val di Lanzo')]] });
  },
  async () => { // Via Val di Lanzo
    G.tx = -8.5; G.z = -4; shot(frame(V3(0, 7.5, -24), 20, 18, 0.12, 0.03, 0.13), 1.2); wave(true); await wait(2.2);
    await ui.say('Via Val di Lanzo. Ci siamo! Hai trovato tutte e otto le lettere dell’etichetta: rimettile in ordine e il pacco è tuo.', 'So già cos’è'); wave(false);
    const clean = await stage.anagram(G.letters); await clean(); await stage.concert(home); finale();
  },
];

function finale() {
  store.set(0); ui.hide('#hud'); $('#finale h2').textContent = CFG.titoloFinale || 'Buon Natale'; $('#finale .msg').textContent = CFG.messaggioFinale || ''; $('#finale .sign').textContent = CFG.firma || '';
  $('#finale .score').textContent = G.total ? `Note raccolte lungo il viaggio: ${G.notes} su ${G.total}` : ''; ui.show('#finale'); audio.fx('cheer');
  setTimeout(() => $('#ticket').classList.add('live'), 2600);
  const tilt = (x, y) => { $('#ticket').style.setProperty('--ry', x * 16 + 'deg'); $('#ticket').style.setProperty('--rx', -y * 12 + 'deg'); };
  $('#finale').addEventListener('pointermove', (e) => tilt(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5));
}

function fakeTicket() { // usato solo se manca la foto
  const c = $('#fake'), x = c.getContext('2d'), W = 1200, H = 560; $('#photo').hidden = true; c.hidden = false;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#7c0d1c'); g.addColorStop(0.55, '#c8303a'); g.addColorStop(1, '#f0923c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = 0.16; x.fillStyle = '#ffe3a0'; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(420, -60); const a = 0.25 + i * 0.3; x.lineTo(420 + Math.cos(a) * 1300, Math.sin(a) * 1300); x.lineTo(420 + Math.cos(a + 0.12) * 1300, Math.sin(a + 0.12) * 1300); x.fill(); } x.globalAlpha = 1;
  x.fillStyle = '#fff4e2'; x.fillRect(930, 0, 270, H); x.strokeStyle = '#7c0d1c'; x.setLineDash([10, 12]); x.lineWidth = 4; x.beginPath(); x.moveTo(930, 0); x.lineTo(930, H); x.stroke();
  x.fillStyle = '#fff4e2'; x.font = '600 40px Figtree'; x.fillText('Concerto dal vivo', 70, 110); x.font = '184px "Berkshire Swash"'; x.fillText('Gazzelle', 60, 320, 830); x.font = '500 38px Figtree'; x.fillText('Vale per cantare tutto, dalla prima all’ultima', 70, 450, 820);
  x.save(); x.translate(1085, H / 2); x.rotate(-Math.PI / 2); x.textAlign = 'center'; x.fillStyle = '#b81d2c'; x.font = '92px "Berkshire Swash"'; x.fillText('Per te', 0, 14); x.restore();
}

async function boot() {
  await Promise.all([document.fonts.load('40px "Berkshire Swash"'), document.fonts.load('600 40px Figtree')]).catch(() => {});
  anchor(M.makeVillage(), 0); anchor(M.makePisa(), 3010, -36); anchor(M.makeColosseum(), 3880, -43); const dome = anchor(M.makeDome(), 4120, 46); dome.rotation.y = -0.5; const hood = makeQuartiere(); setHood(hood); home = hood.home;
  const im = $('#photo'); im.onerror = fakeTicket; if (CFG.fotoBiglietto) im.src = CFG.fotoBiglietto; else fakeTicket();
  $('.over').textContent = nome ? `Per ${nome}` : 'Un regalo da giocare';
  const fs = $('#fs'); if (document.fullscreenEnabled) { fs.classList.add('ok'); fs.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})); }
  $('#intro').textContent = `${nome ? nome + ', Babbo' : 'Babbo'} Natale ha un pacco per te. Ma per farlo arrivare ha bisogno del tuo aiuto.`;
  ui.letters([]); for (const s of ['#hud', '#chapter', '#radio', '#say', '#clue', '#how', '#cue', '#finale', '#hint']) $(s).inert = true;
  shot(() => { const a = Math.PI + 0.62 + Math.sin(G.t * 0.12) * 0.18, tall = camera.aspect < 0.8, r = tall ? 19 : 17, c = tall ? 0 : 5.2; return [V3(Math.sin(a) * r, 3.4, -4 + Math.cos(a) * r), V3(-Math.cos(a) * c, tall ? -1.6 : 3, -4 + Math.sin(a) * c)]; }, 2, true);
  begin();
  $('#mute').onclick = (e) => { const b = e.currentTarget, m = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', m); b.setAttribute('aria-label', m ? 'Audio spento' : 'Audio acceso'); audio.setMuted(m); if (window.__song) window.__song.muted = m; };
  $('#again').onclick = () => { store.set(0); location.href = location.pathname; };
  const force = new URLSearchParams(location.search).get('cap'), saved = force ? Math.min(5, Math.max(1, +force || 1)) - 1 : store.get();
  const go = $('#go'); go.disabled = false; go.textContent = 'Inizia la missione'; if (saved > 0) $('#resume').hidden = false;
  const from = await new Promise((r) => { go.onclick = () => r(0); $('#resume').onclick = () => r(saved); });
  audio.start(); audio.play(['silent', 'silent', 'bells', 'deck', 'adeste'][from], 0.4); ui.hide('#title'); ui.show('#hud');
  if (from) { for (let i = 0; i < from; i++) G.letters.push(...LET[i]); ui.letters(G.letters); G.s = from === 4 ? END : SEG * from; G.y = G.ty = from < 3 ? 11 : 0; if (from === 2) world.storm = 0.75; }
  for (let i = from; i < 5; i++) await legs[i]();
}
window.__game = debug;
boot().catch((e) => { console.error(e); const b = $('#go'); b.textContent = 'Il tuo browser non riesce ad avviare il 3D'; });
