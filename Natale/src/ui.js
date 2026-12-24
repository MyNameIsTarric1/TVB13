// Interfaccia DOM: dialoghi, cartoline indizio, HUD.
export const $ = (s) => document.querySelector(s);
const vis = (e, on) => { e.classList.toggle('on', on); e.inert = !on; };
export const ui = {
  show: (s) => vis($(s), true), hide: (s) => vis($(s), false),
  click: (s) => new Promise((r) => $(s).addEventListener('click', r, { once: true })),
  // dialogo con testo che si scrive: primo tocco completa, secondo prosegue
  async say(text, btn = 'Avanti') {
    const box = $('#say'), p = $('#say p'), b = $('#say button'), shown = document.createElement('span'), ghost = document.createElement('span'), ch = [...text];
    ghost.className = 'g'; p.replaceChildren(shown, ghost); b.textContent = btn; box.classList.remove('done'); ui.show('#say'); b.focus({ preventScroll: true });
    let i = matchMedia('(prefers-reduced-motion:reduce)').matches ? ch.length : 0, id;
    const draw = () => { shown.textContent = ch.slice(0, i).join(''); ghost.textContent = ch.slice(i).join(''); if (i >= ch.length) { clearInterval(id); box.classList.add('done'); } };
    await new Promise((res) => {
      id = setInterval(() => { i = Math.min(ch.length, i + 2); draw(); }, 26); draw();
      b.onclick = () => { if (i < ch.length) { i = ch.length; draw(); } else { b.onclick = null; res(); } };
    });
    ui.hide('#say');
  },
  async chapter(n, title) {
    $('#chapter small').textContent = n; $('#chapter h2').textContent = title; ui.show('#chapter');
    setTimeout(() => ui.hide('#chapter'), 3000);
  },
  // istruzione corrente, con tacche di avanzamento facoltative (fatte, totale)
  task(t, done, total) {
    const e = $('#task'); if (!t) { e.classList.remove('on'); return; }
    const s = document.createElement('span'); s.textContent = t; e.replaceChildren(s);
    if (total) { const m = document.createElement('em'); for (let i = 0; i < total; i++) { const d = document.createElement('i'); d.className = i < done ? 'd' : i === done ? 'c' : ''; m.append(d); } e.append(m); }
    e.classList.add('on');
  },
  toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(ui._t); ui._t = setTimeout(() => e.classList.remove('on'), 2300); },
  async clue(n, art, text, letters) {
    $('#clue .num').textContent = `Indizio ${n} di 4`; $('#clue .art').innerHTML = ART[art]; $('#clue .txt').textContent = text;
    $('#clue .got').innerHTML = letters.map((l) => `<b>${l}</b>`).join(''); ui.show('#clue'); $('#clue button').focus({ preventScroll: true });
    await ui.click('#clue button'); ui.hide('#clue');
  },
  letters(list) { $('#letters').innerHTML = Array.from({ length: 8 }, (_, i) => `<i class="${list[i] ? 'full' : ''}">${list[i] || ''}</i>`).join(''); },
  hint(fn) { const b = $('#hint'); b.onclick = fn; vis(b, !!fn); },
};
const S = (p) => `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ART = {
  ear: S('<path d="M42 84c-10-12-14-22-14-34a30 30 0 0 1 60 0c0 20-20 22-20 38 0 12-16 16-24 6"/><path d="M44 52a14 14 0 0 1 28 0c0 10-12 10-12 20"/><path d="M98 34c6 10 6 22 0 32M108 26c9 15 9 33 0 48"/>'),
  mic: S('<rect x="44" y="14" width="32" height="54" rx="16"/><path d="M44 34h32M44 46h32M32 56c0 40 56 40 56 0M60 86v20M42 106h36"/>'),
  radio: S('<rect x="16" y="42" width="88" height="58" rx="10"/><path d="M34 42 88 16"/><circle cx="42" cy="71" r="15"/><path d="M70 60h22M70 71h22"/><circle cx="74" cy="86" r="4"/><circle cx="90" cy="86" r="4"/>'),
  horns: S('<path d="M50 62C44 44 32 34 42 12M70 62c6-18 18-28 8-50"/><path d="M46 46l9-3M42 36l9-4M74 46l-9-3M78 36l-9-4"/><path d="M44 62c0-8 32-8 32 0l-6 34c-2 12-18 12-20 0z"/><path d="M44 66 22 58c2 12 12 16 23 16M76 66l22-8c-2 12-12 16-23 16"/><path d="M52 74v3M68 74v3M56 98h8"/>'),
};
