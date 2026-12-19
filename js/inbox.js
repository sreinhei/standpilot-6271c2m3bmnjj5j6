/* Posteingang „Brain fragt zurück“: Eine eingehende Kundenmail wird erkannt, in konkrete Modelländerungen
   übersetzt, deren Auswirkung (Fahrzeug, Kosten, Aufbauzeit, Termine) durchgerechnet und als Antwortentwurf
   aufbereitet. Versand ist simuliert – reine Demo der Brain-Analyse. */
(window.EXT = window.EXT || []).push(A => {
const { $, esc, nf, eur, HOOK } = A;
const D = window.D;
const S = () => A.S;

/* ---------- Icons ---------- */
const svg = (p, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  mail: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6 8.5 7 8.5-7"/>'),
  brain: svg('<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h0a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3Z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h0a3 3 0 0 1-3-3"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>', 16),
  cube: svg('<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>', 16)
};

/* ---------- Demo-Mail: jede Zeile wird einzeln vom Brain interpretiert ---------- */
const REQ = [
  'Zusätzlich eine LED-Wand für Live-Demos an der Gangseite.',
  'Eine zweite Lounge-Ecke für ungestörte Vertriebsgespräche.',
  'Ein weiteres Display für unseren Online-Konfigurator.',
  'Zwei Pflanzen als Sichtschutz zum Nachbarstand.',
  'Den Teppich hätten wir gern in Anthrazit statt in Grau.',
  'Wäre am ersten Messeabend ein kleines Get-together mit ca. 40 Gästen auf dem Stand möglich?'
];

/* ---------- Zustand (nur für diese Sitzung) ---------- */
const seen = new Set();          // Projekte, für die bereits benachrichtigt wurde
const box = {};                  // je Projekt: { status, off:Set, draft, mode, logged }
const B = p => box[p.id] = box[p.id] || { status: 'neu', off: new Set(), draft: null, mode: 'zusage', logged: false };
let R = null;                    // letzte Analyse
let preview = null;              // { st, snap, step }
let notifyT = 0;

const cur = () => (A.cur ? A.cur() : null);
const eligible = p => p && (p.status === 'planung' || p.main) && (p.id !== A.S.pid || A.S.modelled);
const fdate = d => { const x = d instanceof Date ? d : new Date(d); return String(x.getDate()).padStart(2, '0') + '.' + String(x.getMonth() + 1).padStart(2, '0') + '.' + x.getFullYear(); };
const hrs = min => nf(min / 60, 1) + ' h';
const sign = (v, f) => (v > 0 ? '+' : v < 0 ? '−' : '±') + f(Math.abs(v));
const vehLabel = lp => lp.multi ? lp.loads.length + ' × ' + lp.veh.name : lp.veh.name;

function people(p) {
  let T = null; try { T = A.comm ? A.comm.team(p) : null; } catch (e) { T = null; }
  const k = (T && T.kunde && T.kunde[0]) || { name: 'Kundenkontakt', mail: 'kontakt@kunde.example', role: 'Marketing' };
  const pl = (T && T.intern && T.intern[0] && T.intern[0].name && !/nicht besetzt/.test(T.intern[0].name)) ? T.intern[0].name : (p.pl && p.pl !== 'offen' ? p.pl : 'Ihr Projektteam');
  const des = T && T.intern && T.intern[1] ? T.intern[1].name : 'Design & 3D';
  return { k, pl, des };
}
function mail(p) {
  const f = A.fairOf(p), who = people(p);
  const first = (who.pl || '').split(' ')[0];
  const intro = `Hallo ${first},\n\nvielen Dank für den aktuellen Entwurf unseres ${p.type || 'Stands'} auf der ${f.name}${f.hall ? ' (Halle ' + f.hall + ')' : ''}. Wir haben ihn intern mit Vertrieb und Geschäftsführung durchgesprochen – grundsätzlich gefällt er uns sehr gut. Ein paar Wünsche hätten wir noch:`;
  const outro = `Ist das im Rahmen unseres Budgets noch machbar? Eine kurze Einschätzung bis Ende der Woche wäre super.\n\nViele Grüße\n${who.k.name}\n${(who.k.role || '').replace(/^Entscheidung · /, '')}${who.k.role ? ', ' : ''}${p.customer}`;
  return { from: who.k, to: who.pl, subject: `AW: Entwurf Messestand ${f.name} – ein paar Wünsche`, intro, req: REQ, outro, who, f };
}
const mailText = m => `${m.intro}\n\n${m.req.map(r => '– ' + r).join('\n')}\n\n${m.outro}`;

/* ---------- Brain: Interpretation ---------- */
function interpret(p) {
  const b = B(p);
  return REQ.map((line, i) => {
    const ops = (A.parseChanges ? A.parseChanges(line) : []).filter(o => o.type !== 'note' && o.type !== 'budget' && o.type !== 'stand');
    return { i, line, ops, ask: !ops.length, off: b.off.has(i) };
  });
}
const activeOps = rows => rows.filter(r => !r.ask && !r.off).flatMap(r => r.ops.map(o => Object.assign({}, o)));

/* ---------- Auswirkungen: vorher / nachher, ohne das Modell anzufassen ---------- */
const DKEYS = ['items', 'stand', 'brand', 'podest', 'cabin', 'deck', 'exhibitOwn', 'uid'];
const designOf = st => JSON.parse(JSON.stringify(DKEYS.reduce((o, k) => (o[k] = st[k], o), {})));
const cloneState = st => Object.assign({}, st, designOf(st));
function transportOf(lp, dist) { const L = lp ? lp.loads.length : 1, v = lp ? lp.veh : D.VEH[2]; return L * (dist * 4 * v.eur + 2 * 180); }
function measure(st, dist) {
  return A.withState(st, () => {
    const lp = A.planLoad(), c = A.costs(), bt = A.buildTime ? A.buildTime() : null;
    // costs() rechnet den Transport mit dem aktuell angezeigten Ladeplan – auf diesen Entwurf umrechnen
    const cost = Object.values(c).reduce((a, x) => a + x, 0) - transportOf(A.LP, dist) + transportOf(lp, dist);
    return { lp, veh: vehLabel(lp), vehId: lp.veh.id, loads: lp.loads.length, kg: lp.total, n: lp.boxes.length, cost, bt, items: st.items.length };
  });
}
function analyze(p) {
  const st = S(), rows = interpret(p), ops = activeOps(rows), f = A.fairOf(p), dist = f.distanceKm || 0;
  const base = preview ? Object.assign({}, st, JSON.parse(preview.snap)) : st;
  const before = measure(cloneState(base), dist);
  const stA = cloneState(base); A.withState(stA, () => A.applyOps(ops));
  const after = measure(stA, dist);
  let deck = null;
  if (after.loads > before.loads || (D.VEH.findIndex(v => v.id === after.vehId) > D.VEH.findIndex(v => v.id === before.vehId))) {
    const stD = cloneState(stA); stD.deck = true;
    const m = measure(stD, dist);
    if (m.loads < after.loads || D.VEH.findIndex(v => v.id === m.vehId) < D.VEH.findIndex(v => v.id === after.vehId)) deck = m;
  }
  const STEP = id => D.STEPS.find(s => s.id === id);
  const fre = A.planDate ? A.planDate(p, STEP('freigabe')) : null, bst = A.planDate ? A.planDate(p, STEP('bestellung')) : null;
  const win = Math.max(1, Math.round((new Date(f.start) - new Date(f.aufbau)) / 864e5));
  const pastFre = !!st.done.freigabe;
  return { p, rows, ops, before, after, deck, f, fre, bst, win, pastFre, budget: st.brief && st.brief.budget };
}

/* ---------- Antwortentwurf ---------- */
function draft(R, mode) {
  const m = mail(R.p), a = R.before, b = R.after, dc = b.cost - a.cost, dt = b.bt && a.bt ? b.bt.total - a.bt.total : 0;
  const greet = `Guten Tag ${m.from.name},`;
  const asks = R.rows.filter(r => r.ask);
  const done = R.rows.filter(r => !r.ask && !r.off), skipped = R.rows.filter(r => !r.ask && r.off);
  const L = [greet, ''];
  if (mode === 'rueckfrage') {
    L.push(`vielen Dank für Ihre Rückmeldung zum Stand auf der ${R.f.name}. Bevor wir die Änderungen einplanen, möchten wir ein paar Punkte mit Ihnen klären:`, '');
    if (b.veh !== a.veh) L.push(`• Mit allen Wünschen passt der Stand nicht mehr in ${a.veh}, sondern benötigt ${b.veh}. Sollen wir alle Punkte umsetzen oder einzelne priorisieren?`);
    if (R.budget && b.cost > R.budget) L.push(`• Die Kosten lägen mit ${eur(b.cost)} über Ihrem Budget von ${eur(R.budget)}. Welche Wünsche sind Ihnen am wichtigsten?`);
    skipped.forEach(r => L.push(`• „${r.line.replace(/[.?]$/, '')}“ würden wir vorerst zurückstellen – passt das für Sie?`));
    asks.forEach(r => L.push(`• ${r.line.replace(/\?$/, '')}: ${askText(r)}`));
    L.push('', 'Gerne besprechen wir das auch kurz telefonisch.');
  } else {
    L.push(`vielen Dank für Ihre Rückmeldung zum Stand auf der ${R.f.name}. Wir haben Ihre Wünsche direkt im 3D-Modell durchgespielt:`, '');
    done.forEach(r => L.push(`• ${r.line.replace(/[.?]$/, '')} → ${r.ops.map(o => o.txt).join(', ')}`));
    L.push('', 'Das bedeutet für Ihr Projekt:');
    L.push(`• Kosten: ${sign(dc, eur)} (neu ${eur(b.cost)}${R.budget ? ', Budget ' + eur(R.budget) + (b.cost > R.budget ? ' – damit ' + eur(b.cost - R.budget) + ' darüber' : ' – bleibt eingehalten') : ''})`);
    if (b.veh !== a.veh) {
      L.push(`• Transport: Der Stand passt nicht mehr in ${a.veh} – nötig wäre ${b.veh} (${nf(b.kg)} kg, ${b.n} Packstücke).${R.deck ? ` Mit einem Zwischendeck im Auflieger bekommen wir alles wieder in ${R.deck.veh} – das würden wir so einplanen.` : ''}`);
    } else L.push(`• Transport: weiterhin ${b.veh}${b.viaDeck ? ' – dafür setzen wir ein Zwischendeck im Auflieger ein' : ''} (${nf(b.kg)} kg statt ${nf(a.kg)} kg)`);
    if (a.bt && b.bt) L.push(`• Aufbau: ${sign(dt, hrs)} Montagezeit, insgesamt ${nf(b.bt.days, 1)} statt ${nf(a.bt.days, 1)} Arbeitstage – ${b.bt.days <= R.win ? 'passt in das Aufbaufenster ab ' + fdate(R.f.aufbau) : 'das Aufbaufenster ab ' + fdate(R.f.aufbau) + ' wird knapp, wir planen zusätzliches Personal ein'}.`);
    if (R.fre) L.push(`• Termine: ${R.pastFre ? 'Die Freigabe ist bereits erfolgt – wir erstellen dazu einen Nachtrag.' : 'Der Freigabetermin am ' + fdate(R.fre) + ' bleibt bestehen; Miet- und LED-Technik bestellen wir bis ' + (R.bst ? fdate(R.bst) : 'zur Service-Bestellung') + '.'}`);
    if (asks.length) { L.push('', 'Rückfragen:'); asks.forEach(r => L.push(`• ${r.line.replace(/\?$/, '')}: ${askText(r)}`)); }
    L.push('', 'Wenn Sie einverstanden sind, genügt eine kurze Bestätigung – dann setzen wir die Änderungen um und schicken Ihnen die aktualisierte Visualisierung.');
  }
  L.push('', 'Mit freundlichen Grüßen', m.who.pl);
  return L.join('\n');
}
function askText(r) {
  if (/teppich/i.test(r.line)) return 'Anthrazit ist möglich. Sollen wir Ihnen dazu zwei Farbmuster (Rips anthrazit / graphit) zuschicken?';
  if (/gäste|get-together|abend/i.test(r.line)) return 'Abendveranstaltungen müssen bei der Messe angemeldet werden. Wie lange soll es dauern, und brauchen Sie Catering über die Kaffeebar hinaus?';
  return 'Können Sie uns das kurz genauer beschreiben?';
}

/* ---------- Kopfzeile: Postfach-Knopf ---------- */
function pending(p) { return eligible(p) && B(p).status === 'neu' ? 1 : 0; }
function ensureBtn() {
  let btn = $('#ibxBtn');
  if (!btn) {
    const anchor = $('#cmdkBtn'); if (!anchor) return;
    anchor.insertAdjacentHTML('afterend', `<button class="drawBtn ibxBtn" id="ibxBtn" type="button" aria-haspopup="dialog" data-tip="Posteingang: vom Brain erkannte Kundenmails">${IC.mail}<span>Post</span><b class="ibxBadge" hidden>1</b></button>`);
    btn = $('#ibxBtn'); btn.addEventListener('click', () => open());
  }
  const p = cur(), n = p ? pending(p) : 0, badge = btn.querySelector('.ibxBadge');
  badge.hidden = !n; badge.textContent = n;
  btn.classList.toggle('has', !!n);
  btn.setAttribute('aria-label', n ? `Posteingang: ${n} neue E-Mail mit Änderungswunsch` : 'Posteingang');
}

/* ---------- Benachrichtigung ---------- */
function notify() {
  const p = cur(); if (!p) return;
  if (document.querySelector('#tour:not([hidden])')) return;   // nicht mitten in die geführte Tour
  if (window.__video && !window.__videoNotify) return;            // Videoaufnahme: nur auf Ansage
  seen.add(p.id);
  const m = mail(p);
  let n = $('#ibxNote');
  if (!n) { document.body.insertAdjacentHTML('beforeend', '<div class="ibxNote" id="ibxNote" role="status" aria-live="polite"></div>'); n = $('#ibxNote'); }
  n.innerHTML = `<div class="ibxN-ic">${IC.mail}</div><div class="ibxN-b"><small>Neue E-Mail von ${esc(m.from.name)} · ${esc(p.customer)}</small><b>${esc(m.subject)}</b><span class="ibxN-tag">${IC.brain} vom Brain erkannt: Änderungswunsch · ${interpret(p).filter(r => !r.ask).length} Änderungen, ${interpret(p).filter(r => r.ask).length} Rückfragen</span>
    <div class="ibxN-act"><button class="btn pri sm" data-ibx="open">Analyse ansehen</button><button class="btn sm" data-ibx="later">Später</button></div></div>
    <button class="ibxN-x" data-ibx="later" aria-label="Benachrichtigung schließen">${IC.x}</button>`;
  n.classList.remove('on'); void n.offsetWidth; n.classList.add('on');
  clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('on'), 14000);
  ensureBtn();
  const btn = $('#ibxBtn'); if (btn) { btn.classList.remove('ring'); void btn.offsetWidth; btn.classList.add('ring'); }
}
function hideNote() { const n = $('#ibxNote'); if (n) n.classList.remove('on'); }

/* ---------- Panel ---------- */
function row(label, a, b, fmt, good) {
  const ch = a !== b;
  const cls = !ch ? '' : (good === undefined ? 'chg' : good ? 'up' : 'down');
  return `<tr class="${cls}"><th>${label}</th><td>${fmt(a)}</td><td class="ibxArr">${ch ? '→' : ''}</td><td><b>${fmt(b)}</b></td></tr>`;
}
function panelHTML() {
  const p = R.p, m = mail(p), a = R.before, b = R.after, bx = B(p);
  const dc = b.cost - a.cost, vehUp = b.veh !== a.veh;
  const statusTag = { neu: '', uebernommen: '<span class="tag ok">Übernommen</span>', rueckfrage: '<span class="tag warn">Rückfrage offen</span>', gesendet: '<span class="tag ok">Antwort gesendet</span>' }[bx.status] || '';
  const okDays = !b.bt || b.bt.days <= R.win;
  const overBudget = R.budget && b.cost > R.budget;
  return `<div class="ibxCard" role="dialog" aria-modal="true" aria-labelledby="ibxTitle">
  <header class="ibxHead"><div>${IC.brain}<div><small>Brain fragt zurück · ${esc(p.customer)}</small><h2 id="ibxTitle">Änderungswunsch per E-Mail ${statusTag}</h2></div></div><button class="ibxX" data-ibx="close" aria-label="Schließen">${IC.x}</button></header>
  <div class="ibxGrid">
    <section class="ibxMail" aria-label="Eingegangene E-Mail">
      <div class="ibxMeta"><span>Von</span><b>${esc(m.from.name)}</b><small>&lt;${esc(m.from.mail || '')}&gt;</small><span>An</span><b>${esc(m.to)}</b><small></small><span>Betreff</span><b class="ibxSubj">${esc(m.subject)}</b><small>${fdate(D.TODAY)}, 09:12</small></div>
      <div class="ibxBody"><p>${esc(m.intro).replace(/\n/g, '<br>')}</p><ul>${R.rows.map(r => `<li class="${r.ask ? 'ask' : r.off ? 'off' : 'hit'}"><mark>${esc(r.line)}</mark></li>`).join('')}</ul><p>${esc(m.outro).replace(/\n/g, '<br>')}</p></div>
    </section>
    <section class="ibxAna" aria-label="Interpretation durch das Brain">
      <h3>${IC.brain} Erkannte Wünsche → Modelländerungen</h3>
      <div class="ibxReqs">${R.rows.map(r => r.ask
        ? `<div class="ibxReq ask"><i>?</i><div><b>Rückfrage nötig</b><small>${esc(r.line)}</small></div></div>`
        : `<label class="ibxReq ${r.off ? 'off' : 'ok'}"><input type="checkbox" data-ibxreq="${r.i}" ${r.off ? '' : 'checked'} ${bx.frozen ? 'disabled' : ''}><div>${r.ops.map(o => `<span class="ibxChip">${esc(o.txt)}</span>`).join('')}<small>${esc(r.line)}</small></div></label>`).join('')}</div>
      <h3>Auswirkung vorher → nachher</h3>
      <table class="ibxImp"><thead><tr><th></th><th>Aktuell</th><th></th><th>Mit Änderungen</th></tr></thead><tbody>
        ${row('Fahrzeug', a.veh, b.veh, esc, vehUp ? false : undefined)}
        ${row('Ladungen', a.loads, b.loads, x => x + (x === 1 ? ' Fahrt' : ' Fahrten'), b.loads > a.loads ? false : undefined)}
        ${row('Gewicht', a.kg, b.kg, x => nf(x) + ' kg')}
        ${row('Packstücke', a.n, b.n, x => String(x))}
        ${row('Kosten gesamt', a.cost, b.cost, eur, dc > 0 ? false : dc < 0 ? true : undefined)}
        ${a.bt && b.bt ? row('Aufbauzeit', a.bt.total, b.bt.total, x => hrs(x)) + row('Aufbau mit Team', a.bt.days, b.bt.days, x => nf(x, 1) + ' Arbeitstage', okDays ? undefined : false) : ''}
      </tbody></table>
      <div class="ibxFlags">
        ${vehUp ? `<p class="ibxFlag bad"><b>Fahrzeugwechsel:</b> passt nicht mehr in ${esc(a.veh)} – benötigt ${esc(b.veh)}.</p>` : `<p class="ibxFlag ok"><b>Fahrzeug unverändert:</b> ${esc(b.veh)}.</p>`}
        ${R.deck ? `<p class="ibxFlag tip"><b>Vorschlag des Brain:</b> Mit Zwischendeck passt alles wieder in ${esc(R.deck.veh)} (${nf(R.deck.kg)} kg). <button class="btn sm" data-ibx="deck">Mit Zwischendeck übernehmen</button></p>` : ''}
        <p class="ibxFlag ${overBudget ? 'bad' : 'ok'}"><b>Kosten ${sign(dc, eur)}</b>${R.budget ? ` · Budget ${eur(R.budget)} ${overBudget ? 'überschritten um ' + eur(b.cost - R.budget) : 'eingehalten (Reserve ' + eur(R.budget - b.cost) + ')'}` : ''}</p>
        <p class="ibxFlag ${okDays ? 'ok' : 'warn'}"><b>Termine:</b> ${R.pastFre ? 'Freigabe bereits erteilt – Änderung nur als Nachtrag.' : R.fre ? 'Freigabe ' + fdate(R.fre) + ' unverändert' : 'Plan unverändert'}${R.bst ? `, Bestellung Miet-/LED-Technik bis ${fdate(R.bst)}` : ''}; Aufbaufenster ${R.win} Tage ab ${fdate(R.f.aufbau)} ${okDays ? 'reicht' : 'wird knapp'}.</p>
      </div>
      <div class="ibxActs">
        <button class="btn" data-ibx="show" aria-pressed="${preview ? 'true' : 'false'}">${IC.cube} ${preview ? 'Vorschau beenden' : 'Im 3D zeigen'}</button>
        <button class="btn pri" data-ibx="accept" ${R.ops.length && bx.status !== 'uebernommen' ? '' : 'disabled'}>Änderung übernehmen</button>
        <button class="btn" data-ibx="decline">Ablehnen / Rückfrage</button>
      </div>
    </section>
  </div>
  <section class="ibxReply" aria-label="Antwortentwurf">
    <div class="ibxRH"><h3>Antwortentwurf ${bx.mode === 'rueckfrage' ? '(Rückfrage)' : '(Zusage mit Auswirkungen)'}</h3><div><button class="btn sm" data-ibx="regen">Neu formulieren</button><button class="btn sm" data-ibx="copy">Kopieren</button><button class="btn sm pri" data-ibx="sent" ${bx.status === 'gesendet' ? 'disabled' : ''}>Als gesendet markieren</button></div></div>
    <textarea id="ibxDraft" rows="12" aria-label="Antwortentwurf an ${esc(m.from.name)}">${esc(bx.draft || '')}</textarea>
    <p class="ibxSmall">Demo: Die Mail ist ein Beispiel, Erkennung und Auswirkungsanalyse zeigen, was das Brain mit echten Postfächern leisten würde. Versand ist simuliert – „Als gesendet markieren“ protokolliert die Antwort nur in der Kommunikationshistorie.</p>
  </section>
</div>`;
}
function paint(regen) {
  const p = cur(); if (!p) return;
  const bx = B(p);
  R = bx.frozen || analyze(p);
  if (regen || bx.draft == null) bx.draft = draft(R, bx.mode);
  const root = $('#ibxModal'); if (!root) return;
  const card = root.querySelector('.ibxCard'), sc = card ? card.scrollTop : 0;
  root.innerHTML = panelHTML();
  root.querySelector('.ibxCard').scrollTop = sc;
}
const saveDraft = () => { const ta = $('#ibxDraft'), p = cur(); if (ta && p) B(p).draft = ta.value; };
let prevFocus = null;
function open() {
  const p = cur();
  if (!p) { A.toast('Bitte zuerst ein Projekt öffnen.'); return; }
  if (!eligible(p)) { A.toast(`Keine neuen Änderungswünsche für ${esc(p.customer)} – das Projekt ist nicht mehr in Planung.`); return; }
  hideNote(); seen.add(p.id);
  let root = $('#ibxModal');
  if (!root) { document.body.insertAdjacentHTML('beforeend', '<div class="ibxModal" id="ibxModal"></div>'); root = $('#ibxModal'); }
  prevFocus = document.activeElement;
  root.classList.add('on');
  paint(false);
  setTimeout(() => { const x = root.querySelector('.ibxX'); x && x.focus(); }, 30);
}
function close() {
  const root = $('#ibxModal'); if (!root) return;
  saveDraft();
  root.classList.remove('on');
  prevFocus && prevFocus.focus && prevFocus.focus();
}
const isOpen = () => { const r = $('#ibxModal'); return !!(r && r.classList.contains('on')); };

/* ---------- 3D-Vorschau (temporär) ---------- */
function showPreview() {
  const p = cur(); if (!p || !R) return;
  if (preview) { endPreview(true); return; }
  if (!A.MODELLED.includes(S().step)) A.go('grob');
  const st = S();
  preview = { st, snap: JSON.stringify(designOf(st)), pid: p.id };
  A.applyOps(R.ops.map(o => Object.assign({}, o)));
  A.refreshLogistics('Vorschau Kundenwunsch'); A.render();
  banner(true);
  close();
  A.toast(`Vorschau: ${R.ops.length} Änderungen aus der Mail von ${esc(mail(p).from.name)} – neue Elemente wachsen ins Modell.`);
}
(A.HOOK.beforeSwitch = A.HOOK.beforeSwitch || []).push(() => { if (preview) endPreview(true); });
addEventListener('pagehide', () => { if (preview) { endPreview(true); A.keep(); } });
function endPreview(silent) {
  if (!preview) return;
  const { st, snap } = preview; preview = null;
  Object.assign(st, JSON.parse(snap)); st.brand.v++;
  banner(false);
  if (A.S === st) { A.V && A.V.resetBrand && A.V.resetBrand(); A.refreshLogistics('Vorschau beendet'); A.render(); }
  if (!silent) A.toast('Vorschau beendet – Modell wieder im Ausgangszustand.');
  if (isOpen()) { saveDraft(); paint(false); }
}
function banner(on) {
  let b = $('#ibxBanner');
  if (!on) { b && b.remove(); return; }
  const stage = $('#stage') || document.body;
  if (!b) { stage.insertAdjacentHTML('beforeend', '<div class="ibxBanner" id="ibxBanner" role="status"></div>'); b = $('#ibxBanner'); }
  b.innerHTML = `${IC.mail}<span><b>Vorschau Kundenwunsch</b> · ${esc(R ? R.after.veh : '')}${R && R.after.veh !== R.before.veh ? ' statt ' + esc(R.before.veh) : ''}</span><button class="btn sm" data-ibx="back">Zurück zur Analyse</button><button class="btn sm" data-ibx="endprev">Vorschau beenden</button><button class="btn sm pri" data-ibx="accept">Übernehmen</button>`;
}

/* ---------- Übernehmen / Ablehnen / Senden ---------- */
function logIncoming(p, bx) {
  if (bx.logged || !A.comm) return; bx.logged = true;
  const m = mail(p);
  try { A.comm.addEvent(p.id, { type: 'E-Mail', title: m.subject, who: [m.from.name, m.who.pl], sum: `${m.from.name} wünscht ${R.rows.filter(r => !r.ask).length} Änderungen am Stand; ${R.rows.filter(r => r.ask).length} Punkte brauchen eine Rückfrage. Vom Brain erkannt und ausgewertet.`, body: mailText(m), pts: R.rows.filter(r => r.ask).map(r => ({ t: 'Offen', x: r.line, who: m.who.pl })) }); } catch (e) {}
}
function accept(extra) {
  const p = cur(); if (!p) return;
  if (!R || R.p.id !== p.id) R = analyze(p);
  const bx = B(p), ops = R.ops.map(o => Object.assign({}, o)).concat(extra || []);
  if (!ops.length) return;
  if (preview) { const { st, snap } = preview; preview = null; Object.assign(st, JSON.parse(snap)); banner(false); }
  const a = R.before, deck = extra && extra.length && R.deck;
  logIncoming(p, bx);
  A.applyOps(ops);
  A.changed('Kundenmail ' + mail(p).from.name);
  bx.status = 'uebernommen'; bx.mode = 'zusage';
  const b = deck ? R.deck : R.after;
  if (A.comm) {
    const m = mail(p);
    try { A.comm.addEvent(p.id, { type: 'E-Mail', title: 'Änderungswunsch übernommen', who: [m.who.pl, m.from.name], sum: `Übernommen: ${ops.map(o => o.txt).join(', ')}. Kosten ${sign(b.cost - a.cost, eur)}, Fahrzeug ${b.veh}.`, body: '', pts: [{ t: 'Zusage', x: `Änderungen aus der Mail vom ${fdate(D.TODAY)} umgesetzt (${ops.length} Punkte), aktualisierte Visualisierung folgt`, who: m.who.pl }] }); } catch (e) {}
  }
  A.toast(`Änderung übernommen: ${ops.length} Punkte, Kosten ${sign(b.cost - a.cost, eur)}${b.veh !== a.veh ? ', Fahrzeug jetzt <b>' + esc(b.veh) + '</b>' : ''}. In der Kommunikationshistorie vermerkt.`);
  ensureBtn();
  // Analyse mit den Werten vor der Übernahme einfrieren (danach wäre „vorher“ = „nachher“)
  bx.frozen = deck ? Object.assign({}, R, { after: Object.assign({}, R.deck, { viaDeck: true }), deck: null }) : R;
  bx.draft = draft(bx.frozen, 'zusage');
  if (isOpen()) paint(false);
}
function decline() {
  const p = cur(); if (!p) return;
  const bx = B(p);
  if (preview) endPreview(true);
  logIncoming(p, bx);
  bx.status = 'rueckfrage'; bx.mode = 'rueckfrage'; bx.draft = null; bx.frozen = null;
  if (A.comm) { const m = mail(p); try { A.comm.addEvent(p.id, { type: 'E-Mail', title: 'Änderungswunsch: Rückfrage an Kunden', who: [m.who.pl], sum: 'Änderungen nicht direkt übernommen – Rückfrage zu Umfang, Budget und offenen Punkten.', body: '', pts: [{ t: 'Offen', x: 'Antwort des Kunden zur Priorisierung der Änderungswünsche', who: m.from.name }] }); } catch (e) {} }
  ensureBtn();
  paint(false);
  A.toast('Nicht übernommen – Antwortentwurf als Rückfrage vorbereitet.');
}
function markSent() {
  const p = cur(); if (!p) return;
  const bx = B(p), ta = $('#ibxDraft'); if (ta) bx.draft = ta.value;
  logIncoming(p, bx);
  const m = mail(p);
  if (A.comm) { try { A.comm.addEvent(p.id, { type: 'E-Mail', title: 'Re: ' + m.subject.replace(/^AW: /, ''), who: [m.who.pl, m.from.name], sum: bx.mode === 'rueckfrage' ? 'Rückfrage zu den Änderungswünschen gesendet (simuliert).' : 'Antwort mit Kosten-, Fahrzeug- und Terminauswirkung gesendet (simuliert).', body: bx.draft, pts: [] }); } catch (e) {} }
  if (bx.status === 'neu') bx.status = 'gesendet'; else if (bx.status !== 'rueckfrage') bx.status = 'gesendet';
  ensureBtn(); paint(false);
  A.toast(`Antwort an ${esc(m.from.name)} als gesendet markiert (simuliert) und in der Kommunikationshistorie abgelegt.`);
}
function copy() {
  const ta = $('#ibxDraft'); if (!ta) return;
  const done = () => A.toast('Antwortentwurf in die Zwischenablage kopiert.');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, () => { ta.select(); document.execCommand('copy'); done(); });
  else { ta.select(); document.execCommand('copy'); done(); }
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-ibx]');
  const root = $('#ibxModal');
  if (!t) { if (root && e.target === root) close(); return; }
  const k = t.dataset.ibx;
  if (k === 'open' || k === 'back') { open(); return; }
  if (k === 'later') { hideNote(); return; }
  if (k === 'close') { close(); return; }
  if (k === 'show') { showPreview(); return; }
  if (k === 'endprev') { endPreview(); return; }
  if (k === 'accept') { accept(); if (!isOpen()) open(); return; }
  if (k === 'deck') { accept([{ type: 'set', key: 'deck', val: true, txt: 'Zwischendeck im Auflieger' }]); return; }
  if (k === 'decline') { decline(); return; }
  if (k === 'regen') { paint(true); return; }
  if (k === 'copy') { copy(); return; }
  if (k === 'sent') { markSent(); return; }
});
document.addEventListener('change', e => {
  const c = e.target.closest('[data-ibxreq]'); if (!c) return;
  const p = cur(); if (!p) return;
  const bx = B(p), i = +c.dataset.ibxreq;
  c.checked ? bx.off.delete(i) : bx.off.add(i);
  paint(true);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && isOpen() && !document.querySelector('#cmdk:not([hidden])')) { e.stopPropagation(); close(); return; }
  if (e.key === 'Tab' && isOpen()) { // Fokus im Dialog halten
    const f = [...$('#ibxModal').querySelectorAll('button:not([disabled]),input,textarea')]; if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
}, true);

/* Vorschau endet bei Schrittwechsel oder Projektwechsel; Benachrichtigung einige Sekunden nach dem Öffnen */
HOOK.go.push(id => { if (preview) endPreview(true); return id; });
HOOK.render.push(() => {
  ensureBtn();
  if (preview && (A.S !== preview.st)) { const pv = preview; preview = null; Object.assign(pv.st, JSON.parse(pv.snap)); banner(false); }
  const p = cur(); if (!p || !eligible(p) || seen.has(p.id) || A.FULL.includes(S().step) || B(p).status !== 'neu') return;
  seen.add(p.id);
  clearTimeout(notifyT);
  notifyT = setTimeout(() => { const q = cur(); if (q && q.id === p.id && !isOpen() && !A.FULL.includes(S().step)) notify(); }, 4500);
});

/* Befehlspalette */
(A.paletteExtra = A.paletteExtra || []).push(add => add('Aktionen', 'Posteingang: Änderungswunsch des Kunden', 'Kundenmail vom Brain ausgewertet – Kosten, Fahrzeug, Termine', IC.mail, () => open()));

A.inbox = { open, notify, close, preview: showPreview, endPreview, analyze: () => { const p = cur(); return p ? analyze(p) : null; } };
setTimeout(ensureBtn, 0);
});
