/* Zeitraffer: spielt das aktuelle Projekt von der Anfrage bis zum Abbau im Schnelldurchlauf ab.
   Navigiert durch die Prozessschritte, spielt die Beladung und den Auf-/Abbau im 3D-Modell ab und
   blendet die Kommunikation aus dem Brain ein. Verändert keine Projektdaten: alles, was angefasst
   wird, wird beim Öffnen gesichert und beim Schließen wiederhergestellt. */
(window.EXT = window.EXT || []).push(A => {
const { $, esc, HOOK, d0, addD } = A, D = window.D;
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const BASE = 1200;                       // ms je Prozessschritt bei 1×
const DAY = 864e5;
const fdl = d => d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const fds = d => String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
const svg = p => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  tl: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>'),
  play: svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'),
  pause: svg('<path d="M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z" fill="currentColor"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  again: svg('<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5"/>')
};
const TYI = { 'E-Mail': '✉', Telefonat: '☎', Termin: '◷', Aufzeichnung: '●' };

let T = null; // laufende Sitzung

/* ---------- Zeitachse aus Soll-Terminen ---------- */
function timeline(p) {
  const f = (A.fairOf && p) ? A.fairOf(p) : D.FAIR;
  const fs = d0(f.start), fe = d0(f.end || f.start), fa = d0(f.aufbau || f.start), t1 = d0(f.abbauEnd || f.end || f.start);
  const plan = s => A.planDate && p ? A.planDate(p, s) : addD(fs, Math.round(s.wk * 7));
  const L = A.LP && (A.LP.loads[A.S.loadIdx || 0] || A.LP.loads[0]);
  const nBox = L ? L.placed.length : 0;
  const segs = [];
  for (const s of D.STEPS) {
    let d = plan(s);
    if (s.id === 'aufbau') d = fa;
    if (s.id === 'vorort') d = fs;
    if (d > fe) continue;                                 // Abrechnung liegt nach dem Abbau
    const prev = segs[segs.length - 1];
    if (prev && d < prev.d) d = new Date(prev.d);
    const dur = s.id === 'logistik' ? Math.max(2400, Math.min(8000, nBox * 320)) : s.id === 'aufbau' ? 5500 : s.id === 'vorort' ? 2400 : BASE;
    segs.push({ id: s.id, title: s.title, ph: s.ph, d, dur });
  }
  const ab = addD(fe, 1);
  if (ab < t1) segs.push({ id: 'aufbau', mode: 'abbau', title: 'Abbau & Rücktransport', ph: 'p6', d: ab, dur: 4500 });
  const t0 = segs.length ? segs[0].d : addD(fs, -280);
  let u = 0;
  segs.forEach((g, i) => { g.e = i < segs.length - 1 ? segs[i + 1].d : t1; if (g.e <= g.d && i === segs.length - 1) g.e = addD(g.d, 1); g.u0 = u; u += g.dur; });
  return { f, p, fs, fe, fa, t0, t1: segs.length ? segs[segs.length - 1].e : t1, segs, U: u };
}
const X = d => Math.max(0, Math.min(1, (d - T.tl.t0) / (T.tl.t1 - T.tl.t0)));
function at(u) {
  const S = T.tl.segs; let k = S.length - 1;
  for (let i = 0; i < S.length; i++) if (u < S[i].u0 + S[i].dur) { k = i; break; }
  const g = S[k], fr = Math.max(0, Math.min(1, (u - g.u0) / g.dur));
  return { k, g, fr, date: new Date(g.d.getTime() + fr * (g.e - g.d)) };
}
function fromX(x) {
  const date = T.tl.t0.getTime() + x * (T.tl.t1 - T.tl.t0), S = T.tl.segs;
  let k = 0; S.forEach((g, i) => { if (g.d.getTime() <= date && g.e > g.d) k = i; });
  const g = S[k], fr = g.e > g.d ? Math.max(0, Math.min(1, (date - g.d) / (g.e - g.d))) : 0;
  return x >= 1 ? T.tl.U : g.u0 + fr * g.dur;
}

/* ---------- Zustand auf das Modell anwenden ---------- */
function apply(u, force) {
  const S = A.S, { g, fr } = at(u), now = performance.now();
  const auf = g.id === 'aufbau' ? (g.mode === 'abbau' ? 100 - Math.round(fr * 10) * 10 : Math.round(fr * 10) * 10) : null;
  if (S.step !== g.id && (g.id !== T.navStep || now - T.navAt > 600)) {
    if (auf != null) S.aufT = auf;
    T.navStep = g.id; T.navAt = now; T.lastBuild = now;
    history.replaceState(null, '', '#' + g.id);
    A.go(g.id);
    place(); force = true;
  }
  if (S.step !== g.id) return;
  if (!force && now - T.lastBuild < 140) return;
  if (g.id === 'logistik' && A.LP) {
    const L = A.LP.loads[S.loadIdx || 0] || A.LP.loads[0], n = L.placed.length;
    const want = Math.min(n, Math.round(fr * n));
    if (S.loadStep !== want) { S.loadStep = want; T.lastBuild = now; A.renderPanel(); A.build3d(); }
  }
  if (auf != null && S.aufT !== auf) { S.aufT = auf; T.lastBuild = now; A.renderPanel(); A.build3d(); }
}

/* ---------- Oberfläche ---------- */
function phase(id) { return (D.PHASES || []).find(x => x.id === id) || { name: '', color: '#ff4f00' }; }
function build() {
  const { tl } = T, p = tl.p, f = tl.f;
  const el = document.createElement('div');
  el.id = 'tl'; el.className = 'tlx' + (RM.matches ? ' tl-rm' : '');
  const phs = [];
  tl.segs.forEach((g, i) => { const last = phs[phs.length - 1]; if (!last || last.ph !== g.ph) phs.push({ ph: g.ph, a: g.d, b: g.e }); else last.b = g.e; });
  const ticks = tl.segs.filter(g => !g.mode).map(g => `<i class="tl-tick" style="left:${(X(g.d) * 100).toFixed(2)}%" title="${esc(g.title)} · ${fds(g.d)}"></i>`).join('');
  el.innerHTML = `
  <div class="tl-card tl-intro" role="dialog" aria-label="Zeitraffer – Titel">
    <small class="tl-kick">${IC.tl} Zeitraffer</small>
    <h2>${esc(p ? p.customer : 'Projekt')}</h2>
    <p>${esc(f.name)}${f.venue ? ' · ' + esc(f.venue) : ''}</p>
    <p class="tl-range">Anfrage ${fds(tl.t0)} → Abbau ${fds(tl.t1)}${p ? ' · ' + esc(p.id) : ''}</p>
    ${RM.matches ? '<p class="tl-hint">Mit ▶ abspielen oder die Zeitachse ziehen.</p>' : ''}
  </div>
  <div class="tl-card tl-end" role="dialog" aria-label="Zeitraffer – Ende" hidden>
    <small class="tl-kick">${IC.tl} Zeitraffer</small>
    <h2>Messe abgebaut · Abrechnung folgt</h2>
    <p class="tl-sum"></p>
    <div class="tl-row"><button class="btn sm" data-tl="again">${IC.again} Nochmal ansehen</button><button class="btn sm pri" data-tl="close">Zeitraffer schließen</button></div>
  </div>
  <div class="tl-bar" role="region" aria-label="Zeitraffer-Steuerung">
    <div class="tl-top">
      <button class="tl-play" data-tl="play" aria-label="Abspielen">${IC.play}</button>
      <div class="tl-speed" role="group" aria-label="Geschwindigkeit"><button data-tl="s1" aria-pressed="true">1×</button><button data-tl="s2" aria-pressed="false">2×</button></div>
      <div class="tl-now"><b class="tl-date"></b><span class="tl-step"></span></div>
      <span class="tl-ph"></span><span class="tl-cd"></span>
      <button class="tl-x" data-tl="close" aria-label="Zeitraffer schließen (Esc)" title="Schließen (Esc)">${IC.close}</button>
    </div>
    <div class="tl-track">
      <div class="tl-phs">${phs.map(x => { const c = phase(x.ph); return `<i style="left:${(X(x.a) * 100).toFixed(2)}%;width:${Math.max(0.3, (X(x.b) - X(x.a)) * 100).toFixed(2)}%;background:${c.color}" title="${esc(c.name)}"></i>`; }).join('')}</div>
      <i class="tl-fair" style="left:${(X(tl.fa) * 100).toFixed(2)}%;width:${((X(tl.t1) - X(tl.fa)) * 100).toFixed(2)}%" title="Aufbau, Messe und Abbau"></i>
      ${ticks}
      <i class="tl-fill"></i>
      <input class="tl-range-in" type="range" min="0" max="1000" step="1" value="0" aria-label="Zeitachse von der Anfrage bis zum Abbau">
    </div>
    <ul class="tl-tick-list" aria-label="Kommunikation aus dem Brain"></ul>
  </div>`;
  document.body.append(el);
  T.el = el;
  const q = s => el.querySelector(s);
  T.ui = { play: q('.tl-play'), date: q('.tl-date'), step: q('.tl-step'), ph: q('.tl-ph'), cd: q('.tl-cd'), range: q('.tl-range-in'), fill: q('.tl-fill'), list: q('.tl-tick-list'), intro: q('.tl-intro'), end: q('.tl-end'), sum: q('.tl-sum'), s1: q('[data-tl=s1]'), s2: q('[data-tl=s2]') };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-tl]'); if (!b) return;
    const a = b.dataset.tl;
    if (a === 'play') toggle();
    else if (a === 'close') close();
    else if (a === 'again') { T.u = 0; T.evN = -1; play(); }
    else if (a === 's1' || a === 's2') { T.speed = a === 's1' ? 1 : 2; T.ui.s1.setAttribute('aria-pressed', T.speed === 1); T.ui.s2.setAttribute('aria-pressed', T.speed === 2); }
  });
  T.ui.range.addEventListener('input', () => {
    hideCards();
    T.u = fromX(+T.ui.range.value / 1000); T.scrub = true;
    apply(T.u, true); paint(); T.scrub = false;
  });
  T.ui.range.addEventListener('change', () => { apply(T.u, true); paint(); });
}
function place() {
  if (!T) return;
  const st = $('#stage'), r = st && st.getBoundingClientRect();
  const ok = r && r.width > 420 && r.height > 200;
  T.el.style.setProperty('--tl-l', (ok ? r.left : 0) + 'px');
  T.el.style.setProperty('--tl-w', (ok ? r.width : innerWidth) + 'px');
  T.el.style.setProperty('--tl-t', (ok ? r.top : 0) + 'px');
  T.el.style.setProperty('--tl-h', (ok ? r.height : innerHeight) + 'px');
}
function countdown(d) {
  const { fa, fs, fe } = T.tl;
  if (d < fa) { const n = Math.ceil((fs - d) / DAY); return n > 20 ? `noch ${Math.round(n / 7)} Wochen bis Messebeginn` : `noch ${n} Tage bis Messebeginn`; }
  if (d < fs) return 'Aufbau in der Halle';
  if (d < addD(fe, 1)) return `Messe läuft · Tag ${Math.floor((d - fs) / DAY) + 1}`;
  return 'Abbau und Rücktransport';
}
function paint() {
  const { g, date } = at(T.u), ui = T.ui, x = X(date);
  if (!T.scrub) ui.range.value = Math.round(x * 1000);
  ui.range.setAttribute('aria-valuetext', fdl(date) + ' – ' + g.title);
  ui.fill.style.width = (x * 100).toFixed(2) + '%';
  const dt = fdl(date); if (ui.date.textContent !== dt) ui.date.textContent = dt;
  if (T.segK !== g) {
    T.segK = g; const c = phase(g.ph);
    ui.step.textContent = g.title;
    ui.ph.textContent = c.name; ui.ph.style.setProperty('--c', c.color);
  }
  const cd = countdown(date); if (ui.cd.textContent !== cd) ui.cd.textContent = cd;
  const n = T.evs.filter(e => e.t <= date).length;
  if (n !== T.evN) {
    const fresh = n > T.evN && T.evN >= 0;
    T.evN = n;
    ui.list.innerHTML = T.evs.slice(Math.max(0, n - 3), n).reverse().map((e, i) =>
      `<li class="${i === 0 && fresh ? 'new' : ''}"><span class="tl-ty" title="${esc(e.type)}">${TYI[e.type] || '•'}</span><time>${fds(e.t)}</time><b>${esc(e.title)}</b><span class="tl-sm">${esc(e.sum || '')}</span></li>`).join('') ||
      '<li class="tl-empty">Noch keine Kommunikation – die Anfrage kommt gleich.</li>';
  }
}
function hideCards() { T.ui.intro.hidden = true; T.ui.end.hidden = true; clearTimeout(T.introT); }
function setPlayBtn() { const p = T.playing; T.ui.play.innerHTML = p ? IC.pause : IC.play; T.ui.play.setAttribute('aria-label', p ? 'Pause' : 'Abspielen'); }
function frame(ts) {
  if (!T || !T.playing) return;
  const dt = T.last ? Math.min(100, ts - T.last) : 0; T.last = ts;
  T.u = Math.min(T.tl.U, T.u + dt * T.speed);
  apply(T.u, T.u >= T.tl.U); paint();
  if (T.u >= T.tl.U) { pause(); showEnd(); return; }
  T.raf = requestAnimationFrame(frame);
}
function play() {
  if (!T) return;
  hideCards();
  if (T.u >= T.tl.U) { T.u = 0; T.evN = -1; }
  T.playing = true; T.last = 0; setPlayBtn();
  cancelAnimationFrame(T.raf); T.raf = requestAnimationFrame(frame);
}
function pause() { if (!T) return; T.playing = false; cancelAnimationFrame(T.raf); setPlayBtn(); }
function toggle() { T && (T.playing ? pause() : play()); }
function showEnd() {
  const st = T.tl.segs.filter(g => !g.mode).length, wk = Math.round((T.tl.t1 - T.tl.t0) / DAY / 7);
  T.ui.sum.textContent = `${st} Prozessschritte · ${wk} Wochen · ${T.evs.length} Kontakte mit dem Kunden im Brain`;
  T.ui.end.hidden = false;
  T.ui.end.querySelector('[data-tl=close]').focus();
}

/* ---------- Öffnen / Schließen ---------- */
function snapshot() {
  const S = A.S;
  return { S, hash: location.hash, step: S.step, loadStep: S.loadStep, aufT: S.aufT, done: JSON.parse(JSON.stringify(S.done || {})), modelled: S.modelled, sel: S.sel, loadIdx: S.loadIdx, pinMode: S.pinMode, scroll: ($('#panel') || {}).scrollTop || 0 };
}
function restoreFields(z) {
  const S = z.S;
  S.loadStep = z.loadStep; S.aufT = z.aufT; S.done = z.done; S.modelled = z.modelled; S.sel = z.sel; S.loadIdx = z.loadIdx; S.pinMode = z.pinMode;
}
function onKey(e) {
  if (document.querySelector('#cmdk:not([hidden])')) return;
  if (!T) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
  if ((e.key === ' ' || e.key === 'k') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.matches('input:not([type=range]),textarea,select,button,[contenteditable]')) { e.preventDefault(); e.stopImmediatePropagation(); toggle(); }
}
function onUnload() { if (!T) return; const z = T.snap; restoreFields(z); z.S.step = z.step; history.replaceState(null, '', z.hash || '#' + z.step); A.keep(); }
(A.HOOK.beforeSwitch = A.HOOK.beforeSwitch || []).push(() => close());
function open(opts = {}) {
  if (T) { if (opts.play) play(); return A.timelapse; }
  const p = A.cur ? A.cur() : null;
  if (!D || !D.STEPS) return A.timelapse;
  T = { snap: snapshot(), u: 0, speed: 1, playing: false, evN: -1, navStep: null, navAt: 0, lastBuild: 0, prevFocus: document.activeElement };
  T.tl = timeline(p);
  if (!T.tl.segs.length) { T = null; A.toast('Für dieses Projekt gibt es keine Soll-Termine.'); return A.timelapse; }
  let ev = [];
  try { ev = p && A.comm ? A.comm.events(p) : []; } catch (e) { ev = []; }
  T.evs = ev.map(e => ({ ...e, t: d0(e.d) })).sort((a, b) => a.t - b.t);
  document.body.classList.add('tl-on');
  build(); place();
  apply(0, true); place(); paint();
  addEventListener('keydown', onKey, true);
  addEventListener('resize', place);
  addEventListener('beforeunload', onUnload);
  T.ui.play.focus();
  const auto = opts.play !== false && !RM.matches;
  if (auto) T.introT = setTimeout(() => T && !T.playing && play(), 2600);
  else if (opts.play && RM.matches) play();
  return A.timelapse;
}
function close() {
  if (!T) return;
  const z = T.snap, el = T.el, focus = T.prevFocus;
  cancelAnimationFrame(T.raf); clearTimeout(T.introT);
  removeEventListener('keydown', onKey, true);
  removeEventListener('resize', place);
  removeEventListener('beforeunload', onUnload);
  T = null;
  el && el.remove();
  document.body.classList.remove('tl-on');
  if (A.S === z.S) {
    history.replaceState(null, '', z.hash || '#' + z.step);
    A.go(z.step);               // zurück zum Schritt, auf dem der Nutzer war
    restoreFields(z);
    A.render();
    const pn = $('#panel'); if (pn) pn.scrollTop = z.scroll;
  } else restoreFields(z);
  if (focus && focus.isConnected && focus.focus) focus.focus();
}

A.timelapse = { open, close, play: () => (T ? play() : open({ play: true })), pause, get active() { return !!T; } };
HOOK.act.timelapse = () => open();

/* ---------- Einstiege: Befehlspalette und 3D-Werkzeugleiste ---------- */
(A.paletteExtra = A.paletteExtra || []).push(add => {
  add('Aktionen', 'Zeitraffer des Projekts abspielen', 'Von der Anfrage bis zum Abbau · Esc beendet', IC.tl, () => setTimeout(() => open(), 60));
});
function vtBtn() {
  const vt = $('#vtools');
  if (!vt || T || document.body.dataset.view !== 'step' || vt.querySelector('.tl-seg')) return;
  const d = document.createElement('div');
  d.className = 'seg tl-seg';
  d.innerHTML = `<button data-act="timelapse" title="Projekt im Zeitraffer abspielen" aria-label="Zeitraffer des Projekts abspielen">${IC.tl}<span>Zeitraffer</span></button>`;
  vt.append(d);
}
HOOK.render.push(vtBtn);
const vt = $('#vtools');
if (vt && window.MutationObserver) new MutationObserver(vtBtn).observe(vt, { childList: true });
HOOK.render.push(() => { if (T && A.S !== T.snap.S) close(); });
});
