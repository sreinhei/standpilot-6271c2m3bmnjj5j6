/* Team & Kommunikation je Projekt: Rollen intern und beim Kunden, Kommunikationshistorie
   (E-Mails, Telefonate, Termine, Aufzeichnungen mit Transkript) als Beispieldaten „aus dem Brain“,
   daraus abgeleitete Zusagen und offene Punkte, abfragbar über den Assistenten. */
(window.EXT = window.EXT || []).push(A => {
const { $, esc, HOOK, d0, addD, eur } = A, D = window.D, { STEPS } = D;
const KEY = 'messe-comm-v1';
const store = Object.assign({ extra: {}, done: {} }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };
const TODAY = d0(D.TODAY);
const iso = d => d.toISOString().slice(0, 10);
const fdt = s => { const d = d0(s); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getFullYear()).slice(2); };
const svg = p => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const TY = {
  'E-Mail': svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6 8.5 7 8.5-7"/>'),
  Telefonat: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  Termin: svg('<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  Aufzeichnung: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>')
};
const POOL = { design: ['Lea Hoffmann', 'Tobias Renner', 'Nora Albers'], bau: ['Marco Brandt', 'Svenja Keller', 'Emre Yilmaz'], log: ['Katrin Vogt', 'Dirk Hansen'], fin: ['Petra Lohmann'] };
const pick = (arr, p) => arr[[...p.id].reduce((a, c) => a + c.charCodeAt(0), 0) % arr.length];

/* ---------- Soll-Termine: relativ zum Messebeginn; bei neuen Anfragen ab Eingang gestaucht ---------- */
function planDate(p, s) {
  const fs = d0(A.fairOf(p).start), d = addD(fs, Math.round(s.wk * 7));
  if (p.status !== 'neu') return d;
  const d1 = addD(fs, Math.round(STEPS[0].wk * 7)), st0 = addD(TODAY, 3);
  return d1 >= st0 || d >= fs ? d : new Date(st0.getTime() + (d - d1) * (fs - st0) / (fs - d1));
}
A.planDate = planDate;

/* ---------- Team ---------- */
function custOf(p) { const c = A.crm; return c ? c.db.customers.find(x => x.id === c.db.pmap[p.id]) : null; }
function team(p) {
  const c = custOf(p), k = c?.contacts || [], dom = (k[0]?.email || '').split('@')[1] || 'kunde.example';
  const pl = p.pl && p.pl !== 'offen' ? p.pl : null;
  const intern = [
    { role: 'Projektleitung', name: pl || 'noch nicht besetzt', mail: pl ? pl.toLowerCase().replace(/\s+/g, '.').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue') + '@standpilot.example' : '' },
    { role: 'Design & 3D', name: pick(POOL.design, p) },
    { role: 'Messebau-Leitung', name: pick(POOL.bau, p) },
    { role: 'Logistik & Disposition', name: pick(POOL.log, p) },
    { role: 'Abrechnung', name: POOL.fin[0] }
  ];
  const PR = A.crm?.PROLES || [], rank = r => { const i = PR.indexOf(r || 'Ansprechpartner'); return i < 0 ? 99 : i; };
  const kunde = k.filter(x => x.name && (!(x.zust || []).length || x.zust.includes(p.id)))
    .sort((a, b) => rank(a.prole) - rank(b.prole))
    .map(x => ({ role: (x.prole || 'Ansprechpartner') + (x.role ? ' · ' + x.role : ''), name: x.name, mail: x.email, tel: x.phone, only: (x.zust || []).length > 0 }));
  if (!kunde.length) kunde.push({ role: 'Ansprechpartner', name: 'noch nicht hinterlegt', mail: c?.email || '' });
  return { intern, kunde, c };
}

/* ---------- Kommunikationshistorie (Beispieldaten) ---------- */
function events(p) {
  const f = A.fairOf(p), fs = d0(f.start), st = p.id === A.S.pid ? A.S : A.metrics(p).st, T = team(p);
  const kd = T.kunde[0]?.name || 'Kunde', kf = T.kunde[1]?.name, pl = T.intern[0].name, des = T.intern[1].name, bau = T.intern[2].name, lg = T.intern[3].name;
  const at = id => { const d = planDate(p, STEPS.find(x => x.id === id)); return d > TODAY ? TODAY : d; };
  const has = id => !!st.done[id] || id === 'anfrage';
  const ex = (p.short || '').split('.')[0];
  const L = [];
  const E = (step, off, type, title, who, sum, body, pts = []) => { if (!has(step)) return; const d = addD(at(step), off); if (d > TODAY) return; L.push({ id: p.id + '-' + step + '-' + type, step, d: iso(d), type, title, who, sum, body, pts, src: 'Brain' }); };
  E('anfrage', -3, 'E-Mail', `Anfrage Messestand ${f.name}`, [kd, pl], `${kd} fragt einen ${p.type || 'Stand'} mit ${p.W * p.D} m² an. ${ex}.`,
    `Sehr geehrte Damen und Herren,\n\nfür die ${f.name} (${f.venue}) planen wir einen ${p.type || 'Stand'} mit ca. ${p.W} × ${p.D} m. ${ex}. Budgetrahmen ca. ${eur(p.budget || 0)}.\nKönnen Sie uns bis Monatsende ein erstes Konzept und ein Angebot schicken?\n\nViele Grüße\n${kd}`,
    [{ t: 'Offen', x: 'Konzept und Angebot bis Monatsende', who: pl }]);
  E('briefing', 0, 'Aufzeichnung', 'Briefing-Termin (Teams, 48 min)', [kd, kf, pl, des].filter(Boolean), 'Ziele, Exponat, Besucherführung und Budget besprochen. Transkript automatisch zusammengefasst.',
    `[00:02:10] ${kd}: Wichtig ist uns, dass das Exponat vom Hauptgang aus sichtbar ist.\n[00:07:45] ${des}: Dann drehen wir die offene Seite zum Gang und setzen den Pylon an die Ecke.\n[00:15:30] ${kf || kd}: Das Exponat braucht Starkstrom, 16 A CEE.\n[00:22:05] ${kd}: Wir brauchen eine geschlossene Besprechungsecke für vier Personen.\n[00:31:40] ${pl}: Budget bleibt bei ${eur(p.budget || 0)} netto inklusive Logistik.\n[00:44:12] ${kd}: Bitte Varianten mit und ohne Podest.`,
    [{ t: 'Entscheidung', x: 'Offene Seite zum Hauptgang, Pylon an der Ecke', who: des }, { t: 'Zusage', x: 'Zwei Varianten (mit/ohne Podest) vorlegen', who: des }, { t: 'Offen', x: 'Starkstrom 16 A CEE beim Veranstalter bestellen', who: pl }]);
  E('anmeldung', 2, 'Telefonat', 'Rückfrage Standanmeldung', [pl, kd], 'Standnummer und Hallenplan bestätigt, Anmeldung läuft über den Kunden.', `Telefonnotiz ${pl}: ${kd} hat die Anmeldung beim Veranstalter abgeschickt. Hallenplan kommt per Mail.`, [{ t: 'Zusage', x: 'Kunde schickt Hallenplan als IFC', who: kd }]);
  E('konzept', 5, 'E-Mail', 'Angebot und Konzept versendet', [pl, kd], 'Angebot mit 3D-Konzept als PDF und XRechnung-fähiger Kalkulation versendet.', `Hallo ${kd.split(' ')[0]},\n\nanbei unser Angebot und das Konzept für die ${f.name}. Die Positionen sind direkt aus dem 3D-Modell kalkuliert.\n\nBeste Grüße\n${pl}`);
  E('grob', 3, 'Aufzeichnung', 'Abstimmung 3D-Grobplan (Teams, 35 min)', [kd, kf, pl, des].filter(Boolean), 'Grobplan am 3D-Modell durchgesprochen: Theke näher an den Gang, Lounge bleibt. Transkript automatisch zusammengefasst.',
    `[00:03:40] ${des}: Hier sehen Sie den Stand im 3D-Modell, die Theke steht an der Gangseite.\n[00:11:05] ${kd}: Die Theke darf gern noch etwas näher an den Gang.\n[00:19:30] ${kf || kd}: Die finalen Maße vom ${ex.includes('Getriebemotor') ? 'KX-400' : 'Exponat'} schicke ich Ihnen bis Ende der Woche.\n[00:27:15] ${pl}: Dann kommen die fotorealistischen Ansichten in der Woche danach.`,
    [{ t: 'Zusage', x: 'Fotorealistische Ansichten aus Besuchersicht nachliefern', who: des }, { t: 'Offen', x: 'Finale Exponat-Maße bestätigen', who: kf || kd }, { t: 'Offen', x: 'CD-Manual in aktueller Version nachreichen', who: kd }]);
  E('foto', 2, 'E-Mail', 'Fotorealistische Ansichten versendet', [des, kd], 'Vier Ansichten aus Besuchersicht versendet, Rückmeldung zu Bodenfarbe und Grafik erbeten.',
    `Hallo ${kd.split(' ')[0]},\n\nanbei die fotorealistischen Ansichten Ihres Stands, auch aus Sicht eines Besuchers im Hauptgang. Für die Grafik brauchen wir bis Ende des Monats Ihre Rückmeldung zur Bodenfarbe und die Logos in Druckqualität.\n\nViele Grüße\n${des}`,
    [{ t: 'Offen', x: 'Rückmeldung zur Bodenfarbe', who: kd }, { t: 'Offen', x: 'Logos in Druckqualität liefern', who: kd }]);
  E('praesentation', 1, 'Aufzeichnung', 'Konzeptpräsentation beim Kunden (62 min)', [kd, kf, pl, des].filter(Boolean), 'Variante „Kompakt“ favorisiert, Wunsch nach hellerem Boden und größerer LED-Wand.',
    `[00:05:00] ${des}: Wir zeigen drei Varianten, alle mit Aufbau in zwei Tagen.\n[00:18:22] ${kd}: Die kompakte Variante gefällt uns am besten.\n[00:26:10] ${kd}: Der Boden ist uns zu dunkel, lieber hell.\n[00:41:35] ${kf || kd}: Kann die LED-Wand größer werden? Unser Video ist 16:9.\n[00:55:02] ${pl}: Wir rechnen das nach und schicken bis Freitag ein Update.`,
    [{ t: 'Entscheidung', x: 'Variante „Kompakt“ wird weiterverfolgt', who: kd }, { t: 'Zusage', x: 'Update mit hellem Boden und größerer LED-Wand bis Freitag', who: pl }]);
  E('freigabe', 0, 'E-Mail', 'Freigabe Entwurf', [kd, pl], 'Kunde gibt den Entwurf frei, Druckdaten folgen.', `Hallo ${pl.split(' ')[0]},\n\nwir geben den Entwurf in der Version vom ${fdt(iso(at('freigabe')))} frei. Logos und Bildmaterial kommen über unsere Agentur.\n\n${kd}`, [{ t: 'Offen', x: 'Druckdaten von der Agentur anfordern', who: des }]);
  E('bestellung', 0, 'Telefonat', 'Technik mit Messe-Service abgestimmt', [pl, kf || kd], 'Strom, Wasser und Abhängepunkte beim Veranstalter bestellt, Frist eingehalten.', `Telefonnotiz ${pl}: Bestellung über das Serviceportal abgeschickt. Starkstrom für das Exponat bestätigt.`);
  E('logistik', 0, 'E-Mail', 'Anlieferzeitfenster und Ladeliste', [lg, kd], `Zeitfenster für ${f.name} bestätigt, Ladeliste an Spedition.`, `Hallo ${kd.split(' ')[0]},\n\ndas Anlieferzeitfenster am ${fdt(f.aufbau)} ist bestätigt. Ihr Exponat wird separat angeliefert, bitte 2 Stunden vor uns.\n\n${lg}`, [{ t: 'Zusage', x: 'Exponat kommt 2 Stunden vor dem Messebau-Lkw', who: kd }]);
  E('aufbau', 0, 'Termin', 'Standabnahme vor Ort', [kd, bau, pl], 'Stand abgenommen, kleinere Nacharbeiten an der Theke.', `Abnahmeprotokoll: 2 Mängel (Kante Theke, Spot über Exponat). Nacharbeit bis Messebeginn durch ${bau}.`, [{ t: 'Zusage', x: 'Nacharbeit Theke und Spot bis Messebeginn', who: bau }]);
  E('vorort', 1, 'Aufzeichnung', 'Abschlussgespräch und Zufriedenheit (25 min)', [kd, pl], `Bewertung ${p.rating ? String(p.rating).replace('.', ',') : '4,5'} von 5. Lob für Aufbauzeit, Wunsch nach früherer Grafikfreigabe.`,
    `[00:03:15] ${kd}: Der Aufbau war schneller als letztes Jahr.\n[00:09:40] ${kd}: Die Grafikfreigabe war knapp, nächstes Mal früher.\n[00:17:20] ${pl}: Wir nehmen das als Lessons Learned in die Vorlage.\n[00:22:05] ${kd}: Für die nächste Messe würden wir gern wieder mit Ihnen planen.`,
    [{ t: 'Entscheidung', x: 'Folgeprojekt für die nächste Messe angefragt', who: kd }]);
  E('abrechnung', 0, 'E-Mail', 'Schlussrechnung als XRechnung', [T.intern[4].name, 'Buchhaltung'], 'Schlussrechnung elektronisch übermittelt.', 'Anbei die Schlussrechnung im Format XRechnung 3.0 (UBL).');
  return [...L, ...(store.extra[p.id] || [])].sort((a, b) => b.d.localeCompare(a.d));
}
const points = p => {
  const st = p.id === A.S.pid ? A.S : A.metrics(p).st;
  const later = step => { const i = STEPS.findIndex(s => s.id === step); return i >= 0 && STEPS.slice(i + 2).some(s => st.done[s.id]); };
  return events(p).flatMap(e => e.pts.map((x, i) => ({ ...x, k: e.id + ':' + i, d: e.d, src: e.title, done: !!store.done[e.id + ':' + i] || (e.step && x.t !== 'Entscheidung' && later(e.step)) })));
};

/* ---------- Reiter „Team“ ---------- */
let filt = 'Alle', q = '';
function listHTML(p) {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean);
  const ev = events(p).filter(e => (filt === 'Alle' || e.type === filt) && w.every(x => (e.title + ' ' + e.sum + ' ' + e.body + ' ' + e.who.join(' ')).toLowerCase().includes(x)));
  if (!ev.length) return '<p class="gdSmall">Keine Einträge.</p>';
  return ev.map(e => `<details class="cmEv"><summary><span class="cmIc">${TY[e.type]}</span><span><b>${esc(e.title)}</b><small>${fdt(e.d)} · ${esc(e.type)} · ${esc(e.who.join(', '))}</small><em>${esc(e.sum)}</em></span></summary>
  <pre class="cmBody">${esc(e.body)}</pre>${e.pts.length ? `<ul class="cmPts">${e.pts.map(x => `<li class="${x.t}"><span>${x.t}</span>${esc(x.x)} <small>· ${esc(x.who)}</small></li>`).join('')}</ul>` : ''}<small class="cmSrc">Quelle: ${e.src === 'Brain' ? 'Brain (Beispieldaten)' : esc(e.src)}</small></details>`).join('');
}
function view() {
  const p = A.drawerProject?.() || null, sel = '';
  if (!p) return `<p class="gdEmpty">Wählen Sie oben ein Projekt, um Team, offene Punkte und Kommunikation zu sehen.</p>`;
  const T = team(p), P = points(p).filter(x => x.t !== 'Entscheidung' && !x.done);
  const person = m => `<li><small>${esc(m.role)}${m.only ? ' · <b class="cmOnly">nur dieses Projekt</b>' : ''}</small><span>${esc(m.name)}</span>${m.mail ? `<a href="mailto:${esc(m.mail)}" title="${esc(m.mail)}">${TY['E-Mail']}</a>` : ''}${m.tel ? `<a href="tel:${esc(m.tel.replace(/\s/g, ''))}" title="${esc(m.tel)}">${TY.Telefonat}</a>` : ''}</li>`;
  return sel + `
  <div class="cmTeam"><div><h4>Projektteam</h4><ul>${T.intern.map(person).join('')}</ul></div><div><h4>Beim Kunden</h4><ul>${T.kunde.map(person).join('')}</ul>${T.c ? `<button class="btn sm cmEdit" data-gact="crmCust" data-id="${esc(T.c.id)}">In der Kundenakte pflegen</button>` : ''}</div></div>
  <h4>Offene Zusagen und Punkte</h4>${P.length ? `<ul class="cmOpen">${P.map(x => `<li><label><input type="checkbox" data-cmdone="${esc(x.k)}"><span class="cmT ${x.t}">${x.t}</span>${esc(x.x)}</label><small>${esc(x.who)} · aus „${esc(x.src)}“ · ${fdt(x.d)}</small></li>`).join('')}</ul>` : '<p class="gdSmall">Nichts offen.</p>'}
  <h4 class="cmH">Kommunikation <span class="cmBrain">Brain · Beispieldaten</span></h4>
  <div class="cmTools"><div class="cmChips">${['Alle', 'E-Mail', 'Telefonat', 'Termin', 'Aufzeichnung'].map(t => `<button data-cmf="${t}" class="${filt === t ? 'on' : ''}">${t}</button>`).join('')}</div>
  <input id="cmQ" type="search" placeholder="In Mails und Transkripten suchen …" value="${esc(q)}"><button class="btn sm" data-cmsync="1">Neu einlesen</button></div>
  <div id="cmList">${listHTML(p)}</div>
  <h4>Assistent fragen</h4><div class="cmAsk">${[`Was ist bei ${p.customer.split(' ')[0]} noch offen?`, `Was wurde bei ${p.customer.split(' ')[0]} im Briefing entschieden?`, `Was hat ${(T.kunde[0]?.name || 'der Kunde').split(' ').slice(-1)[0]} zuletzt gesagt?`, `Wer ist im Projektteam von ${p.customer.split(' ')[0]}?`].map(x => `<button data-cmask="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
}
(A.drawerTabs = A.drawerTabs || []).push({ k: 'team', t: 'Team', at: 3, render: view });
const repaint = () => A.drawerPaint?.(true);
document.addEventListener('change', e => {
  if (e.target.dataset?.cmdone) { store.done[e.target.dataset.cmdone] = true; save(); A.toast('Als erledigt markiert.'); repaint(); }
});
document.addEventListener('input', e => { if (e.target.id === 'cmQ') { q = e.target.value; const p = A.drawerProject?.(); if (p) $('#cmList').innerHTML = listHTML(p); } });
document.addEventListener('click', e => {
  const f = e.target.closest('[data-cmf]'); if (f) { filt = f.dataset.cmf; repaint(); return; }
  const a = e.target.closest('[data-cmask]'); if (a) { ask(a.dataset.cmask); return; }
  const s = e.target.closest('[data-cmsync]'); if (s) { sync(s); }
});
function ask(text) {
  if ($('#bot')?.hidden) $('#botbtn')?.click();
  setTimeout(() => { const i = $('#botin'); if (!i) return; i.value = text; $('#botform').requestSubmit(); }, 120);
}
/* Simuliertes Einlesen: eine neue Nachricht des Kunden kommt hinzu */
function sync(btn) {
  const p = A.drawerProject?.(); if (!p) return;
  const T = team(p), kd = T.kunde[0]?.name || 'Kunde', pl = T.intern[0].name;
  btn.disabled = true; btn.textContent = 'Liest ein …';
  setTimeout(() => {
    const n = (store.extra[p.id] || []).length;
    const e = { id: p.id + '-x' + n, d: D.TODAY, type: 'E-Mail', title: n ? `Rückfrage ${n + 1}: Hotelkontingent Standpersonal` : 'Rückfrage: Bildschirm-Content und Termine', who: [kd, pl], sum: n ? 'Kunde fragt nach Hotelzimmern für 6 Personen in Messenähe.' : 'Kunde liefert das Video bis Ende des Monats und fragt nach einem Termin für den Probelauf.', body: n ? `Hallo ${pl.split(' ')[0]},\n\nkönnen Sie über Ihr Kontingent 6 Zimmer für unser Standpersonal reservieren?\n\n${kd}` : `Hallo ${pl.split(' ')[0]},\n\ndas Video für die LED-Wand liefern wir bis Monatsende. Können wir einen Probelauf in Ihrer Werkstatt machen?\n\nViele Grüße\n${kd}`, pts: [{ t: 'Offen', x: n ? 'Hotelkontingent für 6 Personen prüfen' : 'Termin für Probelauf in der Werkstatt anbieten', who: pl }], src: 'Brain' };
    (store.extra[p.id] = store.extra[p.id] || []).push(e); save();
    A.toast('1 neue E-Mail aus dem Brain eingelesen und dem Projekt zugeordnet (Demo).'); repaint();
  }, 900);
}

/* ---------- Assistent ---------- */
const projIn = t => A.projects().find(p => t.includes(p.customer.toLowerCase().split(/[ -]/)[0])) || A.cur();
(A.botLocal = A.botLocal || []).push((t) => {
  let p = projIn(t), short = p.customer.replace(/ (GmbH|AG|SE)$/, '');
  const T = team(p);
  if (/^(kunde sagt|feedback|der kunde (möchte|will|wünscht))/.test(t) || /(szenario|simul)/.test(t)) return null;
  if (/(wer ist|wer sind|projektteam|ansprechpartner|zuständig|rollen)/.test(t)) return `<b>${esc(short)}</b> · Team: ${T.intern.map(m => `${esc(m.role)}: ${esc(m.name)}`).join(', ')}. Beim Kunden: ${T.kunde.map(m => `${esc(m.name)} (${esc(m.role)})`).join(', ')}.`;
  if (/(noch offen|offenen? (punkte|zusagen|themen|fragen)|was ist .*offen\b|zusagen?\b|versproch|vereinbart|to-?dos?\b)/.test(t) && !/(rechnung|angebot|posten)/.test(t)) { const P = points(p).filter(x => x.t !== 'Entscheidung' && !x.done); return P.length ? `<b>${esc(short)}</b> · ${P.length} offene Punkte: ${P.map(x => `${esc(x.x)} (${esc(x.who)})`).join('; ')}.` : `Bei ${esc(short)} ist nichts offen.`; }
  if (/(entschied|entscheidung|beschlossen)/.test(t)) { const ev = events(p).filter(e => (/briefing/.test(t) ? /Briefing/.test(e.title) : /präsentation/.test(t) ? /präsentation/i.test(e.title) : true) && e.pts.some(x => x.t === 'Entscheidung')); return ev.length ? `<b>${esc(short)}</b><br>` + ev.slice(0, 2).map(e => `<b>${esc(e.title)}</b> (${fdt(e.d)}): ${e.pts.filter(x => x.t === 'Entscheidung').map(x => esc(x.x)).join('; ')}`).join('<br>') : `Bei ${esc(short)} gibt es dazu noch keine Entscheidung in der Kommunikation (Projektstand: ${esc(((D.STATUS || []).find(x => x[0] === p.status) || [, p.status])[1])}).`; }
  if (/(gesagt|sagte|letzte[sn]? gespräch|im gespräch|transkript|aufzeichnung|letzte (mail|e-mail|nachricht|kontakt)|kommunikation)/.test(t) && /^(was|wann|wer|wie|zeig|gib|fass)/.test(t)) {
    const hit = m => m.name && m.name.length > 3 && t.includes(m.name.toLowerCase().split(' ').slice(-1)[0]);
    let who = [...T.kunde, ...T.intern].find(hit);
    if (!who) for (const q of A.projects()) { const T2 = team(q), m = [...T2.kunde, ...T2.intern].find(hit); if (m) { who = m; p = q; short = q.customer.replace(/ (GmbH|AG|SE)$/, ''); break; } }
    let ev = events(p).filter(e => !who || e.who.includes(who.name));
    if (/transkript|aufzeichnung/.test(t)) ev = ev.filter(e => e.type === 'Aufzeichnung');
    if (!ev.length) return 'Dazu finde ich nichts in der Kommunikationshistorie.';
    const e = ev[0], quote = who ? (e.body.split('\n').find(l => l.includes(who.name + ':')) || '').replace(/^\[[^\]]+\]\s*/, '') : '';
    return `<b>${esc(short)}</b> · zuletzt${who ? ' mit <b>' + esc(who.name) + '</b>' : ''}: <b>${esc(e.title)}</b> am ${fdt(e.d)}. ${esc(e.sum)}${quote ? `<br>„${esc(quote.split(': ').slice(1).join(': '))}“` : ''}`;
  }
  return null;
});
(A.botTools = A.botTools || []).push({ name: 'project_communication', description: 'Liefert Projektteam mit Rollen, Ansprechpartner beim Kunden, Kommunikationshistorie (E-Mails, Telefonate, Termine, Transkripte) und offene Zusagen eines Projekts. query: Kundenname oder Projektnummer, leer = aktuelles Projekt.', inputSchema: { type: 'object', properties: { query: { type: 'string' } } },
  execute: ({ query }) => { const p = query ? projIn(query.toLowerCase()) : A.cur(); const T = team(p); return { projekt: p.customer, team: T.intern, kunde: T.kunde, offen: points(p).filter(x => !x.done && x.t !== 'Entscheidung'), kommunikation: events(p).slice(0, 12).map(e => ({ datum: e.d, art: e.type, titel: e.title, beteiligte: e.who, zusammenfassung: e.sum, inhalt: e.body })) }; } });
/* Neue Einträge von außen (Kundenportal, Posteingang): { type, title, who[], sum, body, pts[] } */
function addEvent(pid, e) { const list = store.extra[pid] = store.extra[pid] || []; const ev = { id: pid + '-x' + list.length + '-' + Date.now().toString(36), d: D.TODAY, pts: [], src: 'StandPilot', who: [], ...e }; list.push(ev); save(); A.drawerPaint?.(true); return ev; }
A.comm = { team, events, points, addEvent };
});
