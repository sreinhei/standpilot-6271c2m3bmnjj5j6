/* Navigation: Bereiche im Kopf, Phasen-Stepper nur im Projekt, Befehlspalette (Strg+K). */
(window.EXT = window.EXT || []).push(A => {
const { $, esc, HOOK, FULL } = A, D = window.D, { PHASES, STEPS } = D;

const ico = p => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  start: ico('<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'),
  cockpit: ico('<path d="M3.5 20.5h17"/><path d="M6 16.5l4.2-4.7 3.3 3 5.5-6.8"/>'),
  prozess: ico('<circle cx="5.5" cy="6" r="2"/><circle cx="18.5" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="M7.5 6h9M6.6 7.9l4.3 8.2M17.4 7.9l-4.3 8.2"/>'),
  kunden: ico('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.2 14.8c1.8.8 2.9 2.6 3.3 5.2"/>'),
  angebote: ico('<path d="M14 3.5H6.5a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V8z"/><path d="M14 3.5V8h4.5M8.5 13h7M8.5 16.5h5"/>'),
  rechnungen: ico('<path d="M5.5 3.5h13v17l-2.6-1.6-2.2 1.6-2.2-1.6-2.2 1.6-2.2-1.6-1.6 1.6z"/><path d="M14.8 9.3a3 3 0 1 0 0 4.4M8.8 10.6h4.6M8.8 12.4h4.6"/>'),
  search: ico('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
  step: ico('<path d="M9 6l6 6-6 6"/>'),
  act: ico('<path d="M12 5v14M5 12h14"/>'),
  proj: ico('<path d="M3.5 8.5l8.5-5 8.5 5v7l-8.5 5-8.5-5z"/><path d="M3.5 8.5 12 13.5l8.5-5M12 13.5v7"/>')
};
const AREAS = [['start', 'Projekte'], ['cockpit', 'Cockpit'], ['prozess', 'Prozess'], null, ['kunden', 'Kunden'], ['angebote', 'Angebote'], ['rechnungen', 'Rechnungen']];
const SHORT = { anfrage: 'Anfrage', briefing: 'Briefing', anmeldung: 'Anmeldung', konzept: 'Konzept', grob: '3D-Grobplan', foto: 'Fotorealistisch', branding: 'Grafik', szenarien: 'Szenarien', varianten: 'Varianten', praesentation: 'Präsentation', feedback: 'Feedback', freigabe: 'Freigabe', zuteilung: 'Platzzuteilung', ifc: 'IFC-Import', anpassung: 'Anpassung', technik: 'Technik', bestellung: 'Bestellungen', stueckliste: 'Stückliste', komponenten: 'Komponenten', logistik: 'Ladeplanung', tour: 'Fahrer & Route', montage: 'Montage', ablauf: 'Ablaufplan', aufbau: 'Aufbau & Messe', vorort: 'Vor Ort', abrechnung: 'Abrechnung' };
const short = s => SHORT[s.id] || s.title.split(' & ')[0];
const isStep = id => STEPS.some(s => s.id === id);
const nextOpen = (list = STEPS) => list.find(s => !A.S.done[s.id]) || list[0];
let lastStep = null;

/* ---------- Kopf: Bereiche, Projekt, Suche ---------- */
const top = $('.top'), pl = $('.projectLabel');
pl.insertAdjacentHTML('beforebegin', `<nav class="gnav" id="gnav" aria-label="Bereiche"></nav>`);
pl.insertAdjacentHTML('afterend', `<button class="cmdkBtn" id="cmdkBtn" title="Suchen und springen (Strg+K)">${I.search}<span>Suchen …</span><kbd>Strg K</kbd></button>`);
pl.setAttribute('role', 'link'); pl.tabIndex = 0; pl.title = 'Zum aktuellen Projektschritt';
const toProject = () => { location.hash = lastStep && isStep(lastStep) ? lastStep : nextOpen().id; };
pl.addEventListener('click', toProject);
pl.addEventListener('keydown', e => { if (e.key === 'Enter') toProject(); });
$('#cmdkBtn').addEventListener('click', () => openPal());

function badges() {
  const c = A.crm; if (!c) return {};
  const db = c.db, inv = db.invoices.filter(i => i.no && i.kind !== 'storno' && c.invState(i) === 'ueberfaellig').length;
  const off = db.offers.filter(o => o.status === 'versendet' && o.valid >= D.TODAY).length;
  return { angebote: off ? [off, '', off + ' Angebot(e) warten auf Antwort'] : null, rechnungen: inv ? [inv, 'bad', inv + ' Rechnung(en) überfällig'] : null };
}
function gnav() {
  const b = badges(), on = A.S.step === 'neu' ? 'start' : A.S.step;
  $('#gnav').innerHTML = AREAS.map(a => a ? `<a href="#${a[0]}" class="${on === a[0] ? 'on' : ''}" ${on === a[0] ? 'aria-current="page"' : ''}>${I[a[0]]}<span>${a[1]}</span>${b[a[0]] ? `<em class="${b[a[0]][1]}" title="${esc(b[a[0]][2])}">${b[a[0]][0]}</em>` : ''}</a>` : '<i class="gsep"></i>').join('');
}

/* ---------- Projektleiste: Phasen oben, Schritte der aktiven Phase darunter ---------- */
function stepper() {
  const id = A.S.step, s = STEPS.find(x => x.id === id);
  document.body.classList.toggle('inProject', !!s);
  if (!s) { $('#rail').innerHTML = ''; return; }
  lastStep = id;
  const i = STEPS.indexOf(s), prev = STEPS[i - 1], next = STEPS[i + 1];
  const phases = PHASES.map(p => {
    const st = STEPS.filter(x => x.ph === p.id), n = st.filter(x => A.S.done[x.id]).length, on = p.id === s.ph;
    return `<a href="#${(on ? s : nextOpen(st)).id}" class="nph ${on ? 'on' : ''} ${n === st.length ? 'done' : ''}" style="--c:${p.color};--p:${Math.round(n / st.length * 100)}%" title="${esc(p.name)}: ${n} von ${st.length} erledigt"><b>${esc(p.name)}</b><small>${n}/${st.length}</small><i></i></a>`;
  }).join('');
  const steps = STEPS.filter(x => x.ph === s.ph).map(x => { const k = STEPS.indexOf(x) + 1, dn = A.S.done[x.id]; return `<a href="#${x.id}" class="nst ${x.id === id ? 'on' : ''} ${dn ? 'done' : ''}" title="${esc(x.title)}"><i>${dn && x.id !== id ? '✓' : k}</i>${esc(short(x))}</a>`; }).join('');
  $('#rail').style.setProperty('--c', PHASES.find(p => p.id === s.ph).color);
  $('#rail').innerHTML = `<div class="nphases">${phases}</div>
  <div class="nsteps"><div class="nlist">${steps}</div>
  <div class="npn">${prev ? `<a href="#${prev.id}" class="npv" title="Zurück: ${esc(prev.title)} (Alt+←)">‹</a>` : ''}${next ? `<a href="#${next.id}" class="nnx" title="Weiter: ${esc(next.title)} (Alt+→)">Weiter: ${esc(short(next))} ›</a>` : ''}</div></div>`;
  $('#rail .nst.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
/* Kopf passt sich an: stufenweise kompakter, nur wenn der Platz nicht reicht */
function fit() {
  top.classList.remove('c1', 'c2', 'c3');
  for (const c of ['c1', 'c2', 'c3']) { const g = $('#gnav'); if (top.scrollWidth <= top.clientWidth + 1 && g.scrollWidth <= g.clientWidth + 1) break; top.classList.add(c); }
}
addEventListener('resize', () => requestAnimationFrame(fit));
HOOK.rail = () => { gnav(); stepper(); fit(); };
HOOK.render.push(() => { gnav(); fit(); });

/* ---------- Befehlspalette ---------- */
document.body.insertAdjacentHTML('beforeend', `<div class="cmdk" id="cmdk" hidden><div class="cmdkBox" role="dialog" aria-modal="true" aria-label="Suchen und springen">
  <label class="cmdkIn">${I.search}<input id="cmdkQ" placeholder="Bereich, Schritt, Projekt, Kunde, Angebot oder Rechnung …" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></label>
  <div class="cmdkList" id="cmdkList" role="listbox"></div>
  <div class="cmdkFoot"><span><kbd>↑</kbd><kbd>↓</kbd> wählen</span><span><kbd>Enter</kbd> öffnen</span><span><kbd>Alt</kbd>+<kbd>←</kbd><kbd>→</kbd> Schritt zurück/weiter</span></div></div></div>`);
const pal = $('#cmdk'), q = $('#cmdkQ'), list = $('#cmdkList');
let items = [], sel = 0, prevFocus = null;
const crmGo = (k, id) => HOOK.act[k]?.({ dataset: { id } });
function sources() {
  const out = [], add = (g, l, sub, icon, run) => out.push({ g, l, sub: sub || '', icon, run });
  AREAS.filter(Boolean).forEach(([id, t]) => add('Bereiche', t, '', I[id], () => { location.hash = id; }));
  const cur = A.cur(), nx = nextOpen();
  if (cur) add('Aktuelles Projekt', 'Weiter mit: ' + nx.title, cur.customer, I.step, () => { location.hash = nx.id; });
  STEPS.forEach((s, k) => add('Schritte · ' + (cur ? cur.customer.replace(/ (GmbH|AG|SE)$/, '') : 'Projekt'), s.title, `${k + 1}. ${PHASES.find(p => p.id === s.ph).name}${A.S.done[s.id] ? ' · erledigt' : ''}`, I.step, () => { location.hash = s.id; }));
  A.projects().forEach(p => add('Projekte', p.customer, `${p.id} · ${(D.FAIRS[p.fair] || {}).name || ''} · ${((D.STATUS || []).find(x => x[0] === p.status) || [, p.status])[1]}`, I.proj, () => A.openProject(p.id)));
  const c = A.crm;
  if (c) {
    const db = c.db, cn = id => db.customers.find(x => x.id === id)?.name || '';
    db.customers.forEach(x => add('Kunden', x.name, `${x.id} · ${x.city || ''} · ${x.stage || ''}`, I.kunden, () => crmGo('crmCust', x.id)));
    db.offers.forEach(o => add('Angebote', `${o.id} · ${o.title || 'Angebot'}`, `${cn(o.cust)} · ${nice(o.status)}`, I.angebote, () => crmGo('crmOffer', o.id)));
    db.invoices.forEach(i => add('Rechnungen', `${i.no || 'Entwurf'} · ${{ rechnung: 'Rechnung', abschlag: 'Abschlagsrechnung', schluss: 'Schlussrechnung', storno: 'Storno' }[i.kind] || i.kind}`, `${cn(i.cust)} · ${nice(c.invState(i))}`, I.rechnungen, () => crmGo('crmInv', i.key)));
  }
  add('Aktionen', 'Neue Anfrage einlesen', 'E-Mail oder PDF auswerten', I.act, () => { location.hash = 'start'; setTimeout(() => HOOK.act.intake?.(document.body), 50); });
  add('Aktionen', 'Neues Projekt aus Vorlage', '', I.act, () => { location.hash = 'neu'; });
  if (HOOK.act.crmNewCust) add('Aktionen', 'Neuen Kunden anlegen', 'CRM', I.act, () => HOOK.act.crmNewCust());
  if (HOOK.act.showcase) add('Aktionen', 'Kundenpräsentation starten', 'Vollbild', I.act, () => HOOK.act.showcase());
  add('Aktionen', 'Assistent öffnen', 'Sprache und Text', I.act, () => $('#botbtn')?.click());
  (A.paletteExtra || []).forEach(f => f(add));
  return out;
}
const nice = t => String(t || '').replace('ueber', 'über').replace(/^./, c => c.toUpperCase());
const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function filter() {
  const w = norm(q.value.trim()).split(/\s+/).filter(Boolean), all = sources();
  if (!w.length) items = all.filter(x => x.g === 'Bereiche' || x.g === 'Aktuelles Projekt' || x.g === 'Aktionen');
  else {
    const per = {};
    items = all.map(x => { const h = norm(x.l + ' ' + x.sub + ' ' + x.g); if (!w.every(t => h.includes(t))) return null; return { ...x, sc: (norm(x.l).startsWith(w[0]) ? 0 : 1) + (norm(x.l).includes(w[0]) ? 0 : 1) }; })
      .filter(Boolean).sort((a, b) => a.sc - b.sc).filter(x => (per[x.g] = (per[x.g] || 0) + 1) <= 6);
    const order = [...new Set(items.map(x => x.g))]; items.sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g));
  }
  sel = 0; paint();
}
function paint() {
  let g = '';
  list.innerHTML = items.length ? items.map((x, k) => (x.g !== g ? `<div class="cmdkG">${esc(g = x.g)}</div>` : '') + `<button class="cmdkI ${k === sel ? 'on' : ''}" data-k="${k}" role="option" aria-selected="${k === sel}">${x.icon}<span>${esc(x.l)}</span><small>${esc(x.sub)}</small></button>`).join('') : `<p class="cmdkNone">Nichts gefunden für „${esc(q.value)}“.</p>`;
  list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
}
function openPal() { prevFocus = document.activeElement; pal.hidden = false; q.value = ''; filter(); setTimeout(() => q.focus(), 10); }
function closePal() { pal.hidden = true; prevFocus?.focus?.(); }
function run(k) { const x = items[k]; if (!x) return; closePal(); x.run(); }
q.addEventListener('input', filter);
pal.addEventListener('keydown', e => {
  if (e.key === 'Tab') { e.preventDefault(); q.focus(); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); paint(); }
  else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePal(); }
});
list.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) run(+b.dataset.k); });
list.addEventListener('mousemove', e => { const b = e.target.closest('[data-k]'); if (b && +b.dataset.k !== sel) { sel = +b.dataset.k; list.querySelectorAll('.cmdkI').forEach(x => x.classList.toggle('on', +x.dataset.k === sel)); } });
pal.addEventListener('mousedown', e => { if (e.target === pal) closePal(); });
HOOK.palette = () => pal.hidden ? openPal() : closePal();
A.openPalette = openPal;
});
