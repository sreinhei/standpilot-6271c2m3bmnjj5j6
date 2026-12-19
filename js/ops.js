/* Betrieb: Komponenten & Inventar, Fahrer & Route, Montageplanung mit Aufbauzeiten, Fotos & Feedback vor Ort. */
(window.EXT = window.EXT || []).push(A => {
const { P, V3, HOOK, $, esc, nf, eur, d0, addD } = A;
const D = window.D, CAT = D.CAT, COMP = D.COMP, SYS = D.SYS;
const S = () => A.S;
const fdate = d => String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.';
const hm = min => Math.floor(min / 60) + ':' + String(Math.round(min % 60)).padStart(2, '0') + ' h';
const fragBar = f => `<span class="frag" role="img" aria-label="Zerbrechlichkeit ${f} von 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= f ? 'on' : ''}"></i>`).join('')}</span>`;

/* ================= Komponentenliste ================= */
function components() {
  const s = S(), st = A.structure(), out = [];
  const sys = (k, q) => q && out.push({ key: 'sys:' + k, name: SYS[k].name, q, unit: SYS[k].unit, d: SYS[k], cat: null, kg: { podest: 15, wand: 19, grafik: 0.35, spot: 1.2, elektro: 110, kabine: 60, stuetze: 140, reinigung: 0 }[k] * q, value: SYS[k].value * q, aufMin: SYS[k].aufMin * q, abbMin: SYS[k].abbMin * q, src: 'Lager', ph: { podest: 1, wand: 2, kabine: 2, elektro: 2, stuetze: 2, grafik: 4, spot: 6, reinigung: 9 }[k] });
  if (s.podest) sys('podest', Math.ceil(st.area));
  sys('wand', st.walls); if (s.cabin) sys('kabine', 1); sys('elektro', 1); sys('grafik', Math.round(st.graphics)); sys('spot', st.spots);
  if (s.adapted && A.colsIn().length) sys('stuetze', 1);
  const cnt = {}; s.items.forEach(i => { cnt[i.cat] = (cnt[i.cat] || 0) + 1; });
  Object.entries(cnt).forEach(([k, q]) => { const c = CAT[k], d = COMP[k]; out.push({ key: k, name: c.name, q, unit: 'Stk', d, cat: k, kg: c.pk.reduce((a, p) => a + p[4], 0) * q, value: d.value * q, aufMin: d.aufMin * q, abbMin: d.abbMin * q, src: c.src, ph: c.ph }); });
  sys('reinigung', 1);
  return out;
}
A.components = components;
function buildTime(n) {
  const comps = components(), N = n || S().crewN || A.metrics(A.cur()).crew;
  const ph = {}; comps.forEach(c => { (ph[c.ph] = ph[c.ph] || []).push(c); });
  let t = 0; const phases = [];
  D.AUF.forEach(([k, name]) => {
    const l = ph[k]; if (!l) return;
    const sum = l.reduce((a, c) => a + c.aufMin, 0), crit = Math.max(...l.map(c => c.aufMin / Math.max(1, Math.min(N, (c.d.crew || 1) * c.q))));
    const dur = Math.max(sum / N, crit);
    phases.push({ k, name, l, sum, dur, t0: t }); t += dur;
  });
  const abb = comps.reduce((a, c) => a + c.abbMin, 0) / N;
  const OV = 1.25; // Rüst-, Wege- und Abstimmungszeiten
  phases.forEach(p => { p.dur *= OV; p.t0 *= OV; p.sum *= OV; });
  return { phases, total: comps.reduce((a, c) => a + c.aufMin, 0) * OV, dur: t * OV, days: t * OV / 600, abb: abb * OV, abbDays: abb * OV / 600, N };
}
A.buildTime = () => buildTime();

/* ================= Komponenten & Inventar ================= */
function avail(c) {
  if (!c.cat) return ['ok', 'Lagerbestand ausreichend'];
  if (c.src === 'Miete') return ['ok', 'Mietpartner, Reservierung ' + (S().done.bestellung ? 'bestätigt' : 'angefragt')];
  if (c.src === 'Kunde') return ['warn', 'Anlieferung durch Kunden klären'];
  if (c.src === 'Neu') return ['warn', 'Neuanfertigung, Liefertermin ' + A.fdw(-6)];
  const cf = A.invConflicts().filter(x => x.cat === c.cat && (x.a.id === S().pid || x.b.id === S().pid));
  return cf.length ? ['bad', `Konflikt mit ${cf.map(x => (x.a.id === S().pid ? x.b : x.a).customer.split(' ')[0]).join(', ')}`] : ['ok', 'Im Lager reserviert'];
}
function code(s) { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; let o = ''; for (let i = 0; i < 46; i++) { const w = ((h >> (i % 24)) & 3) + 1; o += `<rect x="${i * 3.3}" y="0" width="${w * 0.7}" height="28" fill="#111"/>`; h = (h * 1103515245 + 12345) >>> 0; } return `<svg viewBox="0 0 154 28" width="154" height="28" aria-hidden="true">${o}</svg>`; }
function label(b, i) {
  const p = A.cur(), id = p.id + '-' + String(i + 1).padStart(2, '0');
  return `<div class="lbl"><div class="row" style="justify-content:space-between"><b>${esc(b.label)}${b.n > 1 ? ' #' + b.n : ''}</b><span>${esc(id)}</span></div>
    <div>${esc(p.customer)} · ${esc(A.fairOf(p).name)} · Halle ${esc(A.fairOf(p).hall)}</div>
    <div class="row" style="justify-content:space-between;align-items:end">${code(id)}<span class="hicons">${b.fl.includes('f') ? '<span title="zerbrechlich">🍷</span>' : ''}${b.fl.includes('h') ? '<span title="oben">⬆⬆</span>' : ''}${b.fl.includes('n') ? '<span title="nicht stapeln">⊘</span>' : ''}</span></div>
    <small>${nf(b.l, 2)} × ${nf(b.w, 2)} × ${nf(b.h, 2)} m · ${nf(b.kg)} kg · Aufbauphase ${b.ph}</small></div>`;
}
P.komponenten = s => {
  const cs = components(), sel = S().compSel || (cs.find(c => c.cat) || cs[0]).key, c = cs.find(x => x.key === sel) || cs[0];
  const tv = cs.reduce((a, x) => a + x.value, 0), tkg = cs.reduce((a, x) => a + x.kg, 0), co2 = cs.reduce((a, x) => a + (x.cat ? COMP[x.cat].co2 * x.q : 0), 0);
  const reuse = cs.filter(x => x.src !== 'Neu').reduce((a, x) => a + x.value, 0) / tv;
  const d = c.d, bx = (A.LP ? A.LP.boxes : []).filter(b => c.cat ? b.cat === c.cat : false);
  const av = avail(c);
  return A.head(s) + `<div class="big"><div><b>${cs.length}</b><small>Komponenten</small></div><div class="acc"><b>${nf(tv / 1000, 1)} T€</b><small>Versicherungswert</small></div><div><b>${nf(tkg)} kg</b><small>Gewicht</small></div><div><b>${nf(reuse * 100)} %</b><small>Wiederverwendung (Wert)</small></div><div><b>${nf(co2)} kg</b><small>CO₂ Herstellung anteilig</small></div></div>
  <div class="comp2"><div class="scroll"><table class="clist"><thead><tr><th>Komponente</th><th class="n">Menge</th><th>Empfindlich</th><th class="n">Aufbau</th><th>Status</th></tr></thead><tbody>
  ${cs.map(x => { const a = avail(x); return `<tr class="${x.key === sel ? 'hi' : ''}" data-act="csel" data-k="${x.key}" tabindex="0"><td><b>${esc(x.name)}</b><br><small>${esc(x.src)} · ${nf(x.value)} €</small></td><td class="n">${nf(x.q)} ${esc(x.unit)}</td><td>${fragBar(x.d.frag || 0)}</td><td class="n">${hm(x.aufMin)}</td><td><span class="tag ${a[0]}">${a[0] === 'ok' ? '✓' : '!'} ${esc(a[1].split(',')[0])}</span></td></tr>`; }).join('')}
  </tbody></table></div>
  <div class="card cdet"><h2 style="margin-top:0">${esc(c.name)}</h2><p class="note">${c.cat ? 'Im 3D-Viewer rechts auf dem Drehteller.' : 'Systembauteil, Menge aus der Standgeometrie berechnet.'}</p>
   <dl class="kv">${c.cat ? `<dt>Maße</dt><dd>${nf(CAT[c.cat].w, 2)} × ${nf(CAT[c.cat].d, 2)} × ${nf(CAT[c.cat].h, 2)} m</dd>` : ''}
   <dt>Menge</dt><dd>${nf(c.q)} ${esc(c.unit)}</dd><dt>Gewicht</dt><dd>${nf(c.kg)} kg</dd><dt>Wert</dt><dd>${eur(c.value)} ${c.cat ? `(${eur(d.value)} je Stück)` : ''}</dd>
   <dt>Zerbrechlichkeit</dt><dd>${fragBar(d.frag || 0)} ${['–', 'robust', 'normal', 'vorsichtig', 'empfindlich', 'sehr empfindlich'][d.frag || 0]}</dd>
   <dt>Lagerung</dt><dd>${esc(d.store || '–')}</dd><dt>Lagerplatz</dt><dd>${esc(d.loc || '–')}</dd><dt>Transport</dt><dd>${esc(d.trans || '–')}</dd>
   <dt>Brandschutz</dt><dd>${esc(d.fire || '–')}</dd><dt>Aufbau</dt><dd>${hm(c.aufMin)} gesamt, ${d.crew || 1} Person(en)${d.tools ? ' · ' + esc(d.tools) : ''}</dd><dt>Abbau</dt><dd>${hm(c.abbMin)}</dd>
   ${c.cat ? `<dt>Versicherung</dt><dd>${esc(d.ins)}</dd><dt>Zustand</dt><dd>${esc(d.cond)} · ${d.uses} Einsätze</dd><dt>CO₂ anteilig</dt><dd>${nf(d.co2 * c.q)} kg</dd>` : ''}
   <dt>Verfügbarkeit</dt><dd><span class="tag ${av[0]}">${esc(av[1])}</span></dd></dl>
   ${bx.length ? `<h3>Packstücke & Etiketten</h3><div class="lbls">${bx.map((b, i) => label(b, (A.LP.boxes.indexOf(b)))).join('')}</div><div class="row"><button class="btn sm" data-act="lblprint">Alle ${A.LP.boxes.length} Etiketten drucken</button></div>` : ''}
  </div></div>` + A.foot(s);
};
V3.komponenten = () => {
  const cs = components(), sel = S().compSel || (cs.find(c => c.cat) || cs[0]).key, c = cs.find(x => x.key === sel);
  if (c && c.cat) return { custom: V => V.build({ view: 'single', cat: c.cat, c1: S().brand.c1, c2: S().brand.c2, mode: A.curMode(), dark: A.dark(), brand:S().brand,brandVer:JSON.stringify([S().pid,S().brand]), brandFn: A.brandDraw }) };
  return { cam: 'iso' };
};
HOOK.act.csel = b => { S().compSel = b.dataset.k; A.render(); };
HOOK.act.lblprint = () => { let el = $('#deckprint'); if (!el) { el = document.createElement('div'); el.id = 'deckprint'; document.body.appendChild(el); } el.innerHTML = `<div class="lblsheet">${A.LP.boxes.map((b, i) => label(b, i)).join('')}</div>`; document.body.classList.add('printing'); setTimeout(() => { print(); document.body.classList.remove('printing'); }, 100); };
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.act === 'csel') e.target.click(); });

/* ================= Fahrer, Route & Zeitfenster ================= */
const DE = [[54.9, 8.6], [54.8, 9.9], [54.4, 11.0], [54.1, 11.6], [54.6, 13.4], [54.1, 14.2], [53.4, 14.4], [52.6, 14.6], [51.9, 14.7], [51.0, 15.0], [50.8, 14.3], [50.3, 12.2], [49.9, 12.5], [49.3, 12.9], [48.8, 13.8], [48.5, 13.4], [47.6, 13.0], [47.7, 12.2], [47.5, 10.5], [47.6, 9.6], [47.7, 8.6], [47.6, 7.6], [48.1, 7.6], [49.0, 8.2], [49.2, 6.4], [49.8, 6.4], [50.3, 6.1], [50.8, 6.0], [51.8, 5.9], [52.2, 7.0], [53.3, 7.2], [53.6, 7.1], [53.9, 8.6]];
function map(r, w = 420) {
  const k = w / 10.2, h = Math.round(k * 7.9 / 1), Xx = lo => (lo - 5.6) * k, Yy = la => (55.2 - la) * k * 1.55;
  const H = Yy(47.2);
  let o = `<svg viewBox="0 0 ${w} ${H}" width="100%" class="map" role="img" aria-label="Route ${r.via.map(v => D.CITIES[v][0]).join(' → ')}" font-family="Geist, Arial, sans-serif">`;
  o += `<polygon points="${DE.map(([la, lo]) => Xx(lo).toFixed(1) + ',' + Yy(la).toFixed(1)).join(' ')}" fill="var(--sunk)" stroke="var(--line)" stroke-width="1.5"/>`;
  A.projects().forEach(p => { const c = D.CITIES[A.fairOf(p).city]; o += `<circle cx="${Xx(c[2])}" cy="${Yy(c[1])}" r="4" fill="${D.STATUS.find(s => s[0] === p.status)[2]}" opacity=".5"/>`; });
  o += `<polyline points="${(r.line||r.paths.flatMap(p=>p[1])).map(([lo,la])=>Xx(lo).toFixed(1)+','+Yy(la).toFixed(1)).join(' ')}" fill="none" stroke="var(--acc)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`;
  r.via.forEach((v, i) => { const c = D.CITIES[v], end = i === 0 || i === r.via.length - 1; o += `<circle cx="${Xx(c[2])}" cy="${Yy(c[1])}" r="${end ? 7 : 4}" fill="${end ? 'var(--ink)' : 'var(--card)'}" stroke="var(--ink)" stroke-width="2"/><text x="${Xx(c[2]) + 10}" y="${Yy(c[1]) + 4}" font-size="${end ? 13 : 11}" font-weight="${end ? 600 : 400}" fill="var(--ink)">${esc(c[0])}</text>`; });
  return o + '</svg>';
}
function trip(L, i, variant) {
  const p = A.cur(), f = A.fairOf(p), r = A.travelRoute(f.city,variant,i), vid = L.V.id;
  const km = r.km, sp = D.SPEED[vid], drive = Math.max(km / sp * 60,r.minutes||0);
  const breaks = Math.floor(drive / 270) * 45;
  const n = L.placed.length, load = n * 3.5 + 30, unload = n * 2.5 + 20;
  const slot = new Date(d0(f.aufbau)); slot.setHours(7 + i * 2, 0, 0, 0);
  const buffer = 60 + (r.road.includes('A5') ? 30 : 0);
  const extra=variant==null?A.reserve(i):0;
  const dep = new Date(slot - (drive + breaks + buffer + extra) * 60000);
  const loadStart = new Date(dep - load * 60000);
  const double = drive + breaks > 540;
  const l = km * 2 * D.FUEL[vid] / 100;
  return { r, km, drive, extra, breaks, load, unload, slot, dep, loadStart, buffer, double, fuel: l, co2: l * 2.65, maut: km * 2 * D.MAUT[vid], vcost: km * 2 * L.V.eur, hrs: (drive * 2 + breaks * 2 + extra + unload + load) / 60, vid };
}
A.trip=trip;
function driversFor(t) {
  return D.DRIVERS.map(d => { const lic = D.LIC_OK[t.vid].includes(d.lic), left = 56 - d.hrsWeek, ok = lic && left >= t.hrs / 2;
    const sc = (lic ? 0 : 100) + (left >= t.hrs / 2 ? 0 : 50) - (d.fork ? 3 : 0) - left / 10 + (d.home === 'darmstadt' ? 0 : 2);
    return { d, lic, left, ok, sc }; }).sort((a, b) => a.sc - b.sc);
}
const tm = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
P.tour = s => {
  const LP = A.LP; if (!LP) return A.head(s) + '<p>Logistik wird berechnet …</p>' + A.foot(s);
  const st = S(); st.drv = st.drv || {};
  const ts = LP.loads.map((L, i) => trip(L, i));
  const t0 = ts[0], p = A.cur(), f = A.fairOf(p);
  const tot = ts.reduce((a, t) => ({ km: a.km + t.km * 2, co2: a.co2 + t.co2, maut: a.maut + t.maut, cost: a.cost + t.vcost + t.maut }), { km: 0, co2: 0, maut: 0, cost: 0 });
  return A.head(s) + `<div class="big"><div><b>${nf(t0.km)} km</b><small>${esc(t0.r.road)} je Richtung</small></div><div><b>${hm(t0.drive + t0.breaks)}</b><small>Fahrzeit inkl. ${t0.breaks} min Pause</small></div><div class="acc"><b>${eur(tot.cost)}</b><small>Fahrzeug + Maut (hin & zurück)</small></div><div><b>${nf(tot.co2)} kg</b><small>CO₂ (${nf(ts.reduce((a, t) => a + t.fuel, 0))} l Diesel)</small></div></div>
  <div class="tour2"><div>${map(t0.r)}<p class="note">Route über ${t0.r.via.slice(1, -1).map(v => D.CITIES[v][0]).join(', ') || 'direkt'} · ${t0.r.truck?'Lkw-Modell · Rückfahrt separat prüfen':'Vorläufige Distanz · keine Lkw-Prüfung'} · Punkte = Messeorte aller Projekte</p></div>
  <div>${ts.map((t, i) => { const L = LP.loads[i], dl = driversFor(t), sel = st.drv[i] || dl[0].d.id, sel2 = st.drv[i + 'b'];
    const fl = D.FLEET.find(x => x.veh === t.vid);
    return `<div class="card" style="margin-bottom:10px"><h3 style="margin-top:0">Ladung ${i + 1}: ${esc(L.V.name)} <small>${esc(fl ? fl.plate : '')}</small></h3>
    <div class="tl">${[['Laden Werkstatt', t.loadStart, t.load], ['Abfahrt Darmstadt', t.dep, 0], ['Fahrt + ' + t.breaks + ' min Pause', t.dep, t.drive + t.breaks],...(t.extra?[['Verkehrsreserve',new Date(+t.dep+(t.drive+t.breaks)*60000),t.extra]]:[]), ['Puffer / Wartezone', new Date(+t.dep + (t.drive + t.breaks + t.extra) * 60000), t.buffer], ['Zeitfenster Messe', t.slot, 0], ['Entladen (Stapler)', t.slot, t.unload]].map(([n, d, m]) => `<div><b>${d.getDate()!==t.slot.getDate()?fdate(d)+' ':''}${tm(d)}</b><span>${esc(n)}${m ? ' · ' + hm(m) : ''}</span></div>`).join('')}</div>
    <p class="note">Ankunft im Zeitfenster ${fdate(t.slot)} ${tm(t.slot)} Uhr${t.buffer > 60 ? ' · Puffer +30 min wegen A5 (Erfahrung Nordwerk 2026)' : ''}. ${t.double ? '<b>Lenkzeit über 9 h – Doppelbesatzung nötig.</b>' : 'Tageslenkzeit ' + hm(t.drive) + ' – Einzelfahrer zulässig (max. 9 h, Pause nach 4,5 h).'}</p>
    <label class="f"><span>Fahrer</span><select data-drv="${i}">${dl.map(x => `<option value="${x.d.id}" ${x.d.id === sel ? 'selected' : ''} ${x.lic ? '' : 'disabled'}>${esc(x.d.name)} · Klasse ${x.d.lic}${x.d.fork ? ' · Stapler' : ''} · noch ${nf(x.left)} h diese Woche${x.lic ? '' : ' – Klasse reicht nicht'}</option>`).join('')}</select></label>
    ${t.double ? `<label class="f"><span>Zweiter Fahrer</span><select data-drv="${i}b">${dl.filter(x => x.lic && x.d.id !== sel).map(x => `<option value="${x.d.id}" ${x.d.id === sel2 ? 'selected' : ''}>${esc(x.d.name)}</option>`).join('')}</select></label>` : ''}
    <div class="row" style="margin-top:6px"><span class="tag">${nf(L.placed.length)} Packstücke</span><span class="tag">${nf(L.kg)} kg</span><span class="tag">Maut ${eur(t.maut)}</span><span class="tag">${nf(t.fuel)} l Diesel</span></div></div>`; }).join('')}
  <h3>Rückholung</h3><p class="note">Terminidee ohne Richtungsprüfung. Streckenprüfung und Fahrverbote oben beziehen sich auf die Hinfahrt.</p><p>Leergut während der Messe im Leergutlager (${nf(A.orderQty('leergut'))} m³ bestellt). Rückfahrt ${fdate(addD(d0(f.end), 1))} nach Abbau, Zeitfenster 08:00–10:00 Uhr. ${tot.km > 1000 ? 'Übernachtung des Fahrers einplanen.' : 'Rückfahrt am selben Tag möglich.'}</p>
  <div class="row"><button class="btn" data-act="tourmail">Fahraufträge erzeugen</button></div><div id="tourout"></div></div></div>
  <p class="note tip">Lenk- und Ruhezeiten nach VO (EG) 561/2006: max. 4,5 h am Stück, dann 45 min Pause, max. 9 h täglich (zweimal pro Woche 10 h), 56 h pro Woche. Durchschnittsgeschwindigkeiten, Maut- und Verbrauchswerte sind Beispielwerte.</p>` + A.foot(s);
};
V3.tour = () => ({ truck: true });
document.addEventListener('change', e => { const k = e.target.dataset.drv; if (k != null) { S().drv = S().drv || {}; S().drv[k] = e.target.value; A.renderPanel(); A.keep(); } });
HOOK.act.tourmail = () => {
  if(!A.canDispatch())return A.toast('Bitte zuerst die Lkw-Route prüfen.');
  const LP = A.LP, p = A.cur(), f = A.fairOf(p), st = S();
  const txt = LP.loads.map((L, i) => { const t = trip(L, i), dl = driversFor(t), d = D.DRIVERS.find(x => x.id === (st.drv[i] || dl[0].d.id));
    return `FAHRAUFTRAG ${p.id}-${i + 1}\nFahrer: ${d.name}\nFahrzeug: ${L.V.name}\nLkw-Profil: ${A.hgv.brief(L)} · Fahrzeugwerte vor Abfahrt prüfen.\nLaden: ${fdate(t.loadStart)} ${tm(t.loadStart)} Uhr, Werkstatt Darmstadt\nAbfahrt: ${fdate(t.dep)} ${tm(t.dep)} Uhr · ${t.extra} min Verkehrsreserve · Route ${t.r.road} · ${nf(t.km)} km\nZeitfenster: ${f.venue}, ${fdate(t.slot)} ${tm(t.slot)} Uhr, Halle ${f.hall}\nLadung: ${L.placed.length} Packstücke, ${nf(L.kg)} kg, Ladeplan liegt bei\nHinweise: Einfahrtsgenehmigung im Fahrerhaus, Warnweste, Sicherheitsschuhe`; }).join('\n\n');
  $('#tourout').innerHTML = `<pre class="mail">${esc(txt)}</pre><button class="btn sm" data-act="tourcopy">In Zwischenablage</button>`; $('#tourout').dataset.t = txt;
};
HOOK.act.tourcopy = () => navigator.clipboard.writeText($('#tourout').dataset.t).then(() => A.toast('Fahraufträge kopiert.'), () => A.toast('Kopieren abgelehnt.'));

/* ================= Montageplanung ================= */
function crewPlan() {
  const s = S(), p = A.cur(), f = A.fairOf(p), bt = buildTime();
  const a0 = d0(f.aufbau), a1 = d0(f.abbauEnd);
  const others = A.projects().filter(q => q.id !== p.id && q.status !== 'neu').filter(q => { const g = A.fairOf(q); return d0(g.aufbau) <= a1 && d0(g.abbauEnd) >= a0; });
  const named = D.CREW.filter(c => !c.pool), busy = {};
  others.forEach((q, i) => named.slice().reverse().slice(i * 2, i * 2 + 2).forEach(c => { busy[c.id] = q.customer.split(' ')[0]; }));
  const need = new Set(['Bauleitung']);
  if (s.items.some(i => i.cat === 'exponat')) need.add('Stapler');
  if (s.items.some(i => i.cat === 'traverse')) need.add('Rigging');
  need.add('Elektrofachkraft'); if (s.items.some(i => ['theke', 'bar'].includes(i.cat))) need.add('Tischlerei'); need.add('Grafik');
  if (!s.crewSel) { const pick = []; need.forEach(sk => { const c = named.find(x => !busy[x.id] && x.skills.includes(sk) && !pick.includes(x.id)); if (c) pick.push(c.id); }); named.forEach(c => { if (pick.length < bt.N && !busy[c.id] && !pick.includes(c.id)) pick.push(c.id); }); s.crewSel = pick; }
  const have = new Set(s.crewSel.flatMap(id => (D.CREW.find(c => c.id === id) || { skills: [] }).skills));
  const pool = Math.max(0, bt.N - s.crewSel.length);
  return { bt, others, busy, need: [...need], have, pool, named };
}
P.montage = s => {
  const st = S(), p = A.cur(), f = A.fairOf(p), cp = crewPlan(), bt = cp.bt;
  const win = (d0(f.start) - d0(f.aufbau)) / 864e5, abWin = (d0(f.abbauEnd) - d0(f.end)) / 864e5;
  const buf = win - bt.days, maxD = Math.max(win, bt.days) * 600;
  const X = m => m / maxD * 100;
  const nights = Math.ceil(bt.days) + Math.ceil(bt.abbDays) + 1, rooms = bt.N;
  return A.head(s) + `<div class="big"><div><b>${nf(bt.total / 60)} h</b><small>Mannstunden Aufbau</small></div><div><b>${nf(bt.days, 1)} Tage</b><small>mit ${bt.N} Personen à 10 h</small></div><div class="${buf < 0.5 ? 'acc' : ''}"><b>${buf >= 0 ? nf(buf, 1) + ' Tage' : 'fehlt ' + nf(-buf, 1)}</b><small>Puffer im Aufbaufenster (${nf(win)} Tage)</small></div><div><b>${nf(bt.abb / 60, 1)} h</b><small>Abbau mit ${bt.N} Personen (Fenster ${nf(abWin)} Tage)</small></div></div>
  <label class="f"><span>Teamgröße: ${bt.N} Personen</span><input type="range" min="2" max="10" value="${bt.N}" data-xk="crewN"></label>
  <h2>Ablauf nach Aufbauphasen</h2><div class="gantt">${bt.phases.map(ph => `<div class="gr" style="--c:${A.PH_COL[ph.k]}"><span>${esc(ph.name)} <small>${hm(ph.sum)}</small></span><span class="t"><i style="left:${X(ph.t0)}%;width:${Math.max(0.8, X(ph.dur))}%" title="${esc(ph.l.map(c => c.name + ' ' + hm(c.aufMin)).join(', '))}"></i></span></div>`).join('')}
    <div class="gr"><span>Aufbaufenster</span><span class="t"><i style="left:0;width:${X(win * 600)}%;background:var(--ok);opacity:.35"></i>${[...Array(Math.ceil(Math.max(win, bt.days)))].map((_, i) => `<u style="left:${X((i + 1) * 600)}%;background:var(--line)"></u>`).join('')}</span></div>
    <div class="gr"><span></span><span class="row" style="justify-content:space-between;font-size:12px;color:var(--mute)">${[...Array(Math.ceil(Math.max(win, bt.days)) + 1)].map((_, i) => `<span>${i ? 'Tag ' + i : fdate(d0(f.aufbau))}</span>`).join('')}</span></div></div>
  ${buf < 0 ? `<div class="ck bad"><i>!</i><div><b>Aufbau passt nicht ins Fenster.</b> Mit ${Math.ceil(bt.total / (win * 600))} Personen oder Vorfertigung in der Werkstatt wird es knapp machbar.</div></div>` : buf < 0.7 ? '<div class="ck warn"><i>!</i><div><b>Wenig Puffer.</b> Eine Person mehr oder Grafik vorab montieren.</div></div>' : '<div class="ck ok"><i>✓</i><div><b>Aufbau passt</b> mit Reserve für Abnahme und Nacharbeit.</div></div>'}
  <h2>Crew-Einteilung</h2><div class="crew">${cp.named.map(c => { const on = st.crewSel.includes(c.id), b = cp.busy[c.id]; return `<button class="cm ${on ? 'on' : ''}" data-act="crew" data-id="${c.id}" ${b ? 'disabled' : ''}><b>${esc(c.name)}</b><small>${esc(c.role)} · ${c.skills.map(esc).join(', ')}</small><span class="tag ${b ? 'bad' : on ? 'ok' : ''}">${b ? 'gebucht: ' + esc(b) : on ? 'eingeteilt' : 'verfügbar'}</span></button>`; }).join('')}</div>
  <div class="checks">${cp.need.map(n => `<div class="ck ${cp.have.has(n) ? 'ok' : 'warn'}"><i>${cp.have.has(n) ? '✓' : '!'}</i><div><b>${esc(n)}</b> ${cp.have.has(n) ? 'abgedeckt' : 'fehlt im Team – Freelancer mit Nachweis buchen'}</div></div>`).join('')}</div>
  <p>${cp.pool ? `<b>${cp.pool} Aushilfen</b> aus dem Freelancer-Pool ergänzen. ` : ''}Hotel: ${rooms} Zimmer × ${nights} Nächte ≈ ${eur(rooms * nights * 119)} · Personalkosten Auf- und Abbau ≈ ${eur((bt.total + bt.abb * bt.N) / 60 * 54)}.</p>
  <h2>Aufbauzeit je Komponente</h2><div class="scroll"><table><thead><tr><th>Komponente</th><th class="n">Menge</th><th class="n">Aufbau</th><th class="n">Abbau</th><th class="n">Personen</th></tr></thead><tbody>${components().map(c => `<tr><td>${esc(c.name)}</td><td class="n">${nf(c.q)} ${esc(c.unit)}</td><td class="n">${hm(c.aufMin)}</td><td class="n">${hm(c.abbMin)}</td><td class="n">${c.d.crew || 1}</td></tr>`).join('')}<tr class="grp"><td>Summe</td><td></td><td class="n">${hm(bt.total)}</td><td class="n">${hm(bt.abb * bt.N)}</td><td></td></tr></tbody></table></div>
  <p class="note tip">Richtwerte aus Nachkalkulationen der letzten Projekte, zuzüglich 25 % Rüst-, Wege- und Abstimmungszeiten. Phasen laufen nacheinander, innerhalb einer Phase arbeiten alle parallel, begrenzt durch die Personenzahl je Bauteil.</p>` + A.foot(s);
};
V3.montage = () => ({ aufbau: false, cam: 'iso' });
document.addEventListener('input', e => { if (e.target.dataset.xk === 'crewN') { S().crewN = +e.target.value; A.renderPanel(); A.keep(); } });
HOOK.act.crew = b => { const s = S(), id = b.dataset.id; s.crewSel = s.crewSel.includes(id) ? s.crewSel.filter(x => x !== id) : s.crewSel.concat(id); A.renderPanel(); A.keep(); };

/* ================= Fotos & Feedback vor Ort ================= */
const CATS = ['Optik', 'Funktion', 'Platz', 'Licht', 'Technik', 'Logistik'];
function ensure() {
  const s = S(), p = A.cur();
  s.photos = s.photos || []; s.vfb = s.vfb || []; s.defects = s.defects || [];
  if (!s.vfbSeed && p.feedback) { s.vfbSeed = 1; p.feedback.forEach((t, i) => s.vfb.push({ who: ['Kunde', 'Standpersonal', 'Crew'][i % 3], r: Object.fromEntries(CATS.map((c, j) => [c, Math.max(3, Math.min(5, Math.round(p.rating + ((i + j) % 3 - 1) * 0.6)))])), t })); }
}
function resize(file) { return new Promise((res, rej) => { const img = new Image(); img.onload = () => { const k = Math.min(1, 1280 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', 0.72)); }; img.onerror = rej; img.src = URL.createObjectURL(file); }); }
function fakePhoto(url, seed) { return new Promise(res => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.filter = 'saturate(0.9) contrast(1.05) brightness(1.03) sepia(0.12)'; g.drawImage(img, 0, 0); g.filter = 'none';
  const v = g.createRadialGradient(c.width / 2, c.height / 2, c.height * 0.3, c.width / 2, c.height / 2, c.width * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = v; g.fillRect(0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height); let h = seed; for (let i = 0; i < d.data.length; i += 4) { h = (h * 1103515245 + 12345) >>> 0; const n = ((h >> 16) & 31) - 16; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, c.height - 34, 230, 34); g.fillStyle = '#fff'; g.font = '600 16px Geist, Arial'; g.fillText('Simuliertes Foto (Demo)', 12, c.height - 12); res(c.toDataURL('image/jpeg', 0.72)); }; img.src = url; }); }
let cmpIdx = 0, cmpRender = null, cmpKey = '';
P.vorort = s => {
  ensure(); const st = S(), ph = st.photos, sel = ph[cmpIdx] || ph[0];
  const avg = c => st.vfb.length ? st.vfb.reduce((a, f) => a + (f.r[c] || 0), 0) / st.vfb.length : 0;
  const all = st.vfb.length ? CATS.reduce((a, c) => a + avg(c), 0) / CATS.length : 0;
  const POS = /(gut|super|hervorragend|perfekt|magnet|schnell|gelungen|toll|früher)/i, NEG = /(zu |laut|spät|eng|voll|fehlt|kaputt|schlecht|knapp|dunkel)/i;
  const pos = st.vfb.filter(f => POS.test(f.t)).length, neg = st.vfb.filter(f => NEG.test(f.t)).length;
  if (sel && cmpKey !== sel.id + st.brand.v) { cmpKey = sel.id + st.brand.v; cmpRender = A.renderState(st, { cam: sel.cam || 'besucher', w: 800, h: 500 }); setTimeout(() => A.build3d(), 0); }
  return A.head(s) + `<h2>Fotos vom echten Stand</h2>
  <div class="row"><label class="btn pri" for="photoin">📷 Fotos hochladen</label><input id="photoin" type="file" accept="image/*" capture="environment" multiple hidden>${ph.length < 3 ? '<button class="btn" data-act="fakephotos">Beispielfotos simulieren</button>' : ''}<span class="note tip">max. 8 Fotos, werden auf 1280 px verkleinert und nur in diesem Browser gespeichert</span></div>
  ${ph.length ? `<div class="photos">${ph.map((f, i) => `<figure class="${f === sel ? 'on' : ''}"><button data-act="phsel" data-i="${i}" aria-label="Foto ${i + 1} vergleichen"><img src="${f.src}" alt="Foto ${i + 1}: ${esc(f.area)}"></button><figcaption><select data-pharea="${i}">${['Gesamtansicht', 'Empfang', 'Exponat', 'Lounge', 'Bar', 'Grafik', 'Technik', 'Mangel'].map(a => `<option ${a === f.area ? 'selected' : ''}>${a}</option>`).join('')}</select><button class="btn sm" data-act="phdel" data-i="${i}" aria-label="Foto löschen">✕</button></figcaption></figure>`).join('')}</div>
  ${sel ? `<h3>Soll-Ist-Vergleich</h3><div class="cmp" style="--k:50%"><img src="${cmpRender || ''}" alt="Rendering (Soll)"><div class="ist"><img src="${sel.src}" alt="Foto (Ist)"></div><input type="range" min="0" max="100" value="50" aria-label="Vergleich verschieben" data-xk="cmpk"><span class="l">Soll · Rendering</span><span class="r">Ist · Foto</span></div>
   <div class="row" style="margin-top:6px"><button class="btn sm" data-act="phdef">Als Mangel erfassen</button><label class="f" style="flex:1"><span>Notiz zum Foto</span><input data-phnote="${ph.indexOf(sel)}" value="${esc(sel.note || '')}" placeholder="z. B. Grafik links wellt sich"></label></div>` : ''}` : '<p class="note">Noch keine Fotos. Auf dem Smartphone öffnet „Fotos hochladen“ direkt die Kamera.</p>'}
  <h2>Feedback einsammeln</h2>
  <div class="big"><div class="acc"><b>${all ? '★ ' + nf(all, 1) : '–'}</b><small>Ø aus ${st.vfb.length} Rückmeldungen</small></div><div><b>${pos} / ${neg}</b><small>positive / kritische Aussagen</small></div><div><b>${st.defects.filter(d => !d.done).length}</b><small>offene Mängel</small></div></div>
  ${st.vfb.length ? CATS.map(c => `<div class="bar"><span>${c}</span><span class="t"><i class="acc" style="width:${avg(c) / 5 * 100}%"></i></span><span>${nf(avg(c), 1)}</span></div>`).join('') : ''}
  <div class="card" style="margin-top:10px"><div class="row"><label class="f"><span>Von</span><select id="vfwho">${['Kunde', 'Standpersonal', 'Crew', 'Besucher', 'Messe'].map(x => `<option>${x}</option>`).join('')}</select></label>${CATS.map(c => `<label class="f"><span>${c}</span><select data-vfr="${c}">${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select></label>`).join('')}</div>
   <label class="f"><span>Kommentar</span><textarea id="vft" rows="2" placeholder="Was lief gut, was nicht?"></textarea></label><div class="row" style="margin-top:6px"><button class="btn pri" data-act="vfadd">Feedback speichern</button><button class="btn" data-act="botmic">🎙 Diktieren</button></div></div>
  ${st.vfb.length ? `<div class="fbl">${st.vfb.slice().reverse().map(f => `<div><b>${esc(f.who)}</b> <span class="stars">★ ${nf(CATS.reduce((a, c) => a + (f.r[c] || 0), 0) / CATS.length, 1)}</span><p>${esc(f.t)}</p></div>`).join('')}</div>` : ''}
  <h2>Mängel & Lessons Learned</h2>
  <div class="checks">${st.defects.map((d, i) => `<label class="ck ${d.done ? 'ok' : 'warn'}"><i>${d.done ? '✓' : '!'}</i><div><input type="checkbox" data-def="${i}" ${d.done ? 'checked' : ''}> ${esc(d.t)}</div></label>`).join('') || '<p class="note">Keine Mängel erfasst.</p>'}</div>
  <div class="row"><button class="btn" data-act="lessons">Erkenntnisse in Projektvorlage übernehmen</button>${A.ai && A.ai.sample ? '<button class="btn" data-act="vfai">Feedback mit Claude zusammenfassen</button>' : ''}</div><div id="vfsum"></div>` + A.foot(s);
};
V3.vorort = () => ({ mode: 'foto', cam: 'besucher' });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'photoin' && t.files.length) {
    ensure(); const st = S();
    for (const f of [...t.files].slice(0, 8 - st.photos.length)) { try { st.photos.push({ id: 'ph' + Date.now() + Math.random().toString(36).slice(2, 5), src: await resize(f), area: 'Gesamtansicht', at: new Date().toLocaleString('de-DE'), note: '' }); } catch (err) { A.toast('Bild konnte nicht gelesen werden.'); } }
    cmpIdx = st.photos.length - 1; A.renderPanel(); A.keep(); A.toast('Fotos gespeichert und dem Projekt zugeordnet.');
  }
  if (t.dataset.pharea != null) { S().photos[+t.dataset.pharea].area = t.value; A.keep(); }
  if (t.dataset.def != null) { S().defects[+t.dataset.def].done = t.checked; A.renderPanel(); A.keep(); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.xk === 'cmpk') t.closest('.cmp').style.setProperty('--k', t.value + '%');
  if (t.dataset.phnote != null) { S().photos[+t.dataset.phnote].note = t.value; A.keep(); }
});
HOOK.act.phsel = b => { cmpIdx = +b.dataset.i; A.renderPanel(); };
HOOK.act.phdel = b => { S().photos.splice(+b.dataset.i, 1); cmpIdx = 0; A.renderPanel(); A.keep(); };
HOOK.act.phdef = () => { const p = S().photos[cmpIdx] || S().photos[0]; S().defects.push({ t: (p.area || 'Foto') + ': ' + (p.note || 'Mangel laut Foto ' + (cmpIdx + 1)), done: false }); A.renderPanel(); A.keep(); };
HOOK.act.fakephotos = async b => {
  b.disabled = true; b.textContent = 'Wird gerendert …'; ensure(); const st = S();
  const shots = [['besucher', 'Gesamtansicht'], ['iso', 'Gesamtansicht'], ['gang', 'Empfang']];
  for (const [cam, area] of shots) { if (st.photos.length >= 8) break; const u = A.renderState(st, { cam, w: 1100, h: 700, q: 0.8 }); if (u) st.photos.push({ id: 'sim' + cam + Date.now(), src: await fakePhoto(u, cam.length * 977), area, cam, at: new Date().toLocaleString('de-DE'), note: '', sim: true }); }
  cmpIdx = 0; A.build3d(); A.renderPanel(); A.keep();
};
HOOK.act.vfadd = () => {
  ensure(); const r = {}; document.querySelectorAll('[data-vfr]').forEach(s => { r[s.dataset.vfr] = +s.value; });
  const t = ($('#vft').value || '').trim(); S().vfb.push({ who: $('#vfwho').value, r, t: t || '(ohne Kommentar)' });
  if (/(kaputt|defekt|fehlt|wellt|lose|dreckig|schief)/i.test(t)) S().defects.push({ t: 'Aus Feedback: ' + t, done: false });
  A.renderPanel(); A.keep(); A.toast('Feedback gespeichert.');
};
HOOK.act.lessons = () => {
  const st = S(), p = A.cur(); ensure();
  const l = st.vfb.filter(f => /(zu |laut|spät|eng|voll|fehlt|knapp)/i.test(f.t)).map(f => f.t).concat(st.defects.map(d => d.t)).slice(0, 5);
  p.lessons = Array.from(new Set((p.lessons || []).concat(l)));
  A.persistCur(); A.toast(`${l.length} Erkenntnisse in die Vorlage übernommen – sie erscheinen beim nächsten Projekt aus dieser Vorlage als Prüfpunkte.`);
};
HOOK.act.vfai = async b => {
  b.disabled = true; b.textContent = 'Claude fasst zusammen …';
  try { const r = await A.ai.sample(`Fasse das Feedback zu einem Messestand in 4 knappen Stichpunkten zusammen (Deutsch): was gut lief, was zu verbessern ist, konkrete Maßnahme für das nächste Projekt. Feedback: ${JSON.stringify(S().vfb.map(f => f.who + ': ' + f.t))}`, { modelTier: 'default', cache: false }); $('#vfsum').innerHTML = `<div class="card">${esc(r.text).replace(/\n/g, '<br>')}</div>`; }
  catch (e) { A.toast('Claude nicht erreichbar.'); }
  b.disabled = false; b.textContent = 'Feedback mit Claude zusammenfassen';
};
});
