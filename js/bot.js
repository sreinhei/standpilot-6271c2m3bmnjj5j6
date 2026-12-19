/* Assistent: Sprache und Text, Befehlspalette (Strg+K), lokale Befehle, optional Claude mit Werkzeugen. */
(window.EXT = window.EXT || []).push(A => {
const { HOOK, $, esc, nf, eur } = A;
const D = window.D, CAT = D.CAT;
const S = () => A.S;

/* ---------- Plattform-Fähigkeiten (nur in der veröffentlichten Seite) ---------- */
A.ai = { sample: null, tts: null, dict: null };
if (window.claude && window.claude.use) {
  window.claude.use('sample').then(x => { A.ai.sample = x; paintHead(); }).catch(() => {});
  window.claude.use('tts').then(x => { A.ai.tts = x; }).catch(() => {});
  window.claude.use('dictation').then(x => { A.ai.dict = x; if (x) { x.onPartial(({ text }) => { const i = $('#botin'); if (i) i.value = dictBase + text; }); x.onFinal(({ text }) => { dictBase += text + ' '; const i = $('#botin'); if (i) i.value = dictBase; }); x.onState(({ state }) => { listening = state === 'listening'; paintMic(); if (state === 'idle' && dictBase.trim()) { send(dictBase.trim(), true); dictBase = ''; } }); } }).catch(() => {});
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

/* ---------- Oberfläche ---------- */
const root = document.createElement('div');
root.innerHTML = `<button id="botbtn" class="botbtn" aria-label="Assistent öffnen" title="Assistent"><span>🎙</span><b>Assistent</b></button>
<aside id="bot" class="bot" aria-label="Assistent" hidden>
  <header><div><b>Assistent</b><small id="botmode"></small></div><div class="row" style="gap:4px"><button class="btn sm" id="botspk" aria-pressed="false" title="Antworten vorlesen">🔈</button><button class="btn sm" id="botx" aria-label="Schließen">✕</button></div></header>
  <div class="botlog" id="botlog" aria-live="polite"></div>
  <div class="botsug" id="botsug"></div>
  <div class="botpal" id="botpal"></div>
  <form id="botform" class="botin"><button type="button" class="mic" id="botmic" aria-label="Spracheingabe">🎙</button><input id="botin" autocomplete="off" placeholder="Fragen oder Befehl … z. B. „Füge zwei Pflanzen hinzu“"><button class="btn sm pri" type="submit">Senden</button></form>
</aside>`;
document.body.append(...root.children);
const log = [], hist = []; let speak = false, listening = false, rec = null, dictBase = '', viaVoice = false;
function paintHead() { const m = $('#botmode'); if (m) m.textContent = A.ai.sample ? 'mit Claude · Sprache aktiv' : (SR || A.ai.dict ? 'lokal · Spracheingabe aktiv' : 'lokal · Texteingabe'); }
function paintMic() { const b = $('#botmic'); if (b) { b.classList.toggle('on', listening); b.setAttribute('aria-pressed', listening); } }
function openBot(focus = true) { $('#bot').hidden = false; $('#botbtn').classList.add('hide'); paintHead(); suggest(); if (!log.length) say(greet(), false); if (focus) setTimeout(() => $('#botin').focus(), 30); }
function closeBot() { $('#bot').hidden = true; $('#botbtn').classList.remove('hide'); stopMic(); }
function add(who, html) { log.push({ who, html }); const l = $('#botlog'); l.insertAdjacentHTML('beforeend', `<div class="msg ${who}">${html}</div>`); l.scrollTop = l.scrollHeight; }
function say(html, voice = speak) { add('bot', html); if (voice) talk(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')); }
function talk(t) {
  t = t.slice(0, 600);
  if (A.ai.tts) { A.ai.tts.speak(t, { language: 'de' }).catch(() => {}); return; }
  if ('speechSynthesis' in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'de-DE'; const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.startsWith('de')); if (v) u.voice = v; u.rate = 1.05; speechSynthesis.speak(u); }
}
function greet() { const p = A.cur(); return `Hallo! Ich kenne alle Projekte und das aktuelle Modell <b>${esc(p.customer)}</b>. Sag z. B. „Welches Fahrzeug brauchen wir?“, „Zeig das Kundengespräch“ oder „Neues Projekt wie Kessler ohne Bar“.${A.ai.sample ? '' : ' <small>(Lokaler Modus – in der veröffentlichten Version antwortet Claude auch auf freie Fragen.)</small>'}`; }
const SUG = {
  start: ['Öffne Hollmann', 'Wie ist die Auslastung?', 'Neues Projekt wie Kessler ohne Bar'],
  cockpit: ['Welche Fristen laufen ab?', 'Wo gibt es Lagerkonflikte?', 'Öffne Sanova'],
  logistik: ['Welches Fahrzeug brauchen wir?', 'Füge zwei Pflanzen hinzu', 'Beladung abspielen'],
  tour: ['Wie lange fahren wir?', 'Wer fährt?', 'Was kostet der Transport?'],
  montage: ['Wie lange dauert der Aufbau?', 'Mit sechs Leuten', 'Zeig die Komponenten'],
  szenarien: ['Zeig die Produktdemo', 'Gruppe schaut Video', 'Rollstuhl-Route prüfen'],
  varianten: ['Erstelle eine kompakte Variante', 'Erstelle eine Premium-Variante', 'Was kostet der Stand?'],
  feedback: ['Kunde sagt: Pflanzen weg, dafür eine LED-Wand', 'Das Blau ist zu hell', 'Rückgängig'],
  def: ['Was kostet der Stand?', 'Zeig das Kundengespräch', 'Fotorealistisch', 'Wie lange dauert der Aufbau?']
};
function suggest() { const l = SUG[S().step] || SUG.def; $('#botsug').innerHTML = l.map(t => `<button class="chip" data-bs="${esc(t)}">${esc(t)}</button>`).join(''); }
HOOK.render.push(() => { if (!$('#bot').hidden) suggest(); });

/* ---------- Spracheingabe ---------- */
function startMic() {
  viaVoice = true; speak = true; $('#botspk').setAttribute('aria-pressed', 'true'); $('#botspk').textContent = '🔊';
  if (A.ai.dict) { dictBase = ''; A.ai.dict.start().catch(e => { if (e && e.code === 'not_granted') A.ai.dict = null; say('Spracheingabe nicht freigegeben – bitte tippen.', false); }); return; }
  if (!SR) { say('Dieser Browser bietet keine Spracheingabe. Chrome oder Edge verwenden oder tippen.', false); return; }
  rec = new SR(); rec.lang = 'de-DE'; rec.interimResults = true; rec.continuous = false;
  let fin = '';
  rec.onresult = e => { let t = ''; for (const r of e.results) t += r[0].transcript; fin = t; $('#botin').value = t; };
  rec.onend = () => { listening = false; paintMic(); if (fin.trim()) send(fin.trim(), true); };
  rec.onerror = e => { listening = false; paintMic(); if (e.error === 'not-allowed') say('Mikrofon wurde nicht freigegeben.', false); };
  rec.start(); listening = true; paintMic();
}
function stopMic() { if (rec) try { rec.stop(); } catch (e) {} if (A.ai.dict && listening) A.ai.dict.stop().catch(() => {}); listening = false; paintMic(); }

/* ---------- Befehlspalette ---------- */
const SHORT = { prozess: 'Prozesslandkarte', start: 'Projektübersicht', cockpit: 'Cockpit & Auslastung', neu: 'Neues Projekt aus Vorlage' };
function commands() {
  const c = [];
  Object.entries(SHORT).forEach(([id, t]) => c.push({ l: t, k: 'Ansicht', run: () => nav(id) }));
  D.STEPS.forEach(s => c.push({ l: s.title, k: 'Schritt', run: () => nav(s.id) }));
  A.projects().forEach(p => c.push({ l: p.customer, k: 'Projekt ' + p.id, run: () => A.openProject(p.id) }));
  Object.entries(A.SCEN || {}).forEach(([k, x]) => c.push({ l: 'Szenario: ' + x.name, k: 'Simulation', run: () => A.runScenario(k) }));
  Object.entries(CAT).forEach(([k, x]) => c.push({ l: x.name + ' hinzufügen', k: 'Modell', run: () => { A.addItem(k); A.changed('Neu: ' + x.name); } }));
  c.push({ l: 'Rückgängig', k: 'Strg+Z', run: () => A.undo() }, { l: 'Fotorealistisch', k: 'Ansicht', run: () => mode('foto') }, { l: 'Schematisch', k: 'Ansicht', run: () => mode('schema') });
  return c;
}
let palSel = 0, palList = [];
function palette(q) {
  const el = $('#botpal'); if (!q || q.length < 2) { el.innerHTML = ''; palList = []; return; }
  const w = q.toLowerCase().split(/\s+/).filter(Boolean);
  palList = commands().filter(c => w.every(x => (c.l + ' ' + c.k).toLowerCase().includes(x))).slice(0, 7); palSel = 0;
  el.innerHTML = palList.map((c, i) => `<button class="${i === 0 ? 'on' : ''}" data-pi="${i}"><span>${esc(c.l)}</span><small>${esc(c.k)}</small></button>`).join('');
}
HOOK.palette = () => { if ($('#bot').hidden) openBot(); else $('#botin').focus(); };

/* ---------- Lokales Verständnis ---------- */
const NAV = [[/(lade(plan|liste)|beladung|logistik|lkw|laster|fahrzeug zeigen)/, 'logistik'], [/(route|fahrer|tour|zeitfenster)/, 'tour'], [/(montage|aufbauzeit|crew|team)/, 'montage'], [/(komponent|inventar|etikett|bauteil.*detail)/, 'komponenten'],
  [/(szenari|simulation)/, 'szenarien'], [/(variant)/, 'varianten'], [/(präsentation|folien)/, 'praesentation'], [/(feedback runde|kundenfeedback)/, 'feedback'], [/(foto|vor ort|abnahme)/, 'vorort'], [/(stückliste)/, 'stueckliste'], [/(technik|strom|anschl)/, 'technik'],
  [/(bestell)/, 'bestellung'], [/(cockpit|dashboard|auslastungs?übersicht|kennzahl)/, 'cockpit'], [/(projekt(e|übersicht)|startseite|übersicht)/, 'start'], [/(prozess)/, 'prozess'], [/(grobplan|3d-?modell|entwurf)/, 'grob'], [/(abrechnung|rechnung|nachkalk)/, 'abrechnung'],
  [/(ablauf|terminplan|zeitplan)/, 'ablauf'], [/(ifc|halle)/, 'ifc'], [/(anpassung)/, 'anpassung'], [/(zuteilung)/, 'zuteilung'], [/(anfrage)/, 'anfrage'], [/(briefing)/, 'briefing'], [/(anmeldung)/, 'anmeldung'], [/(konzept|zonen)/, 'konzept'], [/(logo|branding|marke)/, 'branding'], [/(freigabe)/, 'freigabe'], [/(aufbau abspielen|aufbau vor ort)/, 'aufbau']];
function nav(id) { location.hash = id; }
function mode(m) { S().mode = m; S().modeForced = S().step; A.render(); }
function findProject(t) { const l = t.toLowerCase(); return A.projects().find(p => l.includes(p.customer.toLowerCase().split(/[ -]/)[0]) || l.includes(p.id.toLowerCase()) || (p.id.match(/\d+$/) && l.includes(p.id.match(/\d+$/)[0]))); }
function status() {
  const p = A.cur(), st = S(), LP = A.LP, c = A.costs(), tot = Object.values(c).reduce((a, b) => a + b, 0), nx = D.STEPS.find(s => !st.done[s.id]);
  return { p, LP, tot, nx, bt: A.buildTime ? A.buildTime() : null, f: A.fairOf(p) };
}
function local(t0) {
  const t = t0.toLowerCase().trim().replace(/[?!.]+$/, '');
  const x = status();
  if (/^(hilfe|was kannst du|befehle)/.test(t)) return `Ich kann navigieren („zeig die Ladeplanung“), das Modell ändern („zwei Pflanzen mehr“, „ohne Podest“, „statt Display eine LED-Wand“), Fragen beantworten (Fahrzeug, Kosten, Aufbauzeit, Route, Fristen, Auslastung), Szenarien zeigen („Kundengespräch“), Varianten erzeugen, Präsentationen starten, Projekte öffnen und neue aus Vorlagen anlegen. Strg+K öffnet mich jederzeit, Strg+Z macht Änderungen rückgängig.`;
  if (/rückgängig|undo/.test(t)) { A.undo(); return 'Erledigt – letzte Änderung zurückgenommen.'; }
  if (/(neues projekt|neuen? (stand|auftrag)|lege .* an)/.test(t)) { const p = findProject(t) || x.p; const rest = t0.replace(/.*?(ohne|mit|dafür|zusätzlich|statt|aber)/i, '$1'); A.newFromTemplate(p.id, /(ohne|mit|dafür|zusätzlich|statt|aber)/i.test(t0) ? rest : ''); return `Neues Projekt auf Basis von <b>${esc(p.customer)}</b> vorbereitet${/(ohne|mit|dafür|zusätzlich|statt)/.test(t) ? ' – Änderungen sind eingetragen' : ''}. Kunde und Messe noch anpassen, dann „Projekt anlegen“.`; }
  if (/(öffne|wechsel|geh zu|zeig).*(projekt|kunde)|^öffne /.test(t)) { const p = findProject(t); if (p) { A.openProject(p.id); return `Projekt <b>${esc(p.customer)}</b> geöffnet (${esc(D.STATUS.find(s => s[0] === p.status)[1])}).`; } }
  if (/^(kunde sagt|feedback|der kunde (möchte|will|wünscht))/.test(t)) { const txt = t0.replace(/^[^:]*:?\s*/, ''); A.feedbackApply(txt); return `Feedback umgesetzt und als Variante gesichert. Details unter „Kundenfeedback“.`; }
  // Szenarien
  const sc = [[/(kundengespräch|sitzgruppe|lounge.*gespräch|gespräch)/, 'gespraech'], [/(video|led-?wand.*gruppe|gruppe)/, 'video'], [/(produktdemo|vorführ|demo|bedien)/, 'demo'], [/(andrang|viele besucher|stoßzeit|gedränge)/, 'andrang'], [/(rollstuhl|barriere)/, 'barriere']].find(([re]) => re.test(t));
  if (sc && /(zeig|spiel|simul|prüf|szenario|wie|lass)/.test(t)) { A.runScenario(sc[1]); const r = A.scenarioSummary().find(y => y.k === sc[1]); return `Szenario <b>${esc(A.SCEN[sc[1]].name)}</b> läuft im 3D-Modell. ${r.err ? esc(r.err) : r.bad ? r.bad + ' Problem(e): ' + r.checks.filter(c => c[0] === 'bad').map(c => esc(c[1])).join(', ') + '. Unten im Panel gibt es „Automatisch beheben“.' : r.warn ? r.warn + ' Hinweis(e), sonst in Ordnung.' : 'Alles in Ordnung.'}`; }
  // Varianten
  if (/variante/.test(t) && /(erstell|leg|mach|erzeug|bau)/.test(t)) { const k = /kompakt|günstig|spar/.test(t) ? 'kompakt' : /premium|edel|groß/.test(t) ? 'premium' : /logistik|lkw|kleiner/.test(t) ? 'logistik' : 'kompakt'; nav('varianten'); setTimeout(() => document.querySelector(`[data-act="vgen"][data-k="${k}"]`)?.click(), 300); return `Ich erzeuge die Variante „${k}“ und stelle sie im Vergleich gegenüber.`; }
  if (/präsentation/.test(t) && /(start|zeig|vorführ|erzeug)/.test(t)) { nav('praesentation'); setTimeout(() => document.querySelector('[data-act="deckmake"]')?.click(), 300); setTimeout(() => document.querySelector('[data-act="deckshow"]')?.click(), 2600); return 'Die Präsentation wird gerendert und gleich im Vollbild gezeigt. Pfeiltasten blättern, Esc beendet.'; }
  // Modelländerungen
  const ops = A.parseChanges(t0).filter(o => o.type !== 'note');
  if (ops.length && /(hinzu|füg|ergänz|noch|mehr|zusätzlich|entfern|lösch|weg|ohne|kein|statt|weniger|dunkler|heller|budget|podest|kabine|stell|setz|brauch|will|möchte)/.test(t) && !/(was|wie|welche)\b/.test(t)) {
    const v0 = x.LP ? (x.LP.multi ? x.LP.loads.length + ' × ' : '') + x.LP.veh.name : '';
    A.applyOps(ops); A.changed('Assistent: ' + ops.map(o => o.txt).join(', '));
    setTimeout(() => { const L = A.LP; const v1 = (L.multi ? L.loads.length + ' × ' : '') + L.veh.name; if (v1 !== v0) say(`Achtung: Dadurch ändert sich das Fahrzeug – jetzt <b>${esc(v1)}</b>.`); }, 400);
    return `Umgesetzt: ${ops.map(o => esc(o.txt)).join(', ')}. Strg+Z oder „rückgängig“ nimmt es zurück.`;
  }
  // Ansicht
  if (/fotoreal|realistisch|foto-?modus/.test(t)) { mode('foto'); return 'Fotorealistische Darstellung ist an.'; }
  if (/schema|schematisch/.test(t)) { mode('schema'); return 'Schematische Darstellung ist an.'; }
  if (/abend/.test(t)) { S().evening = true; mode('foto'); return 'Abendstimmung mit Licht ist an.'; }
  if (/(kamera|ansicht|perspektive).*(besucher|gang)|besuchersicht/.test(t)) { A.V && A.V.cam('besucher'); return 'Kamera aus Besucherperspektive.'; }
  if (/draufsicht|von oben|vogel/.test(t)) { A.V && A.V.cam('vogel'); return 'Draufsicht.'; }
  if (/(beladung|laden).*(abspiel|start|zeig)/.test(t)) { nav('logistik'); setTimeout(() => document.querySelector('[data-act="play"]')?.click(), 500); return 'Ich spiele die Beladung Stück für Stück ab – von der Stirnwand zum Heck.'; }
  if (/(\d+|zwei|drei|vier|fünf|sechs|sieben|acht) (leute|personen|monteure|leuten)/.test(t)) { const n = +(t.match(/\d+/) || [0])[0] || { zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8 }[t.match(/(zwei|drei|vier|fünf|sechs|sieben|acht)/)[1]]; S().crewN = n; nav('montage'); A.renderPanel(); const b = A.buildTime(); return `Mit ${n} Personen dauert der Aufbau ${nf(b.days, 1)} Arbeitstage (${nf(b.total / 60)} Mannstunden).`; }
  // Fragen
  for (const f of A.botLocal || []) { const r = f(t, t0); if (r) return r; }
  if (/(fahrzeug|lkw|laster|passt.*(rein|lkw)|transporter|sattel)/.test(t) && x.LP) { const L = x.LP.loads[0]; return `Aktuell <b>${esc((x.LP.multi ? x.LP.loads.length + ' × ' : '') + x.LP.veh.name)}</b>: ${x.LP.boxes.length} Packstücke, ${nf(x.LP.total)} kg, Volumen ${nf(L.vol / (L.V.L * L.V.B * L.V.H) * 100)} % und Nutzlast ${nf(L.kg / L.V.kg * 100)} % ausgelastet. Lademeter ${nf(L.lm, 1)} von ${nf(L.V.L, 1)} m.`; }
  if (/(kost|teuer|preis|budget)/.test(t)) { const b = S().brief.budget; return `Der Stand kostet geschätzt <b>${eur(x.tot)}</b> netto – ${x.tot <= b ? 'im Budget, ' + eur(b - x.tot) + ' Reserve' : eur(x.tot - b) + ' über dem Budget von ' + eur(b)}. Größte Posten: ${Object.entries(A.costs()).sort((a, c) => c[1] - a[1]).slice(0, 2).map(([k, v]) => esc(k) + ' ' + eur(v)).join(', ')}.`; }
  if (/(aufbau|montage).*(dauer|lang|zeit)|wie lange.*aufbau/.test(t) && x.bt) return `Aufbau: <b>${nf(x.bt.total / 60)} Mannstunden</b>, mit ${x.bt.N} Personen ${nf(x.bt.days, 1)} Arbeitstage. Abbau ca. ${nf(x.bt.abb / 60, 1)} Stunden. Das Aufbaufenster der Messe hat ${nf((A.d0(x.f.start) - A.d0(x.f.aufbau)) / 864e5)} Tage.`;
  if (/(entfernung|wie weit|fahrzeit|fahren wir|route|kilometer)/.test(t)) { const r = A.route(x.f.city); const v = x.LP ? x.LP.veh.id : 't12'; const h = r.km / D.SPEED[v]; return `Von Darmstadt nach ${esc(D.CITIES[x.f.city][0])}: <b>${nf(r.km)} km</b> über ${esc(r.road)}, ca. ${nf(h, 1)} h Fahrzeit plus ${Math.floor(h / 4.5) * 45} min Pause.`; }
  if (/(transport|logistik).*(kost)/.test(t)) return `Transport inkl. Stapler: ${eur(A.costs()['Transport und Logistik'])}.`;
  if (/wer fährt|fahrer/.test(t)) { nav('tour'); return 'Die Fahrerzuteilung steht unter „Fahrer & Route“ – vorgeschlagen nach Führerscheinklasse, Staplerschein und Restlenkzeit.'; }
  if (/(packstück|wie schwer|gewicht)/.test(t) && x.LP) return `${x.LP.boxes.length} Packstücke mit zusammen ${nf(x.LP.total)} kg und ${nf(x.LP.vol, 1)} m³.`;
  if (/(frist|deadline|termin)/.test(t)) { nav('cockpit'); return 'Die Fristen aller Projekte stehen im Cockpit rechts – rot sind überfällige.'; }
  if (/(auslastung|kapazität|engpass)/.test(t)) { const ct = A.crewTable(A.weeksFrom(A.d0(D.TODAY), 16)); const pk = ct.reduce((m, c) => c.util > m.util ? c : m, ct[0]); nav('cockpit'); return `Spitze in KW ${A.kw(pk.w)} mit <b>${nf(pk.util * 100)} %</b> Crew-Auslastung${pk.util > 1 ? ' – dort Freelancer einplanen' : ''}.`; }
  if (/(lagerkonflikt|inventar.*konflikt|konflikt)/.test(t)) { const c = A.invConflicts(); return c.length ? c.map(k => `${esc(CAT[k.cat].name)}: ${esc(k.a.customer.split(' ')[0])} und ${esc(k.b.customer.split(' ')[0])} brauchen ${k.need}, Lager hat ${k.have}.`).join(' ') : 'Keine Lagerkonflikte.'; }
  if (/(status|wo stehen|fortschritt|nächste)/.test(t)) return `${esc(x.p.customer)}: ${Object.keys(S().done).filter(k => S().done[k]).length} von ${D.STEPS.length} Schritten erledigt. Nächster Schritt: <b>${esc(x.nx ? x.nx.title : 'abgeschlossen')}</b>.`;
  const n = NAV.find(([re]) => re.test(t));
  if (n && /(zeig|öffne|geh|wechsel|bring|zu |nach|ansehen|anzeigen)|^\w+$/.test(t)) { nav(n[1]); return `Hier ist <b>${esc(D.STEPS.find(s => s.id === n[1])?.title || SHORT[n[1]] || n[1])}</b>.`; }
  return null;
}

/* ---------- Claude mit Werkzeugen ---------- */
function tools() {
  return [...(A.botTools || []),
    { name: 'navigate', description: 'Öffnet eine Ansicht oder einen Prozessschritt. target: start, cockpit, neu, prozess oder eine Schritt-ID: ' + D.STEPS.map(s => s.id).join(', '), inputSchema: { type: 'object', properties: { target: { type: 'string' } }, required: ['target'] }, execute: ({ target }) => { nav(target); return 'ok'; } },
    { name: 'change_design', description: 'Ändert das 3D-Modell des aktuellen Projekts. text = deutsche Anweisung wie "zwei Pflanzen hinzufügen, ohne Podest, statt Display eine LED-Wand". Gibt die umgesetzten Änderungen und das neue Fahrzeug zurück.', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] }, execute: ({ text }) => { const ops = A.parseChanges(text).filter(o => o.type !== 'note'); A.applyOps(ops); A.changed('Claude'); const lp = A.planLoad(); return { done: ops.map(o => o.txt), vehicle: lp.veh.name, loads: lp.loads.length }; } },
    { name: 'open_project', description: 'Öffnet ein Projekt per Kundenname oder Projektnummer.', inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] }, execute: ({ query }) => { const p = findProject(query); if (!p) throw new Error('nicht gefunden'); A.openProject(p.id); return p.customer; } },
    { name: 'run_scenario', description: 'Spielt ein Nutzungsszenario im 3D-Modell ab und gibt die Prüfergebnisse zurück. id: gespraech, video, demo, andrang, barriere', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }, execute: ({ id }) => { A.runScenario(id); const r = A.scenarioSummary().find(y => y.k === id); return r ? r.checks.map(c => c[0] + ': ' + c[1] + ' – ' + c[2]) : 'unbekannt'; } },
    { name: 'project_facts', description: 'Liefert Kennzahlen des aktuellen Projekts (Kosten, Budget, Fahrzeug, Packstücke, Aufbauzeit, Route, Bauteile, nächster Schritt).', inputSchema: { type: 'object', properties: {} }, execute: () => facts() },
    { name: 'portfolio_facts', description: 'Liefert alle Projekte mit Status, Messe, Termin, Angebot und Kosten sowie Crew-Spitzenauslastung und Lagerkonflikte.', inputSchema: { type: 'object', properties: {} }, execute: () => ({ projects: A.projects().map(p => ({ id: p.id, kunde: p.customer, status: p.status, messe: A.fairOf(p).name, start: A.fairOf(p).start, angebot: p.offer, kostenPlan: p.costPlan, kostenIst: p.costAct })), konflikte: A.invConflicts().map(c => CAT[c.cat].name + ': ' + c.a.customer + ' / ' + c.b.customer) }) }
  ];
}
function facts() {
  const x = status(), s = S();
  return { projekt: x.p.customer, messe: x.f.name, ort: x.f.venue, start: x.f.start, flaeche: s.stand.W + ' x ' + s.stand.D + ' m', kosten: Math.round(x.tot), budget: s.brief.budget, fahrzeug: x.LP ? x.LP.veh.name : '', ladungen: x.LP ? x.LP.loads.length : 0, packstuecke: x.LP ? x.LP.boxes.length : 0, gewichtKg: x.LP ? Math.round(x.LP.total) : 0,
    aufbauMannstunden: x.bt ? Math.round(x.bt.total / 60) : 0, aufbauTage: x.bt ? +x.bt.days.toFixed(1) : 0, entfernungKm: x.f.distanceKm, bauteile: s.items.map(i => CAT[i.cat].name), naechsterSchritt: x.nx ? x.nx.title : 'fertig', aktuelleAnsicht: s.step };
}
async function claude(t) {
  hist.push({ role: 'user', content: t });
  const sys = `Du bist der Assistent eines Messebau- und Messelogistik-Tools. Antworte auf Deutsch, knapp (max. 3 Sätze), konkret mit Zahlen. Nutze die Werkzeuge, um Fakten zu holen oder Aktionen auszuführen. Aktuelles Projekt: ${JSON.stringify(facts())}`;
  const msgs = [{ role: 'user', content: sys + '\n\nNutzer: ' + hist[0].content }].concat(hist.slice(1, -1)).concat(hist.length > 1 ? [hist[hist.length - 1]] : []);
  const wait = document.createElement('div'); wait.className = 'msg bot'; wait.textContent = '…'; $('#botlog').appendChild(wait);
  try {
    const r = await A.ai.sample(msgs.slice(-9), { tools: tools(), modelTier: 'default', cache: false, onText: ({ text }) => { wait.textContent = text; } });
    wait.remove(); hist.push({ role: 'assistant', content: r.text }); say(esc(r.text));
  } catch (e) { wait.remove(); hist.pop(); say(e && e.code === 'rate_limited' ? 'Claude ist gerade ausgelastet – bitte gleich noch einmal.' : 'Das habe ich nicht verstanden. „Hilfe“ zeigt Beispiele.'); }
}
let dictTarget = null;
async function send(t, voice) {
  if (!t) return; $('#botin').value = ''; palette('');
  if (voice && dictTarget && document.getElementById(dictTarget)) { const f = document.getElementById(dictTarget); f.value = (f.value ? f.value + ' ' : '') + t; f.dispatchEvent(new Event('input', { bubbles: true })); add('me', esc(t)); say('Text übernommen ins Feld.', false); if (dictTarget === 'fbt') document.querySelector('[data-act="fbparse"]')?.click(); dictTarget = null; return; }
  add('me', esc(t)); viaVoice = !!voice;
  let r = null; try { r = local(t); } catch (e) { console.warn(e); }
  if (r) { say(r); return; }
  if (A.ai.sample) { await claude(t); return; }
  say('Das kann ich lokal nicht beantworten. Versuch z. B. „Was kostet der Stand?“, „Zeig die Ladeplanung“ oder „zwei Stehtische mehr“. In der veröffentlichten Version beantwortet Claude auch freie Fragen.');
}
A.botSay = say;

/* ---------- Ereignisse ---------- */
const launcher=$('#botbtn'), legend=$('#hud');
let anchor=null,held=null,moved=false;
launcher.title='Klicken zum Öffnen · Ziehen zum Verschieben · Alt-Klick zum Zurücksetzen';
function positionBot(){
  const w=launcher.offsetWidth,h=launcher.offsetHeight;
  if(!w)return;
  const x=Math.max(6,Math.min(innerWidth-w-6,anchor?.x??innerWidth-w-18));
  let y=Math.max(6,Math.min(innerHeight-h-6,anchor?.y??innerHeight-h-18));
  const rects=[legend,$('#spaceKey'),$('#vtools')].filter(Boolean).map(n=>n.getBoundingClientRect())
    .filter(r=>r.height&&x+w>r.left-10&&x<r.right+10);
  const candidates=[y,...rects.flatMap(r=>[r.top-h-12,r.bottom+12]),6,innerHeight-h-6];
  y=candidates.filter(t=>t>=6&&t+h<=innerHeight-6&&!rects.some(r=>t+h>r.top-8&&t<r.bottom+8))
    .sort((a,b)=>Math.abs(a-y)-Math.abs(b-y))[0]??6;
  Object.assign(launcher.style,{left:x+'px',top:y+'px',bottom:'auto',right:'auto'});
}
launcher.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  moved=false;held=[e.clientX,e.clientY,launcher.offsetLeft,launcher.offsetTop];
  launcher.setPointerCapture(e.pointerId);
};
launcher.onpointermove=e=>{
  if(!held||!e.isPrimary)return;
  const dx=e.clientX-held[0],dy=e.clientY-held[1];
  if(Math.hypot(dx,dy)>5)moved=true;
  if(moved){anchor={x:held[2]+dx,y:held[3]+dy};positionBot()}
};
launcher.onpointerup=launcher.onpointercancel=()=>{held=null};
launcher.onclick=e=>{if(e.altKey){anchor=null;positionBot()}else if(!moved||!e.detail)openBot();moved=false};
const follow=new ResizeObserver(positionBot);
[legend,launcher,$('#stage'),$('#vtools'),$('#spaceKey')].forEach(n=>follow.observe(n));
addEventListener('resize',positionBot);addEventListener('scroll',positionBot,{passive:true});
positionBot();
$('#botx').onclick = closeBot;
$('#botspk').onclick = () => { speak = !speak; $('#botspk').setAttribute('aria-pressed', speak); $('#botspk').textContent = speak ? '🔊' : '🔈'; if (!speak) { 'speechSynthesis' in window && speechSynthesis.cancel(); A.ai.tts && A.ai.tts.stop(); } };
$('#botmic').onclick = () => listening ? stopMic() : startMic();
$('#botform').onsubmit = e => { e.preventDefault(); const t = $('#botin').value.trim(); if (palList.length && document.activeElement === $('#botin') && palSel > 0) { palList[palSel].run(); palette(''); $('#botin').value = ''; return; } send(t, false); };
$('#botin').addEventListener('input', e => palette(e.target.value));
$('#botin').addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeBot(); return; }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && palList.length) { e.preventDefault(); palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + palList.length) % palList.length; document.querySelectorAll('#botpal button').forEach((b, i) => b.classList.toggle('on', i === palSel)); }
});
document.addEventListener('click', e => {
  const s = e.target.closest('[data-bs]'); if (s) { send(s.dataset.bs, false); return; }
  const p = e.target.closest('[data-pi]'); if (p) { palList[+p.dataset.pi].run(); palette(''); $('#botin').value = ''; }
});
HOOK.act.botopen = () => openBot();
HOOK.act.botmic = () => { dictTarget = S().step === 'feedback' ? 'fbt' : S().step === 'vorort' ? 'vft' : null; openBot(false); startMic(); };
});
