/* CRM, Angebotsprozess und Rechnungsstellung mit E-Rechnung (XRechnung), Rechnungsverfolgung und Historie.
   Drei Ganzseiten-Ansichten: #kunden, #angebote, #rechnungen. Daten lokal im Browser (localStorage). */
(window.EXT = window.EXT || []).push(A => {
const { P, HOOK, FULL, $, esc, nf, d0, addD } = A;
const D = window.D, ER = window.ERechnung, r2 = ER.r2;
const KEY = 'messe-crm-v1';
const TODAY = D.TODAY;
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const plus = (s, n) => iso(addD(d0(s), n));
const minD = (a, b) => (a < b ? a : b);
const de = s => s ? s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4) : '–';
const eur2 = n => nf(n, 2) + ' €';
const keur = n => nf(n / 1000, 1) + ' T€';
const clock = () => new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const clone = o => JSON.parse(JSON.stringify(o));
const norm = s => String(s || '').toLowerCase().replace(/\b(gmbh|ag|kg|se|ug)\b/g, '').replace(/[^a-z0-9äöüß]/g, '');
const uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------------- Stammdaten der Demo ---------------- */
const COMPANY = { name: 'StandPilot Messebau GmbH', street: 'Rheinstraße 40', zip: '64283', city: 'Darmstadt', country: 'DE', vatId: 'DE287654321', register: 'HRB 98765, Amtsgericht Darmstadt',
  contact: 'Mara Lindqvist', phone: '+49 6151 123450', email: 'rechnung@standpilot.example', iban: 'DE02 1203 0000 0000 2020 51', bic: 'BYLADEM1001', bank: 'Deutsche Kreditbank', terms: 14 };
/* Straße, PLZ, Ort, USt-IdNr., Ansprechpartner, Funktion, Telefon, Domain, Stufe, Branche, Zahlungsziel, Zahlungsverhalten (Tage) */
const CUST = {
  KESSLER: ['Industriestraße 12', '90441', 'Nürnberg', 'DE215478963', 'Dr. Petra Halbach', 'Leitung Marketing', '+49 911 44710-20', 'kessler-antriebe.example', 'Stammkunde', 'Maschinenbau', 14, 8],
  BRANDT: ['Robert-Koch-Straße 8', '70563', 'Stuttgart', 'DE184736251', 'Tobias Engel', 'Head of Trade Shows', '+49 711 90233-0', 'brandt-medtec.example', 'Stammkunde', 'Medizintechnik', 14, 12],
  NORDWERK: ['Hafenweg 21', '28197', 'Bremen', 'DE301928374', 'Svenja Ohlsen', 'Marketing & Events', '+49 421 55018-31', 'nordwerk-pumpen.example', 'Kunde', 'Pumpen und Fluidtechnik', 14, 25],
  VELA: ['Am Speicher 5', '50829', 'Köln', 'DE276154398', 'Luca Romano', 'Brand Manager', '+49 221 78812-4', 'vela-food.example', 'Kunde', 'Lebensmittelzutaten', 14, 9],
  HOLLMANN: ['Technologiepark 3', '30539', 'Hannover', 'DE193847562', 'Anja Wiesner', 'Leitung Kommunikation', '+49 511 22041-77', 'hollmann-robotics.example', 'Stammkunde', 'Robotik', 30, 14],
  SANOVA: ['Bunsenstraße 14', '04103', 'Leipzig', 'DE248163579', 'Felix Brandauer', 'Produktmarketing', '+49 341 30987-12', 'sanova-lab.example', 'Kunde', 'Laborausstattung', 14, 20],
  AGRIMAX: ['Feldstraße 77', '49377', 'Vechta', 'DE317264958', 'Henrik Moormann', 'Vertriebsleitung', '+49 4441 9120-0', 'agrimax.example', 'Kunde', 'Landtechnik', 14, 0],
  TERRABAU: ['Holzgartenstraße 9', '80335', 'München', 'DE205918364', 'Clara Neubauer', 'Marketing', '+49 89 51122-60', 'terrabau.example', 'Kunde', 'Baustoffe', 14, 0],
  LUMEN: ['Sonnenallee 120', '45127', 'Essen', 'DE289374615', 'Malte Krüger', 'Head of Marketing', '+49 201 64480-15', 'lumen-energy.example', 'Interessent', 'Energiespeicher', 14, 0],
  'PACK&GO': ['Kartonweg 2', '40549', 'Düsseldorf', 'DE263018475', 'Nina Sommer', 'Einkauf Marketing', '+49 211 33970-8', 'packandgo.example', 'Lead', 'Verpackung', 14, 0]
};
const STAGES = ['Lead', 'Interessent', 'Kunde', 'Stammkunde'];
/* Rolle eines Ansprechpartners in Projekten; zust = [] heißt: zuständig für alle Projekte des Kunden */
const PROLES = ['Entscheidung', 'Fachkontakt Exponat', 'Marketing & Grafik', 'Einkauf', 'Rechnungsempfang', 'Vor Ort am Stand', 'Ansprechpartner'];
const FACH = ['Jana Pohl', 'Stefan Ludwig', 'Mira Schulz', 'Daniel Krämer', 'Ines Hartwig', 'Ole Brandes', 'Paula Reinhold', 'Timo Gerlach', 'Leonie Vogt', 'Markus Albers'];
const mailOf = (n, dom) => n.replace(/^Dr\. /, '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/ /g, '.') + '@' + dom;
const ACT_TYPES = ['Anruf', 'E-Mail', 'Termin', 'Notiz'];
const UNITS = Object.keys(ER.UNITS);
const OFFER_ST = { entwurf: ['Entwurf', ''], versendet: ['Versendet', 'warn'], angenommen: ['Angenommen', 'ok'], abgelehnt: ['Abgelehnt', 'bad'], abgelaufen: ['Abgelaufen', 'bad'] };
const INV_ST = { entwurf: ['Entwurf', ''], offen: ['Offen', 'warn'], teilbezahlt: ['Teilbezahlt', 'warn'], ueberfaellig: ['Überfällig', 'bad'], bezahlt: ['Bezahlt', 'ok'], storniert: ['Storniert', ''], gutschrift: ['Storno-Gutschrift', ''] };
const DUN = ['Zahlungserinnerung', '1. Mahnung', '2. Mahnung'];
const KIND = { rechnung: 'Rechnung', abschlag: 'Abschlagsrechnung', schluss: 'Schlussrechnung', storno: 'Stornorechnung' };

/* ---------------- Speicher ---------------- */
let db = null;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { A.toast('Speichern nicht möglich: Browserspeicher voll.'); } };
const cust = id => db.customers.find(c => c.id === id);
const offer = id => db.offers.find(o => o.id === id);
const inv = key => db.invoices.find(i => i.key === key);
const log = (o, text, d = TODAY, t = clock()) => { (o.hist = o.hist || []).push({ d, t, text }); };
function nextNo(prefix, date) {
  const y = date.slice(0, 4), k = prefix + '-' + y;
  db.seq[k] = (db.seq[k] || 0) + 1;
  return k + '-' + String(db.seq[k]).padStart(4, '0');
}
function newCustomer(name, extra = {}) {
  const n = 10001 + db.customers.length;
  const c = Object.assign({ id: 'K-' + n, name, street: '', zip: '', city: '', country: 'DE', vatId: '', email: '', buyerRef: 'K-' + n, terms: 14, stage: 'Lead', segment: '', notes: '', contacts: [], acts: [] }, extra);
  db.customers.push(c); return c;
}
/* Kunde zu einem Projekt: über Zuordnung, sonst über den Namen, sonst neu anlegen */
function custFor(p) {
  if (db.pmap[p.id] && cust(db.pmap[p.id])) return cust(db.pmap[p.id]);
  const c = db.customers.find(c => norm(c.name) === norm(p.customer)) || newCustomer(p.customer, { stage: 'Interessent' });
  db.pmap[p.id] = c.id; return c;
}
const projectsOf = c => A.projects().filter(p => db.pmap[p.id] === c.id);
function sync() { let n = db.customers.length + Object.keys(db.pmap).length; A.projects().forEach(custFor); if (n !== db.customers.length + Object.keys(db.pmap).length) save(); }

/* ---------------- Positionen ---------------- */
function seedPos(net, area) {
  const parts = [['Konzept, Entwurf und 3D-Planung', .07, 'pauschal'], ['Standbau, Ausstattung und Grafikproduktion', .46, 'm²'], ['Montage Auf- und Abbau', .14, 'pauschal'], ['Transport und Logistik', .11, 'pauschal'], ['Messe-Services und Standmiete (weiterberechnet)', .17, 'pauschal']];
  let rest = net;
  const pos = parts.map(([t, sh, u]) => { const q = u === 'm²' ? area : 1, p = u === 'm²' ? r2(net * sh / area) : Math.round(net * sh); rest = r2(rest - r2(q * p)); return { t, q, u, p, vat: 19 }; });
  pos.push({ t: 'Projektleitung und Bauleitung vor Ort', q: 1, u: 'pauschal', p: rest, vat: 19 });
  return pos;
}
/* Kalkulation aus der aktuellen 3D-Planung eines Projekts (Aufschläge wie in der Abrechnung) */
function projectPos(p) {
  const st = p.id === A.S.pid ? A.S : A.stateOf(p);
  const c = p.id === A.S.pid ? A.costs() : A.withState(st, () => A.costs());
  const area = st.stand.W * st.stand.D, r = Math.round;
  const m = A.metrics ? A.metrics(p) : null;
  return [
    { t: 'Standbau, Ausstattung und Grafik inkl. Planung', q: area, u: 'm²', p: r2(c['Standbau und Ausstattung'] * 1.28 / area), vat: 19, desc: `${st.items.length} Bauteile laut 3D-Planung, ${nf(st.stand.W, 1)} × ${nf(st.stand.D, 1)} m` },
    { t: 'Montage Auf- und Abbau', q: 1, u: 'pauschal', p: r(c['Montage Auf- und Abbau'] * 1.28), vat: 19 },
    { t: 'Transport und Logistik' + (m ? ' (' + m.veh + ')' : ''), q: 1, u: 'pauschal', p: r(c['Transport und Logistik'] * 1.28), vat: 19 },
    { t: 'Messe-Services (weiterberechnet, 6 % Handling)', q: 1, u: 'pauschal', p: r(c['Messe-Services'] * 1.06), vat: 19 },
    { t: 'Standmiete und Nebenkosten (weiterberechnet)', q: 1, u: 'pauschal', p: r(c['Standmiete und Nebenkosten'] * 1.06), vat: 19 },
    { t: 'Reisekosten Montageteam', q: 1, u: 'pauschal', p: r(c['Reisekosten Team']), vat: 19 }
  ];
}

/* ---------------- Beispieldaten ---------------- */
function seed() {
  db = { v: 3, company: clone(COMPANY), customers: [], offers: [], invoices: [], seq: {}, pmap: {} };
  D.PROJECTS.forEach(p => {
    const s = CUST[p.brand.name] || [], dom = s[7] || 'kunde.example';
    const c = db.customers.find(c => c.name === p.customer) || newCustomer(p.customer, {
      street: s[0] || '', zip: s[1] || '', city: s[2] || '', vatId: s[3] || '', email: 'rechnung@' + dom, stage: s[8] || 'Lead', segment: s[9] || '', terms: s[10] || 14, payDays: s[11] || 0,
      contacts: s[4] ? [{ name: s[4], role: s[5], email: mailOf(s[4], dom), phone: s[6], prole: 'Entscheidung', zust: [] },
        { name: 'Buchhaltung', role: 'Kreditorenbuchhaltung', email: 'rechnung@' + dom, phone: '', prole: 'Rechnungsempfang', zust: [] }] : []
    });
    if (s[4]) { const n = FACH[db.customers.indexOf(c) % FACH.length]; c.contacts.splice(1, 0, { name: n, role: 'Produktmanagement', email: mailOf(n, dom), phone: (s[6] || '').replace(/-\d+$/, '-' + (40 + db.customers.indexOf(c))), prole: 'Fachkontakt Exponat', zust: [p.id] }); }
    db.pmap[p.id] = c.id;
  });
  const offers = [], invoices = [];
  D.PROJECTS.forEach(p => {
    const c = cust(db.pmap[p.id]), f = A.fairOf(p), person = c.contacts[0]?.name || 'Kunde';
    const od = p.status === 'neu' ? plus(TODAY, -10) : minD(plus(f.start, -280), plus(TODAY, -25));
    c.acts.push({ d: plus(od, -6), type: 'E-Mail', text: `Anfrage für ${f.name}: ${p.type}, ca. ${p.W * p.D} m², Richtbudget ${nf(p.budget)} €` });
    if (p.status === 'neu' && p.brand.name !== 'LUMEN') return;
    c.acts.push({ d: plus(od, -3), type: 'Termin', text: `Briefing mit ${person}: Ziele, Exponate, Besprechungsbedarf` });
    const net = p.offer || Math.round(p.budget * 1.04 / 100) * 100;
    const o = { id: '', d: od, cust: c.id, pid: p.id, valid: plus(od, 30), status: 'versendet', title: `Messestand ${f.name}`, intro: `vielen Dank für Ihre Anfrage. Gerne bieten wir Ihnen Planung, Bau, Logistik und Betreuung Ihres ${p.type}s (${p.W} × ${p.D} m) auf der ${f.name} an.`, pos: seedPos(net, p.W * p.D), hist: [] };
    log(o, 'Angebot erstellt', od, ''); log(o, `Per E-Mail an ${person} versendet`, od, '');
    offers.push(o);
    if (p.status === 'neu') { c.acts.push({ d: plus(TODAY, -4), type: 'Anruf', text: `${person}: Angebot liegt beim Vorstand, Entscheidung bis Ende des Monats` }); return; }
    const acc = plus(od, 12); o.status = 'angenommen'; log(o, 'Vom Kunden angenommen, Auftragsbestätigung versendet', acc, '');
    const mk = (kind, d, pos, extra = {}) => {
      if (d > TODAY) return null;
      const i = Object.assign({ key: uid() + invoices.length, no: null, kind, cust: c.id, offer: o, pid: p.id, d, from: f.aufbau, to: f.abbauEnd, due: plus(d, c.terms), pos, pays: [], dun: 0, hist: [], buyerRef: '' }, extra);
      invoices.push(i); return i;
    };
    const ab = n => o.pos.length && [{ t: `${n}. Abschlag 40 % auf Angebot`, q: 1, u: 'pauschal', p: r2(net * .4), vat: 19 }];
    const a1 = mk('abschlag', plus(acc, 2), ab(1));
    const a2 = p.brand.name === 'HOLLMANN' ? Object.assign(mk('abschlag', TODAY, ab(2)), { draft: true }) : mk('abschlag', plus(f.aufbau, -14), ab(2));
    const sr = p.status === 'fertig' ? mk('schluss', plus(f.abbauEnd, 10), clone(o.pos), { pre: [a1, a2] }) : null;
    if (p.status === 'fertig') c.acts.push({ d: plus(f.abbauEnd, 5), type: 'Anruf', text: `Nachbesprechung mit ${person}: Bewertung ${nf(p.rating, 1)} / 5. ${p.feedback?.[0] || ''}` });
    [a1, a2, sr].filter(Boolean).forEach(i => { i.pd = c.payDays; });
    if (sr && p.brand.name === 'NORDWERK') { sr.pd = 0; sr.dunSeed = 2; }
    if (sr && p.brand.name === 'VELA') { sr.pd = 0; sr.partial = .5; }
    if (a1 && p.brand.name === 'AGRIMAX') a1.dunSeed = 1;
  });
  offers.sort((a, b) => a.d.localeCompare(b.d)).forEach(o => { o.id = nextNo('AN', o.d); db.offers.push(o); });
  invoices.sort((a, b) => a.d.localeCompare(b.d)).forEach(i => {
    const o = i.offer; i.offer = o.id; i.pos.forEach(l => { l.t = l.t.replace('auf Angebot', 'auf Angebot ' + o.id); });
    if (i.draft) { delete i.draft; log(i, 'Entwurf aus Angebot ' + o.id + ' erstellt', TODAY, '09:12'); db.invoices.push(i); return; }
    if (i.pre) { i.prepaidRefs = i.pre.filter(Boolean).map(x => x.key); delete i.pre; }
    const c = cust(i.cust);
    i.no = nextNo('RE', i.d); i.snap = { seller: clone(db.company), buyer: buyerOf(c) };
    log(i, `Festgeschrieben als ${i.no}, XRechnung erzeugt`, i.d, ''); log(i, `Per E-Mail an ${c.email} versendet (XRechnung + PDF)`, i.d, ''); i.sent = i.d;
    db.invoices.push(i);
    const total = ER.calc(toDoc(i)).payable;
    if (i.pd && plus(i.d, i.pd) <= TODAY) { addPay(i, plus(i.d, i.pd), total, 'Überweisung ' + i.no, ''); }
    else if (i.partial) { addPay(i, plus(i.d, 8), r2(total * i.partial), 'Teilzahlung ' + i.no, ''); }
    for (let k = 0; k < (i.dunSeed || 0); k++) { i.dun++; log(i, `${DUN[k]} versendet, neue Frist ${de(plus(i.due, 14 * (k + 1) + 7))}`, minD(plus(i.due, 14 * (k + 1)), TODAY), ''); }
    delete i.pd; delete i.partial; delete i.dunSeed;
  });
  save();
}

/* ---------------- Rechnungslogik ---------------- */
function buyerOf(c) {
  const k = c.contacts[0] || {};
  return { name: c.name, street: c.street, zip: c.zip, city: c.city, country: c.country || 'DE', vatId: c.vatId, email: c.email, buyerRef: c.buyerRef || c.id, contact: k.name, phone: k.phone };
}
const parties = i => i.snap || { seller: db.company, buyer: buyerOf(cust(i.cust)) };
const paid = i => r2((i.pays || []).reduce((s, p) => s + p.a, 0));
function prepaidOf(i) {
  if (i.prepaidRefs) return i.prepaidRefs.filter(inv);
  if (i.kind !== 'schluss') return [];
  return db.invoices.filter(a => a.kind === 'abschlag' && a.offer === i.offer && a.no && !a.cancelled).map(a => a.key);
}
function termsText(i) {
  if (i.kind === 'storno') return 'Der Betrag wird mit offenen Forderungen verrechnet oder erstattet.';
  return `Zahlbar ohne Abzug bis ${de(i.due)}. Bitte geben Sie die Rechnungsnummer als Verwendungszweck an.`;
}
function toDoc(i) {
  const pre = prepaidOf(i).map(k => { const a = inv(k), c = ER.calc(toDoc(a)); return { no: a.no, d: a.d, net: c.net, tax: c.tax, gross: c.gross }; });
  const orig = i.kind === 'storno' ? inv(i.ref) : null;
  const notes = [KIND[i.kind] + (i.no ? ' ' + i.no : '')];
  if (orig) notes.push(`Storno zu Rechnung ${orig.no} vom ${de(orig.d)}.`);
  if (pre.length) notes.push('Abzüglich geleisteter Abschlagszahlungen: ' + pre.map(x => `${x.no} vom ${de(x.d)} über ${eur2(x.gross)} brutto (darin USt ${eur2(x.tax)})`).join('; ') + '.');
  return Object.assign({}, i, { no: i.no || 'ENTWURF', prepaid: pre, billingRefs: orig ? [{ no: orig.no, d: orig.d }] : pre.map(x => ({ no: x.no, d: x.d })), offerNo: i.offer, project: i.pid, terms: termsText(i), notes });
}
const sums = i => ER.calc(toDoc(i));
const openOf = i => (!i.no || i.kind === 'storno' || i.cancelled) ? 0 : r2(sums(i).payable - paid(i));
function invState(i) {
  if (!i.no) return 'entwurf';
  if (i.kind === 'storno') return 'gutschrift';
  if (i.cancelled) return 'storniert';
  const o = openOf(i);
  if (o <= 0.005) return 'bezahlt';
  if (i.due < TODAY) return 'ueberfaellig';
  return paid(i) > 0 ? 'teilbezahlt' : 'offen';
}
const offerState = o => o.status === 'versendet' && o.valid < TODAY ? 'abgelaufen' : o.status;
const offerNet = o => ER.calc({ pos: o.pos }).net;
function addPay(i, d, a, note, t = clock()) {
  i.pays.push({ d, a: r2(a), note });
  const rest = openOf(i);
  log(i, `Zahlungseingang ${eur2(a)} (${note})` + (rest <= 0.005 ? ' – Rechnung vollständig bezahlt' : ` – offen ${eur2(rest)}`), d, t);
}
try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
if (!db || db.v !== 3) seed();   // v3: Ansprechpartner mit Rolle und Projektzuständigkeit
const tag = ([t, c]) => `<span class="tag ${c}">${esc(t)}</span>`;

/* ---------------- Ansichtszustand ---------------- */
const sel = { cust: null, offer: null, inv: null };
const filt = { q: '', stage: '', offer: '', inv: '' };
const show = (k, v, page) => { sel[k] = v; if (location.hash.slice(1) !== page || !document.querySelector(`.crmItem[data-id="${CSS.escape(v)}"]`)) { if (k === 'inv') filt.inv = ''; if (k === 'offer') filt.offer = ''; if (k === 'cust') { filt.q = ''; filt.stage = ''; } } if (location.hash.slice(1) === page) A.renderPanel(); else location.hash = page; };
const projName = id => { const p = id && A.proj(id); return p ? `${p.id} · ${A.fairOf(p).name}` : 'ohne Projekt'; };

/* ---------------- Seitenrahmen ---------------- */
function frame(id, title, lead, body) {
  return `<div class="crmTop"><div class="sh"><div class="ph" style="--c:var(--acc)"><i></i>Vertrieb und Finanzen · Stand ${de(TODAY)}</div><h1>${esc(title)}</h1><p class="lead">${esc(lead)}</p></div>
  <div class="row"><button class="btn sm" data-act="crmSettings">Firmendaten</button></div></div>` + body;
}
const field = (label, cf, v, type = 'text', extra = '') => `<label class="f"><span>${esc(label)}</span><input type="${type}" data-cf="${esc(cf)}" value="${esc(v)}" ${extra}></label>`;
const select = (label, cf, v, opts, dis = '') => `<label class="f"><span>${esc(label)}</span><select data-cf="${esc(cf)}" ${dis}>${opts.map(o => { const [val, txt] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(txt)}</option>`; }).join('')}</select></label>`;

/* Positionstabelle, bearbeitbar oder schreibgeschützt */
function posTable(obj, type, editable, c) {
  const id = type === 'offer' ? obj.id : obj.key;
  const rows = obj.pos.map((l, n) => editable ? `<tr>
    <td><input data-cf="${type}:${esc(id)}:pos.${n}.t" value="${esc(l.t)}" aria-label="Bezeichnung Position ${n + 1}"><input class="desc" data-cf="${type}:${esc(id)}:pos.${n}.desc" value="${esc(l.desc || '')}" placeholder="Beschreibung (optional)" aria-label="Beschreibung Position ${n + 1}"></td>
    <td class="n"><input type="number" step="any" min="0" data-cf="${type}:${esc(id)}:pos.${n}.q" value="${l.q}" aria-label="Menge"></td>
    <td><select data-cf="${type}:${esc(id)}:pos.${n}.u" aria-label="Einheit">${UNITS.map(u => `<option ${u === l.u ? 'selected' : ''}>${u}</option>`).join('')}</select></td>
    <td class="n"><input type="number" step="0.01" min="0" data-cf="${type}:${esc(id)}:pos.${n}.p" value="${l.p}" aria-label="Einzelpreis"></td>
    <td><select data-cf="${type}:${esc(id)}:pos.${n}.vat" aria-label="USt-Satz">${ER.VAT_RATES.map(v => `<option value="${v}" ${v === +l.vat ? 'selected' : ''}>${v} %</option>`).join('')}</select></td>
    <td class="n">${eur2(c.lines[n].net)}</td>
    <td><button class="btn sm" data-act="crmPosDel" data-type="${type}" data-id="${esc(id)}" data-i="${n}" aria-label="Position ${n + 1} entfernen">×</button></td></tr>`
    : `<tr><td>${n + 1}</td><td>${esc(l.t)}${l.desc ? `<br><small>${esc(l.desc)}</small>` : ''}</td><td class="n">${nf(l.q, l.q % 1 ? 2 : 0)} ${esc(l.u)}</td><td class="n">${eur2(l.p)}</td><td class="n">${l.vat} %</td><td class="n">${eur2(c.lines[n].net)}</td></tr>`).join('');
  const head = editable ? '<tr><th>Bezeichnung</th><th class="n">Menge</th><th>Einheit</th><th class="n">Einzelpreis €</th><th>USt</th><th class="n">Netto</th><th></th></tr>'
    : '<tr><th>Pos.</th><th>Bezeichnung</th><th class="n">Menge</th><th class="n">Einzelpreis</th><th class="n">USt</th><th class="n">Netto</th></tr>';
  return `<div class="scroll"><table class="crmPos ${editable ? 'edit' : ''}"><thead>${head}</thead><tbody>${rows || `<tr><td colspan="7" class="note">Noch keine Positionen</td></tr>`}</tbody></table></div>
  ${editable ? `<div class="row"><button class="btn sm" data-act="crmPosAdd" data-type="${type}" data-id="${esc(id)}">+ Position</button>${type === 'offer' && obj.pid ? `<button class="btn sm" data-act="crmOfferCalc" data-id="${esc(id)}">Aus 3D-Planung kalkulieren</button>` : ''}</div>` : ''}`;
}
function totals(c) {
  return `<table class="crmSum"><tbody><tr><td>Summe netto</td><td class="n">${eur2(c.net)}</td></tr>${c.taxes.map(t => `<tr><td>USt ${t.rate} % auf ${eur2(t.base)}</td><td class="n">${eur2(t.tax)}</td></tr>`).join('')}
  <tr class="grp"><td>Gesamtbetrag brutto</td><td class="n">${eur2(c.gross)}</td></tr>${c.prepaid ? `<tr><td>abzüglich geleisteter Abschläge (brutto)</td><td class="n">−${eur2(c.prepaid)}</td></tr><tr class="grp"><td>Restforderung</td><td class="n">${eur2(c.payable)}</td></tr>` : ''}</tbody></table>`;
}
const timeline = list => list.length ? `<ol class="crmTl">${list.slice().sort((a, b) => (b.d + (b.t || '')).localeCompare(a.d + (a.t || ''))).map(h => `<li><time>${de(h.d)}${h.t ? ' · ' + esc(h.t) : ''}</time><span>${h.src ? `<b>${esc(h.src)}</b> ` : ''}${h.type ? `<span class="tag">${esc(h.type)}</span> ` : ''}${esc(h.text)}</span></li>`).join('')}</ol>` : '<p class="note">Noch keine Einträge.</p>';

/* ---------------- Kunden (CRM) ---------------- */
function custStats(c) {
  const invs = db.invoices.filter(i => i.cust === c.id && i.no);
  const revenue = invs.filter(i => i.kind !== 'storno' && !i.cancelled && i.d.startsWith(TODAY.slice(0, 4))).reduce((s, i) => s + sums(i).net - (i.kind === 'schluss' ? toDoc(i).prepaid.reduce((t, x) => t + x.net, 0) : 0), 0);
  const open = invs.reduce((s, i) => s + openOf(i), 0), overdue = invs.filter(i => invState(i) === 'ueberfaellig').length;
  const pipe = db.offers.filter(o => o.cust === c.id && offerState(o) === 'versendet').reduce((s, o) => s + offerNet(o), 0);
  return { revenue, open, overdue, pipe };
}
P.kunden = () => {
  sync();
  const list = db.customers.filter(c => (!filt.stage || c.stage === filt.stage) && (!filt.q || (c.name + c.city + c.id + c.contacts.map(k => k.name).join()).toLowerCase().includes(filt.q.toLowerCase())));
  if (!list.some(c => c.id === sel.cust)) sel.cust = list[0]?.id || (filt.q || filt.stage ? null : db.customers[0]?.id);
  const all = db.customers.map(c => custStats(c));
  const big = `<div class="big"><div><b>${db.customers.length}</b><small>Kunden und Interessenten</small></div><div class="acc"><b>${keur(all.reduce((s, x) => s + x.pipe, 0))}</b><small>offene Angebote</small></div><div><b>${keur(all.reduce((s, x) => s + x.open, 0))}</b><small>offene Posten</small></div><div><b>${all.reduce((s, x) => s + x.overdue, 0)}</b><small>überfällige Rechnungen</small></div></div>`;
  const items = list.map(c => { const s = custStats(c); return `<button class="crmItem ${c.id === sel.cust ? 'on' : ''}" data-act="crmCust" data-id="${esc(c.id)}"><span><strong>${esc(c.name)}</strong><small>${esc(c.id)} · ${esc(c.city || 'Ort offen')} · ${esc(c.contacts[0]?.name || 'kein Kontakt')}</small></span><span class="r">${tag([c.stage, c.stage === 'Stammkunde' ? 'ok' : c.stage === 'Lead' ? '' : 'warn'])}${s.open ? `<small class="${s.overdue ? 'bad' : ''}">${eur2(s.open)} offen</small>` : ''}</span></button>`; }).join('');
  return frame('kunden', 'Kunden und Kontakte', 'Einfaches CRM: Stammdaten, Ansprechpartner, Aktivitäten und alle Projekte, Angebote und Rechnungen eines Kunden an einer Stelle. Die Stammdaten fließen direkt in Angebote und E-Rechnungen.', big +
    `<div class="crm"><aside class="crmList"><div class="row"><label class="f" style="flex:1"><span>Suchen</span><input type="search" data-crmq value="${esc(filt.q)}" placeholder="Name, Ort, Kontakt …"></label><button class="btn sm pri" data-act="crmNewCust">+ Kunde</button></div>
    <div class="seg" role="group" aria-label="Stufe filtern"><button data-act="crmFilt" data-k="stage" data-s="" class="${!filt.stage ? 'on' : ''}">Alle</button>${STAGES.map(s => `<button data-act="crmFilt" data-k="stage" data-s="${s}" class="${filt.stage === s ? 'on' : ''}">${s}</button>`).join('')}</div>
    <div class="crmItems">${items || '<p class="note">Keine Treffer</p>'}</div></aside><section class="crmDetail">${custDetail(cust(sel.cust))}</section></div>`);
};
function custDetail(c) {
  if (!c) return '<p class="note">Kein Kunde ausgewählt.</p>';
  const s = custStats(c), cf = k => 'cust:' + c.id + ':' + k;
  const prj = projectsOf(c), offs = db.offers.filter(o => o.cust === c.id), invs = db.invoices.filter(i => i.cust === c.id);
  const tl = [...c.acts.map(a => Object.assign({ src: '' }, a)), ...offs.flatMap(o => (o.hist || []).map(h => Object.assign({ src: o.id }, h))), ...invs.flatMap(i => (i.hist || []).map(h => Object.assign({ src: i.no || 'Entwurf' }, h)))];
  return `<div class="crmHead"><div><h2>${esc(c.name)}</h2><p class="note">${esc(c.id)} · ${esc(c.segment || 'Branche offen')}</p></div><div class="row"><button class="btn sm pri" data-act="crmNewOffer" data-cust="${esc(c.id)}">+ Angebot</button><button class="btn sm" data-act="crmNewInv" data-cust="${esc(c.id)}">+ Rechnung ohne Angebot</button></div></div>
  <div class="big"><div><b>${eur2(s.revenue)}</b><small>abgerechnet ${TODAY.slice(0, 4)} (netto)</small></div><div class="acc"><b>${eur2(s.open)}</b><small>offene Posten${s.overdue ? ` · ${s.overdue} überfällig` : ''}</small></div><div><b>${eur2(s.pipe)}</b><small>offene Angebote</small></div></div>
  <h3>Stammdaten</h3><div class="crmForm">${field('Firmenname', cf('name'), c.name)}${select('Stufe', cf('stage'), c.stage, STAGES)}${field('Branche', cf('segment'), c.segment)}
  ${field('Straße und Hausnummer', cf('street'), c.street)}${field('PLZ', cf('zip'), c.zip)}${field('Ort', cf('city'), c.city)}${field('Land (ISO)', cf('country'), c.country, 'text', 'maxlength="2"')}
  ${field('USt-IdNr.', cf('vatId'), c.vatId)}${field('Rechnungs-E-Mail (E-Rechnung)', cf('email'), c.email, 'email')}${field('Käuferreferenz / Leitweg-ID', cf('buyerRef'), c.buyerRef)}${field('Zahlungsziel (Tage)', cf('terms'), c.terms, 'number', 'min="0" max="120"')}</div>
  <h3>Ansprechpartner</h3><p class="note tip">Rolle und Zuständigkeit bestimmen, wer im Projektteam, im Kundenportal und beim Assistenten als Kontakt erscheint. Ohne Häkchen gilt ein Kontakt für alle Projekte dieses Kunden.</p>
  <div class="scroll"><table class="crmPos edit crmContacts"><thead><tr><th>Name</th><th>Funktion</th><th>Rolle im Projekt</th><th>Zuständig für</th><th>E-Mail</th><th>Telefon</th><th></th></tr></thead><tbody>${c.contacts.map((k, n) => `<tr>${['name', 'role'].map(f => `<td><input data-cf="${cf('contacts.' + n + '.' + f)}" value="${esc(k[f] || '')}" aria-label="${f}"></td>`).join('')}
  <td><select data-cf="${cf('contacts.' + n + '.prole')}" aria-label="Rolle im Projekt">${PROLES.map(r => `<option ${r === (k.prole || 'Ansprechpartner') ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
  <td class="czust">${prj.length ? prj.map(p => `<label title="${esc(A.fairOf(p).name)}"><input type="checkbox" data-czust="${esc(c.id)}|${n}|${esc(p.id)}" ${(k.zust || []).includes(p.id) ? 'checked' : ''}>${esc(p.id)}</label>`).join('') : ''}<small>${(k.zust || []).length ? 'nur diese Projekte' : 'alle Projekte'}</small></td>
  ${['email', 'phone'].map(f => `<td><input data-cf="${cf('contacts.' + n + '.' + f)}" value="${esc(k[f] || '')}" aria-label="${f}"></td>`).join('')}<td><button class="btn sm" data-act="crmContactDel" data-id="${esc(c.id)}" data-i="${n}" aria-label="Kontakt entfernen">×</button></td></tr>`).join('') || '<tr><td colspan="7" class="note">Noch kein Ansprechpartner</td></tr>'}</tbody></table></div>
  <div class="row"><button class="btn sm" data-act="crmContactAdd" data-id="${esc(c.id)}">+ Ansprechpartner</button></div>
  ${A.custMedia ? A.custMedia(c) : ''}
  <h3>Projekte, Angebote und Rechnungen</h3>
  <div class="crmLinks">${prj.map(p => `<button class="spRow" data-act="crmOpenProject" data-pid="${esc(p.id)}"><span><strong>${esc(p.id)}</strong> · ${esc(A.fairOf(p).name)}<br><small>${esc(p.type)} · ${p.W * p.D} m² · ${D.STATUS.find(x => x[0] === p.status)[1]}</small></span><b>Projekt ›</b></button>`).join('')}
  ${offs.map(o => `<button class="spRow" data-act="crmOffer" data-id="${esc(o.id)}"><span><strong>${esc(o.id)}</strong> · ${esc(o.title)}<br><small>${de(o.d)} · ${eur2(offerNet(o))} netto</small></span>${tag(OFFER_ST[offerState(o)])}</button>`).join('')}
  ${invs.map(i => `<button class="spRow" data-act="crmInv" data-id="${esc(i.key)}"><span><strong>${esc(i.no || 'Entwurf')}</strong> · ${KIND[i.kind]}<br><small>${de(i.d)} · ${eur2(sums(i).payable)}${openOf(i) ? ` · offen ${eur2(openOf(i))}` : ''}</small></span>${tag(INV_ST[invState(i)])}</button>`).join('') || ''}</div>
  ${!prj.length && !offs.length && !invs.length ? '<p class="note">Noch keine Vorgänge.</p>' : ''}
  <h3>Aktivitäten und Historie</h3>
  <div class="crmAct"><select data-crmact="type" aria-label="Art der Aktivität">${ACT_TYPES.map(t => `<option>${t}</option>`).join('')}</select><input data-crmact="text" placeholder="Gesprächsnotiz, Termin, Vereinbarung …" aria-label="Aktivität"><button class="btn sm pri" data-act="crmActAdd" data-id="${esc(c.id)}">Erfassen</button></div>
  ${timeline(tl)}
  <h3>Notizen</h3><label class="f"><textarea data-cf="${cf('notes')}" rows="3" aria-label="Notizen">${esc(c.notes)}</textarea></label>`;
}

/* ---------------- Angebote ---------------- */
P.angebote = () => {
  sync();
  const list = db.offers.filter(o => !filt.offer || offerState(o) === filt.offer).slice().reverse();
  if (!list.some(o => o.id === sel.offer)) sel.offer = list[0]?.id;
  const sent = db.offers.filter(o => offerState(o) === 'versendet'), won = db.offers.filter(o => o.status === 'angenommen'), decided = db.offers.filter(o => ['angenommen', 'abgelehnt'].includes(o.status));
  const big = `<div class="big"><div class="acc"><b>${keur(sent.reduce((s, o) => s + offerNet(o), 0))}</b><small>${sent.length} offene Angebote</small></div><div><b>${keur(won.reduce((s, o) => s + offerNet(o), 0))}</b><small>angenommen (netto)</small></div><div><b>${decided.length ? nf(won.length / decided.length * 100) : '–'} %</b><small>Annahmequote</small></div><div><b>${keur(db.offers.reduce((s, o) => s + offerNet(o), 0) / (db.offers.length || 1))}</b><small>Ø Angebotswert</small></div></div>`;
  const rows = list.map(o => `<button class="crmItem ${o.id === sel.offer ? 'on' : ''}" data-act="crmOffer" data-id="${esc(o.id)}"><span><strong>${esc(o.id)} · ${esc(cust(o.cust)?.name)}</strong><small>${de(o.d)} · ${esc(o.title)}</small></span><span class="r">${tag(OFFER_ST[offerState(o)])}<small>${eur2(offerNet(o))}</small></span></button>`).join('');
  return frame('angebote', 'Angebote', 'Vom Entwurf über den Versand bis zur Annahme. Positionen lassen sich direkt aus der 3D-Planung des Projekts kalkulieren; aus einem angenommenen Angebot entstehen Abschlags- und Schlussrechnungen.', big +
    `<div class="crm"><aside class="crmList"><div class="row"><button class="btn sm pri" data-act="crmNewOffer">+ Neues Angebot</button></div>
    <div class="seg" role="group" aria-label="Status filtern"><button data-act="crmFilt" data-k="offer" data-s="" class="${!filt.offer ? 'on' : ''}">Alle</button>${Object.keys(OFFER_ST).map(s => `<button data-act="crmFilt" data-k="offer" data-s="${s}" class="${filt.offer === s ? 'on' : ''}">${OFFER_ST[s][0]}</button>`).join('')}</div>
    <div class="crmItems">${rows || '<p class="note">Keine Angebote</p>'}</div></aside><section class="crmDetail">${offerDetail(offer(sel.offer))}</section></div>`);
};
function offerDetail(o) {
  if (!o) return '<p class="note">Kein Angebot ausgewählt. Mit „+ Neues Angebot“ beginnen.</p>';
  const c = cust(o.cust), st = offerState(o), ed = o.status === 'entwurf', cf = k => 'offer:' + o.id + ':' + k, calc = ER.calc({ pos: o.pos });
  const invs = db.invoices.filter(i => i.offer === o.id);
  const abs = invs.filter(i => i.kind === 'abschlag' && !i.cancelled), hasFinal = invs.some(i => ['schluss', 'rechnung'].includes(i.kind) && !i.cancelled);
  const prjOpts = [['', 'ohne Projekt'], ...projectsOf(c).map(p => [p.id, `${p.id} · ${A.fairOf(p).name}`])];
  const acts = {
    entwurf: `<button class="btn pri" data-act="crmOfferSend" data-id="${esc(o.id)}" ${o.pos.length ? '' : 'disabled'}>Versenden</button><button class="btn" data-act="crmOfferPrint" data-id="${esc(o.id)}">Vorschau / PDF</button><button class="btn" data-act="crmOfferDel" data-id="${esc(o.id)}">Entwurf löschen</button>`,
    versendet: `<button class="btn pri" data-act="crmOfferSt" data-s="angenommen" data-id="${esc(o.id)}">Angenommen</button><button class="btn" data-act="crmOfferSt" data-s="abgelehnt" data-id="${esc(o.id)}">Abgelehnt</button><button class="btn" data-act="crmOfferPrint" data-id="${esc(o.id)}">PDF drucken</button><button class="btn" data-act="crmOfferCopy" data-id="${esc(o.id)}">Neue Version</button>`,
    angenommen: `<button class="btn" data-act="crmOfferPrint" data-id="${esc(o.id)}">PDF drucken</button><button class="btn" data-act="crmOfferCopy" data-id="${esc(o.id)}">Als Vorlage kopieren</button>`,
    abgelehnt: `<button class="btn" data-act="crmOfferCopy" data-id="${esc(o.id)}">Neue Version</button><button class="btn" data-act="crmOfferPrint" data-id="${esc(o.id)}">PDF drucken</button>`
  };
  acts.abgelaufen = `<button class="btn" data-act="crmOfferValid" data-id="${esc(o.id)}">Gültigkeit +30 Tage</button>` + acts.versendet;
  return `<div class="crmHead"><div><h2>Angebot ${esc(o.id)}</h2><p class="note">${esc(c?.name)} · ${esc(projName(o.pid))}</p></div>${tag(OFFER_ST[st])}</div>
  <div class="row crmActs">${acts[st]}</div>
  ${ed ? `<div class="crmForm">${select('Kunde', cf('cust'), o.cust, db.customers.map(k => [k.id, k.name]))}${select('Projekt', cf('pid'), o.pid || '', prjOpts)}${field('Angebotsdatum', cf('d'), o.d, 'date')}${field('Gültig bis', cf('valid'), o.valid, 'date')}</div>
    <div class="crmForm one">${field('Betreff', cf('title'), o.title)}<label class="f"><span>Einleitung</span><textarea data-cf="${cf('intro')}" rows="2">${esc(o.intro)}</textarea></label></div>`
    : `<dl class="crmMeta"><dt>Datum</dt><dd>${de(o.d)}</dd><dt>Gültig bis</dt><dd>${de(o.valid)}</dd><dt>Betreff</dt><dd>${esc(o.title)}</dd><dt>Ansprechpartner</dt><dd>${esc(c?.contacts[0]?.name || '–')}</dd></dl>`}
  <h3>Positionen</h3>${posTable(o, 'offer', ed, calc)}${totals(calc)}
  ${o.status === 'angenommen' ? `<h3>Abrechnung</h3><p class="note">${abs.length} Abschlagsrechnung(en)${hasFinal ? ', Schluss- bzw. Gesamtrechnung erstellt' : ''}. Abgerechnet: ${eur2(invs.filter(i => i.no && !i.cancelled && (hasFinal ? ['schluss', 'rechnung'] : ['abschlag']).includes(i.kind)).reduce((s, i) => s + sums(i).net, 0))} netto von ${eur2(calc.net)}.</p>
    <div class="row">${hasFinal ? '' : `<button class="btn" data-act="crmInvFrom" data-kind="abschlag" data-pct="40" data-id="${esc(o.id)}">Abschlag 40 %</button><button class="btn" data-act="crmInvFrom" data-kind="abschlag" data-pct="" data-id="${esc(o.id)}">Abschlag frei …</button><button class="btn pri" data-act="crmInvFrom" data-kind="${abs.length ? 'schluss' : 'rechnung'}" data-id="${esc(o.id)}">${abs.length ? 'Schlussrechnung' : 'Gesamtrechnung'} erstellen</button>`}</div>
    ${invs.length ? `<div class="crmLinks">${invs.map(i => `<button class="spRow" data-act="crmInv" data-id="${esc(i.key)}"><span><strong>${esc(i.no || 'Entwurf')}</strong> · ${KIND[i.kind]}<br><small>${de(i.d)} · ${eur2(sums(i).payable)}</small></span>${tag(INV_ST[invState(i)])}</button>`).join('')}</div>` : ''}` : ''}
  <h3>Verlauf</h3>${timeline(o.hist || [])}`;
}
function newOffer(c, p) {
  const o = { id: nextNo('AN', TODAY), d: TODAY, cust: c.id, pid: p?.id || '', valid: plus(TODAY, 30), status: 'entwurf', title: p ? `Messestand ${A.fairOf(p).name}` : 'Messestand', intro: 'vielen Dank für Ihre Anfrage. Gerne unterbreiten wir Ihnen folgendes Angebot.', pos: [], hist: [] };
  if (p) { try { o.pos = projectPos(p); } catch (e) { o.pos = seedPos(Math.round(p.budget || 50000), p.W * p.D); } }
  log(o, 'Angebot angelegt' + (p ? ', Positionen aus der 3D-Planung kalkuliert' : ''));
  db.offers.push(o); save(); return o;
}

/* ---------------- Rechnungen ---------------- */
P.rechnungen = () => {
  sync();
  const all = db.invoices.slice().sort((a, b) => (b.no ? 0 : 1) - (a.no ? 0 : 1) || b.d.localeCompare(a.d) || String(b.no).localeCompare(String(a.no)));
  const list = all.filter(i => !filt.inv || invState(i) === filt.inv || (filt.inv === 'offen' && ['offen', 'teilbezahlt'].includes(invState(i))));
  if (!list.some(i => i.key === sel.inv)) sel.inv = list[0]?.key;
  const fin = db.invoices.filter(i => i.no);
  const open = fin.reduce((s, i) => s + openOf(i), 0), over = fin.filter(i => invState(i) === 'ueberfaellig');
  const y = TODAY.slice(0, 4), inYear = fin.flatMap(i => i.pays.filter(p => p.d.startsWith(y))).reduce((s, p) => s + p.a, 0);
  const paidInv = fin.filter(i => invState(i) === 'bezahlt' && i.pays.length), dso = paidInv.length ? paidInv.reduce((s, i) => s + Math.max(0, Math.round((d0(i.pays[i.pays.length - 1].d) - d0(i.d)) / 864e5)), 0) / paidInv.length : 0;
  const big = `<div class="big"><div class="acc"><b>${keur(open)}</b><small>offene Posten (brutto)</small></div><div><b>${keur(over.reduce((s, i) => s + openOf(i), 0))}</b><small>${over.length} überfällig</small></div><div><b>${keur(inYear)}</b><small>Zahlungseingang ${y}</small></div><div><b>${nf(dso)} Tage</b><small>Ø Zahlungsdauer</small></div></div>`;
  const ST = ['entwurf', 'offen', 'ueberfaellig', 'bezahlt', 'storniert'];
  const rows = list.map(i => { const s = invState(i), o = openOf(i); return `<button class="crmItem ${i.key === sel.inv ? 'on' : ''}" data-act="crmInv" data-id="${esc(i.key)}"><span><strong>${esc(i.no || 'Entwurf')} · ${esc(cust(i.cust)?.name)}</strong><small>${KIND[i.kind]} · ${de(i.d)}${i.no && i.kind !== 'storno' ? ' · fällig ' + de(i.due) : ''}${i.dun ? ' · ' + DUN[i.dun - 1] : ''}</small></span><span class="r">${tag(INV_ST[s])}<small>${eur2((i.kind === 'storno' ? -1 : 1) * sums(i).payable)}${o && s !== 'offen' ? ` · offen ${eur2(o)}` : ''}</small></span></button>`; }).join('');
  return frame('rechnungen', 'Rechnungen und E-Rechnung', 'Abschlags-, Schluss- und Einzelrechnungen mit Pflichtangaben-Prüfung, unveränderbarer Festschreibung, XRechnung (EN 16931, UBL) zum Download sowie Zahlungseingang, Mahnstufen, Storno und lückenloser Historie.', big +
    `<div class="crm"><aside class="crmList"><div class="row"><button class="btn sm pri" data-act="crmNewInv">+ Rechnung ohne Angebot</button></div>
    <div class="seg" role="group" aria-label="Status filtern"><button data-act="crmFilt" data-k="inv" data-s="" class="${!filt.inv ? 'on' : ''}">Alle</button>${ST.map(s => `<button data-act="crmFilt" data-k="inv" data-s="${s}" class="${filt.inv === s ? 'on' : ''}">${INV_ST[s][0]}</button>`).join('')}</div>
    <div class="crmItems">${rows || '<p class="note">Keine Rechnungen</p>'}</div></aside><section class="crmDetail">${invDetail(inv(sel.inv))}</section></div>`);
};
function invDetail(i) {
  if (!i) return '<p class="note">Keine Rechnung ausgewählt.</p>';
  const c = cust(i.cust), s = invState(i), ed = !i.no, cf = k => 'inv:' + i.key + ':' + k, calc = sums(i), { seller, buyer } = parties(i);
  const K = esc(i.key), open = openOf(i);
  const errs = ed ? ER.check(toDoc(i), seller, buyer) : [];
  let acts;
  if (ed) acts = `<button class="btn pri" data-act="crmInvFinal" data-id="${K}" ${errs.length ? 'disabled' : ''}>Prüfen und festschreiben</button><button class="btn" data-act="crmInvPrint" data-id="${K}">Vorschau / PDF</button><button class="btn" data-act="crmInvDel" data-id="${K}">Entwurf löschen</button>`;
  else acts = `<button class="btn ${i.sent || i.kind === 'storno' ? '' : 'pri'}" data-act="crmInvXml" data-id="${K}">XRechnung herunterladen</button><button class="btn" data-act="crmInvXmlShow" data-id="${K}">XML ansehen</button><button class="btn" data-act="crmInvPrint" data-id="${K}">PDF drucken</button>`
    + (i.kind !== 'storno' && !i.cancelled ? (i.sent ? '' : `<button class="btn pri" data-act="crmInvSend" data-id="${K}">Versenden</button>`)
      + (open > 0 ? `<button class="btn" data-act="crmInvPay" data-id="${K}">Zahlung erfassen</button>` : '')
      + (s === 'ueberfaellig' && i.dun < 3 ? `<button class="btn" data-act="crmInvDun" data-id="${K}">${DUN[i.dun]} senden</button>` : '')
      + `<button class="btn" data-act="crmInvStorno" data-id="${K}">Stornieren</button>` : '');
  const pre = toDoc(i).prepaid;
  const step = (on, done, t) => `<li class="${done ? 'done' : on ? 'on' : ''}">${t}</li>`;
  const flow = i.kind === 'storno' ? '' : `<ol class="crmFlow">${step(ed, !ed, 'Entwurf')}${step(!ed && !i.sent, !!i.sent, 'Festgeschrieben' + (i.sent ? ' · versendet ' + de(i.sent) : ''))}${step(i.sent && open > 0, s === 'bezahlt', s === 'bezahlt' ? 'Bezahlt' : s === 'teilbezahlt' ? 'Teilbezahlt' : 'Zahlung offen')}${i.dun ? `<li class="bad">${DUN[i.dun - 1]}</li>` : ''}${i.cancelled ? '<li class="bad">Storniert</li>' : ''}</ol>`;
  return `<div class="crmHead"><div><h2>${KIND[i.kind]} ${esc(i.no || '(Entwurf)')}</h2><p class="note">${esc(c?.name)} · ${esc(projName(i.pid))}${i.offer ? ' · Angebot ' + esc(i.offer) : ''}</p></div>${tag(INV_ST[s])}</div>
  ${flow}<div class="row crmActs">${acts}</div>
  ${!ed && i.kind !== 'storno' && !i.cancelled ? `<div class="big"><div><b>${eur2(calc.payable)}</b><small>Rechnungsbetrag${calc.prepaid ? ' (Restforderung)' : ''}</small></div><div><b>${eur2(paid(i))}</b><small>bezahlt</small></div><div class="acc"><b>${eur2(open)}</b><small>offen · fällig ${de(i.due)}${s === 'ueberfaellig' ? ` (${Math.round((d0(TODAY) - d0(i.due)) / 864e5)} Tage überfällig)` : ''}</small></div></div>` : ''}
  ${i.cancelled ? `<p class="note">Storniert durch <button class="linkish" data-act="crmInv" data-id="${esc(i.cancelled)}">${esc(inv(i.cancelled)?.no)}</button>.</p>` : ''}${i.kind === 'storno' ? `<p class="note">Storno zu <button class="linkish" data-act="crmInv" data-id="${esc(i.ref)}">${esc(inv(i.ref)?.no)}</button>. Wird als Gutschrift (UBL CreditNote, Typ 381) ausgegeben.</p>` : ''}
  ${ed ? `<div class="crmForm">${select('Art', cf('kind'), i.kind, i.offer ? [['abschlag', 'Abschlagsrechnung'], ['schluss', 'Schlussrechnung'], ['rechnung', 'Rechnung']] : [['rechnung', 'Rechnung']])}${select('Kunde', cf('cust'), i.cust, db.customers.map(k => [k.id, k.name]), i.offer ? 'disabled' : '')}${field('Rechnungsdatum', cf('d'), i.d, 'date')}${field('Fällig am', cf('due'), i.due, 'date')}
    ${field('Leistung von', cf('from'), i.from, 'date')}${field('Leistung bis', cf('to'), i.to, 'date')}${field('Bestellzeichen des Kunden (optional)', cf('orderRef'), i.orderRef || '')}${field('Käuferreferenz (sonst aus Kundenstamm)', cf('buyerRef'), i.buyerRef || '', 'text', `placeholder="${esc(c?.buyerRef || '')}"`)}</div>`
    : `<dl class="crmMeta"><dt>Rechnungsdatum</dt><dd>${de(i.d)}</dd><dt>Leistungszeitraum</dt><dd>${de(i.from)} – ${de(i.to)}</dd><dt>Fällig am</dt><dd>${i.kind === 'storno' ? '–' : de(i.due)}</dd><dt>Käuferreferenz</dt><dd>${esc(i.buyerRef || buyer.buyerRef)}</dd><dt>Empfänger</dt><dd>${esc(buyer.name)}, ${esc(buyer.street)}, ${esc(buyer.zip)} ${esc(buyer.city)} · ${esc(buyer.email)}</dd></dl>`}
  <h3>Positionen</h3>${posTable(i, 'inv', ed, calc)}
  ${pre.length ? `<h3>Verrechnete Abschläge</h3><div class="scroll"><table><thead><tr><th>Rechnung</th><th>Datum</th><th class="n">Netto</th><th class="n">USt</th><th class="n">Brutto</th></tr></thead><tbody>${pre.map(x => `<tr><td>${esc(x.no)}</td><td>${de(x.d)}</td><td class="n">${eur2(x.net)}</td><td class="n">${eur2(x.tax)}</td><td class="n">${eur2(x.gross)}</td></tr>`).join('')}</tbody></table></div>` : ''}
  ${totals(calc)}
  ${ed ? `<h3>Pflichtangaben-Prüfung (EN 16931 / XRechnung)</h3>${errs.length ? `<ul class="crmErr">${errs.map(e => `<li><b>${esc(e.rule)}</b> ${esc(e.msg)}</li>`).join('')}</ul><p class="note">Fehlende Kundenangaben im <button class="linkish" data-act="crmCust" data-id="${esc(i.cust)}">Kundenstamm</button>, eigene Angaben unter <button class="linkish" data-act="crmSettings">Firmendaten</button> ergänzen.</p>` : '<p class="crmOk">✓ Alle geprüften Pflichtangaben vorhanden. Beim Festschreiben wird die Rechnungsnummer vergeben, die XRechnung erzeugt und der Beleg gesperrt.</p>'}` : ''}
  ${i.pays.length ? `<h3>Zahlungen</h3><div class="scroll"><table><thead><tr><th>Datum</th><th>Verwendungszweck</th><th class="n">Betrag</th></tr></thead><tbody>${i.pays.map(p => `<tr><td>${de(p.d)}</td><td>${esc(p.note)}</td><td class="n">${eur2(p.a)}</td></tr>`).join('')}</tbody></table></div>` : ''}
  <h3>Rechnungshistorie</h3>${timeline(i.hist || [])}`;
}
function newInvoice(kind, o, pct, c) {
  c = c || cust(o.cust);
  const p = A.proj(o?.pid), f = p ? A.fairOf(p) : null;
  let pos;
  if (!o) pos = [{ t: '', q: 1, u: 'pauschal', p: 0, vat: 19 }];
  else if (kind === 'abschlag') {
    const n = db.invoices.filter(i => i.offer === o.id && i.kind === 'abschlag' && !i.cancelled).length + 1, calc = ER.calc({ pos: o.pos });
    pos = calc.taxes.map(t => ({ t: `${n}. Abschlag ${nf(pct, 1)} % auf Angebot ${o.id}` + (calc.taxes.length > 1 ? ` (${t.rate} % USt)` : ''), q: 1, u: 'pauschal', p: r2(t.base * pct / 100), vat: t.rate }));
  } else pos = clone(o.pos);
  const i = { key: uid(), no: null, kind, cust: c.id, offer: o?.id || '', pid: o?.pid || '', d: TODAY, from: f?.aufbau || TODAY, to: f?.abbauEnd || TODAY, due: plus(TODAY, +c.terms || 14), pos, pays: [], dun: 0, hist: [], buyerRef: '' };
  log(i, `Entwurf ${KIND[kind]}` + (o ? ' aus Angebot ' + o.id : '') + ' erstellt');
  db.invoices.push(i); save(); return i;
}
function finalize(i) {
  const { seller, buyer } = parties(i), errs = ER.check(toDoc(i), seller, buyer);
  if (errs.length) { A.toast('Pflichtangaben fehlen: ' + esc(errs[0].msg)); A.renderPanel(); return false; }
  if (i.kind === 'schluss') i.prepaidRefs = prepaidOf(i);
  i.no = nextNo('RE', i.d); i.snap = { seller: clone(seller), buyer: clone(buyer) };
  log(i, `Festgeschrieben als ${i.no}, XRechnung 3.0 erzeugt. Beleg ist jetzt unveränderbar, Korrektur nur per Storno.`);
  save(); return true;
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const xmlOf = i => { const { seller, buyer } = parties(i); return ER.xml(toDoc(i), seller, buyer); };

/* ---------------- Druck / PDF ---------------- */
const PRINT_CSS = `@page{size:A4;margin:18mm 18mm 22mm}body{font:10pt/1.45 Arial,Helvetica,sans-serif;color:#111;margin:0}
.lh{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #ff4f00;padding-bottom:8px;margin-bottom:26px}.lh b{font-size:15pt}.lh small{color:#555;text-align:right}
.addr{display:flex;justify-content:space-between;margin-bottom:26px}.addr .from{font-size:7.5pt;color:#555;border-bottom:1px solid #999;margin-bottom:6px}
.meta{border-collapse:collapse;font-size:9pt}.meta td{padding:1px 0 1px 14px}.meta td:first-child{color:#555;padding-left:0}
h1{font-size:15pt;margin:0 0 10px}table.pos{width:100%;border-collapse:collapse;margin:14px 0}table.pos th{text-align:left;border-bottom:1px solid #111;font-size:8.5pt;padding:4px}table.pos td{border-bottom:1px solid #ddd;padding:5px 4px;vertical-align:top}
.n{text-align:right;white-space:nowrap}.sum{margin-left:auto;border-collapse:collapse;min-width:60%}.sum td{padding:3px 4px}.sum .g td{border-top:1px solid #111;font-weight:bold}
small{color:#555}.foot{position:fixed;bottom:-14mm;left:0;right:0;font-size:7pt;color:#555;display:flex;justify-content:space-between;border-top:1px solid #ccc;padding-top:4px}
.draft{position:fixed;top:40%;left:0;right:0;text-align:center;font-size:72pt;color:#0001;transform:rotate(-28deg)}p{margin:0 0 8px}`;
function printHtml(title, body) {
  const f = document.createElement('iframe'); f.title = title; f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.append(f);
  const w = f.contentWindow; w.document.open();
  w.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body>${body}</body></html>`);
  w.document.close();
  setTimeout(() => { w.focus(); w.print(); setTimeout(() => f.remove(), 60000); }, 250);
}
function paper({ title, meta, seller, buyer, intro, pos, calc, pre, outro, draft }) {
  const s = seller, b = buyer;
  return `${draft ? '<div class="draft">ENTWURF</div>' : ''}<div class="lh"><b>${esc(s.name)}</b><small>${esc(s.street)} · ${esc(s.zip)} ${esc(s.city)}<br>${esc(s.phone)} · ${esc(s.email)}</small></div>
  <div class="addr"><div><div class="from">${esc(s.name)} · ${esc(s.street)} · ${esc(s.zip)} ${esc(s.city)}</div>${esc(b.name)}<br>${b.contact ? esc(b.contact) + '<br>' : ''}${esc(b.street)}<br>${esc(b.zip)} ${esc(b.city)}</div>
  <table class="meta">${meta.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table></div>
  <h1>${esc(title)}</h1>${intro ? `<p>${esc(intro)}</p>` : ''}
  ${pos ? `<table class="pos"><thead><tr><th>Pos.</th><th>Bezeichnung</th><th class="n">Menge</th><th class="n">Einzelpreis</th><th class="n">USt</th><th class="n">Gesamt netto</th></tr></thead><tbody>${pos.map((l, n) => `<tr><td>${n + 1}</td><td>${esc(l.t)}${l.desc ? `<br><small>${esc(l.desc)}</small>` : ''}</td><td class="n">${nf(l.q, l.q % 1 ? 2 : 0)} ${esc(l.u)}</td><td class="n">${eur2(l.p)}</td><td class="n">${l.vat} %</td><td class="n">${eur2(calc.lines[n].net)}</td></tr>`).join('')}</tbody></table>
  <table class="sum"><tr><td>Summe netto</td><td class="n">${eur2(calc.net)}</td></tr>${calc.taxes.map(t => `<tr><td>zzgl. USt ${t.rate} % auf ${eur2(t.base)}</td><td class="n">${eur2(t.tax)}</td></tr>`).join('')}<tr class="g"><td>Gesamtbetrag</td><td class="n">${eur2(calc.gross)}</td></tr>
  ${(pre || []).map(x => `<tr><td>abzgl. Abschlag ${esc(x.no)} vom ${de(x.d)}<br><small>netto ${eur2(x.net)}, USt ${eur2(x.tax)}</small></td><td class="n">−${eur2(x.gross)}</td></tr>`).join('')}${calc.prepaid ? `<tr class="g"><td>Restforderung</td><td class="n">${eur2(calc.payable)}</td></tr>` : ''}</table>` : ''}
  ${outro || ''}
  <div class="foot"><span>${esc(s.name)} · ${esc(s.register)}</span><span>USt-IdNr. ${esc(s.vatId)}</span><span>${esc(s.bank)} · IBAN ${esc(s.iban)} · BIC ${esc(s.bic)}</span></div>`;
}
function printOffer(o) {
  const c = cust(o.cust), b = buyerOf(c), calc = ER.calc({ pos: o.pos });
  printHtml(`Angebot ${o.id}`, paper({ title: `Angebot ${o.id}: ${o.title}`, seller: db.company, buyer: b, draft: o.status === 'entwurf',
    meta: [['Angebotsnr.', o.id], ['Datum', de(o.d)], ['Kundennr.', c.id], ['Gültig bis', de(o.valid)], ['Projekt', o.pid || '–']], intro: `Sehr geehrte Damen und Herren, ${o.intro}`, pos: o.pos, calc,
    outro: `<p>Das Angebot ist gültig bis ${de(o.valid)}. Zahlungsplan: 40 % bei Auftrag, 40 % vor Aufbau, Rest nach Abbau. Es gelten unsere Allgemeinen Geschäftsbedingungen.</p><p>Mit freundlichen Grüßen<br>${esc(db.company.contact)}</p>` }));
}
function printInvoice(i) {
  const { seller, buyer } = parties(i), doc = toDoc(i), calc = ER.calc(doc);
  printHtml(`${KIND[i.kind]} ${i.no || 'Entwurf'}`, paper({ title: `${KIND[i.kind]} ${i.no || '(Entwurf)'}`, seller, buyer, draft: !i.no, pos: i.pos, calc, pre: doc.prepaid,
    meta: [['Rechnungsnr.', i.no || 'wird vergeben'], ['Rechnungsdatum', de(i.d)], ['Kundennr.', i.cust], ['Leistungszeitraum', de(i.from) + ' – ' + de(i.to)], ['Käuferreferenz', i.buyerRef || buyer.buyerRef], ...(i.offer ? [['Angebot', i.offer]] : []), ...(i.pid ? [['Projekt', i.pid]] : [])],
    intro: doc.notes.slice(1).join(' '), outro: `<p>${esc(doc.terms)}</p><p>Diese Rechnung liegt zusätzlich als strukturierte E-Rechnung (XRechnung 3.0, UBL) vor. Maßgeblich ist der strukturierte Datensatz.</p>` }));
}
function printDunning(i, level) {
  const { seller, buyer } = parties(i), open = openOf(i), dl = plus(TODAY, 7);
  const txt = [`sicher ist es Ihrer Aufmerksamkeit entgangen: Zu unserer Rechnung ${i.no} vom ${de(i.d)} ist ein Betrag von ${eur2(open)} offen, fällig seit ${de(i.due)}.`,
    `trotz unserer Zahlungserinnerung ist zu unserer Rechnung ${i.no} vom ${de(i.d)} noch ein Betrag von ${eur2(open)} offen.`,
    `leider ist zu unserer Rechnung ${i.no} vom ${de(i.d)} trotz Erinnerung und Mahnung weiterhin ${eur2(open)} offen. Ab sofort berechnen wir Verzugszinsen nach § 288 Abs. 2 BGB.`][level];
  printHtml(`${DUN[level]} ${i.no}`, paper({ title: `${DUN[level]} zu Rechnung ${i.no}`, seller, buyer, meta: [['Datum', de(TODAY)], ['Kundennr.', i.cust], ['Rechnung', i.no], ['Offener Betrag', eur2(open)]],
    intro: `Sehr geehrte Damen und Herren, ${txt}`, outro: `<p>Bitte überweisen Sie den Betrag bis ${de(dl)} auf das unten genannte Konto. Sollten Sie inzwischen gezahlt haben, betrachten Sie dieses Schreiben bitte als gegenstandslos.</p><p>Mit freundlichen Grüßen<br>${esc(seller.contact)}</p>` }));
}

/* ---------------- Projektschritte ergänzen ---------------- */
function projectBox(p, mode) {
  const c = custFor(p), offs = db.offers.filter(o => o.pid === p.id), invs = db.invoices.filter(i => i.pid === p.id);
  const acc = offs.find(o => o.status === 'angenommen');
  const open = invs.reduce((s, i) => s + openOf(i), 0);
  return `<h2>${mode === 'anfrage' ? 'Angebot im Vertrieb' : 'Rechnungen und E-Rechnung'}</h2><div class="card crmBox"><p>${esc(c.name)} · ${offs.length} Angebot(e), ${invs.filter(i => i.no).length} Rechnung(en)${open ? ` · offen ${eur2(open)}` : ''}</p>
  <div class="crmLinks">${offs.map(o => `<button class="spRow" data-act="crmOffer" data-id="${esc(o.id)}"><span><strong>${esc(o.id)}</strong> · ${eur2(offerNet(o))} netto</span>${tag(OFFER_ST[offerState(o)])}</button>`).join('')}${mode !== 'anfrage' ? invs.map(i => `<button class="spRow" data-act="crmInv" data-id="${esc(i.key)}"><span><strong>${esc(i.no || 'Entwurf')}</strong> · ${KIND[i.kind]} · ${eur2(sums(i).payable)}</span>${tag(INV_ST[invState(i)])}</button>`).join('') : ''}</div>
  <div class="row">${!offs.length || mode === 'anfrage' ? `<button class="btn ${offs.length ? '' : 'pri'}" data-act="crmNewOffer" data-cust="${esc(c.id)}" data-pid="${esc(p.id)}">Angebot aus 3D-Planung erstellen</button>` : ''}${acc && mode !== 'anfrage' && !invs.some(i => ['schluss', 'rechnung'].includes(i.kind) && !i.cancelled) ? `<button class="btn pri" data-act="crmInvFrom" data-kind="${invs.some(i => i.kind === 'abschlag' && !i.cancelled) ? 'schluss' : 'rechnung'}" data-id="${esc(acc.id)}">Schlussrechnung erstellen</button>` : ''}<button class="btn" data-act="crmCust" data-id="${esc(c.id)}">Kundenakte</button></div></div>`;
}
for (const k of ['anfrage', 'abrechnung']) {
  const old = P[k];
  P[k] = s => { const html = old(s), at = html.lastIndexOf('<div class="nav">'), box = projectBox(A.cur(), k); return at < 0 ? html + box : html.slice(0, at) + box + html.slice(at); };
}

/* ---------------- Navigation ---------------- */
FULL.push('kunden', 'angebote', 'rechnungen');
/* Links in den Kopf: js/nav.js */

/* ---------------- Ereignisse ---------------- */
const act = (name, fn) => { HOOK.act[name] = fn; };
const rerender = () => setTimeout(() => {
  const a = document.activeElement, k = a?.dataset?.cf, y = $('#panel').scrollTop;
  A.renderPanel(); $('#panel').scrollTop = y;
  if (k) document.querySelector(`[data-cf="${CSS.escape(k)}"]`)?.focus();
}, 0);
act('crmCust', b => show('cust', b.dataset.id, 'kunden'));
act('crmOffer', b => show('offer', b.dataset.id, 'angebote'));
act('crmInv', b => show('inv', b.dataset.id, 'rechnungen'));
act('crmFilt', b => { filt[b.dataset.k] = b.dataset.s; A.renderPanel(); });
act('crmOpenProject', b => A.openProject(b.dataset.pid, 'prozess'));
act('crmNewCust', () => { const c = newCustomer('Neuer Kunde'); c.acts.push({ d: TODAY, t: clock(), type: 'Notiz', text: 'Kunde angelegt' }); save(); filt.stage = ''; filt.q = ''; show('cust', c.id, 'kunden'); setTimeout(() => $(`[data-cf="cust:${c.id}:name"]`)?.select(), 50); });
act('crmContactAdd', b => { cust(b.dataset.id).contacts.push({ name: '', role: '', email: '', phone: '', prole: 'Ansprechpartner', zust: [] }); save(); A.renderPanel(); });
document.addEventListener('change', e => {
  const t = e.target.closest?.('[data-czust]'); if (!t) return;
  const [cid, n, pid] = t.dataset.czust.split('|'), k = cust(cid)?.contacts[+n]; if (!k) return;
  const z = new Set(k.zust || []); if (t.checked) z.add(pid); else z.delete(pid); k.zust = [...z];
  save(); A.renderPanel(); A.drawerPaint?.(true);
  A.toast(`${esc(k.name || 'Kontakt')}: zuständig für ${k.zust.length ? k.zust.join(', ') : 'alle Projekte'}`);
});
act('crmContactDel', b => { cust(b.dataset.id).contacts.splice(+b.dataset.i, 1); save(); A.renderPanel(); });
act('crmActAdd', b => {
  const t = $('[data-crmact=text]'), ty = $('[data-crmact=type]');
  if (!t.value.trim()) { t.focus(); A.toast('Bitte eine Notiz eingeben.'); return; }
  cust(b.dataset.id).acts.push({ d: TODAY, t: clock(), type: ty.value, text: t.value.trim() }); save(); A.renderPanel(); A.toast('Aktivität erfasst.');
});
act('crmNewOffer', b => {
  let c = b.dataset.cust ? cust(b.dataset.cust) : null, p = b.dataset.pid ? A.proj(b.dataset.pid) : null;
  if (!c) { p = A.cur(); c = custFor(p); }
  const o = newOffer(c, p); A.toast(`Angebot <b>${esc(o.id)}</b> als Entwurf angelegt.`); filt.offer = ''; show('offer', o.id, 'angebote');
});
act('crmOfferCalc', b => { const o = offer(b.dataset.id), p = A.proj(o.pid); if (!p) return; o.pos = projectPos(p); log(o, 'Positionen aus der aktuellen 3D-Planung neu kalkuliert'); save(); A.renderPanel(); A.toast('Positionen aus Planung, Stückliste und Logistik kalkuliert.'); });
act('crmPosAdd', b => { const o = b.dataset.type === 'offer' ? offer(b.dataset.id) : inv(b.dataset.id); o.pos.push({ t: '', q: 1, u: 'pauschal', p: 0, vat: 19 }); save(); A.renderPanel(); });
act('crmPosDel', b => { const o = b.dataset.type === 'offer' ? offer(b.dataset.id) : inv(b.dataset.id); o.pos.splice(+b.dataset.i, 1); save(); A.renderPanel(); });
act('crmOfferSend', b => {
  const o = offer(b.dataset.id), c = cust(o.cust), k = c.contacts[0];
  o.status = 'versendet'; log(o, `Per E-Mail an ${k?.email || c.email} versendet (Simulation)`);
  if (c.stage === 'Lead') c.stage = 'Interessent';
  save(); A.renderPanel(); A.toast(`Angebot ${esc(o.id)} versendet (Simulation, keine echte E-Mail).`);
});
act('crmOfferSt', b => {
  const o = offer(b.dataset.id), s = b.dataset.s, c = cust(o.cust);
  o.status = s; log(o, s === 'angenommen' ? 'Vom Kunden angenommen, Auftragsbestätigung versendet' : 'Vom Kunden abgelehnt');
  if (s === 'angenommen' && ['Lead', 'Interessent'].includes(c.stage)) c.stage = 'Kunde';
  save(); A.renderPanel();
});
act('crmOfferValid', b => { const o = offer(b.dataset.id); o.valid = plus(TODAY, 30); log(o, 'Gültigkeit verlängert bis ' + de(o.valid)); save(); A.renderPanel(); });
act('crmOfferCopy', b => {
  const s = offer(b.dataset.id), o = Object.assign(clone(s), { id: nextNo('AN', TODAY), d: TODAY, valid: plus(TODAY, 30), status: 'entwurf', hist: [] });
  log(o, 'Neue Version auf Basis von ' + s.id); db.offers.push(o); save(); show('offer', o.id, 'angebote');
});
act('crmOfferDel', b => {
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Wirklich löschen?'; return; }
  db.offers = db.offers.filter(o => o.id !== b.dataset.id); sel.offer = null; save(); A.renderPanel();
});
act('crmOfferPrint', b => printOffer(offer(b.dataset.id)));
act('crmInvFrom', b => {
  const o = offer(b.dataset.id), kind = b.dataset.kind;
  let pct = +b.dataset.pct;
  if (kind === 'abschlag' && !pct) {
    const d = A.detail('Abschlag festlegen', `<form><label>Prozent vom Angebotswert (${eur2(offerNet(o))} netto)<input type="number" name="p" min="1" max="99" step="0.5" value="30" required></label><div class="row" style="margin-top:12px"><button class="btn pri">Entwurf erstellen</button></div></form>`);
    d.querySelector('form').onsubmit = e => { e.preventDefault(); const v = +e.target.p.value; d.close(); const i = newInvoice('abschlag', o, v); show('inv', i.key, 'rechnungen'); };
    return;
  }
  const i = newInvoice(kind, o, pct); A.toast(`${KIND[kind]} als Entwurf angelegt.`); show('inv', i.key, 'rechnungen');
});
act('crmNewInv', b => { const c = cust(b.dataset.cust) || cust(sel.cust) || db.customers[0]; const i = newInvoice('rechnung', null, 0, c); filt.inv = ''; show('inv', i.key, 'rechnungen'); });
act('crmInvDel', b => {
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Wirklich löschen?'; return; }
  db.invoices = db.invoices.filter(i => i.key !== b.dataset.id); sel.inv = null; save(); A.renderPanel();
});
act('crmInvFinal', b => { const i = inv(b.dataset.id); if (finalize(i)) { A.renderPanel(); A.toast(`Rechnung <b>${esc(i.no)}</b> festgeschrieben, XRechnung bereit.`); } });
act('crmInvPrint', b => printInvoice(inv(b.dataset.id)));
act('crmInvXml', b => { const i = inv(b.dataset.id); download(`${i.no}_XRechnung.xml`, xmlOf(i), 'application/xml'); log(i, 'XRechnung heruntergeladen'); save(); A.renderPanel(); });
act('crmInvXmlShow', b => {
  const i = inv(b.dataset.id), x = xmlOf(i);
  const d = A.detail(`XRechnung ${i.no}`, `<p class="note">XRechnung 3.0 · Syntax UBL 2.1 · ${i.kind === 'storno' ? 'CreditNote (381)' : 'Invoice (' + ER.TYPE[i.kind][0] + ')'} · ${nf(x.length)} Zeichen. Für den produktiven Einsatz mit dem KoSIT-Validator prüfen.</p><div class="row"><button class="btn sm" data-copy>In die Zwischenablage</button></div><pre class="crmXml">${esc(x)}</pre>`);
  d.querySelector('[data-copy]').onclick = () => navigator.clipboard.writeText(x).then(() => A.toast('XML kopiert.'), () => A.toast('Kopieren vom Browser abgelehnt.'));
});
act('crmInvSend', b => {
  const i = inv(b.dataset.id), c = cust(i.cust);
  i.sent = TODAY; log(i, `Per E-Mail an ${i.snap.buyer.email} versendet: XRechnung (XML) und PDF-Ansicht (Simulation)`);
  c.acts.push({ d: TODAY, t: clock(), type: 'E-Mail', text: `${KIND[i.kind]} ${i.no} versendet` });
  save(); A.renderPanel(); A.toast(`Rechnung ${esc(i.no)} als versendet markiert (Simulation, keine echte E-Mail).`);
});
act('crmInvPay', b => {
  const i = inv(b.dataset.id), open = openOf(i);
  const d = A.detail(`Zahlung erfassen · ${i.no}`, `<form><p>Offen: <b>${eur2(open)}</b></p><div class="specGrid"><label>Datum<input type="date" name="d" value="${TODAY}" required></label><label>Betrag in €<input type="number" name="a" step="0.01" min="0.01" value="${open.toFixed(2)}" required></label></div><label>Verwendungszweck / Notiz<input name="n" value="Überweisung ${esc(i.no)}"></label><div class="row" style="margin-top:12px"><button class="btn pri">Zahlung buchen</button></div></form>`);
  d.querySelector('form').onsubmit = e => {
    e.preventDefault(); const f = e.target, a = +f.a.value;
    if (!(a > 0)) return;
    addPay(i, f.d.value || TODAY, a, f.n.value || 'Zahlung'); save(); d.close(); A.renderPanel();
    A.toast(openOf(i) <= 0.005 ? `Rechnung ${esc(i.no)} vollständig bezahlt.` : `Teilzahlung gebucht, offen ${eur2(openOf(i))}.`);
  };
});
act('crmInvDun', b => {
  const i = inv(b.dataset.id), lv = i.dun;
  if (lv >= 3) return;
  i.dun++; log(i, `${DUN[lv]} versendet, neue Frist ${de(plus(TODAY, 7))}`);
  cust(i.cust).acts.push({ d: TODAY, t: clock(), type: 'E-Mail', text: `${DUN[lv]} zu ${i.no} über ${eur2(openOf(i))}` });
  save(); A.renderPanel(); printDunning(i, lv);
});
act('crmInvStorno', b => {
  const i = inv(b.dataset.id);
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Storno bestätigen'; A.toast(paid(i) ? 'Achtung: Es sind bereits Zahlungen erfasst. Erstattung separat veranlassen.' : 'Erneut klicken, um eine Stornorechnung zu erzeugen.'); return; }
  const s = { key: uid(), no: null, kind: 'storno', ref: i.key, cust: i.cust, offer: i.offer, pid: i.pid, d: TODAY, from: i.from, to: i.to, due: TODAY, pos: clone(i.pos), prepaidRefs: (i.prepaidRefs || []).slice(), pays: [], dun: 0, hist: [], buyerRef: i.buyerRef, snap: clone(i.snap) };
  s.no = nextNo('RE', TODAY); log(s, `Stornorechnung ${s.no} zu ${i.no} erzeugt und festgeschrieben`);
  db.invoices.push(s); i.cancelled = s.key; log(i, `Storniert durch ${s.no}`);
  save(); show('inv', s.key, 'rechnungen'); A.toast(`Stornorechnung <b>${esc(s.no)}</b> erzeugt.`);
});
act('crmSettings', () => {
  const C = db.company, f = (l, k, t = 'text') => `<label>${esc(l)}<input type="${t}" data-cf="comp::${k}" value="${esc(C[k])}"></label>`;
  A.detail('Firmendaten für Angebote und E-Rechnungen', `<p class="note tip">Diese Angaben stehen als Verkäufer in jedem Angebot und jeder neuen Rechnung. Festgeschriebene Rechnungen behalten ihre Angaben.</p>
  <div class="specGrid">${f('Firmenname', 'name')}${f('Registereintrag', 'register')}${f('Straße', 'street')}${f('PLZ', 'zip')}${f('Ort', 'city')}${f('Land (ISO)', 'country')}${f('USt-IdNr.', 'vatId')}${f('Ansprechpartner', 'contact')}${f('Telefon', 'phone')}${f('E-Mail (Rechnungsversand)', 'email', 'email')}${f('IBAN', 'iban')}${f('BIC', 'bic')}${f('Bank', 'bank')}</div>
  <h3>Demo-Daten</h3><p class="note tip">Setzt Kunden, Angebote und Rechnungen auf die Beispieldaten zurück.</p><button class="btn" data-act="crmReset">Beispieldaten wiederherstellen</button>`);
});
act('crmReset', b => {
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Wirklich alles zurücksetzen?'; return; }
  seed(); sel.cust = sel.offer = sel.inv = null; b.closest('dialog')?.close(); A.renderPanel(); A.toast('Beispieldaten wiederhergestellt.');
});

/* Feldänderungen: data-cf="typ:id:pfad" */
function target(cf) {
  const [type, id, path] = cf.split(':');
  const obj = type === 'cust' ? cust(id) : type === 'offer' ? offer(id) : type === 'inv' ? inv(id) : type === 'comp' ? db.company : null;
  return obj && { obj, path, type };
}
function setField(el, final) {
  const t = target(el.dataset.cf); if (!t) return;
  if ((t.type === 'inv' && t.obj.no) || (t.type === 'offer' && t.obj.status !== 'entwurf')) return; // festgeschrieben
  const keys = t.path.split('.'); let o = t.obj;
  while (keys.length > 1) o = o[keys.shift()];
  const k = keys[0], num = el.type === 'number' || k === 'vat';
  if (num && el.value === '' && !final) return;
  o[k] = num ? (+el.value || 0) : el.value;
  if (t.type === 'inv' && k === 'd') t.obj.due = plus(el.value, +cust(t.obj.cust)?.terms || 14);
  if (t.type === 'inv' && k === 'cust') t.obj.due = plus(t.obj.d, +cust(el.value)?.terms || 14);
  if (t.type === 'offer' && k === 'cust') t.obj.pid = '';
  if (t.type === 'cust' && k === 'country') o[k] = el.value.toUpperCase();
  save();
  if (final && (num || el.tagName === 'SELECT' || el.type === 'date' || t.type === 'cust' && k === 'name')) rerender();
}
document.addEventListener('input', e => { if (e.target.dataset?.cf) setField(e.target, false); if (e.target.matches?.('[data-crmq]')) { filt.q = e.target.value; clearTimeout(qT); qT = setTimeout(() => { A.renderPanel(); const el = $('[data-crmq]'); el?.focus(); el?.setSelectionRange(filt.q.length, filt.q.length); }, 250); } });
document.addEventListener('change', e => { if (e.target.dataset?.cf) setField(e.target, true); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-crmact=text]')) $('[data-act=crmActAdd]')?.click(); });
let qT = 0;
A.crm = { PROLES, get db() { return db; }, seed, toDoc, xmlOf, invState, openOf, save, rerender };
});
