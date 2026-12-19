/* Kundenportal (Vorschau): White-Label-Ansicht des aktuellen Projekts aus Sicht des Kunden.
   Stand-Renderings mit Kommentar-Pins, Freigabe bzw. Änderungswunsch (schreibt in S.approved / S.pins und
   in die Kommunikationshistorie), Markenpaket mit Logo-Upload am Kunden, Dokumente und Ansprechpartner. */
(window.EXT = window.EXT || []).push(A => {
const { $, esc, HOOK, nf, d0 } = A, D = window.D;
const CAMS = [['iso', 'Gesamtansicht'], ['besucher', 'Besucherperspektive'], ['vogel', 'Draufsicht']];
const camName = c => (CAMS.find(x => x[0] === c) || [c, c])[1];
const TODAY = d0(D.TODAY);
const fdate = s => { const d = d0(s); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear(); };
const hex = (v, dflt) => /^#[0-9a-f]{3,8}$/i.test(v || '') ? v : dflt;
const lum = h => { let x = h.slice(1); if (x.length < 6) x = x.split('').map(c => c + c).join(''); const [r, g, b] = [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const onCol = h => lum(h) > 0.45 ? '#111418' : '#ffffff';
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/><circle cx="12" cy="14.5" r="2.5"/></svg>';

let ov = null, cam = 'iso', lb = false, draft = null;
let cache = { key: '', urls: {} }, busy = false;

/* ---------- Daten ---------- */
const S = () => A.S;
const P = () => A.cur();
function ps() { const st = S(); st.portal = st.portal || { pins: [], msg: '', log: [] }; st.portal.pins = st.portal.pins || []; st.portal.log = st.portal.log || []; return st.portal; }
const custOf = p => { try { return A.media?.custOf(p) || A.comm?.team(p)?.c || null; } catch (e) { return null; } };
function brandFor(p) {
  const c = custOf(p); let b = null;
  try { b = c && A.media ? A.media.brandOf(c) : null; } catch (e) {}
  b = b || S().brand || p.brand || { name: p.customer, sub: '', c1: '#123c8c', c2: '#f2b705', logo: 0 };
  return b;
}
function team(p) { try { return A.comm ? A.comm.team(p) : null; } catch (e) { return null; } }
const people = p => { const T = team(p); return { kd: T?.kunde?.[0]?.name || p.customer, pl: T?.intern?.[0]?.name || 'Projektleitung' }; };
const designSig = () => { const st = S(); return st.pid + '|' + (st.brand?.v || 0) + '|' + hash(JSON.stringify([st.items, st.stand, st.podest, st.cabin, st.brand, st.deck, st.exhibitOwn])); };

/* ---------- Renderings (pro Marken-/Designstand zwischengespeichert) ---------- */
function ensureRenders() {
  const key = designSig();
  if (cache.key !== key) cache = { key, urls: {} };
  if (busy) return;
  const todo = CAMS.map(c => c[0]).filter(c => !(c in cache.urls));
  if (!todo.length) return;
  busy = true;
  const next = () => {
    if (!ov || ov.hidden || cache.key !== key) { busy = false; if (ov && !ov.hidden) setTimeout(ensureRenders, 0); return; }
    const c = todo.shift();
    let u = null; try { u = A.renderState(S(), { cam: c, w: 1200, h: 700, q: 0.85 }); } catch (e) { u = null; }
    cache.urls[c] = u || '';
    paintStand(); if (lb) paintLb();
    if (todo.length) setTimeout(next, 30);
    else { busy = false; setTimeout(() => { try { A.build3d(); } catch (e) {} }, 0); }
  };
  setTimeout(next, 60);
}

/* ---------- Bausteine ---------- */
function pinLayer(c, big) {
  const pins = ps().pins, u = cache.urls[c];
  const img = u ? `<img src="${esc(u)}" alt="${esc(camName(c))} des Standentwurfs" draggable="false">` : `<div class="ptWait">${u === '' ? 'Vorschau nicht verfügbar' : '<i></i>Ansicht wird gerendert …'}</div>`;
  const marks = pins.map((pn, i) => pn.cam === c ? `<button class="ptPin ${pn.sent ? 'sent' : ''}" style="left:${pn.fx * 100}%;top:${pn.fy * 100}%" data-act="portalPinFocus" data-i="${i}" aria-label="Anmerkung ${i + 1}: ${esc(pn.t)}" title="${esc(pn.t)}">${i + 1}</button>` : '').join('');
  const pop = draft && draft.cam === c && !!draft.big === !!big ? `<div class="ptPin draft" style="left:${draft.fx * 100}%;top:${draft.fy * 100}%">${pins.length + 1}</div>
    <div class="ptPop ${draft.fx > 0.6 ? 'l' : ''} ${draft.fy > 0.6 ? 'u' : ''}" style="left:${draft.fx * 100}%;top:${draft.fy * 100}%"><label>Ihre Anmerkung<textarea id="ptDraft" rows="3" placeholder="z. B. Logo hier größer darstellen">${esc(draft.t || '')}</textarea></label>
    <div class="ptRow"><button class="ptBtn pri sm" data-act="portalPinSave">Speichern</button><button class="ptBtn sm" data-act="portalPinCancel">Abbrechen</button></div></div>` : '';
  return `<div class="ptPinArea ${u ? 'ready' : ''}" data-ptcam="${esc(c)}" ${big ? 'data-big="1"' : ''}>${img}${marks}${pop}</div>`;
}
function standHTML() {
  const pins = ps().pins, open = pins.filter(x => !x.sent).length;
  return `<div class="ptStage"><div class="ptMain">${pinLayer(cam, false)}
    <button class="ptZoom" data-act="portalZoom" aria-label="Ansicht vergrößern" title="Vergrößern">⤢</button>
    <span class="ptHint">Klicken Sie in das Bild, um eine Anmerkung zu setzen</span></div>
    <div class="ptThumbs">${CAMS.map(([c, n]) => `<button class="${c === cam ? 'on' : ''}" data-act="portalCam" data-cam="${c}" aria-pressed="${c === cam}">${cache.urls[c] ? `<img src="${esc(cache.urls[c])}" alt="">` : '<span class="ptWait sm"><i></i></span>'}<b>${n}</b><small>${pins.filter(x => x.cam === c).length || ''}</small></button>`).join('')}</div></div>
  <aside class="ptNotes"><h4>Ihre Anmerkungen</h4>
    ${pins.length ? `<ol>${pins.map((pn, i) => `<li class="${pn.sent ? 'sent' : ''}"><button class="ptNum" data-act="portalCam" data-cam="${esc(pn.cam)}" aria-label="Zu Anmerkung ${i + 1} springen">${i + 1}</button><div><p>${esc(pn.t)}</p><small>${esc(camName(pn.cam))} · ${pn.sent ? 'übermittelt am ' + esc(pn.sent) : 'noch nicht übermittelt'}</small></div>${pn.sent ? '<span class="ptOk" aria-label="übermittelt">✓</span>' : `<button class="ptDel" data-act="portalPinDel" data-i="${i}" aria-label="Anmerkung ${i + 1} löschen">×</button>`}</li>`).join('')}</ol>` : '<p class="ptMute">Noch keine Anmerkungen. Setzen Sie einen Punkt direkt im Bild und beschreiben Sie, was geändert werden soll.</p>'}
    ${open ? `<button class="ptBtn" data-act="portalSend">${open} Anmerkung${open > 1 ? 'en' : ''} an das Projektteam senden</button>` : ''}
  </aside>`;
}
function headHTML(p, b, c) {
  const f = A.fairOf(p), st = S(), days = Math.round((d0(f.aufbau) - TODAY) / 864e5);
  const ph = D.PHASES.map(x => { const steps = D.STEPS.filter(s => s.ph === x.id), n = steps.filter(s => st.done[s.id]).length; return { name: x.name, pct: steps.length ? n / steps.length : 0 }; });
  const curI = Math.max(0, ph.findIndex(x => x.pct < 1));
  const cnt = days > 0 ? `<b>${nf(days)}</b><small>Tage bis Aufbaubeginn</small>` : d0(f.abbauEnd) < TODAY ? '<b>✓</b><small>Messe abgeschlossen</small>' : '<b>Jetzt</b><small>Aufbau und Messe laufen</small>';
  const T = team(p), kd = T?.kunde?.[0]?.name;
  return `<header class="ptHead"><div class="ptLogo">${A.logoSVG(b.logo, b)}</div>
    <div class="ptTitle"><small>${kd ? 'Willkommen, ' + esc(kd) : esc(c?.name || p.customer)}</small><h1>Ihr Messestand auf der ${esc(f.name)}</h1>
    <p>${esc(f.venue || '')}${f.hall ? ' · Halle ' + esc(f.hall) : ''} · ${esc(fdate(f.start))} bis ${esc(fdate(f.end))} · ${esc(p.type || 'Stand')}, ${nf(st.stand?.W || p.W, 1)} × ${nf(st.stand?.D || p.D, 1)} m · Projekt ${esc(p.id)}</p></div>
    <div class="ptCount">${cnt}</div></header>
  <div class="ptPhases" role="list" aria-label="Projektfortschritt">${ph.map((x, i) => `<div role="listitem" class="${x.pct >= 1 ? 'done' : i === curI ? 'cur' : ''}"><span class="ptBar"><i style="width:${Math.round(x.pct * 100)}%"></i></span><b>${esc(x.name)}</b><small>${x.pct >= 1 ? 'abgeschlossen' : i === curI ? 'in Arbeit · ' + Math.round(x.pct * 100) + ' %' : x.pct > 0 ? Math.round(x.pct * 100) + ' %' : 'geplant'}</small></div>`).join('')}</div>`;
}
function freigabeHTML(p) {
  const st = S(), pr = ps(), open = pr.pins.filter(x => !x.sent).length;
  return `<div class="ptFrei ${st.approved ? 'ok' : ''}">
    <div class="ptState">${st.approved ? `<b>✓ Entwurf freigegeben</b><small>am ${esc(st.approved)}. Vielen Dank! Wir starten mit der Ausführungsplanung.</small>` : '<b>Ihre Freigabe steht aus</b><small>Bitte prüfen Sie die Ansichten oben. Mit Ihrer Freigabe beginnen wir Werkplanung, Bestellungen und Fertigung.</small>'}</div>
    <label class="ptMsg">Nachricht an Ihr Projektteam${st.approved ? '' : ' (für einen Änderungswunsch erforderlich, falls keine Anmerkung im Bild gesetzt ist)'}<textarea id="ptMsg" rows="3" placeholder="z. B. Bitte die Lounge zum Gang hin etwas abschirmen.">${esc(pr.msg || '')}</textarea></label>
    ${open ? `<p class="ptMute">${open} Anmerkung${open > 1 ? 'en' : ''} aus den Ansichten ${open > 1 ? 'werden' : 'wird'} mitgesendet${st.approved ? '' : ' (bei Freigabe als Auflage)'}.</p>` : ''}
    <div class="ptRow">${st.approved ? `<button class="ptBtn" data-act="portalChange">Doch noch eine Änderung wünschen</button>` : `<button class="ptBtn pri" data-act="portalApprove">Entwurf freigeben</button><button class="ptBtn" data-act="portalChange">Änderung wünschen</button>`}</div>
    ${pr.log.length ? `<ul class="ptLog">${pr.log.slice().reverse().map(l => `<li><small>${esc(l.d)}</small>${esc(l.t)}</li>`).join('')}</ul>` : ''}</div>`;
}
function markeHTML(p, b, c) {
  const logos = c && A.media ? A.media.ofOwner('cust:' + c.id).filter(f => f.kind === 'logo') : [];
  const guides = c && A.media ? A.media.ofOwner('cust:' + c.id).filter(f => f.kind === 'guide') : [];
  const sw = (n, v) => `<div class="ptSw"><i style="background:${esc(hex(v, '#888888'))}"></i><b>${n}</b><small>${esc(v || '–')}</small></div>`;
  return `<div class="ptBrand"><div class="ptBrandLogo">${A.logoSVG(b.logo, b)}</div>
    <div class="ptBrandInfo"><div class="ptSws">${sw('Primärfarbe', b.c1)}${sw('Akzentfarbe', b.c2)}<div class="ptSw"><i class="t">Aa</i><b>Hausschrift</b><small>${esc(b.font || 'nicht hinterlegt')}</small></div></div>
    <p class="ptMute">Wortmarke „${esc(b.name || '')}“${b.sub ? ' · ' + esc(b.sub) : ''}. ${logos.length ? logos.length + ' Logodatei(en)' : 'Noch keine Logodatei'}${guides.length ? ', ' + guides.length + ' Styleguide(s)' : ''} hinterlegt. Ihre Marke gilt für alle Projekte mit uns.</p>
    ${c ? `<label class="ptBtn pri ptUp"><input type="file" accept="image/svg+xml,image/png,image/jpeg,.svg,.png,.jpg,.jpeg" data-ptup="1" hidden>Neues Logo hochladen</label><small class="ptMute">SVG, PNG oder JPG · erscheint sofort am 3D-Stand</small>` : '<p class="ptMute">Für dieses Projekt ist noch keine Kundenakte angelegt.</p>'}</div></div>`;
}
const OFF_ST = { versendet: ['Liegt Ihnen vor', 'warn'], angenommen: ['Beauftragt', 'ok'], abgelehnt: ['Abgelehnt', ''], abgelaufen: ['Abgelaufen', ''] };
const INV_ST = { offen: ['Offen', 'warn'], teilbezahlt: ['Teilbezahlt', 'warn'], ueberfaellig: ['Überfällig', 'bad'], bezahlt: ['Bezahlt', 'ok'], storniert: ['Storniert', ''], gutschrift: ['Gutschrift', ''] };
const KIND = { rechnung: 'Rechnung', abschlag: 'Abschlagsrechnung', schluss: 'Schlussrechnung', storno: 'Stornorechnung' };
const money = v => typeof v === 'number' && isFinite(v) ? v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }) : '–';
function docsHTML(p) {
  const db = A.crm?.db, ER = window.ERechnung;
  const offers = db ? db.offers.filter(o => o.pid === p.id && o.status !== 'entwurf') : [];
  const invs = db ? db.invoices.filter(i => i.pid === p.id && i.no) : [];
  const files = A.media ? A.media.ofOwner('proj:' + p.id).filter(f => f.status === 'frei') : [];
  const chip = ([t, k]) => `<span class="ptChip ${k}">${esc(t)}</span>`;
  const net = o => { try { return ER.calc({ pos: o.pos }).net; } catch (e) { return null; } };
  const gross = i => { try { return ER.calc(A.crm.toDoc(i)).gross; } catch (e) { return null; } };
  const offSt = o => OFF_ST[o.status === 'versendet' && o.valid < D.TODAY ? 'abgelaufen' : o.status] || [o.status, ''];
  const invSt = i => { try { return INV_ST[A.crm.invState(i)] || [A.crm.invState(i), '']; } catch (e) { return ['–', '']; } };
  const size = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' kB';
  return `<div class="ptDocs">
    <div><h4>Angebote</h4>${offers.length ? `<ul>${offers.map(o => `<li><div><b>${esc(o.id)}</b> · ${esc(o.title || 'Angebot')}<small>vom ${esc(fdate(o.d))} · ${money(net(o))} netto</small></div>${chip(offSt(o))}<button class="ptBtn sm" data-act="crmOfferPrint" data-id="${esc(o.id)}">PDF</button></li>`).join('')}</ul>` : '<p class="ptMute">Keine Angebote vorhanden.</p>'}</div>
    <div><h4>Rechnungen</h4>${invs.length ? `<ul>${invs.map(i => `<li><div><b>${esc(i.no)}</b> · ${esc(KIND[i.kind] || i.kind)}<small>vom ${esc(fdate(i.d))}${i.due ? ' · fällig ' + esc(fdate(i.due)) : ''} · ${money(gross(i))}</small></div>${chip(invSt(i))}<button class="ptBtn sm" data-act="crmInvPrint" data-id="${esc(i.key)}">PDF</button><button class="ptBtn sm" data-act="crmInvXml" data-id="${esc(i.key)}" title="E-Rechnung im Format XRechnung">XRechnung</button></li>`).join('')}</ul>` : '<p class="ptMute">Noch keine Rechnungen.</p>'}</div>
    <div><h4>Freigegebene Dateien</h4>${files.length ? `<ul>${files.map(f => { const u = A.media.url(f.id); return `<li><div><b>${esc(f.name)}</b><small>${esc(f.surface || f.kind || '')}${f.ver ? ' · Version ' + esc(f.ver) : ''} · ${size(f.size)}</small></div><span class="ptChip ok">Freigegeben</span>${u ? `<a class="ptBtn sm" href="${esc(u)}" download="${esc(f.name)}">Download</a>` : ''}</li>`; }).join('')}</ul>` : '<p class="ptMute">Noch keine freigegebenen Druckdaten oder Dokumente.</p>'}</div></div>`;
}
function teamHTML(p, c) {
  const T = team(p);
  if (!T) return '<p class="ptMute">Ansprechpartner werden noch benannt.</p>';
  const card = (m, lead) => `<div class="ptPerson ${lead ? 'lead' : ''}"><span class="ptAv" aria-hidden="true">${esc((m.name || '?').split(' ').map(x => x[0]).join('').slice(0, 2))}</span><div><b>${esc(m.name)}</b><small>${esc(m.role)}</small>${m.mail ? `<a href="mailto:${esc(m.mail)}">${esc(m.mail)}</a>` : ''}${m.tel ? `<small>${esc(m.tel)}</small>` : ''}</div></div>`;
  return `<h4>Ihr Projektteam</h4><div class="ptTeam">${T.intern.map((m, i) => card(m, i === 0)).join('')}</div>
    ${T.kunde?.length ? `<h4>Bei ${esc(c?.name || p.customer)} eingebunden</h4><div class="ptTeam">${T.kunde.map(m => card(m)).join('')}</div>` : ''}`;
}

/* ---------- Zeichnen ---------- */
function build() {
  ov = document.createElement('div'); ov.id = 'ptOv'; ov.className = 'ptOv'; ov.hidden = true;
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Vorschau Kundenportal');
  document.body.append(ov);
}
function paint() {
  if (!ov) build();
  const p = P(), c = custOf(p), b = brandFor(p);
  const c1 = hex(b.c1, '#123c8c'), c2 = hex(b.c2, '#f2b705');
  const slug = String(c?.name || p.customer || 'kunde').toLowerCase().split(/[\s-]/)[0].normalize('NFD').replace(/[^a-z0-9]/g, '');
  const sy = ov.querySelector('.ptScroll')?.scrollTop || 0;
  ov.style.setProperty('--pc1', c1); ov.style.setProperty('--pc2', c2); ov.style.setProperty('--pf1', onCol(c1)); ov.style.setProperty('--pf2', onCol(c2));
  ov.innerHTML = `<div class="ptBanner"><span class="ptEye" aria-hidden="true">👁</span><b>Vorschau Kundenportal</b><span>· so sieht es Ihr Kunde</span><span class="ptUrl">portal.standpilot.example/${esc(slug)}</span><button class="ptX" data-act="portalClose" aria-label="Kundenportal schließen (Esc)">Schließen <kbd>Esc</kbd></button></div>
  <div class="ptScroll"><div class="ptPage">
    ${headHTML(p, b, c)}
    <nav class="ptNav" aria-label="Bereiche">${[['ptS1', 'Ihr Stand'], ['ptS2', 'Freigabe'], ['ptS3', 'Ihre Marke'], ['ptS4', 'Dokumente'], ['ptS5', 'Ansprechpartner']].map(([id, t]) => `<a href="#${id}" data-ptjump="${id}">${t}</a>`).join('')}</nav>
    <section id="ptS1" class="ptSec"><h2>Ihr Stand</h2><div id="ptStand" class="ptStandWrap">${standHTML()}</div></section>
    <section id="ptS2" class="ptSec"><h2>Freigabe</h2><div id="ptFrei">${freigabeHTML(p)}</div></section>
    <section id="ptS3" class="ptSec"><h2>Ihre Marke</h2><div id="ptMarke">${markeHTML(p, b, c)}</div></section>
    <section id="ptS4" class="ptSec"><h2>Dokumente</h2><div id="ptDocs">${docsHTML(p)}</div></section>
    <section id="ptS5" class="ptSec"><h2>Ansprechpartner</h2>${teamHTML(p, c)}</section>
    <footer class="ptFoot">Kundenportal von ${esc(c?.name || p.customer)} · bereitgestellt durch StandPilot · Demo mit Beispieldaten</footer>
  </div></div>
  <div class="ptLb" ${lb ? '' : 'hidden'}></div>`;
  ov.querySelector('.ptScroll').scrollTop = sy;
  if (lb) paintLb();
}
function paintStand() { const el = ov && $('#ptStand'); if (el) el.innerHTML = standHTML(); }
function paintFrei() { const el = ov && $('#ptFrei'); if (el) el.innerHTML = freigabeHTML(P()); }
function paintLb() {
  const el = ov && ov.querySelector('.ptLb'); if (!el) return;
  el.hidden = !lb; if (!lb) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="ptLbIn"><div class="ptLbBar"><b>${esc(camName(cam))}</b><span class="ptMute">Klicken Sie ins Bild, um eine Anmerkung zu setzen</span>${CAMS.map(([c, n]) => `<button class="ptBtn sm ${c === cam ? 'pri' : ''}" data-act="portalCam" data-cam="${c}">${n}</button>`).join('')}<button class="ptBtn sm" data-act="portalLbClose" aria-label="Vergrößerung schließen">✕</button></div>${pinLayer(cam, true)}</div>`;
}
function focusDraft() { setTimeout(() => { const t = $('#ptDraft'); t && t.focus(); }, 20); }

/* ---------- Öffnen / Schließen ---------- */
let lastFocus = null;
function open() {
  if (!ov) build();
  lastFocus = document.activeElement;
  draft = null; lb = false; cam = cam || 'iso';
  paint(); ov.hidden = false; document.body.classList.add('ptOpen');
  ov.querySelector('.ptX')?.focus();
  ensureRenders();
  A.media?.ready?.then?.(() => { if (ov && !ov.hidden) { const el = $('#ptDocs'); if (el) el.innerHTML = docsHTML(P()); } });
}
function close() {
  if (!ov || ov.hidden) return;
  ov.hidden = true; draft = null; lb = false; document.body.classList.remove('ptOpen');
  try { A.build3d(); } catch (e) {}
  lastFocus?.focus?.();
}
A.portal = { open, close, get isOpen() { return !!ov && !ov.hidden; } };

/* ---------- Kommentare, Freigabe ---------- */
function to3d(pn) {
  const st = S(), W = st.stand?.W || 6, Dd = st.stand?.D || 4, cl = v => Math.min(0.95, Math.max(0.05, v));
  return { x: +(cl(pn.fx) * W).toFixed(2), y: pn.cam === 'vogel' ? 1.2 : 1.8, z: +(cl(pn.fy) * Dd).toFixed(2) };
}
/* Übergibt alle noch nicht gesendeten Anmerkungen: S.pins (Freigabe/Feedback der App) + Kommunikationshistorie */
function flush(when) {
  const pr = ps(), st = S(), open = pr.pins.map((pn, i) => [pn, i]).filter(([pn]) => !pn.sent);
  open.forEach(([pn, i]) => { st.pins.push(Object.assign(to3d(pn), { t: `Kundenportal ${i + 1}: ${pn.t}`, done: false })); pn.sent = when; });
  return open;
}
function logEvent(title, sum, entries, extraPts = []) {
  const p = P(), { kd, pl } = people(p);
  const body = entries.map(([pn, i]) => `[${camName(pn.cam)}] Anmerkung ${i + 1}: ${pn.t}`);
  const pts = extraPts.concat(entries.map(([pn, i]) => ({ t: 'Offen', x: `Kundenanmerkung ${i + 1} (${camName(pn.cam)}): ${pn.t}`, who: pl })));
  try { A.comm?.addEvent(p.id, { type: 'E-Mail', title, who: [kd, pl], sum, body: body.join('\n') || sum, pts }); } catch (e) {}
}
const nowStr = () => A.fd ? A.fd(new Date()) : new Date().toLocaleDateString('de-DE');
function afterChange() { A.keep(); try { A.render(); } catch (e) {} paintStand(); paintFrei(); if (lb) paintLb(); }

const act = (n, f) => { HOOK.act[n] = f; };
act('portalOpen', () => open());
act('portalClose', () => close());
act('portalCam', b => { cam = b.dataset.cam; draft = null; paintStand(); if (lb) paintLb(); });
act('portalZoom', () => { lb = true; draft = null; paintStand(); paintLb(); ov.querySelector('.ptLb [data-act="portalLbClose"]')?.focus(); });
act('portalLbClose', () => { lb = false; draft = null; paintLb(); paintStand(); });
act('portalPinFocus', b => { const pn = ps().pins[+b.dataset.i]; if (pn) A.toast(`Anmerkung ${+b.dataset.i + 1}: ${esc(pn.t)}`); });
act('portalPinCancel', () => { draft = null; paintStand(); if (lb) paintLb(); });
act('portalPinSave', () => {
  if (!draft) return;
  const t = ($('#ptDraft')?.value || '').trim();
  if (!t) { A.toast('Bitte beschreiben Sie kurz, was geändert werden soll.'); focusDraft(); return; }
  ps().pins.push({ cam: draft.cam, fx: draft.fx, fy: draft.fy, t, at: nowStr(), sent: null });
  draft = null; A.keep(); paintStand(); paintFrei(); if (lb) paintLb();
});
act('portalPinDel', b => { const pr = ps(), i = +b.dataset.i; if (pr.pins[i] && !pr.pins[i].sent) { pr.pins.splice(i, 1); A.keep(); paintStand(); paintFrei(); if (lb) paintLb(); } });
act('portalSend', () => {
  const p = P(), { kd } = people(p), when = nowStr(), sent = flush(when);
  if (!sent.length) return;
  logEvent('Anmerkungen im Kundenportal', `${kd} hat ${sent.length} Anmerkung${sent.length > 1 ? 'en' : ''} zum Entwurf im Kundenportal hinterlassen.`, sent);
  ps().log.push({ d: when, t: `${sent.length} Anmerkung(en) übermittelt` });
  afterChange(); A.toast(`${sent.length} Anmerkung${sent.length > 1 ? 'en' : ''} übermittelt. Sie erscheinen im Schritt „Freigabe“ und in der Kommunikationshistorie.`);
});
act('portalApprove', () => {
  const st = S(), p = P(), { kd } = people(p), pr = ps(), when = nowStr(), msg = (pr.msg || '').trim(), sent = flush(when);
  st.approved = A.fd ? A.fd(new Date()) : when;
  st.done.freigabe = true; st.done.konzept = st.done.grob = st.done.foto = st.done.branding = true;
  logEvent('Freigabe im Kundenportal', `${kd} hat den Entwurf im Kundenportal freigegeben${sent.length ? `, ${sent.length} Anmerkung(en) als Auflage` : ''}.${msg ? ' Nachricht: ' + msg : ''}`, sent, [{ t: 'Entscheidung', x: 'Standentwurf im Kundenportal freigegeben' + (msg ? ': ' + msg : ''), who: kd }]);
  pr.log.push({ d: when, t: 'Entwurf freigegeben' + (sent.length ? ` mit ${sent.length} Auflage(n)` : '') }); pr.msg = '';
  afterChange(); A.toast('<b>Freigabe erteilt.</b> Der Schritt „Freigabe“ ist abgeschlossen, das Projektteam wurde informiert.');
});
act('portalChange', () => {
  const st = S(), p = P(), { kd, pl } = people(p), pr = ps(), msg = (($('#ptMsg')?.value) ?? pr.msg ?? '').trim();
  if (!msg && !pr.pins.some(x => !x.sent)) { A.toast('Bitte setzen Sie eine Anmerkung im Bild oder schreiben Sie eine Nachricht.'); const t = $('#ptMsg'); t && t.focus(); return; }
  const when = nowStr(), sent = flush(when);
  if (msg) st.pins.push(Object.assign(to3d({ fx: 0.5, fy: 0.5, cam: 'iso' }), { t: 'Kundenportal: ' + msg, done: false }));
  st.approved = null; st.done.freigabe = false;
  logEvent('Änderungswunsch im Kundenportal', `${kd} wünscht Änderungen am Entwurf${sent.length ? ` (${sent.length} Anmerkung(en) im Bild)` : ''}.${msg ? ' Nachricht: ' + msg : ''}`, sent, msg ? [{ t: 'Offen', x: 'Änderungswunsch: ' + msg, who: pl }] : []);
  pr.log.push({ d: when, t: 'Änderung gewünscht' + (msg ? ': ' + msg : '') }); pr.msg = '';
  afterChange(); A.toast('<b>Änderungswunsch übermittelt.</b> Die Punkte stehen im Schritt „Freigabe“ und beim Projektteam als offen.');
});

/* ---------- Ereignisse ---------- */
document.addEventListener('click', e => {
  if (!ov || ov.hidden) return;
  const j = e.target.closest('[data-ptjump]');
  if (j) { e.preventDefault(); ov.querySelector('#' + j.dataset.ptjump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (e.target === ov.querySelector('.ptLb')) { lb = false; draft = null; paintLb(); paintStand(); return; }
  const area = e.target.closest('.ptPinArea.ready');
  if (!area || e.target.closest('.ptPin,.ptPop,button,a,label')) return;
  const img = area.querySelector('img'); if (!img) return;
  const r = img.getBoundingClientRect(); if (!r.width) return;
  const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
  if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return;
  draft = { cam: area.dataset.ptcam, fx: +fx.toFixed(4), fy: +fy.toFixed(4), t: draft?.t || '', big: !!area.dataset.big };
  if (draft.big) paintLb(); else paintStand();
  focusDraft();
});
document.addEventListener('input', e => {
  if (!ov || ov.hidden) return;
  if (e.target.id === 'ptDraft' && draft) draft.t = e.target.value;
  if (e.target.id === 'ptMsg') ps().msg = e.target.value;
});
document.addEventListener('change', async e => {
  const t = e.target; if (!t.dataset?.ptup || !t.files?.length) return;
  const file = t.files[0], p = P(), c = custOf(p);
  if (!c || !A.media) { A.toast('Für dieses Projekt ist keine Kundenakte angelegt.'); return; }
  if (!/^image\/(svg\+xml|png|jpe?g)$/.test(file.type) && !/\.(svg|png|jpe?g)$/i.test(file.name)) { A.toast('Bitte eine SVG-, PNG- oder JPG-Datei wählen.'); return; }
  const f = await A.media.add(file, { owner: 'cust:' + c.id, kind: 'logo' }); if (!f) return;
  const cb = A.media.brandOf(c); cb.img = f.id; cb.logo = 'img'; A.crm?.save();
  const st = S();
  if (st.brandOwn) { st.brand.img = f.id; st.brand.logo = 'img'; st.brand.v = (st.brand.v || 0) + 1; A.V?.resetBrand(); A.build3d(); A.keep(); }
  else A.media.sync();
  A.media.refresh?.();
  /* Bild laden, damit Stand und Renderings das neue Logo zeigen */
  const u = A.media.url(f.id);
  await new Promise(res => { const im = new Image(); im.onload = im.onerror = res; im.src = u; });
  for (let i = 0; i < 25 && !A.media.img(f.id); i++) await new Promise(r => setTimeout(r, 80));
  st.brand.v = (st.brand.v || 0) + 1; A.V?.resetBrand(); A.build3d(); A.keep();
  if (ov && !ov.hidden) { paint(); ensureRenders(); }
  A.toast(`<b>Neues Logo gespeichert</b> in der Kundenakte von ${esc(c.name)}. Der 3D-Stand zeigt es sofort${st.brandOwn ? '' : ', auch alle weiteren Projekte erben es'}.`);
});
document.addEventListener('keydown', e => {
  if (!ov || ov.hidden || e.key !== 'Escape' || document.querySelector('#cmdk:not([hidden])')) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (draft) { draft = null; paintStand(); if (lb) paintLb(); return; }
  if (lb) { lb = false; paintLb(); paintStand(); return; }
  close();
}, true);

/* ---------- Befehlspalette und Knopf im Schritt „Freigabe“ ---------- */
(A.paletteExtra = A.paletteExtra || []).push(add => add('Aktionen', 'Kundenportal-Vorschau öffnen', 'So sieht es Ihr Kunde', ICON, () => open()));
function inject() {
  const panel = $('#panel'); if (!panel || A.S.step !== 'freigabe' || panel.querySelector('#ptPanelBtn')) return;
  const ap = panel.querySelector('[data-act="approve"]'); if (!ap) return;
  ap.insertAdjacentHTML('afterend', `<button class="btn" id="ptPanelBtn" data-act="portalOpen" title="Vorschau, wie der Kunde Entwurf, Freigabe und Dokumente im Portal sieht">${ICON} Kundenportal-Vorschau</button>`);
}
HOOK.render.push(inject);
const panel = $('#panel');
if (panel && window.MutationObserver) new MutationObserver(inject).observe(panel, { childList: true });
});
