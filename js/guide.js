/* Ordnung und Hilfe: Einsteiger-/Profi-Modus, Tooltips, aufklappbare Abschnitte,
   Schublade rechts mit Hilfe, Prozessinstanz, Kontext, Notizen und Verlauf. */
(window.EXT = window.EXT || []).push(A => {
const { $, esc, HOOK, eur, d0, addD } = A, D = window.D, { PHASES, STEPS, LANES } = D;
const KEY = 'messe-ui-v1';
const ui = Object.assign({ mode: 'lern', folds: {}, notes: {}, hist: [], pin: false, tab: 'hilfe', doneAt: {}, seen: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ui)); } catch (e) {} };
const TODAY = d0(D.TODAY || new Date().toISOString().slice(0, 10));
const fdt = d => String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getFullYear()).slice(2);
const days = (a, b) => Math.round((b - a) / 864e5);
const isStep = id => STEPS.some(s => s.id === id);
const svg = p => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = { help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.9v.4M12 17.2h.01"/>'), pin: svg('<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>'), x: svg('<path d="M6 6l12 12M18 6 6 18"/>') };

/* ---------- Modus ---------- */
function setMode(m) {
  ui.mode = m; save();
  document.body.classList.toggle('pro', m === 'profi');
  document.querySelectorAll('[data-gmode]').forEach(b => b.classList.toggle('on', b.dataset.gmode === m));
  hideTip();
  if (m === 'profi') document.querySelectorAll('[data-tip-t]').forEach(el => { el.setAttribute('title', el.dataset.tip); delete el.dataset.tipT; });
}
document.body.classList.toggle('pro', ui.mode === 'profi');

/* ---------- Tooltips (nur Einsteiger) ---------- */
const tip = document.createElement('div'); tip.className = 'gtip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip);
let tipEl = null, tipT = 0;
function hideTip() { clearTimeout(tipT); tip.classList.remove('on'); tipEl = null; }
function showTip(e) {
  if (ui.mode === 'profi') return;
  const el = e.target.closest?.('[title],[data-tip]');
  if (el && el.hasAttribute('title')) { const t = el.getAttribute('title'); if (t) { el.dataset.tip = t; el.dataset.tipT = '1'; if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', t); } el.removeAttribute('title'); }
  if (!el || el === tipEl) return;
  hideTip(); if (!el.dataset.tip || el.closest('.cmdk')) return;
  tipEl = el;
  tipT = setTimeout(() => {
    if (tipEl !== el || !el.isConnected) return;
    tip.innerHTML = esc(el.dataset.tip); tip.classList.add('on');
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    let x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)), y = r.bottom + 8;
    if (y + h > innerHeight - 8) y = r.top - h - 8;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }, 350);
}
document.addEventListener('mouseover', showTip);
document.addEventListener('focusin', e => { if (e.target.matches?.(':focus-visible')) showTip(e); });
document.addEventListener('focusout', hideTip);
document.addEventListener('mouseout', e => { if (tipEl && !tipEl.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('mousedown', hideTip, true);
const AREA_TIP = { start: 'Alle Messeprojekte nach Status, mit 3D-Vorschau', cockpit: 'Auslastung von Fahrzeugen, Crews und Material sowie Kennzahlen', prozess: 'Prozesslandkarte: alle Schritte, Phasen und Beteiligten', kunden: 'CRM: Kunden, Ansprechpartner, Aktivitäten', angebote: 'Angebote erstellen, versenden und nachverfolgen', rechnungen: 'Rechnungen, E-Rechnung (XRechnung), Zahlungen und Mahnungen' };
function tagTips() {
  document.querySelectorAll('#gnav a').forEach(a => { const id = a.getAttribute('href').slice(1), em = a.querySelector('em'); if (AREA_TIP[id]) a.dataset.tip = AREA_TIP[id] + (em ? ' · ' + (em.dataset.tip || em.getAttribute('title') || '') : ''); });
}

/* ---------- Aufklappbare Abschnitte ---------- */
const HEAD = 'h2, .crmDetail h3';
function foldKey(h) { return A.S.step + '|' + ([...h.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() || h.textContent.trim()).slice(0, 60); }
const KEEP = '.btn.pri, .row:has(> .btn.pri), .row:has(> [data-act="accept"])';
function stopAt(n, tag) { return !n || n.matches('h1, .nav, .crmTop') || n.tagName === 'H2' || (tag === 'H3' && n.tagName === 'H3'); }
function applyFold(h) {
  const closed = !!ui.folds[h.dataset.fk], tag = h.tagName;
  h.classList.toggle('closed', closed); h.querySelector('.fbtn')?.setAttribute('aria-expanded', String(!closed));
  let n = h.nextElementSibling, c = 0;
  while (!stopAt(n, tag)) { if (!n.matches(KEEP)) { n.classList.toggle('gfolded', closed); c++; } n = n.nextElementSibling; }
  h.dataset.cnt = c;
}
function folds() {
  document.querySelectorAll('#panel ' + HEAD.split(', ').join(', #panel ')).forEach(h => {
    if (h.classList.contains('fh') || h.closest('.cmdk, .crmList, .crmHead, .gdraw, table, svg')) return;
    if (!h.nextElementSibling) return;
    h.classList.add('fh');
    if (/So unterstützt das System/.test(h.textContent)) h.classList.add('helpH');
    h.dataset.fk = foldKey(h);
    h.insertAdjacentHTML('afterbegin', '<button type="button" class="fbtn" aria-label="Abschnitt auf- oder zuklappen"><span class="fchev" aria-hidden="true"></span></button>');
    h.dataset.tip = 'Abschnitt auf- oder zuklappen (Alt+Klick: alle)';
    applyFold(h);
  });
}
function toggleFold(h, all) {
  const to = !ui.folds[h.dataset.fk];
  (all ? [...document.querySelectorAll('#panel .fh')] : [h]).forEach(x => { if (to) ui.folds[x.dataset.fk] = 1; else delete ui.folds[x.dataset.fk]; applyFold(x); });
  save();
}
function foldAll(close) { document.querySelectorAll('#panel .fh').forEach(x => { if (close) ui.folds[x.dataset.fk] = 1; else delete ui.folds[x.dataset.fk]; applyFold(x); }); save(); }
$('#panel').addEventListener('click', e => {
  const h = e.target.closest('.fh'); if (!h || (e.target.closest('a,button,input,select,textarea,label') && !e.target.closest('.fbtn'))) return;
  toggleFold(h, e.altKey);
});
let raf = 0;
new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { folds(); if (isOpen()) paintSoon(); }); }).observe($('#panel'), { childList: true, subtree: true });

/* ---------- Schublade ---------- */
const TABS = [['hilfe', 'Hilfe'], ['prozess', 'Prozess'], ['kontext', 'Kontext'], ['notizen', 'Notizen'], ['verlauf', 'Verlauf']];
(A.drawerTabs || []).forEach(t => TABS.splice(t.at ?? TABS.length, 0, [t.k, t.t]));
$('#cmdkBtn').insertAdjacentHTML('afterend', `<div class="gmode topMode" role="group" aria-label="Darstellung: Einsteiger oder Profi"><button data-gmode="lern" title="Einsteiger: Erklärtexte, Eingang/Ergebnis je Schritt, Hinweise und Tooltips beim Darüberfahren werden angezeigt." aria-label="Einsteiger-Modus">Einsteiger</button><button data-gmode="profi" title="Profi: kompakte Ansicht ohne Erklärtexte, Hinweise und Tooltips. Die Hilfe bleibt in der Schublade (Taste ?)." aria-label="Profi-Modus">Profi</button></div>`);
$('#cmdkBtn').nextElementSibling.insertAdjacentHTML('afterend', `<button class="drawBtn" id="drawBtn" aria-controls="gdraw" aria-expanded="false" data-tip="Hilfe, Prozessstatus, Kontext und Notizen (Taste ?)">${IC.help}<span>Hilfe</span></button>`);
document.body.insertAdjacentHTML('beforeend', `<button class="edgeTab" id="edgeTab" aria-controls="gdraw" data-tip="Schublade öffnen: Hilfe, Prozessstatus, Kontext, Notizen">Hilfe & Kontext</button>
<aside class="gdraw" id="gdraw" aria-label="Hilfe und Kontext" aria-hidden="true">
  <div class="gdHead"><b>Hilfe & Kontext</b>
    <button class="gdIc" id="gdPin" data-tip="Anheften: Inhalt rückt zur Seite">${IC.pin}</button><button class="gdIc" id="gdClose" aria-label="Schließen">${IC.x}</button></div>
  <nav class="gdTabs" role="tablist">${TABS.map(([k, t]) => `<button role="tab" data-gtab="${k}">${t}</button>`).join('')}</nav>
  <div class="gdPbar" id="gdPbar" hidden></div>
  <div class="gdBody" id="gdBody"></div></aside>`);
const dr = $('#gdraw');
const isOpen = () => dr.classList.contains('open');
function topH() { document.documentElement.style.setProperty('--topH', $('.top').offsetHeight + 'px'); }
function openDrawer(tab) {
  if (tab) ui.tab = tab; topH();
  dr.classList.add('open'); dr.setAttribute('aria-hidden', 'false'); $('#drawBtn').setAttribute('aria-expanded', 'true');
  document.body.classList.add('drawOpen'); document.body.classList.toggle('drawPin', ui.pin);
  ui.seen = true; save(); paint(true); if (ui.pin) setTimeout(() => dispatchEvent(new Event('resize')), 220);
}
function closeDrawer() {
  dr.classList.remove('open'); dr.setAttribute('aria-hidden', 'true'); $('#drawBtn').setAttribute('aria-expanded', 'false');
  const was = document.body.classList.contains('drawPin');
  document.body.classList.remove('drawOpen', 'drawPin'); if (was) setTimeout(() => dispatchEvent(new Event('resize')), 220);
}
const toggleDrawer = tab => isOpen() && (!tab || tab === ui.tab) ? closeDrawer() : openDrawer(tab);
$('#drawBtn').addEventListener('click', () => toggleDrawer());
$('#edgeTab').addEventListener('click', () => openDrawer());
$('#gdClose').addEventListener('click', closeDrawer);
$('#gdPin').addEventListener('click', () => { ui.pin = !ui.pin; save(); document.body.classList.toggle('drawPin', ui.pin); $('#gdPin').classList.toggle('on', ui.pin); setTimeout(() => dispatchEvent(new Event('resize')), 220); });
$('#gdPin').classList.toggle('on', ui.pin);
document.addEventListener('click', e => { const m = e.target.closest('[data-gmode]'); if (m) { setMode(m.dataset.gmode); A.toast(m.dataset.gmode === 'profi' ? 'Profi-Modus: Erklärtexte und Tooltips ausgeblendet. Hilfe bleibt in der Schublade (Taste ?).' : 'Einsteiger-Modus: Erklärtexte, Hinweise und Tooltips sind sichtbar.'); return; } });
dr.addEventListener('click', e => {
  const t = e.target.closest('[data-gtab]'); if (t) { ui.tab = t.dataset.gtab; save(); paint(true); return; }
  const g = e.target.closest('[data-ggo]'); if (g) { e.preventDefault(); const [pid, step] = g.dataset.ggo.split('|'); if (pid && pid !== A.S.pid) A.openProject(pid, step); else location.hash = step; return; }
  const f = e.target.closest('[data-gfold]'); if (f) { foldAll(f.dataset.gfold === '1'); return; }
  const c = e.target.closest('[data-gact]'); if (c && HOOK.act[c.dataset.gact]) { HOOK.act[c.dataset.gact](c, e); return; }
  const s = e.target.closest('[data-gproj]'); if (s) return;
});
dr.addEventListener('change', e => { if (e.target.id === 'gdProj') { dsel = e.target.value; paint(true); } });
dr.addEventListener('toggle', e => { const d = e.target; if (d.matches?.('details[data-ph]')) { ui.phOpen = ui.phOpen || {}; ui.phOpen[d.dataset.ph] = d.open; save(); } }, true);
dr.addEventListener('input', e => { if (e.target.id === 'gdNote') { ui.notes[e.target.dataset.k] = e.target.value; clearTimeout(noteT); noteT = setTimeout(() => { save(); const s = $('#gdSaved'); if (s) s.textContent = 'Gespeichert'; }, 400); const s = $('#gdSaved'); if (s) s.textContent = '…'; } });
let noteT = 0, dsel = null, paintT = 0, wasIn = false;
/* Projekt der Schublade: im Projekt immer das geöffnete, sonst die gemeinsame Auswahl (anfangs leer) */
function dproj() {
  if (document.body.classList.contains('inProject')) { wasIn = true; return A.cur(); }
  if (wasIn) { dsel = null; wasIn = false; }
  return dsel ? A.projects().find(p => p.id === dsel) || null : null;
}
A.drawerProject = dproj;
const NEEDS = ['prozess', 'kontext', 'team', 'medien', 'notizen', 'verlauf'];
const needP = what => `<p class="gdEmpty">Wählen Sie oben ein Projekt, um ${what} zu sehen.</p>`;
function pbar() {
  const b = $('#gdPbar'); if (!b) return;
  if (!NEEDS.includes(ui.tab)) { b.hidden = true; return; }
  b.hidden = false;
  const inP = document.body.classList.contains('inProject'), p = dproj();
  const html = inP ? `<div class="gdSel gdFix"><small>Projekt</small><b>${esc(p.customer)} · ${esc(p.id)}</b></div>`
    : `<label class="gdSel">Projekt<select id="gdProj"><option value="" ${p ? '' : 'selected'} disabled>Projekt wählen …</option>${A.projects().map(x => `<option value="${esc(x.id)}" ${p && x.id === p.id ? 'selected' : ''}>${esc(x.customer)} · ${esc(x.id)}</option>`).join('')}</select></label>`;
  if (b.dataset.h !== html) { b.innerHTML = html; b.dataset.h = html; }
}
addEventListener('keydown', e => {
  if (e.target.matches?.('input,textarea,select,[contenteditable]')) { if (e.key === 'Escape' && e.target.id === 'gdNote') closeDrawer(); return; }
  if (document.querySelector('#deckov.on') || $('#stage').classList.contains('focus')) return;
  if (e.key === '?' || e.key === 'F1') { e.preventDefault(); toggleDrawer(); }
  else if (e.key === 'Escape' && isOpen() && !document.querySelector('.cmdk:not([hidden])')) closeDrawer();
});
const paintSoon = () => { clearTimeout(paintT); paintT = setTimeout(() => paint(false), 60); };

/* ---------- Inhalte ---------- */
const LV = { A: 'automatisch', K: 'KI-assistiert', M: 'geführt' };
const PAGE = {
  start: ['Projektübersicht', 'Alle Messeprojekte in vier Spalten nach Status. Ein Klick auf „Öffnen“ lädt das Projekt mit 3D-Modell, Logistik und allen Prozessschritten.', ['„+ Anfrage einlesen“ wertet eine Kunden-E-Mail aus und legt ein neues Projekt an.', '„Als Vorlage“ übernimmt Stand, Ausstattung und Lessons Learned in ein neues Projekt.', 'Suche und Status-Filter oben grenzen die Karten ein.']],
  cockpit: ['Cockpit & Auslastung', 'Kennzahlen über alle Projekte: Auftragsbestand, Deckungsbeitrag, Auslastung von Fahrzeugen, Crews und Mietmaterial sowie die nächsten Fristen.', ['Überschneidungen bei Fahrzeugen und Material sind farbig markiert.', 'Ein Klick auf eine Frist öffnet den passenden Projektschritt.']],
  prozess: ['Prozesslandkarte', 'Alle Schritte in fünf Phasen und sechs Beteiligten-Bahnen. Der Rahmen zeigt den aktuellen Schritt, ein grüner Punkt erledigte Schritte, der orange Balken den Automatisierungsgrad.', ['Ein Klick auf einen Kasten öffnet den Schritt.', 'Den Status eines Projekts zeigt die Schublade unter „Prozess“.']],
  neu: ['Projekt aus Vorlage', 'Ein abgeschlossenes Projekt dient als Vorlage. Stand, Ausstattung und Erkenntnisse werden übernommen, Messe und Kunde neu gesetzt.', []],
  kunden: ['Kunden und Kontakte', 'Das CRM bündelt Stammdaten, Ansprechpartner, Aktivitäten sowie alle Projekte, Angebote und Rechnungen eines Kunden.', ['Stufen: Lead → Interessent → Kunde → Stammkunde.', 'Käuferreferenz/Leitweg-ID und Rechnungs-E-Mail fließen direkt in die E-Rechnung.', 'Aktivitäten (Anruf, E-Mail, Termin, Notiz) erscheinen in der gemeinsamen Historie.']],
  angebote: ['Angebote', 'Angebote entstehen aus der 3D-Planung eines Projekts oder frei. Ablauf: Entwurf → Versendet → Angenommen oder Abgelehnt.', ['Nur Entwürfe sind bearbeitbar. Für Änderungen nach dem Versand eine neue Version anlegen.', 'Aus einem angenommenen Angebot entstehen Abschlags-, Schluss- oder Gesamtrechnung.']],
  rechnungen: ['Rechnungen und E-Rechnung', 'Rechnungen werden als Entwurf angelegt, geprüft und festgeschrieben. Erst dann gibt es eine Rechnungsnummer und die XRechnung.', ['Festgeschriebene Rechnungen sind unveränderlich. Korrekturen nur per Storno (Gutschrift).', 'Zahlungen erfassen, Mahnstufen auslösen, Verlauf in der Historie.']]
};
const GLOSS = {
  rechnungen: [['XRechnung', 'Deutscher Standard für E-Rechnungen (EN 16931), hier als UBL-XML. Pflicht im B2B ab 2025–2028.'], ['Leitweg-ID / Käuferreferenz', 'Pflichtangabe BT-10; bei Behörden die Leitweg-ID, sonst eine Referenz des Kunden.'], ['Abschlagsrechnung', 'Teilbetrag vor Leistungsende, z. B. 40 % bei Auftrag.'], ['Schlussrechnung', 'Gesamtleistung abzüglich bereits gezahlter Abschläge.'], ['Festschreiben', 'Rechnung erhält Nummer und wird unveränderlich (GoBD).'], ['Storno', 'Gutschrift (CreditNote), die eine festgeschriebene Rechnung aufhebt.']],
  angebote: [['Gültigkeit', 'Nach Ablauf zeigt das System „abgelaufen“.'], ['Aus 3D-Planung', 'Positionen werden aus Standbau, Montage, Transport, Services und Standmiete des Modells kalkuliert.']]
};
const KEYS = [['Strg K', 'Suchen und springen'], ['?', 'Diese Schublade'], ['Alt ← →', 'Vorheriger / nächster Schritt'], ['Strg Z', 'Rückgängig'], ['R / Entf', 'Bauteil drehen / löschen'], ['Esc', 'Schließen']];

function hilfe() {
  const s = STEPS.find(x => x.id === A.S.step);
  let h = '';
  if (s) {
    const ph = PHASES.find(p => p.id === s.ph);
    h += `<div class="gdPh" style="--c:${ph.color}">${esc(ph.name)} · Schritt ${STEPS.indexOf(s) + 1} von ${STEPS.length}</div><h3>${esc(s.title)}</h3><p>${esc(s.what)}</p>
    <dl class="gdDl"><dt>Eingang</dt><dd>${esc(s.inp)}</dd><dt>Ergebnis</dt><dd>${esc(s.out)}</dd><dt>Beteiligt</dt><dd>${[s.lane, ...s.also].map(l => esc(LANES[l])).join(', ')}</dd></dl>
    <h4>So unterstützt das System</h4><ul class="gdHelp">${s.help.map(([l, t]) => `<li><span class="lv ${l}">${LV[l]}</span>${esc(t)}</li>`).join('')}</ul>`;
  } else if (PAGE[A.S.step]) {
    const [t, d, li] = PAGE[A.S.step];
    h += `<h3>${esc(t)}</h3><p>${esc(d)}</p>${li.length ? `<ul class="gdList">${li.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
  }
  const tips = [...document.querySelectorAll('#panel .note.tip')].map(n => n.textContent.trim()).filter(Boolean);
  if (tips.length) h += `<h4>Hinweise auf dieser Seite</h4><ul class="gdList">${tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  if (GLOSS[A.S.step]) h += `<h4>Begriffe</h4><dl class="gdDl gloss">${GLOSS[A.S.step].map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
  const nf = document.querySelectorAll('#panel .fh').length;
  if (nf) h += `<h4>Ordnung</h4><p class="gdSmall">${nf} Abschnitte auf dieser Seite lassen sich über ihre Überschrift auf- und zuklappen.</p><div class="gdRow"><button class="btn sm" data-gfold="1">Alle zuklappen</button><button class="btn sm" data-gfold="0">Alle aufklappen</button></div>`;
  h += `<h4>Tastenkürzel</h4><dl class="gdKeys">${KEYS.map(([k, t]) => `<dt>${k.split(' ').map(x => `<kbd>${esc(x)}</kbd>`).join('')}</dt><dd>${esc(t)}</dd>`).join('')}</dl>`;
  return h;
}

/* Prozessinstanz: abgeleitet aus Schrittstatus, Soll-Terminen relativ zur Messe und erfassten Erledigungen */
function instance(p) {
  const cur = p.id === A.S.pid, st = cur ? A.S : A.metrics(p).st, f = A.fairOf(p), fs = d0(f.start);
  const next = STEPS.find(s => !st.done[s.id]);
  const rows = STEPS.map(s => {
    const due = A.planDate ? A.planDate(p, s) : addD(fs, Math.round(s.wk * 7)), done = !!st.done[s.id];
    const state = done ? 'done' : s === next ? (due < TODAY ? 'late' : 'now') : due < TODAY ? 'late' : 'open';
    return { s, due, done, state, at: (ui.doneAt[p.id] || {})[s.id] };
  });
  return { p, f, fs, rows, next, done: rows.filter(r => r.done).length, late: rows.filter(r => r.state === 'late') };
}
A.procInstance = instance;
function prozess() {
  const P0 = dproj(), sel = '';
  if (!P0) return needP('Fortschritt, Soll-Termine und Verzug');
  const I = instance(P0), { p, f, next } = I;
  const toAuf = days(TODAY, d0(f.aufbau)), pct = Math.round(I.done / STEPS.length * 100);
  const ampel = I.late.length ? ['bad', I.late.length + ' Schritt(e) im Verzug'] : next ? ['ok', 'im Plan'] : ['ok', 'abgeschlossen'];
  let h = sel + `
  <div class="gdSum"><div class="gdRing" style="--p:${pct}"><b>${pct}%</b></div><div><b>${I.done} von ${STEPS.length} Schritten erledigt</b><span class="gdAmp ${ampel[0]}">${ampel[1]}</span>
  <small>${next ? `Nächster Schritt: <a href="#" data-ggo="${esc(p.id)}|${next.id}">${esc(next.title)}</a> · Soll ${fdt(I.rows.find(r => r.s === next).due)}` : 'Alle Schritte erledigt'}</small>
  <small>${esc(f.name)} · Aufbau ${fdt(d0(f.aufbau))}${toAuf > 0 ? ` · in ${toAuf} Tagen` : toAuf > -10 ? ' · läuft' : ''}</small></div></div>
  <div class="gdLeg"><span class="done">erledigt</span><span class="now">aktuell</span><span class="late">Verzug</span><span class="open">offen</span></div>`;
  const curId = (p.id === A.S.pid && STEPS.some(x => x.id === A.S.step)) ? A.S.step : next?.id;
  ui.phOpen = ui.phOpen || {};
  PHASES.forEach(ph => {
    const rs = I.rows.filter(r => r.s.ph === ph.id), n = rs.filter(r => r.done).length;
    const cur = rs.find(r => r.s.id === curId), late = rs.filter(r => r.state === 'late').length, key = p.id + ':' + ph.id;
    const open = ui.phOpen[key] ?? !!cur;
    const tail = cur ? `<em class="gdNow">${p.id === A.S.pid && cur.s.id === A.S.step ? 'Sie sind hier' : 'aktuell'}: ${esc(cur.s.title)}</em>` : late ? `<em class="gdLate">${late} im Verzug</em>` : n === rs.length ? '<em class="gdOk">erledigt</em>' : '';
    h += `<details class="gdPhase${cur ? ' cur' : ''}" style="--c:${ph.color}" data-ph="${esc(key)}" ${open ? 'open' : ''}><summary class="gdPhH"><span class="gdPhT"><b>${esc(ph.name)}</b>${tail}</span><small>${n}/${rs.length}</small></summary>${rs.map(r => `<a href="#" class="gdStep ${r.state} ${p.id === A.S.pid && r.s.id === A.S.step ? 'here' : ''}" data-ggo="${esc(p.id)}|${r.s.id}"><i></i><span>${esc(r.s.title)}<small>${esc(LANES[r.s.lane])}</small></span><time>${r.done ? (r.at ? '✓ ' + fdt(new Date(r.at)) : '✓') : 'Soll ' + fdt(r.due)}</time></a>`).join('')}</details>`;
  });
  return h + `<p class="gdSmall">Abgeleitet aus dem Projektstatus: Soll-Termine relativ zum Messebeginn, Verzug gegenüber Stichtag ${fdt(TODAY)}. Erledigungsdaten werden ab jetzt mitprotokolliert.</p>`;
}
function kontext() {
  const inP = document.body.classList.contains('inProject'), p = dproj(), c = A.crm;
  if (!p) return needP('Messe, Termine, Kunde und Belege');
  const f = A.fairOf(p);
  let h = '';
  h += `<h3>${esc(p.customer)}</h3><dl class="gdDl"><dt>Projekt</dt><dd>${esc(p.id)} · ${esc(((D.STATUS || []).find(x => x[0] === p.status) || [, p.status])[1])}</dd>
  <dt>Messe</dt><dd>${esc(f.name)}, ${esc(f.venue || '')}${f.hall ? ' · Halle ' + esc(f.hall) : ''}</dd>
  <dt>Termine</dt><dd>Aufbau ${fdt(d0(f.aufbau))} · Messe ${fdt(d0(f.start))}–${fdt(d0(f.end || f.start))} · Abbau bis ${fdt(d0(f.abbauEnd || f.end || f.start))}</dd>
  <dt>Stand</dt><dd>${esc(p.type || '')} ${p.W} × ${p.D} m · ${p.W * p.D} m²</dd>
  ${p.pl ? `<dt>Projektleitung</dt><dd>${esc(p.pl)}</dd>` : ''}
  ${p.budget ? `<dt>Budget / Angebot</dt><dd>${eur(p.budget)}${p.offer ? ' / ' + eur(p.offer) : ''}</dd>` : ''}
  ${inP && $('#lmVeh') ? `<dt>Fahrzeug</dt><dd>${esc($('#lmVeh').textContent)}</dd>` : ''}</dl>`;
  if (c) {
    const db = c.db, cu = db.customers.find(x => x.id === db.pmap[p.id]);
    if (cu) {
      const k = cu.contacts[0];
      h += `<h4>Kunde</h4><dl class="gdDl"><dt>Stufe</dt><dd>${esc(cu.stage)}</dd>${k ? `<dt>Ansprechpartner</dt><dd>${esc(k.name || '')}${k.role ? ', ' + esc(k.role) : ''}${k.email ? `<br><a href="mailto:${esc(k.email)}">${esc(k.email)}</a>` : ''}${k.phone ? '<br>' + esc(k.phone) : ''}</dd>` : ''}</dl>
      <div class="gdRow"><button class="btn sm" data-gact="crmCust" data-id="${esc(cu.id)}">Kundenakte</button></div>`;
    }
    const offs = db.offers.filter(o => o.pid === p.id), invs = db.invoices.filter(i => i.pid === p.id);
    if (offs.length || invs.length) h += `<h4>Angebote und Rechnungen</h4><div class="gdDocs">${offs.map(o => `<button data-gact="crmOffer" data-id="${esc(o.id)}"><span>${esc(o.id)}</span><small>${esc(o.status)}</small></button>`).join('')}${invs.map(i => { const s = c.invState(i); return `<button data-gact="crmInv" data-id="${esc(i.key)}"><span>${esc(i.no || 'Entwurf')}</span><small class="${s === 'ueberfaellig' ? 'bad' : ''}">${esc(s.replace('ueber', 'über'))}${c.openOf && i.no && s !== 'bezahlt' && s !== 'storniert' && i.kind !== 'storno' ? ' · offen ' + eur(c.openOf(i)) : ''}</small></button>`; }).join('')}</div>`;
    const late = db.invoices.filter(i => i.no && i.kind !== 'storno' && c.invState(i) === 'ueberfaellig'), wait = db.offers.filter(o => o.status === 'versendet' && o.valid >= D.TODAY);
    if (late.length || wait.length) h += `<h4>Offene Punkte im Unternehmen</h4><div class="gdDocs">${late.map(i => `<button data-gact="crmInv" data-id="${esc(i.key)}"><span>${esc(i.no)} überfällig</span><small class="bad">${esc(db.customers.find(x => x.id === i.cust)?.name || '')}</small></button>`).join('')}${wait.map(o => `<button data-gact="crmOffer" data-id="${esc(o.id)}"><span>${esc(o.id)} wartet auf Antwort</span><small>${esc(db.customers.find(x => x.id === o.cust)?.name || '')} · gültig bis ${fdt(d0(o.valid))}</small></button>`).join('')}</div>`;
  }
  return h;
}
function notizen() {
  const p = dproj(); if (!p) return needP('die Notizen zum Projekt');
  const k = p.id;
  return `<h3>Notizen zu ${esc(p.customer)}</h3><p class="gdSmall">${'Gehören zu diesem Projekt und sind in jedem Schritt griffbereit.'} Gespeichert nur in diesem Browser.</p>
  <textarea id="gdNote" data-k="${esc(k)}" rows="14" placeholder="Telefonnotiz, offene Fragen, Absprachen …">${esc(ui.notes[k] || '')}</textarea><small id="gdSaved" class="gdSmall"></small>`;
}
function verlauf() {
  const p = dproj(); if (!p) return needP('den Verlauf im Projekt');
  const hs = ui.hist.filter(x => x.pid === p.id);
  if (!hs.length) return `<h3>Verlauf · ${esc(p.customer)}</h3><p class="gdSmall">In diesem Projekt noch nichts besucht.</p>`;
  return `<h3>Zuletzt besucht · ${esc(p.customer.replace(/ (GmbH|AG|SE)$/, ''))}</h3><div class="gdDocs">${hs.map(x => `<button data-ggo="${esc(x.pid || '')}|${esc(x.id)}"><span>${esc(x.l)}</span><small>${esc(x.p || '')} · ${esc(x.t)}</small></button>`).join('')}</div>`;
}
const VIEWS = { hilfe, prozess, kontext, notizen, verlauf };
(A.drawerTabs || []).forEach(t => { VIEWS[t.k] = t.render; });
let lastHtml = '';
function paint(force) {
  if (!isOpen()) return;
  document.querySelectorAll('[data-gtab]').forEach(b => { b.classList.toggle('on', b.dataset.gtab === ui.tab); b.setAttribute('aria-selected', b.dataset.gtab === ui.tab); });
  document.querySelectorAll('[data-gmode]').forEach(b => b.classList.toggle('on', b.dataset.gmode === ui.mode));
  pbar();
  if (!force && $('#gdBody').contains(document.activeElement)) return;
  const html = (VIEWS[ui.tab] || hilfe)(); if (!force && html === lastHtml) return; lastHtml = html;
  const y = $('#gdBody').scrollTop; $('#gdBody').innerHTML = html; $('#gdBody').scrollTop = y;
}

/* ---------- Verlauf und Erledigungsprotokoll ---------- */
const NAMES = { start: 'Projektübersicht', cockpit: 'Cockpit', prozess: 'Prozesslandkarte', neu: 'Projekt aus Vorlage', kunden: 'Kunden', angebote: 'Angebote', rechnungen: 'Rechnungen' };
let lastKey = '', prevDone = null, prevPid = null;
HOOK.render.push(() => {
  const id = A.S.step, s = STEPS.find(x => x.id === id), p = A.cur();
  const k = (s ? p.id : '') + '|' + id;
  if (k !== lastKey) {
    lastKey = k;
    const now = new Date();
    ui.hist = [{ id, pid: s ? p.id : '', l: s ? s.title : NAMES[id] || id, p: s ? p.customer.replace(/ (GmbH|AG|SE)$/, '') : '', t: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') }, ...ui.hist.filter(x => x.id + x.pid !== id + (s ? p.id : ''))].slice(0, 60);
  }
  if (prevPid === A.S.pid && prevDone) {
    Object.keys(A.S.done).forEach(sid => { if (A.S.done[sid] && !prevDone[sid]) (ui.doneAt[A.S.pid] = ui.doneAt[A.S.pid] || {})[sid] = new Date().toISOString(); });
  }
  prevPid = A.S.pid; prevDone = { ...A.S.done };
  save(); tagTips(); topH(); paintSoon();
});

/* ---------- Befehlspalette ---------- */
(A.paletteExtra = A.paletteExtra || []).push(add => {
  add('Aktionen', ui.mode === 'profi' ? 'Einsteiger-Modus einschalten' : 'Profi-Modus einschalten', ui.mode === 'profi' ? 'Erklärtexte und Tooltips zeigen' : 'Erklärtexte und Tooltips ausblenden', IC.help, () => setMode(ui.mode === 'profi' ? 'lern' : 'profi'));
  add('Aktionen', 'Hilfe & Kontext öffnen', 'Schublade rechts · Taste ?', IC.help, () => openDrawer('hilfe'));
  add('Aktionen', 'Prozessstatus des Projekts', 'Prozessinstanz in der Schublade', IC.help, () => openDrawer('prozess'));
  add('Aktionen', 'Alle Abschnitte zuklappen', 'auf dieser Seite', IC.help, () => foldAll(true));
  add('Aktionen', 'Alle Abschnitte aufklappen', 'auf dieser Seite', IC.help, () => foldAll(false));
});
A.openDrawer = openDrawer; A.drawerPaint = paint;
setMode(ui.mode);
if (!ui.seen) setTimeout(() => $('#edgeTab').classList.add('nudge'), 1500);
});
