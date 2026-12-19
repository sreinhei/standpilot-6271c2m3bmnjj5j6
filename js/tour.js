/* Geführte Demo-Tour: 5-Minuten-Geschichte von der Anfrage bis zur E-Rechnung.
   Start: Knopf auf der Projektübersicht, Strg+K „Tour“, oder Link mit ?tour=1. */
(window.EXT = window.EXT || []).push(A => {
const { $, esc, HOOK } = A, D = window.D;
const MAIN = () => (A.projects().find(p => p.main) || A.projects()[0]).id;
const wait = ms => new Promise(r => setTimeout(r, ms));
const goStep = async (id, pid) => { if (pid && A.S.pid !== pid) { A.openProject(pid, id); await wait(500); } if (A.S.step !== id) { location.hash = id; await wait(450); } };
const closeAll = () => { A.timelapse?.close?.(); A.portal?.close?.(); A.inbox?.close?.(); document.querySelector('#bot') && !$('#bot').hidden && document.querySelector('#bot .botclose, #bot [aria-label="Schließen"]')?.click(); };

/* Schritte: t = Titel, x = Text, el = Ziel (Selektor oder Funktion), pre = Aktion davor, post = Aufräumen danach */
const HOL = 'P-2027-097';
const drawer = async tab => { A.openDrawer?.(tab); await wait(350); };
const closeDrawer = () => { if (document.querySelector('#gdraw.open')) document.querySelector('#gdClose')?.click(); };
const STEPS = [
  /* Kapitel I · Überblick */
  { t: 'Willkommen bei StandPilot', x: 'In rund acht Minuten von der Kundenanfrage bis zur E-Rechnung: ein 3D-Stand, der mitrechnet, ein Logistik-Zwilling, ein „Brain“ für die Kommunikation und ein Kundenportal. Mit den Pfeiltasten blättern, Esc beendet. Alle Daten sind Beispiele.', pre: () => goStep('start') },
  { t: 'Alle Projekte auf einen Blick', x: 'Zehn Messeprojekte in jedem Stadium: neu angefragt, in Planung, kurz vor der Messe und abgerechnet. Neue Anfragen haben noch kein 3D-Modell – das entsteht erst im Schritt 3D-Grobplan.', el: '#panel' },
  { t: 'Bereiche und Zähler', x: 'Oben die Bereiche. Die Zähler zeigen, wo etwas wartet: offene Angebote und überfällige Rechnungen. Strg+K sucht über alles.', el: '#gnav' },
  { t: 'Cockpit', x: 'Auslastung von Fahrzeugen, Crews und Material über die nächsten Wochen und die wichtigsten Kennzahlen – damit Engpässe auffallen, bevor sie entstehen.', pre: () => goStep('cockpit'), el: '#panel' },
  { t: 'Prozesslandkarte', x: 'Der Weg jedes Projekts in 26 Schritten, fünf Phasen und sechs Beteiligten-Bahnen. In der Schublade rechts wählen Sie ein Projekt und sehen seine Prozessinstanz mit Soll-Terminen und Verzugsampel.', pre: () => goStep('prozess'), el: '#panel' },
  /* Kapitel II · Entwurf */
  { t: 'Eine Anfrage kommt herein', x: '„+ Anfrage einlesen“ wertet eine Kunden-E-Mail oder ein PDF aus: Messe, Termine, Fläche, Budget und Exponat werden mit Konfidenz erkannt und als Projekt mit allen Fristen angelegt.', pre: () => goStep('start'), el: () => [...document.querySelectorAll('#panel .btn.pri')].find(b => /Anfrage/.test(b.textContent)) },
  { t: 'Der Stand entsteht in 3D', x: 'Kessler Antriebstechnik auf der MOTION.TEC im September – Konzept und 3D-Grobplan sind fertig, gerade läuft das Branding. Jedes Bauteil hat Maße, Gewicht, Strombedarf und Preis. Ziehen, drehen, hinzufügen – Standgrenzen und Kollisionen werden live geprüft.', pre: () => goStep('grob', MAIN()), el: '#stage' },
  { t: 'Der Logistik-Zwilling', x: 'Oben rechts steht immer das passende Fahrzeug mit Auslastung nach Volumen und Gewicht. Wird der Stand größer, springt die Anzeige in den nächsten Lkw – mit Hinweis.', el: '#lm' },
  { t: 'Vom Schema zum Foto', x: 'Für die Planung reicht das Schema. Für den Kunden schalten Sie auf Foto: Materialien, Licht und Schatten – dasselbe Modell, nur anders gezeigt. Oben im 3D-Fenster gibt es außerdem Besucherperspektive und Abendstimmung.', pre: async () => { await goStep('foto', MAIN()); await wait(300); document.querySelector('#vtools [data-mode="schema"]')?.click(); await wait(1100); document.querySelector('#vtools [data-mode="foto"]')?.click(); await wait(300); }, el: '#stage', post: () => { document.querySelector('#vtools [data-mode="schema"]')?.click(); } },
  { t: 'Marke und Medien', x: 'Logo und CI-Farben gehören zum Kunden und werden von jedem Projekt geerbt. Druckdaten liegen je Fläche versioniert in der Medienbibliothek – mit Prüf- und Freigabestatus.', pre: async () => { await goStep('branding', MAIN()); await drawer('medien'); }, el: '#gdraw', post: closeDrawer },
  /* Kapitel III · Kunde & Logistik */
  { t: 'Das Brain fragt zurück', x: 'Eine neue Kunden-Mail mit Änderungswünschen. Das Brain erkennt die Wünsche, übersetzt sie ins 3D-Modell und zeigt die Folgen für Fahrzeug, Kosten und Aufbauzeit – mit Gegenvorschlag und Antwortentwurf. Nichts wird übernommen, bevor Sie zustimmen.', pre: async () => { if (A.inbox?.open) { A.inbox.open(); await wait(400); } }, el: () => document.querySelector('.ibxCard'), post: () => A.inbox?.close?.() },
  { t: 'Was der Kunde sieht', x: 'Das Kundenportal im Design des Kunden: Fortschritt und Countdown, Renderings kommentieren, Entwurf freigeben, Logos hochladen, Angebot und E-Rechnung abrufen. Jede Aktion landet in der Projekthistorie.', pre: async () => { await goStep('freigabe', MAIN()); if (A.portal?.open) { A.portal.open(); await wait(400); } }, el: () => document.querySelector('.ptHead') || document.querySelector('.ptOv'), post: () => A.portal?.close?.() },
  { t: 'Beladung Stück für Stück', x: 'Hollmann Robotics, Messe in vier Wochen: Die Ladeplanung packt alle Packstücke nach Gewicht, Entladereihenfolge und Schwerpunkt. Die Beladung lässt sich abspielen – so sieht die Crew vorab, was zuerst raus muss.', pre: async () => { await goStep('logistik', HOL); await wait(300); document.querySelector('#panel [data-act="play"]')?.click(); }, el: '#stage' },
  { t: 'Route und Zeitfenster', x: 'Die Fahrt ist geplant: Route mit Lkw-Beschränkungen, Lenk- und Ruhezeiten und das Anlieferzeitfenster an der Messe.', pre: () => goStep('tour', HOL), el: '#panel' },
  { t: 'Aufbau durchspielen', x: 'Der Aufbau lässt sich vorab simulieren – Schritt für Schritt, mit Personal, Tagen und Abnahmeprotokoll.', pre: async () => { await goStep('aufbau', HOL); await wait(300); document.querySelector('#panel [data-act="aufplay"]')?.click(); }, el: '#stage' },
  { t: 'Das ganze Projekt im Zeitraffer', x: 'Von der Anfrage bis zum Abbau: Der Stand wächst, der Lkw wird beladen, der Aufbau läuft ab, und die Kommunikation mit dem Kunden läuft als Ticker mit. Leertaste pausiert, Esc beendet.', pre: async () => { await goStep('grob', MAIN()); if (A.timelapse?.open) { A.timelapse.open(); await wait(300); A.timelapse.play?.(); } }, el: () => document.querySelector('#tl .tl-bar'), post: () => A.timelapse?.close?.() },
  /* Kapitel IV · Abschluss & Alltag */
  { t: 'Angebot, Rechnung, E-Rechnung', x: 'Angebote entstehen aus dem 3D-Modell, Abschlags- und Schlussrechnungen aus dem Angebot. Beim Festschreiben prüft StandPilot die Pflichtangaben und erzeugt die XRechnung (EN 16931) – mit Zahlungen, Mahnstufen und Storno.', pre: () => goStep('rechnungen'), el: () => [...document.querySelectorAll('#panel .btn')].find(b => /XRechnung/.test(b.textContent)) || '#panel' },
  { t: 'Status jederzeit im Blick', x: 'Die Schublade rechts zeigt die Prozessinstanz des Projekts: erledigte Schritte, Soll-Termine, Verzug. Die Phasen lassen sich einklappen – der aktuelle Schritt bleibt sichtbar.', pre: async () => { await goStep('branding', MAIN()); await drawer('prozess'); }, el: '#gdraw' },
  { t: 'Team, Gespräche, Assistent', x: 'Projektteam und Ansprechpartner beim Kunden, offene Zusagen und alle Mails, Termine und Gesprächsprotokolle – vom Brain eingelesen. Der Assistent beantwortet Fragen dazu, z. B. „Was ist bei Kessler noch offen?“.', pre: () => drawer('team'), el: '#gdraw' },
  { t: 'Für Einsteiger und Profis', x: 'Oben in der Kopfzeile: Im Einsteiger-Modus gibt es Erklärtexte und Tooltips, im Profi-Modus wird alles kompakt. Boxen lassen sich auf- und zuklappen, die Taste ? öffnet die Schublade mit Hilfe und Kontext.', pre: () => closeDrawer(), el: '.topMode' },
  { t: 'Jetzt selbst ausprobieren', x: 'Klicken Sie sich frei durch: Strg+K sucht überall, der Assistent unten rechts versteht Sätze wie „Füge zwei Pflanzen hinzu“, und diese Tour starten Sie jederzeit wieder über „▶ Geführte Tour“ auf der Projektübersicht.', pre: () => goStep('start'), el: () => document.querySelector('#tourBtn') }
];

/* ---------- Darstellung ---------- */
document.body.insertAdjacentHTML('beforeend', `<div class="tour" id="tour" hidden><div class="tourHole" id="tourHole"></div>
<div class="tourCard" id="tourCard" role="dialog" aria-modal="false" aria-labelledby="tourT"><div class="tourTop"><span id="tourN"></span><button class="tourX" data-tour="end" aria-label="Tour beenden">✕</button></div>
<h3 id="tourT"></h3><p id="tourX"></p><div class="tourDots" id="tourDots"></div>
<div class="tourNav"><button class="btn sm" data-tour="prev">Zurück</button><button class="btn sm pri" data-tour="next">Weiter</button></div></div></div>`);
const ov = $('#tour'), hole = $('#tourHole'), card = $('#tourCard');
let i = -1, busy = false, cur = null;
function target(s) { let e = typeof s.el === 'function' ? s.el() : s.el; if (typeof e === 'string') e = document.querySelector(e); return e && e.getBoundingClientRect && e.getBoundingClientRect().width ? e : null; }
function place() {
  if (ov.hidden) return;
  const s = STEPS[i], el = target(s);
  if (!el) { hole.style.cssText = 'left:50%;top:45%;width:0;height:0'; card.style.cssText = 'left:50%;top:50%;transform:translate(-50%,-50%)'; card.classList.add('mid'); return; }
  card.classList.remove('mid');
  const r = el.getBoundingClientRect(), pad = 8, W = innerWidth, H = innerHeight;
  const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), w = Math.min(W - 8, r.width + pad * 2), h = Math.min(H - 8, r.height + pad * 2);
  hole.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  const cw = card.offsetWidth, ch = card.offsetHeight;
  let cx, cy;
  if (y + h + ch + 16 < H) { cx = x + w / 2 - cw / 2; cy = y + h + 14; }
  else if (y - ch - 16 > 0) { cx = x + w / 2 - cw / 2; cy = y - ch - 14; }
  else if (x - cw - 16 > 0) { cx = x - cw - 14; cy = y + h / 2 - ch / 2; }
  else if (x + w + cw + 16 < W) { cx = x + w + 14; cy = y + h / 2 - ch / 2; }
  else { cx = x + w / 2 - cw / 2; cy = y + h - ch - 20; }
  card.style.cssText = `left:${Math.max(12, Math.min(W - cw - 12, cx))}px;top:${Math.max(12, Math.min(H - ch - 12, cy))}px`;
}
async function show(n) {
  if (busy || n < 0 || n >= STEPS.length) return;
  busy = true; card.classList.add('busy');
  try {
  try { await cur?.post?.(); } catch (e) {}
  i = n; cur = STEPS[i];
  try { await cur.pre?.(); } catch (e) { console.warn('Tour', e); }
  await wait(120);
  $('#tourN').textContent = `${i + 1} / ${STEPS.length}`;
  $('#tourT').textContent = cur.t; $('#tourX').textContent = cur.x;
  $('#tourDots').innerHTML = STEPS.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'done' : ''}"></i>`).join('');
  card.querySelector('[data-tour="prev"]').disabled = i === 0;
  card.querySelector('[data-tour="next"]').textContent = i === STEPS.length - 1 ? 'Tour beenden' : 'Weiter';
  ov.hidden = false; place();
  if (!A.timelapse?.active) card.querySelector('[data-tour="next"]').focus({ preventScroll: true });
  } catch (e) { console.warn('Tour', e); } finally { busy = false; card.classList.remove('busy'); }
}
async function start() { closeAll(); i = -1; cur = null; ov.hidden = false; await show(0); try { localStorage.setItem('messe-tour-seen', '1'); } catch (e) {} $('#tourInvite')?.remove(); }
async function end() { try { await cur?.post?.(); } catch (e) {} cur = null; ov.hidden = true; i = -1; if (location.hash === '#guided-tour') location.hash = 'start'; }
card.addEventListener('click', e => { const b = e.target.closest('[data-tour]'); if (!b) return; const k = b.dataset.tour; if (k === 'end') end(); else if (k === 'prev') show(i - 1); else if (i === STEPS.length - 1) end(); else show(i + 1); });
addEventListener('keydown', e => { if (ov.hidden) return; if (e.key === 'Escape') { e.stopImmediatePropagation(); end(); } else if (e.key === 'ArrowRight' && !e.target.matches?.('input,textarea')) { e.preventDefault(); show(i + 1); } else if (e.key === 'ArrowLeft' && !e.target.matches?.('input,textarea')) { e.preventDefault(); show(i - 1); } }, true);
addEventListener('resize', () => requestAnimationFrame(place));
setInterval(() => { if (!ov.hidden && !busy) place(); }, 700);

/* ---------- Einstieg ---------- */
HOOK.render.push(() => {
  if (A.S.step !== 'start' || document.querySelector('#tourBtn')) return;
  const row = [...document.querySelectorAll('#panel .row')].find(r => r.querySelector('[data-act="intake"]'));
  row?.insertAdjacentHTML('afterbegin', `<button class="btn tourBtn" id="tourBtn" data-tip="Geführte Tour, ca. 8 Minuten">▶ Geführte Tour</button>`);
});
document.addEventListener('click', e => { if (e.target.closest('#tourBtn, [data-act="tourStart"]')) { e.preventDefault(); start(); } });
(A.paletteExtra = A.paletteExtra || []).push(add => add('Aktionen', 'Geführte Tour starten', 'ca. 8 Minuten, von der Anfrage bis zur E-Rechnung', '<span style="width:17px;text-align:center">▶</span>', start));
A.tour = { start, end };
/* Link mit #tour startet die Tour direkt; beim ersten Besuch eine Einladung */
setTimeout(() => {
  if (location.hash === '#guided-tour' || /[?&]tour=1/.test(location.search)) { start(); return; }
  let seen = '1'; try { seen = localStorage.getItem('messe-tour-seen'); } catch (e) {}
  if (!seen && A.S.step === 'start') document.body.insertAdjacentHTML('beforeend', `<div class="tourInvite" id="tourInvite" role="dialog" aria-label="Tour"><b>Zum ersten Mal hier?</b><span>Die geführte Tour zeigt in rund 8 Minuten den Weg von der Anfrage bis zur E-Rechnung.</span><div><button class="btn sm pri" data-act="tourStart">Tour starten</button><button class="btn sm" onclick="this.closest('.tourInvite').remove();try{localStorage.setItem('messe-tour-seen','1')}catch(e){}">Später</button></div></div>`);
}, 1500);
});
