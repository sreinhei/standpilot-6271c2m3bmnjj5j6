/* Projektportfolio: Startseite nach Status, Cockpit über alle Projekte, neues Projekt aus Vorlage, Projektwechsel. */
(window.EXT = window.EXT || []).push(A => {
const { P, HOOK, $, esc, nf, eur, d0, addD } = A;
const D = window.D, CAT = D.CAT;
const KEY = 'messe-portfolio-v1', TKEY = 'messe-thumbs-v4';
let store = { states: {}, created: [] }, thumbs = {};
try { store = Object.assign(store, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
try { thumbs = JSON.parse(localStorage.getItem(TKEY) || '{}'); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { A.toast('Speicher voll: ältere Fotos entfernen.'); } };
const saveThumbs = () => { try { localStorage.setItem(TKEY, JSON.stringify(thumbs)); } catch (e) {} };
const TODAY = d0(D.TODAY);
const fdate = s => { const d = d0(s); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear(); };
const days = (a, b) => Math.round((d0(b) - d0(a)) / 864e5);

/* ---------- Projekte und Messen ---------- */
const projects = () => D.PROJECTS.concat(store.created);
const proj = id => projects().find(p => p.id === id);
const MAIN = 'P-2027-118';
function hav(a, b) { const R = 6371, t = x => x * Math.PI / 180; const [, la1, lo1] = D.CITIES[a], [, la2, lo2] = D.CITIES[b]; const dl = t(la2 - la1), dn = t(lo2 - lo1); const h = Math.sin(dl / 2) ** 2 + Math.cos(t(la1)) * Math.cos(t(la2)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
function route(city) {
  const r = D.ROUTES[city] || { via: ['darmstadt', city], road: 'Autobahn' };
  let km = 0; const legs = [];
  for (let i = 1; i < r.via.length; i++) { const k = Math.round(hav(r.via[i - 1], r.via[i]) * 1.22); legs.push([r.via[i - 1], r.via[i], k]); km += k; }
  return { via: r.via, road: r.road, legs, km };
}
function fairOf(p) { const f = D.FAIRS[p.fair] || p.fairObj; const r = route(f.city); return Object.assign({}, f, { distanceKm: r.km, depot: 'Werkstatt Darmstadt' }); }
A.route = route; A.proj = proj; A.projects = projects; A.fairOf = fairOf; A.cur = () => proj(A.S.pid) || proj(MAIN);

/* ---------- Startzustand eines Projekts ---------- */
function seed(p) {
  const st = A.fresh(); const sx = p.W / 10, sz = p.D / 8;
  st.layoutType=p.type; st.pid = p.id; st.stand = { W: p.W, D: p.D }; st.brand = Object.assign({ v: 1 }, p.brand);
  st.brief = Object.assign({}, st.brief, { budget: p.budget });
  let items = D.LAYOUT.filter(([c]) => !(p.drop || []).includes(c)).map(([cat, x, z, r], i) => ({ uid: i + 1, cat, x: +(x * sx).toFixed(2), z: +(z * sz).toFixed(2), r }));
  if(p.plan){st.cabin=p.cabin;st.layoutRevision=2;items=p.plan.map(([cat,x,z,r],i)=>({uid:i+1,cat,x,z,r}))}
  st.items = items; st.uid = items.length;
  const sv = A.S; A.S = st;
  try { if(!p.main){const taken=[];for(const it of items){if(!CAT[it.cat].hang && A.hit(it,taken)) A.freeSpot(it,taken);taken.push(it)}} (p.plan?[]:p.add || []).forEach(c => A.addItem(c)); } finally { A.S = sv; }
  st.items.forEach(i => { delete i.appear; });
  if (p.tpl) { Object.assign(st, JSON.parse(JSON.stringify(p.tpl))); st.pid = p.id; }
  const idx = D.STEPS.findIndex(s => s.id === (p.status === 'fertig' ? 'abrechnung' : p.step || 'anfrage'));
  D.STEPS.forEach((s, i) => { if (i < idx || p.status === 'fertig') st.done[s.id] = true; });
  st.step = p.status === 'fertig' ? 'vorort' : p.step || 'anfrage';
  st.modelled = idx >= D.STEPS.findIndex(s => s.id === 'grob');
  st.assigned = idx > D.STEPS.findIndex(s => s.id === 'zuteilung');
  st.extracted = idx > 0; st.anm = idx > 2; st.approved = idx > D.STEPS.findIndex(s => s.id === 'freigabe') ? '12.02.2027' : null;
  if (p.id !== MAIN) {st.pins = []; st.brief.meet=st.items.filter(i=>i.cat==='tisch').length;for(const k of ['lounge','bar'])st.brief[k]=st.items.some(i=>i.cat===k)}
  if (idx > D.STEPS.findIndex(s => s.id === 'bestellung')) D.SERV.forEach(x => { st.orders[x.id] = 'bestellt'; });
  return st;
}
function stateOf(p) { const s = store.states[p.id];
 if(s && p.plan && !s.layoutRevision && !s.designEdited && JSON.stringify(s.brand)===JSON.stringify({v:1,...p.brand}) && s.items.map(i=>i.cat).join()===s.originalCats)return seed(p);
  return s ? Object.assign(A.fresh(), JSON.parse(JSON.stringify(s)),{layoutType:p.type}) : seed(p); }
A.stateOf = stateOf; A.seed = seed;
function withState(st, fn) { const sv = A.S; A.S = st; try { return fn(); } finally { A.S = sv; } }
A.withState = withState;

/* Kennzahlen eines Projekts (aus Zustand berechnet, ohne den aktuellen zu stören) */
const metricCache = {};
function metrics(p) {
  const st = p.id === A.S.pid ? A.S : stateOf(p);
  const sig = p.id + JSON.stringify([st.items.length, st.stand, st.podest]);
  if (metricCache[p.id] && metricCache[p.id].sig === sig) return metricCache[p.id];
  const f = fairOf(p);
  const m = withState(st, () => {
    const lp = A.planLoad(); const c = A.costs(); const tot = Object.values(c).reduce((a, b) => a + b, 0);
    return { veh: lp.multi ? lp.loads.length + ' × ' + lp.veh.name : lp.veh.name, vehId: lp.veh.id, loads: lp.loads.length, kg: lp.total, vol: lp.vol, cost: tot, items: st.items.length };
  });
  const done = Object.keys(st.done).filter(k => st.done[k]).length;
  const crew = Math.max(3, Math.ceil(p.W * p.D / 25) + 1);
  const r = Object.assign(m, { sig, st, f, done, crew, area: p.W * p.D, km: f.distanceKm, co2: Math.round(f.distanceKm * 2 * m.loads * (D.FUEL[m.vehId] / 100) * 2.65) });
  metricCache[p.id] = r; return r;
}
A.metrics = metrics;

/* ---------- Projekt öffnen ---------- */
function applyFair(p) { A.S.layoutType=p.type; A.V?.resetBrand();
  A.setFair(fairOf(p));
  const b = document.querySelector('.projectLabel b'), fl = $('#fairline');
  if (b) b.textContent = p.customer.replace(/ (GmbH|AG|SE)$/, '');
  if (fl) fl.textContent = D.FAIRS[p.fair] ? D.FAIRS[p.fair].name + ' · ' + D.FAIRS[p.fair].venue : '';
  document.title = 'StandPilot · ' + p.customer;
}
function persistCur() { if (A.S.pid) { store.states[A.S.pid] = JSON.parse(JSON.stringify(A.S)); save(); } }
A.persistCur = persistCur;
function open(id, step) {
  const p = proj(id); if (!p) return;
  (A.HOOK.beforeSwitch || []).forEach(f => { try { f(); } catch (e) {} });
  persistCur();
  A.S = stateOf(p); A.renders = []; A.lastVeh = null; A.HALL = null; A.resetHist();
  applyFair(p);
  if (A.S.ifcLoaded && id === MAIN) fetch('data/halle-7a-ausschnitt.ifc').then(r => r.text()).then(t => { A.HALL = window.IFC.toStand(window.IFC.parse(t), '7A-412'); A.render(); }).catch(() => {});
  else if (A.S.ifcLoaded) A.S.ifcLoaded = false;
  const to = step || (A.S.step && !['start', 'cockpit', 'neu', '__'].includes(A.S.step) ? A.S.step : p.step) || 'prozess';
  A.S.step = '__'; A.refreshLogistics();
  if (location.hash.slice(1) === to) A.go(to); else location.hash = to;
  A.toast(`Projekt <b>${esc(p.id)}</b> geöffnet: ${esc(p.customer)}`);
}
A.openProject = open;

/* Datenstand 2: MOTION.TEC im September (Kessler bei Grafik & Branding), Hollmann im Ablauf → alte Zustände neu aufsetzen */
const DATA_V = 3, MOVED = D.PROJECTS.map(p => p.id);   // alle Beispielprojekte, selbst angelegte bleiben
if ((store.v || 1) < DATA_V) {
  MOVED.forEach(id => { delete store.states[id]; delete thumbs[id]; });
  store.v = DATA_V; save(); saveThumbs();
  if (!A.S.pid || MOVED.includes(A.S.pid)) { const p = proj(A.S.pid || MAIN); A.S = seed(p); A.keep(); }
}
HOOK.start = () => {
  if (!A.S.pid) A.S.pid = MAIN;
  const p = proj(A.S.pid) || proj(MAIN); applyFair(p);
};
HOOK.reset = () => { const p = A.cur(); delete store.states[p.id]; save(); A.S = seed(p); A.S.step = 'prozess'; delete thumbs[p.id]; saveThumbs(); };
HOOK.change.push(() => { A.S.designEdited=true; delete thumbs[A.S.pid]; });
let persistT = 0; HOOK.render.push(() => { clearTimeout(persistT); persistT = setTimeout(persistCur, 600); });

/* ---------- Vorschau: isometrische Skizze als Rückfall, 3D-Rendering wenn möglich ---------- */
function iso(st, w = 300, h = 180) {
  const W = st.stand.W, Dd = st.stand.D, s = Math.min(w / (W + Dd) / 0.95, h / ((W + Dd) * 0.5 + 4.2) / 0.95);
  const X = (x, z) => w / 2 + (x - z) * s * 0.866 - (W - Dd) * s * 0.433, Y = (x, z, y) => h - 12 - ((x + z) * 0.5) * s * -1 - (W + Dd) * 0.5 * s - y * s;
  const pt = (x, z, y) => X(x, z).toFixed(1) + ',' + Y(x, z, y).toFixed(1);
  let o = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Skizze Stand ${nf(W, 1)} × ${nf(Dd, 1)} m">`;
  o += `<polygon points="${pt(0, 0, 0)} ${pt(W, 0, 0)} ${pt(W, Dd, 0)} ${pt(0, Dd, 0)}" fill="#c9ced6" stroke="#8a919b"/>`;
  if(st.layoutType!=='Inselstand') o += `<polygon points="${pt(0, 0, 0)} ${pt(W, 0, 0)} ${pt(W, 0, 3)} ${pt(0, 0, 3)}" fill="${st.brand.c1}" opacity=".92"/>`;
  if(!['Kopfstand','Inselstand'].includes(st.layoutType)) o += `<polygon points="${pt(0, 0, 0)} ${pt(0, Dd, 0)} ${pt(0, Dd, 3)} ${pt(0, 0, 3)}" fill="${st.brand.c1}" opacity=".75"/>`;
  const its = st.items.filter(i => !CAT[i.cat].hang).slice().sort((a, b) => (b.x + b.z) - (a.x + a.z)).reverse();
  its.forEach(it => {
    const c = CAT[it.cat], [dw, dd] = it.r % 2 ? [c.d, c.w] : [c.w, c.d], x0 = it.x - dw / 2, x1 = it.x + dw / 2, z0 = it.z - dd / 2, z1 = it.z + dd / 2, hh = Math.min(c.h, 4.5);
    const col = it.cat === 'pflanze' ? '#5f8a46' : it.cat === 'exponat' ? '#7d858f' : it.cat === 'pylon' || it.cat === 'theke' ? st.brand.c2 : it.cat === 'ledwand' || it.cat === 'display' ? '#1d2430' : '#eef0f2';
    o += `<polygon points="${pt(x0, z1, 0)} ${pt(x1, z1, 0)} ${pt(x1, z1, hh)} ${pt(x0, z1, hh)}" fill="${col}" stroke="#3a3f47" stroke-width=".4"/>`;
    o += `<polygon points="${pt(x1, z0, 0)} ${pt(x1, z1, 0)} ${pt(x1, z1, hh)} ${pt(x1, z0, hh)}" fill="${col}" stroke="#3a3f47" stroke-width=".4" opacity=".8"/>`;
    o += `<polygon points="${pt(x0, z0, hh)} ${pt(x1, z0, hh)} ${pt(x1, z1, hh)} ${pt(x0, z1, hh)}" fill="${col}" stroke="#3a3f47" stroke-width=".4" opacity=".95"/>`;
  });
  return o + '</svg>';
}
A.iso = iso;
function noModel(p) {
  const W = p.W, Dd = p.D, s = Math.min(150 / W, 90 / Dd), w = W * s, d = Dd * s, x = 160 - w / 2, y = 92 - d / 2, c = p.brand?.c1 || '#ff4f00';
  return `<svg class="noModel" viewBox="0 0 320 184" role="img" aria-label="Noch kein 3D-Modell"><rect width="320" height="184" fill="#eef1f5"/>
  <g stroke="#b8c2cf" stroke-width="1">${Array.from({ length: 17 }, (_, i) => `<line x1="${i * 20}" y1="0" x2="${i * 20}" y2="184"/>`).join('')}${Array.from({ length: 10 }, (_, i) => `<line x1="0" y1="${i * 20}" x2="320" y2="${i * 20}"/>`).join('')}</g>
  <rect x="${x}" y="${y}" width="${w}" height="${d}" fill="#fff" stroke="${esc(c)}" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="160" y="${y + d / 2 - 4}" text-anchor="middle" font-size="13" font-weight="700" fill="#33404f">${W} × ${Dd} m · ${esc(p.type)}</text>
  <text x="160" y="${y + d / 2 + 14}" text-anchor="middle" font-size="11" fill="#667">3D-Modell folgt im Schritt 3D-Grobplan</text></svg>`;
}
function preview(p) { const st = p.id === A.S.pid ? A.S : stateOf(p); if (!st.modelled) return noModel(p); return thumbs[p.id] ? `<img src="${thumbs[p.id]}" alt="3D-Vorschau ${esc(p.customer)}">` : iso(metrics(p).st); }
function standSpec(st, foto = true) {
  return { view: 'stand',brand:st.brand,layoutType:st.layoutType, W: st.stand.W, D: st.stand.D, mode: foto ? 'foto' : 'schema', dark: A.dark(), evening: false, show: {}, podest: st.podest, cabin: st.cabin,
    items: st.items.map(({ appear, ...i }) => ({ ...i, c1: st.brand.c1, c2: st.brand.c2, state: 'ok' })), brandFn: A.brandDraw, cam: 'iso' };
}
A.standSpec = standSpec;
/* Rendert ein Bild eines beliebigen Zustands, ohne den aktuellen zu verlieren */
let renderSeq = 9000;
function renderState(st, opts = {}) {
  const V = A.V; if (!V) return null;
  const sv = A.S; A.S = st; V.resetBrand();
  let url = null;
  try { url = V.thumb(Object.assign(standSpec(st, opts.foto !== false), { brandVer: ++renderSeq, cam: opts.cam || 'iso', evening: !!opts.evening }, opts.extra || {}), opts.w || 480, opts.h || 300, opts.q || 0.8); }
  finally { A.S = sv; V.resetBrand(); }
  return url;
}
A.renderState = renderState;
let thumbQ = [];
function queueThumbs() {
  if (!A.V || thumbQ.length) return;
  thumbQ = projects().filter(p => !thumbs[p.id] && (p.id === A.S.pid ? A.S : stateOf(p)).modelled).map(p => p.id);
  const next = () => {
    if (!thumbQ.length || !['start', 'neu'].includes(A.S.step)) { thumbQ = []; return; }
    const id = thumbQ.shift(), p = proj(id);
    try { const url = renderState(stateOf(p), { w: 440, h: 270, q: 0.78 }); if (url) { thumbs[id] = url; saveThumbs(); const el = document.querySelector(`[data-thumb="${id}"]`); if (el) el.innerHTML = `<img src="${url}" alt="3D-Vorschau ${esc(p.customer)}">`; } } catch (e) { console.warn(e); }
    setTimeout(next, 60);
  };
  setTimeout(next, 200);
}

/* ---------- Startseite ---------- */
let q = '', fStat = '', pView = localStorage.getItem('messe-pview') || 'karten';
/* Prozessstand je Projekt: aus der Prozessinstanz (Schublade) abgeleitet */
function procOf(p) {
  const I = A.procInstance ? A.procInstance(p) : null; if (!I) return null;
  const cur = I.next, ph = cur ? D.PHASES.find(x => x.id === cur.ph) : null;
  const phases = D.PHASES.map(x => { const rs = I.rows.filter(r => r.s.ph === x.id), d = rs.filter(r => r.done).length;
    return { ph: x, n: rs.length, d, late: rs.filter(r => r.state === 'late').length, cur: !!(cur && cur.ph === x.id) }; });
  return { I, cur, ph, phases, pct: Math.round(I.done / D.STEPS.length * 100), late: I.late.length,
    amp: I.late.length ? ['bad', I.late.length + ' im Verzug'] : cur ? ['ok', 'im Plan'] : ['ok', 'abgeschlossen'],
    due: cur ? I.rows.find(r => r.s === cur).due : null };
}
const ddate = d => d ? String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getFullYear()).slice(2) : '–';
function procStrip(p) {
  const R = procOf(p); if (!R) return '';
  return `<div class="pproc" title="Prozessstand: ${R.I.done} von ${D.STEPS.length} Schritten erledigt">${R.phases.map(x => `<span class="${x.d === x.n ? 'done' : x.cur ? (x.late ? 'late' : 'now') : x.late ? 'late' : ''}" style="--pc:${x.ph.color}" title="${esc(x.ph.name)}: ${x.d}/${x.n}${x.late ? ' · ' + x.late + ' im Verzug' : ''}"><i style="width:${Math.round(x.d / x.n * 100)}%"></i></span>`).join('')}</div>
  <div class="pmeta pprocTxt"><span>${R.cur ? esc(R.ph.name) + ' · Schritt ' + (D.STEPS.indexOf(R.cur) + 1) + '/' + D.STEPS.length : 'Prozess abgeschlossen'}</span><span class="pamp ${R.amp[0]}">${esc(R.amp[1])}</span></div>`;
}
function projTable(list) {
  const stName = id => (D.STATUS.find(s => s[0] === id) || [, id])[1];
  const rows = list.map(p => { const m = metrics(p), f = m.f, R = procOf(p);
    return `<tr data-act="popen" data-pid="${esc(p.id)}" tabindex="0"><td>${esc(p.id)}</td><td><b>${esc(p.customer)}</b></td><td>${esc(f.name)}<br><small>${esc(D.CITIES[f.city][0])}</small></td><td>${fdate(f.start)}</td><td>${esc(stName(p.status))}</td>
    <td>${R && R.cur ? esc(R.ph.name) : 'abgeschlossen'}</td><td>${R && R.cur ? esc(R.cur.title) : '–'}</td><td>${R && R.cur ? ddate(R.due) : '–'}</td><td class="n">${R ? R.I.done + '/' + D.STEPS.length : '–'}</td><td class="n">${R ? R.pct + ' %' : '–'}</td>
    <td class="${R && R.late ? 'bad' : ''}">${R ? esc(R.amp[1]) : '–'}</td><td>${esc(m.veh)}</td><td class="n">${p.offer ? eur(p.offer) : 'Budget ' + eur(p.budget)}</td></tr>`; }).join('');
  return `<div class="scroll ptableWrap"><table class="ptable"><thead><tr><th>Projekt</th><th>Kunde</th><th>Messe</th><th>Messebeginn</th><th>Status</th><th>Phase</th><th>Aktueller Schritt</th><th>Soll bis</th><th class="n">Schritte</th><th class="n">Fortschritt</th><th>Ampel</th><th>Fahrzeug</th><th class="n">Auftragswert</th></tr></thead><tbody>${rows || '<tr><td colspan="13" class="note">Keine Projekte</td></tr>'}</tbody></table></div>`;
}
function nextStepOf(p, m) { const s = D.STEPS.find(x => !m.st.done[x.id]); return s ? s.title : 'abgeschlossen'; }
function card(p) {
  const m = metrics(p), f = m.f, st = D.STATUS.find(s => s[0] === p.status);
  const dd = days(D.TODAY, f.start);
  const prog = Math.round(m.done / D.STEPS.length * 100);
  const alert = [];
  if (p.status === 'abwicklung' && dd < 35) alert.push(`<span class="tag warn">Aufbau in ${dd - days(f.aufbau, f.start)} Tagen</span>`);
  if (p.offer && p.costPlan / p.offer > 0.84) alert.push('<span class="tag bad">Marge knapp</span>');
  if (m.loads > 1) alert.push(`<span class="tag warn">${m.loads} Ladungen</span>`);
  return `<article class="pcard" data-act="popen" data-pid="${esc(p.id)}" tabindex="0" style="--sc:${st[2]}">
    <div class="pthumb" data-thumb="${esc(p.id)}">${preview(p)}</div>
    <div class="pbody"><div class="row" style="justify-content:space-between"><small>${esc(p.id)} · ${esc(p.type)} ${nf(p.W)} × ${nf(p.D)} m</small>${p.status === 'fertig' ? `<span class="stars" aria-label="Bewertung ${nf(p.rating, 1)} von 5">★ ${nf(p.rating, 1)}</span>` : p.status === 'neu' ? `<span class="tag">${nf(p.prob * 100)} % Chance</span>` : ''}</div>
    <h3>${esc(p.customer)}</h3><p class="pdesc">${esc(p.short)}</p>
    <div class="pmeta"><span>${esc(f.name)}</span><span>${esc(D.CITIES[f.city][0])} · ${fdate(f.start)}</span></div>
    ${procStrip(p) || `<div class="pprog"><i style="width:${prog}%"></i></div>`}
    <div class="pmeta"><span>${p.status === 'fertig' ? 'Abgerechnet' : 'Nächster Schritt: ' + esc(nextStepOf(p, m))}</span><span>${p.offer ? eur(p.offer) : 'Budget ' + eur(p.budget)}</span></div>
    <div class="row" style="gap:6px;margin-top:6px"><span class="tag">${esc(m.veh)}</span>${alert.join('')}</div>
    <div class="row pact"><button class="btn sm pri" data-act="popen" data-pid="${esc(p.id)}">Öffnen</button><button class="btn sm" data-act="ptpl" data-pid="${esc(p.id)}">Als Vorlage</button></div></div>
  </article>`;
}
P.start = () => {
  const all = projects(), ms = all.map(p => [p, metrics(p)]);
  const act = all.filter(p => p.status === 'planung' || p.status === 'abwicklung');
  const fin = all.filter(p => p.status === 'fertig');
  const match = p => (!q || (p.customer + p.short + p.id + fairOf(p).name + D.CITIES[fairOf(p).city][0]).toLowerCase().includes(q.toLowerCase())) && (!fStat || p.status === fStat);
  setTimeout(queueThumbs, 300);
  return `<div class="start-head"><div><div class="sh"><div class="ph" style="--c:var(--acc)"><i></i>Projektübersicht · Stand ${fdate(D.TODAY)}</div><h1>Alle Messeprojekte auf einen Blick</h1>
    <p class="lead">${all.length} Projekte von der neuen Anfrage bis zur Abrechnung. Ein Klick öffnet das Projekt mit 3D-Modell, Logistik und allen Prozessschritten. Jedes Projekt kann Vorlage für ein neues sein.</p></div>
    <div class="row"><button class="btn ppStart" data-act="showcase">Kundenpräsentation</button><button class="btn pri" data-act="intake">+ Anfrage einlesen</button><a class="btn" href="#neu">Projekt aus Vorlage</a><a class="btn" href="#cockpit">Cockpit & Auslastung</a><a class="btn" href="#prozess">Prozesslandkarte</a><button class="btn" data-act="botopen">🎙 Assistent fragen</button></div></div>
    <div class="big"><div><b>${act.length}</b><small>aktive Projekte</small></div><div class="acc"><b>${eur(act.reduce((s, p) => s + p.offer, 0) / 1000).replace(' €', '')} T€</b><small>Auftragsbestand</small></div>
    <div><b>${nf(fin.reduce((s, p) => s + (p.offer - p.costAct) / p.offer, 0) / fin.length * 100, 1)} %</b><small>Ø Deckungsbeitrag abgeschlossen</small></div><div><b>★ ${nf(fin.reduce((s, p) => s + p.rating, 0) / fin.length, 1)}</b><small>Ø Kundenbewertung</small></div></div></div>
  <div class="row filt"><label class="f" style="flex:1;min-width:220px"><span>Suchen</span><input type="search" id="psearch" value="${esc(q)}" placeholder="Kunde, Messe, Stadt, Projektnummer …" data-xk="psearch"></label>
    <div class="seg" role="group" aria-label="Status filtern"><button data-act="pstat" data-s="" class="${!fStat ? 'on' : ''}">Alle</button>${D.STATUS.map(s => `<button data-act="pstat" data-s="${s[0]}" class="${fStat === s[0] ? 'on' : ''}">${s[1]}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Ansicht"><button data-act="pview" data-v="karten" class="${pView !== 'tabelle' ? 'on' : ''}" title="Karten mit 3D-Vorschau und grafischem Prozessstand">▦ Karten</button><button data-act="pview" data-v="tabelle" class="${pView === 'tabelle' ? 'on' : ''}" title="Kompakte Tabelle ohne Grafiken, sortiert nach Messebeginn">☰ Tabelle</button></div>
    ${pView !== 'tabelle' ? '<button class="btn sm" data-act="rethumb" title="3D-Vorschauen neu rendern">Vorschauen neu rendern</button>' : ''}</div>
  ${pView === 'tabelle' ? projTable(all.filter(match).sort((a, b) => fairOf(a).start.localeCompare(fairOf(b).start))) : `<div class="kanban">${D.STATUS.map(([id, name, col]) => { const l = all.filter(p => p.status === id && match(p)); return `<section class="kcol" style="--sc:${col}"><h2><i></i>${name} <small>${l.length}</small></h2>${l.map(card).join('') || '<p class="note">Keine Projekte</p>'}</section>`; }).join('')}</div>`}
  <p class="note">Alle Kunden, Messen, Personen und Zahlen sind erfunden (Demo-Datum ${fdate(D.TODAY)}). Vorschaubilder werden im Browser aus dem jeweiligen 3D-Modell gerendert.</p>`;
};

/* ---------- Cockpit ---------- */
function weeksFrom(d, n) { const out = []; const m = addD(d, -((d.getDay() + 6) % 7)); for (let i = 0; i < n; i++) out.push(addD(m, i * 7)); return out; }
const kw = d => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); };
/* Bedarf an Crew-Tagen je Woche und Projekt: Werkstatt-Vorbereitung, Aufbau, Abbau */
function crewNeed(p, wStart) {
  const f = fairOf(p), m = metrics(p), wEnd = addD(wStart, 7);
  const ov = (a, b) => Math.max(0, Math.min(wEnd, b) - Math.max(wStart, a)) / 864e5;
  const au = ov(d0(f.aufbau), d0(f.start)), ab = ov(addD(d0(f.end), 1), addD(d0(f.abbauEnd), 1)), prep = ov(addD(d0(f.aufbau), -14), d0(f.aufbau));
  return au * m.crew + ab * Math.ceil(m.crew * 0.8) + prep * 2;
}
function crewTable(weeks) {
  const act = projects().filter(p => p.status !== 'fertig' || d0(fairOf(p).abbauEnd) >= weeks[0]);
  const named = D.CREW.filter(c => !c.pool);
  return weeks.map(w => {
    const need = act.map(p => [p, crewNeed(p, w)]).filter(x => x[1] > 0.01);
    const tot = need.reduce((s, x) => s + x[1], 0), cap = named.length * 5;
    return { w, need, tot, cap, util: tot / cap, pool: Math.max(0, tot - cap) };
  });
}
function vehicleBookings() {
  const out = [];
  projects().forEach(p => {
    const f = fairOf(p), m = metrics(p), fleet = D.FLEET.find(x => x.veh === m.vehId) || D.FLEET[4];
    if (p.status === 'neu') return;
    out.push({ p, fleet, a: addD(d0(f.aufbau), -1), b: addD(d0(f.aufbau), 1), what: 'Hinfahrt' });
    out.push({ p, fleet, a: addD(d0(f.end), 0), b: addD(d0(f.abbauEnd), 1), what: 'Rückholung' });
  });
  return out;
}
function invConflicts() {
  const lagerCats = Object.keys(CAT).filter(k => CAT[k].src === 'Lager');
  const stock = { theke: 2, bar: 1, prospekt: 6, traverse: 3 };
  const act = projects().filter(p => p.status !== 'fertig');
  const out = [];
  lagerCats.forEach(cat => {
    const users = act.map(p => [p, metrics(p).st.items.filter(i => i.cat === cat).length, d0(fairOf(p).aufbau), addD(d0(fairOf(p).abbauEnd), 3)]).filter(x => x[1]);
    users.forEach((u, i) => users.slice(i + 1).forEach(v => {
      if (u[2] < v[3] && v[2] < u[3] && u[1] + v[1] > (stock[cat] || 1)) out.push({ cat, a: u[0], b: v[0], need: u[1] + v[1], have: stock[cat] || 1 });
    }));
  });
  return out;
}
A.invConflicts = invConflicts; A.crewTable = crewTable; A.weeksFrom = weeksFrom; A.kw = kw; A.vehicleBookings = vehicleBookings;
function deadlines() {
  const out = [];
  projects().filter(p => p.status !== 'fertig').forEach(p => {
    const f = fairOf(p), st = metrics(p).st, fs = d0(f.start);
    D.STEPS.forEach(s => { if (!st.done[s.id]) out.push({ p, t: addD(fs, Math.round(s.wk * 7)), what: s.title, kind: 'Schritt', id: s.id }); });
    D.SERV.forEach(s => { if (!(st.orders || {})[s.id] || st.orders[s.id] === 'offen') out.push({ p, t: addD(fs, -s.due * 7), what: 'Frist: ' + s.name, kind: 'Bestellung', id: 'bestellung' }); });
  });
  return out.filter(x => x.t >= addD(TODAY, -14) && x.t <= addD(TODAY, 42)).sort((a, b) => a.t - b.t);
}
P.cockpit = () => {
  const all = projects(), weeks = weeksFrom(TODAY, 16), ct = crewTable(weeks);
  const fin = all.filter(p => p.status === 'fertig'), act = all.filter(p => p.status === 'planung' || p.status === 'abwicklung'), neu = all.filter(p => p.status === 'neu');
  const pipe = neu.reduce((s, p) => s + p.budget * (p.prob || 0.5), 0);
  const db = act.reduce((s, p) => s + p.offer - p.costPlan, 0);
  const peak = ct.reduce((m, c) => c.util > m.util ? c : m, ct[0]);
  const co2 = all.filter(p => p.status !== 'neu').reduce((s, p) => s + metrics(p).co2, 0);
  // Gantt über alle Projekte
  const t0 = d0('2026-09-01'), t1 = d0('2028-02-29'), span = (t1 - t0) / 864e5, X = d => Math.max(0, Math.min(100, (d - t0) / 864e5 / span * 100));
  const months = []; for (let d = new Date(t0); d <= t1; d.setMonth(d.getMonth() + 1)) months.push(new Date(d));
  const ord = all.slice().sort((a, b) => d0(fairOf(a).start) - d0(fairOf(b).start));
  const gantt = `<div class="pg"><div class="pg-h"><span></span><div class="pg-t">${months.map(m => `<span style="left:${X(m)}%">${['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'][m.getMonth()]}${m.getMonth() === 0 ? ' ' + m.getFullYear() : ''}</span>`).join('')}</div></div>
    ${ord.map(p => { const f = fairOf(p), fs = d0(f.start), st = D.STATUS.find(s => s[0] === p.status); const a = addD(fs, -280);
      return `<a class="pg-r" href="#" data-act="popen" data-pid="${esc(p.id)}"><span>${esc(p.customer.split(' ')[0])} <small>${esc(f.name)}</small></span><div class="pg-t"><i class="plan" style="left:${X(a)}%;width:${X(d0(f.aufbau)) - X(a)}%;--sc:${st[2]}" title="${esc(p.customer)}: Planung bis Aufbau"></i><i class="fair" style="left:${X(d0(f.aufbau))}%;width:${Math.max(0.6, X(d0(f.abbauEnd)) - X(d0(f.aufbau)))}%;--sc:${st[2]}" title="${esc(f.name)}: Aufbau ${fdate(f.aufbau)}, Messe ${fdate(f.start)}–${fdate(f.end)}, Abbau bis ${fdate(f.abbauEnd)}"></i></div></a>`; }).join('')}
    <div class="pg-today" style="left:calc(var(--pgl) + (100% - var(--pgl)) * ${X(TODAY) / 100})"><span>heute</span></div></div>`;
  // Crew-Heatmap
  const named = D.CREW.filter(c => !c.pool);
  const heat = `<div class="scroll"><table class="heat"><thead><tr><th>KW</th>${weeks.map(w => `<th class="n">${kw(w)}</th>`).join('')}</tr></thead><tbody>
    <tr><td>Bedarf Crew-Tage</td>${ct.map(c => `<td class="n" title="${c.need.map(x => x[0].customer.split(' ')[0] + ': ' + nf(x[1], 1)).join(', ') || 'kein Einsatz'}">${c.tot ? nf(c.tot) : '·'}</td>`).join('')}</tr>
    <tr><td>Auslastung eigene Crew</td>${ct.map(c => { const u = Math.min(1.6, c.util); return `<td class="n hc${c.util > 1 ? ' over' : ''}" style="--u:${Math.min(1, u) * 85 + 8}%" title="KW ${kw(c.w)}: ${nf(c.util * 100)} % von ${c.cap} Crew-Tagen">${c.util > 1 ? '! ' : ''}${nf(c.util * 100)}</td>`; }).join('')}</tr>
    <tr><td>Freelancer nötig</td>${ct.map(c => `<td class="n">${c.pool ? nf(c.pool) : '·'}</td>`).join('')}</tr>
    ${named.map((c, i) => `<tr><td>${esc(c.name)} <small>${esc(c.role)}</small></td>${ct.map(x => { const share = Math.max(0, Math.min(5, x.tot - i * 5)); return `<td class="n hc" style="--u:${share / 5 * 85 + (share ? 8 : 0)}%">${share ? nf(share) : ''}</td>`; }).join('')}</tr>`).join('')}
    </tbody></table></div>`;
  // Fuhrpark
  const vb = vehicleBookings(), vt0 = addD(TODAY, -7), vt1 = addD(TODAY, 300), VX = d => Math.max(0, Math.min(100, (d - vt0) / (vt1 - vt0) * 100));
  const fleet = `<div class="pg fleet">${D.FLEET.map(fl => { const bs = vb.filter(b => b.fleet.id === fl.id && b.b > vt0 && b.a < vt1);
      const clash = bs.some((b, i) => bs.some((c, j) => j !== i && b.a < c.b && c.a < b.b));
      return `<div class="pg-r"><span>${esc(D.VEH.find(v => v.id === fl.veh).name.split(' mit')[0])} <small>${esc(fl.plate)}${clash ? ' · <b class="badtxt">Überschneidung</b>' : ''}</small></span><div class="pg-t">${bs.map(b => `<i class="fair" style="left:${VX(b.a)}%;width:${Math.max(0.8, VX(b.b) - VX(b.a))}%;--sc:${D.STATUS.find(s => s[0] === b.p.status)[2]}" title="${esc(b.p.customer)} · ${b.what} ${fdate(b.a.toISOString().slice(0, 10))}"></i>`).join('')}</div></div>`; }).join('')}</div>`;
  // Kaufmännisch
  const maxV = Math.max(...all.map(p => p.offer || p.budget));
  const money = `<div class="mbars">${all.filter(p => p.status !== 'neu').map(p => { const c = p.status === 'fertig' ? p.costAct : p.costPlan, dbp = (p.offer - c) / p.offer;
    return `<div class="mb" title="${esc(p.customer)}: Angebot ${eur(p.offer)}, Kosten ${p.status === 'fertig' ? 'Ist' : 'Plan'} ${eur(c)}, DB ${nf(dbp * 100, 1)} %"><span>${esc(p.customer.split(' ')[0])}</span><div class="mt"><i class="o" style="width:${p.offer / maxV * 100}%"></i><i class="c" style="width:${c / maxV * 100}%"></i></div><b class="${dbp < 0.15 ? 'badtxt' : ''}">${nf(dbp * 100, 1)} %</b></div>`; }).join('')}</div>
    <div class="legend"><span><i style="background:var(--ink)"></i>Angebot</span><span><i style="background:var(--acc)"></i>Kosten (Ist bei abgeschlossen, sonst Plan)</span><span>Zahl rechts = Deckungsbeitrag</span></div>`;
  const inv = invConflicts(), dl = deadlines();
  return `<div class="sh"><div class="ph" style="--c:var(--acc)"><i></i>Cockpit · alle Projekte · Stand ${fdate(D.TODAY)}</div><h1>Planung, Auslastung und Zahlen über alle Projekte</h1>
    <p class="lead">Wo wird es eng – Crew, Fahrzeuge, Lager? Welche Fristen laufen ab? Wie stehen Marge und Pipeline? Jede Zeile führt direkt ins Projekt.</p></div>
  <div class="big"><div class="acc"><b>${nf(act.reduce((s, p) => s + p.offer, 0) / 1000)} T€</b><small>Auftragsbestand (${act.length} Projekte)</small></div><div><b>${nf(db / 1000)} T€</b><small>geplanter Deckungsbeitrag</small></div>
    <div><b>${nf(pipe / 1000)} T€</b><small>Pipeline gewichtet (${neu.length} Anfragen)</small></div><div><b>${nf(peak.util * 100)} %</b><small>Spitzenauslastung Crew in KW ${kw(peak.w)}</small></div>
    <div><b>${inv.length}</b><small>Lagerkonflikte</small></div><div><b>${nf(co2 / 1000, 1)} t</b><small>CO₂ Transporte (Hin + Rück)</small></div></div>
  <div class="cgrid">
    <section class="card wide"><h2>Projektzeitplan</h2>${gantt}<div class="legend">${D.STATUS.map(s => `<span><i style="background:${s[2]}"></i>${s[1]}</span>`).join('')}<span>heller Balken = Planung · kräftig = Aufbau, Messe, Abbau</span></div></section>
    <section class="card wide"><h2>Crew-Auslastung nächste 16 Wochen</h2>${heat}<p class="note">Kapazität ${named.length} feste Kräfte × 5 Tage. Werte in Prozent bzw. Crew-Tagen. „!“ = Überlast, Freelancer-Pool nötig. Bedarf aus Aufbau-/Abbaufenstern und Werkstattvorbereitung je Projekt.</p></section>
    <section class="card"><h2>Fristen der nächsten 6 Wochen</h2><div class="dl">${dl.slice(0, 12).map(x => { const d = Math.round((x.t - TODAY) / 864e5); return `<a href="#" data-act="popen" data-pid="${esc(x.p.id)}" data-step="${x.id}" class="${d < 0 ? 'late' : d < 8 ? 'soon' : ''}"><b>${d < 0 ? 'überfällig ' + -d + ' T' : 'in ' + d + ' T'}</b><span>${esc(x.what)}</span><small>${esc(x.p.customer)}</small></a>`; }).join('') || '<p class="note">Keine Fristen</p>'}</div></section>
    <section class="card"><h2>Lager & Inventar</h2>${inv.length ? `<div class="checks">${inv.map(c => `<div class="ck warn"><i>!</i><div><b>${esc(CAT[c.cat].name)}</b>: ${c.need} benötigt, ${c.have} im Lager – ${esc(c.a.customer.split(' ')[0])} und ${esc(c.b.customer.split(' ')[0])} überschneiden sich. <br><small>Vorschlag: Mietpartner anfragen oder Rücklauf ${esc(c.a.customer.split(' ')[0])} per Direkttransport umleiten.</small></div></div>`).join('')}</div>` : '<p>Keine Konflikte.</p>'}
      <h3>Fuhrpark</h3>${fleet}</section>
    <section class="card wide"><h2>Kaufmännisch je Projekt</h2>${money}
      <details><summary>Als Tabelle</summary><div class="scroll"><table><thead><tr><th>Projekt</th><th>Status</th><th class="n">Angebot</th><th class="n">Kosten Plan</th><th class="n">Kosten Ist</th><th class="n">DB %</th></tr></thead><tbody>${all.map(p => `<tr><td>${esc(p.customer)}</td><td>${D.STATUS.find(s => s[0] === p.status)[1]}</td><td class="n">${p.offer ? eur(p.offer) : '–'}</td><td class="n">${p.costPlan ? eur(p.costPlan) : '–'}</td><td class="n">${p.costAct ? eur(p.costAct) : '–'}</td><td class="n">${p.offer ? nf((p.offer - (p.status === 'fertig' ? p.costAct : p.costPlan)) / p.offer * 100, 1) : '–'}</td></tr>`).join('')}</tbody></table></div></details></section>
    <section class="card wide"><h2>Erkenntnisse aus abgeschlossenen Projekten</h2><div class="grid2">${fin.map(p => `<div><b>${esc(p.customer)}</b> <span class="stars">★ ${nf(p.rating, 1)}</span> <small>NPS ${p.nps}</small><ul class="lessons">${(p.lessons || []).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`).join('')}</div><p class="note tip">Diese Erkenntnisse werden beim Anlegen aus einer Vorlage automatisch als Prüfpunkte übernommen.</p></section>
  </div>`;
};

/* ---------- Neues Projekt aus Vorlage ---------- */
let NP = null;
function npInit(tplId) {
  const t = proj(tplId || MAIN);
  NP = { tpl: t.id, customer: 'Neuer Kunde GmbH', name: 'NEUKUNDE', sub: t.brand.sub, c1: t.brand.c1, c2: t.brand.c2, fair: t.fair, W: t.W, D: t.D, type: t.type, budget: t.budget, text: '', keepEx: true };
}
/* Kunde, Messe/Stadt und Fläche aus dem Freitext in die Felder übernehmen */
function npMeta() {
  const t = NP.text || '', lo = t.toLowerCase();
  const m = t.match(/(?:kunde|für|for)[:\s]+([A-ZÄÖÜ][\wÄÖÜäöüß&.\- ]{1,40}?)(?=,|;|\.(?!\w)| und | auf | in |$)/i);
  if (m) { const c = m[1].trim(); if (c !== NP.customer) { NP.customer = c; NP.name = c.split(/\s+/)[0].toUpperCase().slice(0, 14); } }
  const fk = Object.keys(D.FAIRS).find(k => { const f = D.FAIRS[k]; return lo.includes(f.name.toLowerCase().split(' ')[0]) || lo.includes(D.CITIES[f.city][0].toLowerCase()); });
  if (fk) NP.fair = fk;
  const w = lo.match(/(\d+(?:,\d)?)\s*[x×]\s*(\d+(?:,\d)?)/); if (w) { NP.W = +w[1].replace(',', '.'); NP.D = +w[2].replace(',', '.'); }
  const b = lo.match(/budget[^0-9]*([\d.]+)/); if (b) NP.budget = +b[1].replace(/\./g, '');
}
function npOps() { npMeta(); return (A.parseChanges ? A.parseChanges(NP.text || '') : []).filter(o => !(o.type === 'note' && /kunde|messe|für /.test(o.txt.toLowerCase())) && o.type !== 'stand' && o.type !== 'budget'); }
function npState() {
  const t = proj(NP.tpl), base = stateOf(t);
  const st = JSON.parse(JSON.stringify(base));
  st.brand = { name: NP.name, sub: NP.sub, c1: NP.c1, c2: NP.c2, logo: t.brand.logo, v: 1 };
  if (NP.W !== t.W || NP.D !== t.D) { const sx = NP.W / base.stand.W, sz = NP.D / base.stand.D; st.items.forEach(i => { i.x = +(i.x * sx).toFixed(2); i.z = +(i.z * sz).toFixed(2); }); st.stand = { W: NP.W, D: NP.D }; }
  if (!NP.keepEx) st.items = st.items.filter(i => i.cat !== 'exponat');
  st.done = {}; st.step = 'briefing'; st.assigned = false; st.ifcLoaded = false; st.adapted = false; st.approved = null; st.pins = []; st.variants = []; st.photos = []; st.fb = []; st.modelled = true;
  st.brief = Object.assign({}, st.brief, { budget: NP.budget });
  const ops = npOps(); if (ops.length && A.applyOps) withState(st, () => A.applyOps(ops));
  return { st, ops };
}
P.neu = () => {
  if (NP) npMeta();
  if (!NP) npInit(MAIN);
  const t = proj(NP.tpl), { st, ops } = npState();
  const m = withState(st, () => { const lp = A.planLoad(), c = A.costs(); return { veh: lp.multi ? lp.loads.length + ' × ' + lp.veh.name : lp.veh.name, cost: Object.values(c).reduce((a, b) => a + b, 0) }; });
  const tm = metrics(t);
  const diff = [];
  if (NP.customer !== t.customer) diff.push(['Kunde', t.customer, NP.customer]);
  if (NP.name !== t.brand.name) diff.push(['Marke', t.brand.name, NP.name]);
  if (NP.c1 !== t.brand.c1 || NP.c2 !== t.brand.c2) diff.push(['Farben', t.brand.c1 + ' / ' + t.brand.c2, NP.c1 + ' / ' + NP.c2]);
  if (NP.fair !== t.fair) diff.push(['Messe', D.FAIRS[t.fair].name, D.FAIRS[NP.fair].name]);
  if (NP.W !== t.W || NP.D !== t.D) diff.push(['Fläche', t.W + ' × ' + t.D + ' m', NP.W + ' × ' + NP.D + ' m (Layout skaliert)']);
  if (NP.budget !== t.budget) diff.push(['Budget', eur(t.budget), eur(NP.budget)]);
  if (!NP.keepEx) diff.push(['Exponat', 'übernommen', 'entfällt']);
  ops.forEach(o => diff.push(['Änderung', '', o.txt]));
  const lessons = projects().filter(p => p.lessons).flatMap(p => p.lessons).slice(0, 5);
  setTimeout(queueThumbs, 300);
  return `<div class="sh"><div class="ph" style="--c:var(--acc)"><i></i>Neues Projekt · nur die Änderungen angeben</div><h1>Neues Projekt aus einer Vorlage</h1>
    <p class="lead">Wähle ein bestehendes Projekt als Vorlage. Übernommen werden Layout, Bauteile, Technik, Logistikprofil und Erkenntnisse. Du gibst nur an, was anders ist – auch in eigenen Worten.</p></div>
  <h2>1 · Vorlage wählen</h2><div class="tpls">${projects().map(p => `<button class="tpl ${p.id === NP.tpl ? 'on' : ''}" data-act="nptpl" data-pid="${esc(p.id)}"><span class="pthumb" data-thumb="${esc(p.id)}">${preview(p)}</span><b>${esc(p.customer)}</b><small>${esc(p.type)} ${p.W} × ${p.D} m · ${esc(D.FAIRS[p.fair].name)}</small></button>`).join('')}</div>
  <div class="npgrid"><div>
  <h2>2 · Was ist anders?</h2>
  <div class="grid2">
    <label class="f"><span>Kunde</span><input data-np="customer" value="${esc(NP.customer)}"></label>
    <label class="f"><span>Markenname (Logo)</span><input data-np="name" value="${esc(NP.name)}" maxlength="14"></label>
    <label class="f"><span>Zusatz</span><input data-np="sub" value="${esc(NP.sub)}" maxlength="24"></label>
    <div class="row"><label class="f"><span>Hauptfarbe</span><input type="color" data-np="c1" value="${NP.c1}"></label><label class="f"><span>Akzent</span><input type="color" data-np="c2" value="${NP.c2}"></label></div>
    <label class="f"><span>Messe</span><select data-np="fair">${Object.entries(D.FAIRS).map(([k, f]) => `<option value="${k}" ${k === NP.fair ? 'selected' : ''}>${esc(f.name)} · ${esc(D.CITIES[f.city][0])} · ${fdate(f.start)}</option>`).join('')}</select></label>
    <div class="row"><label class="f"><span>Breite m</span><input type="number" min="3" max="30" step="1" data-np="W" value="${NP.W}" style="width:90px"></label><label class="f"><span>Tiefe m</span><input type="number" min="3" max="30" step="1" data-np="D" value="${NP.D}" style="width:90px"></label><label class="f"><span>Budget €</span><input type="number" step="1000" data-np="budget" value="${NP.budget}" style="width:130px"></label></div>
  </div>
  <label class="c"><input type="checkbox" data-np="keepEx" ${NP.keepEx ? 'checked' : ''}> Exponat-Platz übernehmen</label>
  <label class="f"><span>Weitere Änderungen in eigenen Worten (oder per Mikrofon im Assistenten)</span><textarea data-np="text" rows="3" placeholder="z. B. zwei Pflanzen weniger, zusätzlich ein Besprechungstisch, LED-Wand statt Display, ohne Bar">${esc(NP.text)}</textarea></label>
  <div class="row">${['ohne Bar, dafür zwei Stehtische', 'zusätzlich LED-Wand und ein Besprechungstisch', 'keine Pflanzen, kein Podest', 'Lounge weg, drei Prospektständer'].map(x => `<button class="btn sm" data-act="npx" data-t="${esc(x)}">${esc(x)}</button>`).join('')}</div>
  </div><div>
  <h2>3 · Ergebnis</h2>
  <div class="card"><div class="pthumb">${iso(st, 360, 210)}</div>
  <div class="big"><div><b>${st.items.length}</b><small>Bauteile (Vorlage ${tm.items})</small></div><div><b>${nf(m.cost / 1000)} T€</b><small>Kosten geschätzt</small></div><div><b style="font-size:16px">${esc(m.veh)}</b><small>Fahrzeug</small></div></div>
  ${diff.length ? `<table><thead><tr><th>Was</th><th>Vorlage</th><th>Neu</th></tr></thead><tbody>${diff.map(d => `<tr><td>${esc(d[0])}</td><td>${esc(d[1])}</td><td><b>${esc(d[2])}</b></td></tr>`).join('')}</tbody></table>` : '<p class="note">Noch keine Änderungen – das neue Projekt wäre eine Kopie.</p>'}
  <h3>Übernommene Prüfpunkte aus früheren Projekten</h3><ul class="lessons">${lessons.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
  <div class="row" style="margin-top:12px"><button class="btn pri" data-act="npcreate">Projekt anlegen und öffnen</button><a class="btn" href="#start">Abbrechen</a></div></div>
  </div></div>`;
};
function npCreate() {
  const { st, ops } = npState();
  const n = 140 + store.created.length;
  const id = 'P-2027-' + n;
  const meta = { id, customer: NP.customer, short: `Aus Vorlage ${NP.tpl}${ops.length ? ': ' + ops.map(o => o.txt).join(', ') : ''}.`, status: 'neu', fair: NP.fair, W: NP.W, D: NP.D, type: NP.type,
    brand: { name: NP.name, sub: NP.sub, c1: NP.c1, c2: NP.c2, logo: st.brand.logo }, budget: NP.budget, offer: 0, costPlan: 0, costAct: 0, prob: 0.7, pl: 'Mara Lindqvist', step: 'briefing', fromTpl: NP.tpl };
  store.created.push(meta); st.pid = id; store.states[id] = st; save();
  delete metricCache[id];
  open(id, 'grob');
  setTimeout(() => A.toast(`Projekt <b>${id}</b> aus Vorlage angelegt: ${st.items.length} Bauteile übernommen${ops.length ? ', ' + ops.length + ' Änderungen umgesetzt' : ''}.`), 400);
  NP = null;
}
A.createIntake=(meta,st)=>{
 const id='P-2027-'+(140+store.created.length);
 store.created.push({...meta,id,status:'neu',brand:st.brand,step:'grob',offer:0,costAct:0,costPlan:0,prob:.7,pl:'offen'});
 st.pid=id;store.states[id]=st;save();open(id,'grob');
};
A.newFromTemplate = (tplId, text) => { npInit(tplId); if (text) NP.text = text; location.hash = 'neu'; A.renderPanel(); };

/* ---------- Ereignisse ---------- */
HOOK.act.popen = b => { open(b.dataset.pid, b.dataset.step); };
HOOK.act.ptpl = (b, e) => { e.stopPropagation(); npInit(b.dataset.pid); location.hash = 'neu'; if (A.S.step === 'neu') A.renderPanel(); };
HOOK.act.pstat = b => { fStat = b.dataset.s; A.renderPanel(); };
HOOK.act.pview = b => { pView = b.dataset.v; localStorage.setItem('messe-pview', pView); A.renderPanel(); };
HOOK.act.rethumb = () => { thumbs = {}; saveThumbs(); A.renderPanel(); };
HOOK.act.nptpl = b => { const keep = NP ? { customer: NP.customer, name: NP.name, text: NP.text } : {}; npInit(b.dataset.pid); Object.assign(NP, keep); A.renderPanel(); };
HOOK.act.npx = b => { NP.text = (NP.text ? NP.text + ', ' : '') + b.dataset.t; A.renderPanel(); };
HOOK.act.npcreate = () => npCreate();
let npT = 0;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.xk === 'psearch') { q = t.value; clearTimeout(npT); npT = setTimeout(() => { A.renderPanel(); const el = $('#psearch'); if (el) { el.focus(); el.setSelectionRange(q.length, q.length); } }, 250); return; }
  const k = t.dataset.np; if (!k || !NP) return;
  NP[k] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? +t.value : t.value;
  clearTimeout(npT); npT = setTimeout(() => { const y = $('#panel').scrollTop, id = k; A.renderPanel(); $('#panel').scrollTop = y; const el = document.querySelector(`[data-np="${id}"]`); if (el && el.type !== 'color' && el.tagName !== 'SELECT') { el.focus(); if (el.setSelectionRange && el.type === 'text' || el.tagName === 'TEXTAREA') el.setSelectionRange(el.value.length, el.value.length); } }, t.tagName === 'TEXTAREA' || t.type === 'text' ? 500 : 150);
});
document.addEventListener('change', e => { const t = e.target; if (t.dataset.np && (t.type === 'checkbox' || t.tagName === 'SELECT')) { NP[t.dataset.np] = t.type === 'checkbox' ? t.checked : t.value; A.renderPanel(); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('pcard')) open(e.target.dataset.pid); });

/* Anfrage-Seite für Projekte ohne Beispiel-Mail */
const origAnfrage = P.anfrage;
P.anfrage = s => {
  const p = A.cur(); if (p.id === MAIN) return origAnfrage(s);
  const f = fairOf(p);
  return A.head(s) + `<h2>Anfrage aus dem CRM</h2><div class="card"><dl class="kv"><dt>Kunde</dt><dd>${esc(p.customer)}</dd><dt>Messe</dt><dd>${esc(f.name)}, ${esc(f.venue)}</dd><dt>Laufzeit</dt><dd>${fdate(f.start)} – ${fdate(f.end)}</dd><dt>Standwunsch</dt><dd>${esc(p.type)}, ${p.W} × ${p.D} m</dd><dt>Budget</dt><dd>${eur(p.budget)}</dd><dt>Entfernung</dt><dd>${nf(f.distanceKm)} km ab Werkstatt</dd>${p.fromTpl ? `<dt>Vorlage</dt><dd>${esc(p.fromTpl)}</dd>` : ''}</dl><p style="margin-top:10px">${esc(p.short)}</p></div>
  <div class="row" style="margin-top:12px"><button class="btn pri" data-act="accept">Projekt anlegen</button></div>` + A.foot(s);
};
});
