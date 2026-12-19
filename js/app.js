/* Messeprojekt-Demonstrator – Prozesslogik, Schritte, Logistik-Zwilling */
{
const { FAIR, PHASES, LANES, STEPS, CAT, AUF, VEH, SERV, POWER_TIERS, POWER_PRICE, MAIL, EXTRACT, LAYOUT } = window.D;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (n, d = 0) => (+n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = n => nf(Math.round(n)) + ' €';
const m2 = n => nf(n, 1) + ' m²';
const DAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const d0 = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
let FS = d0(FAIR.start);
function setFair(f) { Object.assign(FAIR, f); FS = d0(FAIR.start); }
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fd = d => DAYS[d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
const fdw = w => fd(addD(FS, Math.round(w * 7)));

/* ---------------- Zustand ---------------- */
function fresh() {
  let uid = 0;
  return {
    step: 'prozess', done: {}, modelled: false,
    stand: { W: 10, D: 8 }, assigned: false, ifcLoaded: false, adapted: false,
    podest: true, cabin: true, exhibitOwn: false, deck: false, strat: 'auto',
    items: LAYOUT.map(([cat, x, z, r]) => ({ uid: ++uid, cat, x, z, r })), uid,
    sel: null, mode: 'schema', evening: false,
    brand: { name: 'KESSLER', sub: 'Antriebstechnik', c1: '#123c8c', c2: '#f2b705', logo: 1, v: 1 },
    brief: { meet: 2, lounge: true, bar: true, staff: 6, budget: 95000 },
    extracted: false, anm: false, approved: null,
    pins: [
      { x: 8.9, y: 4.2, z: 6.0, t: 'Logo am Pylon muss vom Eingang Mitte aus lesbar sein', done: false },
      { x: 1.6, y: 1.4, z: 4.3, t: 'Lounge bitte etwas abschirmen – Vertriebsgespräche', done: false },
      { x: 5.0, y: 2.0, z: 4.1, t: 'Exponat soll laufen: Demo-Betrieb einplanen', done: true }
    ],
    orders: {}, checks: {}, aufT: 100, loadStep: null, truckCam: 'ausgang', ordSel: 'strom', tab: 'liste', vlog: []
  };
}
let S = fresh();
const keep = () => { try { localStorage.setItem('messe-demo-v1', JSON.stringify(S)); } catch (e) {} };
let renders = [];

/* ---------------- Viewer ---------------- */
let V = null;
function initViewer() {
  if (!window.THREE || !THREE.OrbitControls) { $('#vload').textContent = '3D-Bibliothek konnte nicht geladen werden.'; return; }
  $('#vload').remove();
  V = window.Viewer($('#vp'), {
    onDrag: (uid,x,z) => {
      const item = S.items.find(i => i.uid === uid);
      if (item) $('#hud').innerHTML = '<div class="readout">' + inspect({...item,x,z}) + '</div>';
    },
    onSelect: uid => { S.sel = uid; render(); },
    onMove: (uid, x, z) => { const it = S.items.find(i => i.uid === uid); if (it) { it.x = x; it.z = z; S.sel = uid; changed("Position"); } },
    onPin: (x, y, z) => { S.pins.push({ x, y, z, t: 'Neuer Kommentar', done: false, edit: true }); S.pinMode = false; render(); setTimeout(() => { const el = $('#pin' + (S.pins.length - 1)); el && el.focus(); el && el.select(); }, 50); },
    onHover: i => { if (S.step === 'logistik') hudBox(i); },
    onBox: i => { if (i != null) { S.loadStep = null; hudBox(i); } }
  });
}

/* ---------------- Geometrie-Hilfen ---------------- */
function dims(it) { const c = CAT[it.cat]; return it.r % 2 ? [c.d, c.w] : [c.w, c.d]; }
function fp(it) { const [w, d] = dims(it); return { x0: it.x - w / 2, x1: it.x + w / 2, z0: it.z - d / 2, z1: it.z + d / 2 }; }
const ov = (a, b, m = 0) => a.x0 < b.x1 - m && a.x1 > b.x0 + m && a.z0 < b.z1 - m && a.z1 > b.z0 + m;
let HALL = null, IFCMODEL = null, IFCTEXT = '';
function colsIn() { return HALL ? HALL.columns.filter(c => c.lx > 0 && c.lx < S.stand.W && c.lz > 0 && c.lz < S.stand.D) : []; }
function obstacles() {
  const o = [{ x0: 0, x1: S.stand.W, z0: 0, z1: 0.1, n: 'Rückwand' }, { x0: 0, x1: 0.1, z0: 0, z1: S.stand.D, n: 'Seitenwand' }];
  if(S.layoutType==='Inselstand')o.length=0;
  if(S.layoutType==='Kopfstand')o.pop();
  if(S.layoutType==='Reihenstand')o.push({x0:S.stand.W-.1,x1:S.stand.W,z0:0,z1:S.stand.D,n:'Seitenwand rechts'});
  if (S.cabin) o.push({ x0: 0, x1: 2.15, z0: 0, z1: 1.65, n: 'Kabine' });
  colsIn().forEach(c => o.push(S.adapted ? { x0: c.lx - 0.45, x1: c.lx + 0.45, z0: c.lz - 0.45, z1: c.lz + 0.45, n: 'Stützenverkleidung' } : { x0: c.lx - c.dx / 2, x1: c.lx + c.dx / 2, z0: c.lz - c.dy / 2, z1: c.lz + c.dy / 2, n: 'Hallenstütze' }));
  return o;
}
function hit(it, others) {
  const f = fp(it);
  if (CAT[it.cat].hang) return null;
  if (f.x0 < -0.01 || f.z0 < -0.01 || f.x1 > S.stand.W + 0.01 || f.z1 > S.stand.D + 0.01) return 'außerhalb der Standfläche';
  for (const o of obstacles()) if (ov(f, o, it.cat === 'ledwand' && o.n === 'Rückwand' ? 0.05 : 0.01)) return 'Kollision mit ' + o.n;
  for (const j of others) if (j !== it && !CAT[j.cat].hang && ov(f, fp(j), 0.02)) return 'Kollision mit ' + CAT[j.cat].name;
  return null;
}
function freeSpot(it, placed) {
  const ox = it.x, oz = it.z;
  for (let r = 0; r <= 6; r += 0.1) {
    const n = Math.max(1, Math.round(r * 24));
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2;
      for (const rot of [it.r, (it.r + 1) % 4]) {
        it.x = Math.round((ox + Math.cos(a) * r) * 20) / 20; it.z = Math.round((oz + Math.sin(a) * r) * 20) / 20; it.r = rot;
        if (!hit(it, placed)) return true;
      }
    }
  }
  it.x = ox; it.z = oz; return false;
}
function addItem(cat) {
  const it = { uid: ++S.uid, cat, x: S.stand.W / 2, z: S.stand.D / 2, r: 0, appear: 1 };
  if (CAT[cat].hang) { S.items.push(it); return it; }
  freeSpot(it, S.items.filter(j => j !== it));
  S.items.push(it); return it;
}

/* ---------------- Regelprüfung ---------------- */
function rules() {
  const P = HALL ? HALL.stand.props : {};
  const maxH = P.MaxBauhoehe || 4.0, out = [];
  const bad = {};
  const mark = (it, st, note) => { if (!bad[it.uid] || st === 'bad') bad[it.uid] = { st, note }; };
  const outside = [], coll = [];
  S.items.forEach(it => { const h = hit(it, S.items); if (h) { (h.startsWith('außer') ? outside : coll).push(it); mark(it, 'bad', h.startsWith('außer') ? 'außerhalb' : 'Kollision'); } });
  out.push({ id: 'flaeche', st: outside.length ? 'bad' : 'ok', t: 'Standgrenzen ' + S.stand.W + ' × ' + S.stand.D + ' m', d: outside.length ? outside.length + ' Bauteile ragen über die zugeteilte Fläche: ' + outside.map(i => CAT[i.cat].name).join(', ') : 'Alle Bauteile liegen innerhalb der Standfläche.' });
  const cols = colsIn();
  out.push({ id: 'stuetze', st: !cols.length ? 'ok' : S.adapted ? 'ok' : 'bad', t: 'Hallenstütze im Stand', d: !cols.length ? 'Keine Stütze innerhalb der Fläche.' : S.adapted ? cols[0].name + ' wird als Medienstele verkleidet (0,9 × 0,9 m mit Displays).' : cols[0].name + ' steht bei x = ' + nf(cols[0].lx, 1) + ' m, z = ' + nf(cols[0].lz, 1) + ' m im Stand und ist im Konzept nicht berücksichtigt.' });
  out.push({ id: 'koll', st: coll.length ? 'bad' : 'ok', t: 'Kollisionen', d: coll.length ? coll.map(i => CAT[i.cat].name + ': ' + hit(i, S.items)).join('; ') : 'Keine Überschneidungen.' });
  const tall = S.items.filter(i => (i.h || CAT[i.cat].h) + (S.podest ? 0.1 : 0) > maxH && !CAT[i.cat].hang);
  tall.forEach(i => mark(i, 'bad', 'zu hoch'));
  out.push({ id: 'hoehe', st: tall.length ? 'bad' : 'ok', t: 'Max. Bauhöhe ' + nf(maxH, 1) + ' m', d: tall.length ? tall.map(i => CAT[i.cat].name + ' mit ' + nf((i.h || CAT[i.cat].h) + (S.podest ? 0.1 : 0), 2) + ' m').join(', ') : 'Alle Aufbauten bleiben unter der Bauhöhe.' });
  out.push({ id: 'nachbar', st: 'warn', t: 'Wandhöhe an der Nachbargrenze', d: 'Rück- und Seitenwand mit 3,0 m liegen über 2,5 m: genehmigungspflichtig, Rückseiten zum Nachbarn neutral weiß und ohne Werbung.' });
  const tr = S.items.filter(i => i.cat === 'traverse');
  const rig = HALL ? HALL.rig : [];
  const trBad = tr.filter(t => { const a = [t.x - 2, t.z], b = [t.x + 2, t.z]; return !rig.some(p => Math.hypot(p.lx - a[0], p.lz - a[1]) < 0.3) || !rig.some(p => Math.hypot(p.lx - b[0], p.lz - b[1]) < 0.3); });
  if (HALL) trBad.forEach(i => mark(i, 'bad', 'kein Abhängepunkt'));
  if (!HALL) out.push({ id: 'rigg', st: tr.length ? 'warn' : 'ok', t: 'Abhängepunkte', d: tr.length ? 'Lage der Abhängepunkte erst mit den IFC-Hallendaten prüfbar.' : 'Keine Abhängungen geplant.' });
  else out.push({ id: 'rigg', st: !tr.length ? 'ok' : trBad.length ? 'bad' : 'ok', t: 'Abhängepunkte (Raster ' + nf(P.Rasterweite || 4, 0) + ' m)', d: !tr.length ? 'Keine Abhängungen geplant.' : trBad.length ? 'Traverse liegt nicht unter den Abhängepunkten der Hallendecke. Max. ' + (P.MaxTraglastAbhaengepunkt || 250) + ' kg je Punkt.' : 'Traverse hängt an zwei Hallenpunkten, Last je Punkt ca. 45 kg von max. ' + (P.MaxTraglastAbhaengepunkt || 250) + ' kg.' });
  const sh = HALL ? HALL.shafts.filter(s => s.lx >= 0 && s.lx <= S.stand.W && s.lz >= 0 && s.lz <= S.stand.D) : [];
  const ex = S.items.find(i => i.cat === 'exponat'), bar = S.items.find(i => i.cat === 'bar');
  const dist = it => sh.length ? Math.min(...sh.map(s => Math.hypot(s.lx - it.x, s.lz - it.z))) : 99;
  if (ex && HALL) { const d = dist(ex); if (d > 4) mark(ex, 'warn', 'Kabelweg lang'); out.push({ id: 'cee', st: d <= 4 ? 'ok' : 'warn', t: 'Starkstrom zum Exponat', d: 'Nächster Versorgungsschacht ' + nf(d, 1) + ' m entfernt' + (d <= 4 ? ' – Kabel im Podest.' : ' – Kabelweg > 4 m, Kabelbrücke vermeiden, Führung im Podest planen.') }); }
  if (bar && HALL) { const d = dist(bar); out.push({ id: 'wasser', st: d <= 3 ? 'ok' : 'warn', t: 'Wasser/Abwasser zur Kaffeebar', d: 'Entfernung zum Schacht ' + nf(d, 1) + ' m' + (d <= 3 ? '.' : ' – Leitung unter dem Podest mit Hebeanlage oder Tanklösung einplanen.') }); if (d > 3) mark(bar, 'warn', 'Wasser > 3 m'); }
  const load = ex ? (850 + 90) * 9.81 / 1000 / (1.6 * 1.4) : 0;
  out.push({ id: 'boden', st: 'ok', t: 'Bodenlast', d: 'Höchste Punktlast am Exponat ca. ' + nf(load, 1) + ' kN/m² bei zulässigen ' + nf(P.Bodenlast || 30, 0) + ' kN/m².' });
  out.push({ id: 'offen', st: 'ok', t: 'Offene Seiten frei', d: 'Wände nur an den Nachbargrenzen, Gangseiten vorne und rechts bleiben offen.' });
  return { list: out, bad };
}

function autoFit() {
  const P = HALL ? HALL.stand.props : {}; const maxH = P.MaxBauhoehe || 4.0;
  const before = rules().list.filter(r => r.st === 'bad').length;
  S.adapted = true;
  S.items.forEach(i => { if (i.cat === 'pylon') i.h = maxH - (S.podest ? 0.1 : 0); });
  // Traverse auf das Abhängeraster setzen
  const rig = HALL ? HALL.rig : [];
  S.items.filter(i => i.cat === 'traverse').forEach(t => {
    let best = null;
    rig.forEach(a => rig.forEach(b => { if (Math.abs(b.lx - a.lx - 4) < 0.05 && Math.abs(b.lz - a.lz) < 0.05 && a.lx >= 0 && b.lx <= S.stand.W && a.lz > 0 && a.lz < S.stand.D) { const c = { x: (a.lx + b.lx) / 2, z: a.lz }; const d = Math.hypot(c.x - t.x, c.z - t.z); if (!best || d < best.d) best = { ...c, d }; } }));
    if (best) { t.x = best.x; t.z = best.z; t.r = 0; }
  });
  // Bauteile neu verteilen, wichtige zuerst
  const prio = ['ledwand', 'exponat', 'theke', 'bar', 'pylon', 'tisch', 'lounge', 'display', 'stehtisch', 'prospekt', 'pflanze'];
  const order = S.items.filter(i => !CAT[i.cat].hang).sort((a, b) => prio.indexOf(a.cat) - prio.indexOf(b.cat));
  const placed = [], dropped = [];
  for (const it of order) {
    if (hit(it, placed)) { if (!freeSpot(it, placed)) { dropped.push(it); continue; } }
    placed.push(it);
  }
  S.items = S.items.filter(i => !dropped.includes(i));
  const after = rules().list.filter(r => r.st === 'bad').length;
  toast(`<b>Angepasst:</b> ${before} Verstöße → ${after}. ` + (dropped.length ? dropped.map(i => CAT[i.cat].name).join(', ') + ' passt nicht mehr und wurde entfernt.' : 'Alle Bauteile haben Platz gefunden.'));
}

/* ---------------- Stückliste und Packstücke ---------------- */
function structure() {
  const W = S.stand.W, D = S.stand.D;
  const sides=({Reihenstand:2,Kopfstand:0,Inselstand:0})[S.layoutType]??1, rear=S.layoutType!=='Inselstand';
  const walls = rear*Math.ceil(W) + sides*Math.ceil(D) + (S.cabin ? 4 : 0);
  const graphics = rear*(W - (S.cabin ? 2.2 : 0)) * 2.8 + (sides?1:0)*(D - (S.cabin ? 1.7 : 0)) * 2.8;
  return { walls, graphics, area: W * D, spots: rear?(Math.floor((W - 1) / 1.5) + 1):0 };
}
function bom() {
  const st = structure(), rows = [];
  const add = (grp, art, qty, unit, src, kg) => rows.push({ grp, art, qty, unit, src, kg });
  if (S.podest) { add('Boden', 'Podestplatte 1000 × 1000 × 100 mm', Math.ceil(st.area), 'Stk', 'Lager', Math.ceil(st.area) * 15); add('Boden', 'Abschlusskante Alu mit Rampe', S.stand.W + S.stand.D, 'm', 'Lager', (S.stand.W + S.stand.D) * 1.5); }
  add('Boden', 'Teppich Rips (Messe-Service)', st.area, 'm²', 'Messe', 0);
  add('Wände', 'Systemwand Alu 1000 × 3000 mm', st.walls, 'Stk', 'Lager', st.walls * 19);
  if (S.cabin) add('Wände', 'Kabinentür 900 mm mit Schloss', 1, 'Stk', 'Lager', 28);
  add('Grafik', 'Textildruck mit Keder, B1', st.graphics, 'm²', 'Neu', st.graphics * 0.35);
  add('Elektro', 'LED-Strahler 30 W auf Wandkopf', st.spots, 'Stk', 'Lager', st.spots * 1.2);
  add('Elektro', 'Unterverteilung 32 A mit FI', 1, 'Stk', 'Lager', 18);
  add('Elektro', 'Kabel H07RN-F 3G2,5', 60, 'm', 'Lager', 9);
  colsIn().forEach(() => S.adapted && add('Wände', 'Stützenverkleidung 900 × 900 × 3200 mit 4 Displays', 1, 'Satz', 'Neu', 140));
  S.items.forEach(it => { const c = CAT[it.cat]; c.parts.forEach(([a, q, u]) => add(c.name, a, q, u, c.src, 0)); rows[rows.length - 1].kg = c.pk.reduce((s, p) => s + p[4], 0); });
  // gleiche Zeilen zusammenfassen
  const m = new Map();
  rows.forEach(r => { const k = r.grp + '|' + r.art; const x = m.get(k); if (x) { x.qty += r.qty; x.kg += r.kg; } else m.set(k, { ...r }); });
  return [...m.values()];
}
function boxes() {
  const st = structure(), out = []; let u = 0; const cnt = {};
  const push = (label, l, w, h, kg, fl, ph, cat) => { cnt[label] = (cnt[label] || 0) + 1; out.push({ uid: ++u, label, n: cnt[label], l, w, h, kg, fl, ph, cat }); };
  push('Werkzeug-Gitterbox', 1.2, 0.8, 0.97, 220, '', 1, 'werkzeug');
  push('Elektro + Licht', 1.2, 0.8, 0.8, 110, '', 1, 'elektro');
  if (S.podest) { for (let i = 0; i < Math.ceil(st.area / 12); i++) push('Podestplatten-Palette', 1.2, 0.8, 1.1, 205, 's', 1, 'boden'); push('Podestkanten Alu', 3.05, 0.25, 0.2, 30, 's', 1, 'boden'); }
  for (let i = 0; i < Math.ceil(st.walls / 10); i++) push('Wandgestell', 2.6, 1.1, 1.25, Math.min(10, st.walls - i * 10) * 19 + 45, '', 2, 'wand');
  push('Textilgrafiken', 1.2, 0.6, 0.6, Math.round(st.graphics * 0.35) + 8, 'f', 4, 'grafik');
  if (S.adapted && colsIn().length) push('Stützenverkleidung', 1.6, 1.0, 0.5, 140, '', 2, 'stuetze');
  S.items.forEach(it => {
    const c = CAT[it.cat];
    if (it.cat === 'exponat' && S.exhibitOwn) return;
    c.pk.forEach(p => push(p[0], p[1], p[2], p[3], p[4], p[5], c.ph, it.cat));
  });
  return out;
}

/* ---------------- Logistik-Zwilling ---------------- */
let LP = null, lastVeh = null, lpTimer = 0;
function planLoad() {
  const b = boxes();
  const opt = S.deck ? { deck: true, deckY: 1.3, deckX: 2.4 } : {};
  let p = window.PACK.plan(b, opt);
  if (S.strat !== 'auto' && !p.multi) {
    const st = window.PACK.STRATS.find(s => s.id === S.strat);
    const r = window.PACK.packOne(b, p.veh, st, opt);
    p = { ...p, loads: [r] };
  }
  p.boxes = b; p.opt = opt;
  return p;
}
function refreshLogistics(reason) {
  clearTimeout(lpTimer);
  lpTimer = setTimeout(() => {
    LP = planLoad();
    const v = LP.multi ? LP.loads.length + ' × ' + LP.veh.name : LP.veh.name;
    const L = LP.loads[S.loadIdx||0]||LP.loads[0];
    if (S.modelled) {
      $('#lmVeh').textContent = v;
      $('#lmVol').style.width = Math.min(100, L.vol / (L.V.L * L.V.B * L.V.H) * 100) + '%';
      $('#lmKg').style.width = Math.min(100, L.kg / L.V.kg * 100) + '%';
      $('#lmTxt').textContent = nf(L.vol / (L.V.L * L.V.B * L.V.H) * 100) + ' % Volumen · ' + nf(L.kg / L.V.kg * 100) + ' % Nutzlast · ' + LP.boxes.length + ' Packstücke';
      if (lastVeh && lastVeh !== v) {
        const up = VEH.findIndex(x => x.name === LP.veh.name) > VEH.findIndex(x => lastVeh.includes(x.name));
        const msg = `${reason ? esc(reason) + ' → ' : ''}${up ? 'passt nicht mehr in ' + esc(lastVeh) : 'passt jetzt wieder in ein kleineres Fahrzeug'}: <b>${esc(v)}</b>`;
        S.vlog.unshift({ t: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }), m: msg.replace(/<[^>]+>/g, '') });
        S.vlog = S.vlog.slice(0, 8);
        toast('Logistik-Zwilling: ' + msg);
        $('#lm').classList.remove('flash'); void $('#lm').offsetWidth; $('#lm').classList.add('flash');
      }
      lastVeh = v;
    } else {
      $('#lmVeh').textContent = 'Logistik-Zwilling wartet auf das 3D-Modell'; $('#lmTxt').textContent = ''; $('#lmVol').style.width = '0'; $('#lmKg').style.width = '0';
    }
    if (['logistik', 'grob', 'stueckliste','tour','montage'].includes(S.step)) renderPanel();
    if (['logistik','tour'].includes(S.step)) build3d();
  }, 120);
}

/* ---------------- Marke ---------------- */
function logoSVG(v, b = S.brand, dark = false) {
  if (v === 'img') { const u = b.img && API.media?.url(b.img); return u ? `<img class="ulogo" src="${u}" alt="${esc(b.name)}">` : logoSVG(0, b, dark); }
  const fg = dark ? '#fff' : b.c1, a = b.c2, name = esc(b.name), sub = esc(b.sub);
  if(info(b).path && v===b.logo)return `<svg viewBox="0 0 240 90"><path transform="translate(5 12)" fill="${a}" d="${info(b).path}"/><text x="78" y="52" font-family="Arial" font-weight="900" font-size="${Math.min(28,220/name.length)}" fill="${fg}">${name}</text><text x="78" y="70" font-family="Arial" font-size="12" fill="${fg}">${sub}</text></svg>`;
  if (v === 0) return `<svg viewBox="0 0 240 90"><rect x="10" y="22" width="8" height="46" fill="${a}"/><text x="28" y="56" font-family="Archivo,Arial Black,Arial" font-weight="900" font-size="34" fill="${fg}" letter-spacing="1">${name}</text><text x="29" y="76" font-family="Arial" font-size="12" fill="${fg}" opacity=".8">${sub}</text></svg>`;
  if (v === 1) { let teeth = ''; for (let i = 0; i < 10; i++) { const r = i * 36; teeth += `<rect x="38" y="15" width="10" height="12" fill="${a}" transform="rotate(${r} 43 45)"/>`; } return `<svg viewBox="0 0 240 90">${teeth}<circle cx="43" cy="45" r="22" fill="${a}"/><circle cx="43" cy="45" r="9" fill="${dark ? b.c1 : '#fff'}"/><text x="78" y="52" font-family="Arial Black,Arial" font-weight="900" font-size="28" fill="${fg}">${name}</text><text x="79" y="70" font-family="Arial" font-size="12" fill="${fg}" opacity=".8">${sub}</text></svg>`; }
  return `<svg viewBox="0 0 240 90"><rect x="10" y="12" width="66" height="66" rx="8" fill="${b.c1}"/><path d="M28 26v38M28 45l22-19M34 40l18 24" stroke="${a}" stroke-width="8" fill="none" stroke-linecap="square"/><text x="88" y="50" font-family="Arial Black,Arial" font-weight="900" font-size="26" fill="${fg}">${name}</text><text x="89" y="68" font-family="Arial" font-size="12" fill="${fg}" opacity=".8">${sub}</text></svg>`;
}
function drawLogo(g, x, y, h, dark) {
  const b = S.brand, fg = dark ? '#ffffff' : b.c1, a = b.c2, v = b.logo, s = h / 90;
  if (v === 'img') { const im = b.img && API.media?.img(b.img); if (im) { const r = (im.naturalWidth / im.naturalHeight) || 3, ih = h * 0.78, iw = Math.min(ih * r, h * 2.6), ih2 = iw / r, pad = h * 0.08; g.save(); if (dark) { g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect ? g.roundRect(x - pad, y + (h - ih2) / 2 - pad, iw + 2 * pad, ih2 + 2 * pad, pad) : g.rect(x - pad, y + (h - ih2) / 2 - pad, iw + 2 * pad, ih2 + 2 * pad); g.fill(); } g.drawImage(im, x, y + (h - ih2) / 2, iw, ih2); g.restore(); return iw; } }
  g.save(); g.translate(x, y); g.scale(s, s);
  if(info(b).path){g.fillStyle=a;g.save();g.translate(5,12);g.fill(new Path2D(info(b).path));g.restore();}
  else if (v === 0) { g.fillStyle = a; g.fillRect(10, 22, 8, 46); }
  else if (v === 1) { g.fillStyle = a; for (let i = 0; i < 10; i++) { g.save(); g.translate(43, 45); g.rotate(i * Math.PI / 5); g.fillRect(-5, -30, 10, 12); g.restore(); } g.beginPath(); g.arc(43, 45, 22, 0, 7); g.fill(); g.fillStyle = dark ? b.c1 : '#fff'; g.beginPath(); g.arc(43, 45, 9, 0, 7); g.fill(); }
  else { g.fillStyle = b.c1; g.fillRect(10, 12, 66, 66); g.strokeStyle = a; g.lineWidth = 8; g.beginPath(); g.moveTo(28, 26); g.lineTo(28, 64); g.moveTo(28, 45); g.lineTo(50, 26); g.moveTo(34, 40); g.lineTo(52, 64); g.stroke(); }
  const tx = info(b).path?78:v === 0 ? 28 : v === 1 ? 78 : 88;
  g.fillStyle = fg; g.font = `900 ${v === 0 ? 34 : v === 1 ? 28 : 26}px "Arial Black", Arial, sans-serif`; g.textBaseline = 'alphabetic'; g.fillText(b.name, tx, v === 0 ? 56 : 51,234-tx);
  g.globalAlpha = 0.85; g.font = '12px Arial, sans-serif'; g.fillText(b.sub, tx + 1, v === 0 ? 76 : 69,234-tx); g.restore();
  return 240 * s;
}
const info=b=>window.clientDesign(b);
function brandDraw(c, kind) {
  const g = c.getContext('2d'), w = c.width, h = c.height, b = S.brand;
  const lin = (c1, c2, x1 = 0, y1 = 0, x2 = w, y2 = h) => { const gr = g.createLinearGradient(x1, y1, x2, y2); gr.addColorStop(0, c1); gr.addColorStop(1, c2); return gr; };
  if (kind === 'wall') {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = lin(b.c1, shade(b.c1, -0.35)); g.fillRect(0, 0, w * 0.62, h);
    g.fillStyle = b.c2; g.beginPath(); g.moveTo(w * 0.62, 0); g.lineTo(w * 0.66, 0); g.lineTo(w * 0.56, h); g.lineTo(w * 0.52, h); g.fill();
    g.fillStyle = lin(b.c1, shade(b.c1, -0.35)); g.beginPath(); g.moveTo(w * 0.6, 0); g.lineTo(w * 0.62, 0); g.lineTo(w * 0.52, h); g.lineTo(w * 0.5, h); g.fill();
    const lh = Math.min(h * 0.28, w * 0.18); drawLogo(g, w * 0.04, h * 0.12, lh, true);
    g.fillStyle = '#ffffff'; g.font = `600 ${h * 0.07}px Arial, sans-serif`; g.fillText(info(b).headline, w * 0.05, h * 0.62,w*.46);
    g.font = `400 ${h * 0.05}px Arial, sans-serif`; g.globalAlpha = 0.8; g.fillText(info(b).product, w * 0.05, h * 0.72,w*.46); g.globalAlpha = 1;
    for (let i = 0; i < 5; i++) { g.strokeStyle = b.c1; g.globalAlpha = 0.08 + i * 0.03; g.lineWidth = h * 0.02; g.beginPath(); g.arc(w * 0.86, h * 0.55, h * (0.12 + i * 0.08), 0, 7); g.stroke(); }
    g.globalAlpha = 1;
  } else if (kind === 'side') {
    g.fillStyle = '#f4f5f7'; g.fillRect(0, 0, w, h);
    g.fillStyle = b.c1; g.fillRect(0, h * 0.82, w, h * 0.18);
    g.fillStyle = b.c2; g.fillRect(0, h * 0.8, w, h * 0.02);
    for (let i = 0; i < 3; i++) { const cx = w * (0.2 + i * 0.3), cy = h * 0.42, r = Math.min(w * 0.11, h * 0.22); g.fillStyle = lin(shade(b.c1, 0.5), b.c1, cx - r, cy - r, cx + r, cy + r); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `700 ${r * 0.32}px Arial`; g.textAlign = 'center'; g.fillText(info(b).tags[i], cx, cy + r * 0.1); }
    g.textAlign = 'left';
  } else if (kind === 'counter') {
    g.fillStyle = b.c1; g.fillRect(0, 0, w, h); g.fillStyle = b.c2; g.fillRect(0, h * 0.9, w, h * 0.1);
    drawLogo(g, w * 0.08, h * 0.18, h * 0.62, true);
  } else if (kind === 'pylon') {
    g.fillStyle = lin(b.c1, shade(b.c1, -0.4), 0, 0, 0, h); g.fillRect(0, 0, w, h);
    g.save(); g.translate(w * 0.5, h * 0.1); g.rotate(Math.PI / 2); drawLogo(g, 0, -w * 0.42, w * 0.84, true); g.restore();
    g.fillStyle = b.c2; g.fillRect(0, h * 0.94, w, h * 0.06);
  } else if (kind === 'banner') {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = b.c1; g.fillRect(0, h * 0.86, w, h * 0.14);
    const lw = 240 * (h * 0.7) / 90; drawLogo(g, (w - lw) / 2, h * 0.08, h * 0.7, false);
  } else if (kind === 'led' || kind === 'screen') {
    g.fillStyle = lin('#0a1730', b.c1); g.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * (kind === 'led' ? 0.42 : 0.4), r = Math.min(w, h) * 0.26;
    if(info(b).path){g.save();g.translate(cx-r,cy-r);g.scale(r/32,r/32);g.fillStyle=b.c2;g.fill(new Path2D(info(b).path));g.restore()}else{
    g.fillStyle = shade(b.c1, 0.25); g.fillRect(cx - r * 1.4, cy - r * 0.5, r * 1.6, r); g.fillStyle = '#b9c2cc'; g.fillRect(cx + r * 0.2, cy - r * 0.6, r * 0.9, r * 1.2);
    for (let i = 0; i < 6; i++) { g.fillStyle = shade(b.c1, 0.4); g.fillRect(cx - r * 1.35 + i * r * 0.26, cy - r * 0.56, r * 0.05, r * 1.12); }}
    g.fillStyle = '#fff'; g.font = `700 ${Math.min(w, h) * 0.1}px Arial`; g.textAlign = 'center'; g.fillText(info(b).product, cx, h * 0.8,w*.92); g.font = `${Math.min(w, h) * 0.05}px Arial`; g.fillText(b.name, cx, h * 0.88,w*.92);
    g.fillStyle = b.c2; g.fillRect(0, h - 6, w, 6); g.textAlign = 'left';
  }
}
function shade(hex, p) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = v => Math.max(0, Math.min(255, Math.round(p < 0 ? v * (1 + p) : v + (255 - v) * p))); return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join(''); }

/* ---------------- Zonen ---------------- */
function zones() {
  const sx = S.stand.W / 10, sz = S.stand.D / 8;
  return [['Lager', 0.1, 0.1, 2.15, 1.65, '#9aa1a9'], ['Bar', 2.3, 0.6, 4.6, 2.0, '#c49a00'], ['Markenwand', 4.0, 0.2, 7.2, 1.2, '#8a4fd1'], ['Besprechung', 7.6, 0.4, 10, 5.0, '#2f6fb0'], ['Lounge', 0.3, 2.6, 3.1, 6.0, '#0f8a8a'], ['Exponat', 3.6, 2.6, 6.6, 5.6, '#ff4f00'], ['Empfang', 6.4, 6.0, 10, 8, '#e4002b'], ['Begegnung', 0.3, 6.1, 6.2, 8, '#6b7a3a']]
    .map(([name, x0, z0, x1, z1, col]) => ({ name, x0: x0 * sx, z0: z0 * sz, x1: x1 * sx, z1: z1 * sz, col }));
}

/* ---------------- Technik ---------------- */
function tech() {
  const st = structure();
  const rows = [['Wandstrahler LED', st.spots, 30], ['Kabinenlicht und Steckdose', S.cabin ? 1 : 0, 300]];
  const cnt = {}; S.items.forEach(i => { cnt[i.cat] = (cnt[i.cat] || 0) + 1; });
  Object.entries(cnt).forEach(([k, n]) => { if (CAT[k].W && k !== 'exponat') rows.push([CAT[k].name, n, CAT[k].W]); });
  if (S.adapted && colsIn().length) rows.push(['Displays Stützenverkleidung', 4, 120]);
  const sum = rows.reduce((s, r) => s + r[1] * r[2], 0);
  const gz = 0.7, need = sum * gz / 1000;
  const tier = POWER_TIERS.find(t => t >= need) || 30;
  const ex = cnt.exponat || 0, lan = S.items.filter(i => CAT[i.cat].lan).length + (S.adapted && colsIn().length ? 1 : 0);
  const rig = S.items.filter(i => i.cat === 'traverse').length * 2;
  return { rows, sum, gz, need, tier, ex, lan, water: !!cnt.bar, fridge: !!cnt.bar, rig, lux: Math.round(st.spots * 30 * 90 / st.area * 0.6 + 280) };
}
function orderQty(id) {
  const t = tech(), area = S.stand.W * S.stand.D;
  return { genehm: 1, strom: 1, dauer: t.fridge ? 1 : 0, cee: t.ex && !S.exhibitOwn ? 1 : t.ex, wasser: t.water ? 1 : 0, lan: t.lan ? 1 : 0, rigg: t.rig, teppich: area, stapler: t.ex ? 2 : 0, leergut: Math.ceil((LP ? LP.loads[0].vol : 20) * 0.6), zeitfenster: LP ? LP.loads.length * 2 : 2, ausweis: S.brief.staff, reinigung: area * 3, entsorgung: 3 }[id] || 0;
}
function orderPrice(s) { if (s.id === 'strom') return POWER_PRICE[tech().tier]; return s.price; }

/* ---------------- Kosten ---------------- */
function costs(W = S.stand.W, D = S.stand.D) {
  const area = W * D;
  const st = structure();
  const fl = { 'Standmiete und Nebenkosten': area * 214 + area * 0.6 + 1150 };
  fl['Messe-Services'] = SERV.reduce((s, x) => s + orderQty(x.id) * orderPrice(x), 0);
  const itemsP = S.items.reduce((s, i) => s + CAT[i.cat].price, 0);
  fl['Standbau und Ausstattung'] = itemsP + st.walls * 45 + (S.podest ? area * 28 : 0) + st.graphics * 38 + st.spots * 18 + (S.adapted && colsIn().length ? 2200 : 0) + 3800;
  fl['Montage Auf- und Abbau'] = 4 * 10 * 58 * 4.5;
  const L = LP ? LP.loads.length : 1, v = LP ? LP.veh : VEH[2];
  fl['Transport und Logistik'] = L * (FAIR.distanceKm * 4 * v.eur + 2 * 180) + orderQty('stapler') * 185;
  fl['Reisekosten Team'] = 4 * 5 * 139 + 4 * 2 * FAIR.distanceKm * 0.3;
  return fl;
}

/* ---------------- Prozessleiste ---------------- */
function rail() {
  if (HOOK.rail) return HOOK.rail();
  const SHORT = { szenarien: 'Szenarien', varianten: 'Varianten', praesentation: 'Präsentation', feedback: 'Feedback', komponenten: 'Komponenten', tour: 'Fahrer & Route', montage: 'Montage', vorort: 'Vor Ort' };
  $('#rail').innerHTML = `<div class="ph" style="--c:var(--acc)"><b>Überblick</b><div><a href="#start" class="map ${S.step === 'start' ? 'on' : ''}">Projekte</a><a class="ppStart" id="ppLink" href="#praesentation-kunden">Kundenpräsentation</a><a href="#cockpit" class="map ${S.step === 'cockpit' ? 'on' : ''}">Cockpit</a><a href="#prozess" class="map ${S.step === 'prozess' ? 'on' : ''}">Prozess</a></div></div>` +
    PHASES.map(p => `<div class="ph" style="--c:${p.color}"><b>${esc(p.name)}</b><div>${STEPS.filter(s => s.ph === p.id).map(s => `<a href="#${s.id}" class="${S.step === s.id ? 'on' : ''} ${S.done[s.id] ? 'done' : ''}"><i></i>${esc(SHORT[s.id] || s.title.split(' & ')[0].replace('Fotorealistische Visualisierung', 'Fotorealistisch').replace('Technische Anforderungen', 'Technik').replace('Service-Bestellungen', 'Bestellungen').replace('Anpassung an Platzvorgaben', 'Anpassung').replace('IFC-Import der Hallendaten', 'IFC-Import').replace('Standanmeldung beim Veranstalter', 'Standanmeldung').replace('3D-Grobplan (schematisch)', '3D-Grobplan').replace('Kundenabstimmung', 'Freigabe'))}</a>`).join('')}</div></div>`).join('');
  const on = $('#rail a.on'); on && on.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/* ---------------- Schrittkopf ---------------- */
function head(s) {
  const p = PHASES.find(x => x.id === s.ph), i = STEPS.indexOf(s);
  return `<div class="sh"><div class="ph" style="--c:${p.color}"><i></i>${esc(p.name)} · Schritt ${i + 1} von ${STEPS.length} · ${esc(fdw(s.wk))}</div><h1>${esc(s.title)}</h1><p class="lead">${esc(s.what)}</p></div>
  <div class="io"><div><b>Eingang</b>${esc(s.inp)}</div><div><b>Ergebnis</b>${esc(s.out)}</div><div><b>Beteiligt</b>${[s.lane, ...s.also].map(l => esc(LANES[l])).join(', ')}</div></div>
  <h2>So unterstützt das System</h2><ul class="help">${s.help.map(([l, t]) => `<li><span class="lv ${l}">${{ A: 'automatisch', K: 'KI-assistiert', M: 'geführt' }[l]}</span><span>${esc(t)}</span></li>`).join('')}</ul>`;
}
function foot(s) {
  const i = STEPS.indexOf(s), p = STEPS[i - 1], n = STEPS[i + 1];
  return `<div class="nav">${p ? `<a class="btn" href="#${p.id}">← ${esc(p.title)}</a>` : '<span></span>'}${n ? `<a class="btn pri" href="#${n.id}" data-act="next">${esc(n.title)} →</a>` : `<a class="btn pri" href="#prozess">Zur Prozesslandkarte</a>`}</div>`;
}

/* ---------------- Schritte ---------------- */
const V3 = {}; // 3D-Spezifikation je Schritt
const P = {};

P.prozess = () => {
  const lw = 132, cw = 150, top = 46, lh = 78, W = lw + STEPS.length * cw + 20, H = top + LANES.length * lh + 52;
  const col = s => lw + STEPS.indexOf(s) * cw + 8;
  let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Prozesslandkarte mit ${STEPS.length} Schritten in ${LANES.length} Rollen" font-family="Geist, Arial, sans-serif">`;
  LANES.forEach((l, i) => { svg += `<rect x="0" y="${top + i * lh}" width="${W}" height="${lh}" fill="${i % 2 ? 'var(--sunk)' : 'var(--card)'}"/><text x="12" y="${top + i * lh + lh / 2 + 5}" font-size="13" font-weight="600" fill="var(--ink)">${esc(l)}</text>`; });
  PHASES.forEach(p => { const st = STEPS.filter(s => s.ph === p.id); const x0 = col(st[0]) - 4, x1 = col(st[st.length - 1]) + cw - 12; svg += `<rect x="${x0}" y="8" width="${x1 - x0}" height="28" rx="6" fill="${p.color}"/><text x="${x0 + 10}" y="27" font-size="13" font-weight="600" fill="#fff">${esc(p.name)}</text>`; });
  // Logistik-Zwilling
  const g0 = STEPS.find(s => s.id === 'grob'), g1 = STEPS.find(s => s.id === 'logistik'), ly = top + 4 * lh + lh / 2;
  svg += `<line x1="${col(g0) + 66}" y1="${ly}" x2="${col(g1)}" y2="${ly}" stroke="#ff4f00" stroke-width="3" stroke-dasharray="7 6"/><text x="${col(g0) + 76}" y="${ly - 10}" font-size="12" fill="var(--acc-ink)">Logistik-Zwilling rechnet bei jeder Änderung das Fahrzeug neu</text>`;
  STEPS.forEach((s, i) => {
    const x = col(s), y = top + s.lane * lh + 13, c = PHASES.find(p => p.id === s.ph).color;
    s.also.forEach(l => { const yy = top + l * lh + lh / 2; svg += `<line x1="${x + 66}" y1="${y + 26}" x2="${x + 66}" y2="${yy}" stroke="${c}" stroke-width="1.5" stroke-dasharray="2 4"/><circle cx="${x + 66}" cy="${yy}" r="5" fill="var(--card)" stroke="${c}" stroke-width="2"/>`; });
    if (i < STEPS.length - 1) { const n = STEPS[i + 1], nx = col(n), ny = top + n.lane * lh + 13; svg += `<path d="M${x + 132} ${y + 26} H${x + 141} V${ny + 26} H${nx - 2}" fill="none" stroke="var(--mute)" stroke-width="1.5" marker-end="url(#ar)"/>`; }
  });
  STEPS.forEach(s => {
    const x = col(s), y = top + s.lane * lh + 13, c = PHASES.find(p => p.id === s.ph).color;
    const words = s.title.split(' '); let l1 = '', l2 = '';
    words.forEach(w => { if ((l1 + ' ' + w).trim().length <= 17 && !l2) l1 = (l1 + ' ' + w).trim(); else l2 = (l2 + ' ' + w).trim(); });
    if (l2.length > 19) l2 = l2.slice(0, 18) + '…';
    const auto = s.help.filter(h => h[0] !== 'M').length / s.help.length;
    svg += `<a href="#${s.id}"><rect class="node" x="${x}" y="${y}" width="132" height="52" rx="7" fill="var(--card)" stroke="${S.step === s.id ? '#ff4f00' : c}" stroke-width="${S.done[s.id] ? 2.5 : 1.5}"/><rect x="${x}" y="${y}" width="5" height="52" rx="2" fill="${c}"/>
      <text x="${x + 12}" y="${y + 20}" font-size="12.5" font-weight="600" fill="var(--ink)">${esc(l1)}</text><text x="${x + 12}" y="${y + 35}" font-size="12.5" font-weight="600" fill="var(--ink)">${esc(l2)}</text>
      <rect x="${x + 12}" y="${y + 42}" width="80" height="4" rx="2" fill="var(--sunk)"/><rect x="${x + 12}" y="${y + 42}" width="${80 * auto}" height="4" rx="2" fill="#ff4f00"/>${S.done[s.id] ? `<circle cx="${x + 120}" cy="${y + 12}" r="6" fill="var(--ok)"/>` : ''}</a>`;
  });
  svg += `<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--mute)"/></marker></defs>`;
  svg += `<text x="${lw}" y="${H - 18}" font-size="12" fill="var(--mute)">Kreise = beteiligte Rolle · oranger Balken im Schritt = Anteil automatisch oder KI-assistiert · Klick öffnet den Schritt</text></svg>`;
  const lv = { A: 0, K: 0, M: 0 }; STEPS.forEach(s => s.help.forEach(h => lv[h[0]]++)); const tot = lv.A + lv.K + lv.M;
  const done = Object.keys(S.done).length;
  return `<div class="map-head"><div><div class="sh"><div class="ph" style="--c:var(--acc)"><i></i>Messeplanung, Messebau und Messelogistik in einem Modell</div>
    <h1>Von der Anfrage bis zur E-Rechnung: ein durchgängiger Prozess</h1>
    <p class="lead">${STEPS.length} Schritte in ${PHASES.length} Phasen, sechs Beteiligte. Ein 3D-Modell wächst von der Zonierung über den fotorealistischen Entwurf bis zum IFC-geprüften Stand. Parallel rechnet ein Logistik-Zwilling bei jedem neuen Tisch und jeder Pflanze aus, ob die Ladung noch ins Fahrzeug passt. Nach Transport, Aufbau und Messe holt das Team das Feedback des Kunden ein, und die Abrechnung endet mit Nachkalkulation und E-Rechnung.</p></div>
    <div class="row"><a class="btn pri" href="#anfrage">Demo starten: Anfrage öffnen</a><a class="btn" href="#logistik">Direkt zur Ladeplanung</a><button class="btn" data-act="reset">Demo zurücksetzen</button></div></div>
    <div><div class="big"><div><b>${STEPS.length}</b><small>Prozessschritte</small></div><div class="acc"><b>${Math.round((lv.A + lv.K) / tot * 100)} %</b><small>der Teilaufgaben automatisch oder KI-assistiert</small></div><div><b>${done}</b><small>Schritte erledigt</small></div></div>
    <div class="bar"><span>automatisch</span><span class="t"><i style="width:${lv.A / tot * 100}%"></i></span><span>${lv.A}</span></div>
    <div class="bar"><span>KI-assistiert</span><span class="t"><i class="acc" style="width:${lv.K / tot * 100}%"></i></span><span>${lv.K}</span></div>
    <div class="bar"><span>geführt manuell</span><span class="t"><i style="width:${lv.M / tot * 100}%;opacity:.4"></i></span><span>${lv.M}</span></div></div></div>
  <div class="map-wrap">${svg}</div>
  <div class="legend">${PHASES.map(p => `<span><i style="background:${p.color}"></i>${esc(p.name)}</span>`).join('')}</div>
  <h2>Wie das Modell wächst</h2>
  <div class="grid2">${[['konzept', 'Zonen auf der Wunschfläche 10 × 8 m'], ['grob', 'Schematisches 3D aus Katalogbauteilen'], ['foto', 'Fotorealistisch mit Licht und Grafik'], ['zuteilung', 'Zuteilung 9 × 7 m: was nicht mehr passt'], ['ifc', 'Halle aus IFC: Stütze, Schächte, Rigging'], ['anpassung', 'Regelkonform angepasst'], ['stueckliste', 'Stückliste und Packstücke'], ['logistik', 'Ladeplan im Fahrzeug']].map(([id, t]) => `<a class="card" href="#${id}" style="text-decoration:none;color:inherit"><b>${esc(STEPS.find(s => s.id === id).title)}</b><br><small>${esc(t)}</small></a>`).join('')}</div>
  <p class="note">Beispielprojekt: Kunde, Messe „MOTION.TEC 2027“, Preise, Fristen und Hallendaten sind erfunden. Werte zur NürnbergMesse sind exemplarisch und vor einem echten Projekt gegen die aktuellen Technischen Richtlinien und Serviceunterlagen zu prüfen.</p>`;
};

P.anfrage = s => {
  let mail = esc(MAIL);
  if (S.extracted) EXTRACT.forEach(e => { mail = mail.replace(esc(e[3]), `<mark>${esc(e[3])}</mark>`); });
  return head(s) + `<h2>Eingang</h2><div class="mail">${mail}</div>
  <div class="row" style="margin-top:10px">${S.extracted ? '' : '<button class="btn pri" data-act="extract">Anfrage auslesen</button>'}</div>
  ${S.extracted ? `<h2>Erkannte Eckdaten</h2><div class="scroll"><table class="stack"><thead><tr><th>Feld</th><th>Wert</th><th class="n">Sicherheit</th></tr></thead><tbody>${EXTRACT.map(e => `<tr><td>${esc(e[0])}</td><td>${esc(e[1])}</td><td class="n"><span class="tag ${e[2] > 0.9 ? 'ok' : 'warn'}">${nf(e[2] * 100)} %</span></td></tr>`).join('')}</tbody></table></div>
  <p class="note tip">Werte unter 90 % markiert das System zur Bestätigung im Kundengespräch.</p>
  <h2>Machbarkeit</h2><div class="checks">
   <div class="ck ok"><i>✓</i><div><b>Bestandskunde im CRM</b><br>Zwei frühere Projekte (2025, 2026). Systemwände, Theke und Kaffeebar liegen im Lager und können wiederverwendet werden.</div></div>
   <div class="ck ok"><i>✓</i><div><b>Werkstatt KW 44–46</b><br>Auslastung 71 %, Fertigung Pylon und Grafik möglich.</div></div>
   <div class="ck warn"><i>!</i><div><b>Montageteams KW 47</b><br>Auslastung 88 % – zwei parallele Aufbauten in Nürnberg und Düsseldorf. Team B einplanen.</div></div>
   <div class="ck ok"><i>✓</i><div><b>Budget</b><br>95.000 € liegen im Benchmark für 80 m² Eckstand mit Exponat (82.000–110.000 €).</div></div></div>
  <div class="row"><button class="btn ${S.done.anfrage ? '' : 'pri'}" data-act="accept">${S.done.anfrage ? 'Auftrag angelegt ✓' : 'Projekt anlegen und Auftrag bestätigen'}</button></div>` : ''}` + foot(s);
};
V3.anfrage = () => ({ empty: true, W: API.cur().W, D: API.cur().D, hint: 'Noch keine Geometrie. Nach dem Briefing entsteht die Wunschfläche.' });

P.briefing = s => {
  const b = S.brief, cnt = c => S.items.filter(i => i.cat === c).length;
  const parts = [['Exponat mit Umlauf', 12.2], ['Besprechung (' + b.meet + ' Tische)', b.meet * 4.5], ['Empfang und Theke', 5], ['Lager und Garderobe', 3.2]];
  if (b.lounge) parts.push(['Lounge', 5.5]); if (b.bar) parts.push(['Kaffeebar', 4]);
  const net = parts.reduce((s, p) => s + p[1], 0), traffic = net * 0.4, tot = net + traffic;
  parts.push(['Verkehrsfläche 40 %', traffic]);
  const mx = Math.max(...parts.map(p => p[1]));
  return head(s) + `<h2>Briefing</h2><div class="grid2">
   <label class="f">Parallele Gespräche<input id="b-meet" type="number" min="0" max="6" value="${b.meet}" data-k="brief.meet"></label>
   <label class="f">Standpersonal je Tag<input id="b-staff" type="number" min="2" max="20" value="${b.staff}" data-k="brief.staff"></label>
   <label class="f">Budget netto (€)<input id="b-budget" type="number" step="1000" value="${b.budget}" data-k="brief.budget"></label>
   <div><label class="c"><input id="b-lounge" type="checkbox" ${b.lounge ? 'checked' : ''} data-k="brief.lounge"> Lounge-Ecke</label><label class="c"><input id="b-bar" type="checkbox" ${b.bar ? 'checked' : ''} data-k="brief.bar"> Kaffeebar mit Wasser</label><label class="c"><input id="b-podest" type="checkbox" ${S.podest ? 'checked' : ''} data-k="podest"> Podest 10 cm (Kabel unsichtbar)</label></div></div>
  <h2>Flächenbedarf: ${m2(tot)}</h2>${parts.map(p => `<div class="bar"><span>${esc(p[0])}</span><span class="t"><i style="width:${p[1] / mx * 100}%"></i></span><span>${m2(p[1])}</span></div>`).join('')}
  <div class="big"><div class="acc"><b>${nf(Math.ceil(tot / 5) * 5)} m²</b><small>Empfehlung für die Anmeldung</small></div><div><b>${API.cur().W} × ${API.cur().D} m</b><small>${esc(S.layoutType)}</small></div><div><b>${eur(b.budget / (Math.ceil(tot / 5) * 5))}</b><small>Budget je m²</small></div></div>
  <p class="note">Aktuell im Modell: ${cnt('tisch')} Besprechungstische, ${cnt('lounge') ? 'Lounge' : 'keine Lounge'}, ${cnt('bar') ? 'Kaffeebar' : 'keine Bar'}.</p>
  <div class="row"><button class="btn pri" data-act="brief">Briefing übernehmen</button></div>` + foot(s);
};
V3.briefing = () => ({ empty: true, W: API.cur().W, D: API.cur().D, hint: 'Wunschfläche' });

P.anmeldung = s => {
  const a = API.cur().W*API.cur().D, rent = a * 214, auma = a * 0.6;
  return head(s) + `<h2>Anmeldung zur Beteiligung</h2>
  <div class="form"><div class="fh"><div><h4>Anmeldung · ${esc(FAIR.name)}</h4><span>${esc(FAIR.venue)} · ${fd(FS)} – ${fd(d0(FAIR.end))}</span></div><span>Formular A1</span></div>
   ${[['Aussteller', API.cur().customer], ['Ansprechpartnerin', API.cur().main?'Dr. Petra Halbach, Leitung Marketing':'offen'], ['Standbauer', 'Messebau-Partner (Beispiel), Darmstadt'], ['Gewünschte Fläche', a+' m²'], ['Standart', S.layoutType], ['Hallenwunsch', API.cur().main?'Halle 7A':'offen'], ['Produktgruppe', S.brand.sub], ['Exponate', info(S.brand).product], ['Mitaussteller', 'keine'], ['Anmeldeschluss', fdw(-34)]].map(r => `<div class="fr"><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}</div>
  <h2>Kosten der Fläche (Beispielpreise)</h2>
  <div class="scroll"><table><tbody><tr><td>Standmiete ${esc(S.layoutType)}</td><td class="n">${a} m² × 214 €</td><td class="n">${eur(rent)}</td></tr><tr><td>AUMA-Beitrag</td><td class="n">${a} m² × 0,60 €</td><td class="n">${eur(auma)}</td></tr><tr><td>Medien- und Marketingpaket</td><td class="n">pauschal</td><td class="n">${eur(1150)}</td></tr><tr class="grp"><td>Summe Fläche</td><td></td><td class="n">${eur(rent + auma + 1150)}</td></tr></tbody></table></div>
  <div class="row" style="margin-top:12px"><button class="btn ${S.anm ? '' : 'pri'}" data-act="anm">${S.anm ? 'Eingereicht ✓ – Zulassung folgt ca. ' + esc(fdw(-21)) : 'Anmeldung einreichen'}</button></div>` + foot(s);
};
V3.anmeldung = () => ({ empty: true, W: API.cur().W, D: API.cur().D, hint: 'Wunschfläche angemeldet, Zuteilung offen' });

P.konzept = s => {
  const z = zones();
  return head(s) + `<h2>Kernbotschaft</h2><p class="lead"><b>„Antrieb live erleben.“</b> Der laufende KX-400 steht in der Mitte und ist von beiden Gängen sichtbar. Gespräche finden rechts hinten statt, die Lounge links ist ruhig, Empfang an der Ecke fängt beide Besucherströme ab.</p>
  <h2>Zonen</h2>${z.map(x => { const a = (x.x1 - x.x0) * (x.z1 - x.z0); return `<div class="bar"><span><i class="swatch" style="background:${x.col}"></i>${esc(x.name)}</span><span class="t"><i style="width:${a / 18 * 100}%;background:${x.col}"></i></span><span>${m2(a)}</span></div>`; }).join('')}
  <h2>Farbwelt und Material</h2><div class="row">${[[S.brand.c1, 'Primär (CD)'], [S.brand.c2, 'Akzent (CD)'], ['#f7f7f5', 'Wände weiß matt'], ['#4a5563', 'Teppich anthrazit'], ['#b88a5a', 'Eiche geölt'], ['#c6cad0', 'Alu eloxiert']].map(([c, t]) => `<span class="chip"><i class="swatch" style="background:${c}"></i>${esc(t)}</span>`).join('')}</div>
  <h2>Besucherfluss</h2><div class="checks"><div class="ck ok"><i>✓</i><div><b>Zwei offene Seiten</b><br>Hauptgang vorne, Quergang rechts. Empfang an der Ecke.</div></div><div class="ck ok"><i>✓</i><div><b>Sichtachse auf das Exponat</b><br>Freie Fläche vor dem Exponat in beiden Gangrichtungen.</div></div><div class="ck warn"><i>!</i><div><b>Lounge und Bar nahe beieinander</b><br>Gut für Bewirtung, Lounge braucht Sichtschutz zum Gang.</div></div></div>` + foot(s);
};
V3.konzept = () => ({ zones: zones(), items: [], labels: true, show: { graphics: false } });

P.grob = s => {
  const sel = S.items.find(i => i.uid === S.sel);
  const L = LP && LP.loads[0];
  return head(s) + `<h2>Bauteile hinzufügen</h2><p class="note tip">Klick legt das Bauteil auf einen freien Platz. Im 3D-Fenster ziehen zum Verschieben.</p>
  <div class="cat">${Object.entries(CAT).map(([k, c]) => `<button data-add="${k}"><b>${esc(c.name)}</b><small>${nf(c.w, 1)} × ${nf(c.d, 1)} m · ${nf(c.pk.reduce((s, p) => s + p[4], 0))} kg${c.W ? ' · ' + nf(c.W) + ' W' : ''}</small></button>`).join('')}</div>
  ${sel ? selBox(sel) : '<p class="note tip">Bauteil im 3D-Fenster anklicken, um es zu drehen, zu kopieren oder zu entfernen.</p>'}
  <div class="row"><label class="c"><input id="g-podest" type="checkbox" ${S.podest ? 'checked' : ''} data-k="podest"> Podest</label><label class="c"><input id="g-cabin" type="checkbox" ${S.cabin ? 'checked' : ''} data-k="cabin"> Lagerkabine</label></div>
  <h2>Logistik-Zwilling</h2>${L ? `<div class="big"><div class="acc"><b>${esc(LP.multi ? LP.loads.length + ' × Sattelzug' : LP.veh.name.split(' mit')[0])}</b><small>aktuelles Fahrzeug</small></div><div><b>${nf(L.kg)} kg</b><small>von ${nf(L.V.kg)} kg Nutzlast</small></div><div><b>${nf(L.vol, 1)} m³</b><small>in ${LP.boxes.length} Packstücken</small></div></div>` : ''}
  ${S.vlog.length ? `<h3>Fahrzeugwechsel</h3><ul class="help">${S.vlog.map(v => `<li><span class="lv M">${esc(v.t)}</span><span>${esc(v.m)}</span></li>`).join('')}</ul>` : '<p class="note tip">Füge zum Beispiel weitere Tische, eine LED-Wand oder Pflanzen hinzu und beobachte das Fahrzeug oben rechts.</p>'}` + foot(s);
};
function selBox(it) {
  const c = CAT[it.cat];
  return `<div class="selbox"><div class="row" style="justify-content:space-between"><b>${esc(c.name)}</b><span class="tag">${esc(c.src)}</span></div>
  <dl class="kv"><dt>Maße</dt><dd>${nf(c.w, 2)} × ${nf(c.d, 2)} × ${nf(it.h || c.h, 2)} m</dd><dt>Position</dt><dd>x ${nf(it.x, 2)} m · z ${nf(it.z, 2)} m · ${it.r * 90}°</dd><dt>Leistung</dt><dd>${c.W ? nf(c.W) + ' W' : '–'}${c.water ? ' · Wasser' : ''}${c.lan ? ' · LAN' : ''}</dd><dt>Packstücke</dt><dd>${c.pk.map(p => esc(p[0]) + ' (' + p[4] + ' kg)').join(', ')}</dd></dl>
  <div class="row" style="margin-top:8px"><button class="btn sm" data-act="rot">Drehen 90°</button><button class="btn sm" data-act="dup">Kopieren</button><button class="btn sm" data-act="del">Entfernen</button></div></div>`;
}
V3.grob = () => ({ edit: true });

P.foto = s => head(s) + `<h2>Darstellung</h2><div class="row"><div class="seg"><button data-mode="schema" class="${curMode() === 'schema' ? 'on' : ''}">Schematisch</button><button data-mode="foto" class="${curMode() === 'foto' ? 'on' : ''}">Fotorealistisch</button></div>
  <div class="seg"><button data-eve="0" class="${!S.evening ? 'on' : ''}">Messetag</button><button data-eve="1" class="${S.evening ? 'on' : ''}">Abendempfang</button></div></div>
  <h2>Kamerapunkte</h2><div class="row">${[['besucher', 'Besucher an der Ecke'], ['gang', 'Aus dem Hauptgang'], ['iso', 'Übersicht'], ['vogel', 'Draufsicht']].map(([k, t]) => `<button class="btn sm" data-cam="${k}">${t}</button>`).join('')}</div>
  <h2>Renderings für die Kundenpräsentation</h2><button class="btn" data-act="series">Vier Perspektiven erstellen</button><div class="row"><button class="btn pri" data-act="shot">Rendering erstellen</button></div>
  <div class="renders">${renders.map((r, i) => `<figure><a download="Stand-${i+1}.jpg" href="${r.src}"><img src="${r.src}" alt="Rendering ${i + 1}"></a><figcaption>${esc(r.t)}</figcaption></figure>`).join('')}</div>
  <p class="note tip">Echtzeit-Rendering im Browser (PBR-Materialien, Umgebungslicht, Schatten). Für Hochglanzbilder exportiert man dasselbe Modell als glTF in einen Pfadtracer – Geometrie und Materialzuordnung bleiben gleich.</p>` + foot(s);
V3.foto = () => ({ mode: 'foto' });

P.branding = s => {
  const b = S.brand, st = structure();
  const surf = [['Rückwand innen', (S.stand.W - (S.cabin ? 2.2 : 0)) * 1000 - 100, 2800, 'Textil B1, Keder 3 mm', 1], ['Seitenwand innen', (S.stand.D - (S.cabin ? 1.7 : 0)) * 1000 - 300, 2800, 'Textil B1, Keder 3 mm', 1], ['Theke Front', 1860, 780, 'Direktdruck auf Alu-Dibond', S.items.filter(i => i.cat === 'theke').length], ['Pylon Seite', 580, Math.round(((S.items.find(i => i.cat === 'pylon') || {}).h || 4.5) * 1000) - 100, 'Leuchttextil, Silikonkeder', 4 * S.items.filter(i => i.cat === 'pylon').length], ['Banner Traverse', 3900, 1000, 'Textil beidseitig, Hohlsaum', S.items.filter(i => i.cat === 'traverse').length], ['LED-Content', 2880, 2400, 'Video 1920 × 1600 px, MP4', S.items.filter(i => i.cat === 'ledwand').length], ['Display-Content', 700, 1220, 'Hochformat 1080 × 1920 px', S.items.filter(i => i.cat === 'display').length]].filter(r => r[4]);
  return head(s) + `<h2>Marke</h2><div class="grid2"><label class="f">Wortmarke<input id="br-name" value="${esc(b.name)}" data-k="brand.name" maxlength="14"></label><label class="f">Zusatz<input id="br-sub" value="${esc(b.sub)}" data-k="brand.sub" maxlength="28"></label>
   <label class="f">Primärfarbe<input id="br-c1" type="color" value="${b.c1}" data-k="brand.c1"></label><label class="f">Akzentfarbe<input id="br-c2" type="color" value="${b.c2}" data-k="brand.c2"></label></div>
  <h2>Logo-Varianten</h2><div class="logos">${[0, 1, 2].map(v => `<button data-logo="${v}" class="${b.logo === v ? 'on' : ''}" aria-label="Variante ${v + 1}">${logoSVG(v)}</button>`).join('')}</div>
  <p class="note tip">Varianten werden aus Wortmarke und CD-Farben generiert und sofort auf Wände, Theke, Pylon, Banner und Bildschirme gemappt.</p>
  <h2>Druckdatenliste</h2><div class="scroll"><table class="stack"><thead><tr><th>Fläche</th><th class="n">Format (mm)</th><th>Material</th><th class="n">Anzahl</th><th>Status</th></tr></thead><tbody>${surf.map((r, i) => `<tr><td>${esc(r[0])}</td><td class="n">${nf(r[1])} × ${nf(r[2])}</td><td>${esc(r[3])}</td><td class="n">${r[4]}</td><td><span class="tag ${i < 2 ? 'ok' : i < 4 ? 'warn' : ''}">${i < 2 ? 'freigegeben' : i < 4 ? 'in Korrektur' : 'offen'}</span></td></tr>`).join('')}</tbody></table></div>
  <p class="note">Textilgrafik gesamt ${m2(st.graphics)} · Druckdaten 1:10 mit 100 dpi im Endformat, Beschnitt 5 mm, Schriften in Pfade.</p>` + foot(s);
};
V3.branding = () => ({ cam: 'besucher' });

P.freigabe = s => {
  const vers = [['V0.1', 'Zonen und Flächen', fdw(-33)], ['V0.2', '3D-Grobplan', fdw(-30)], ['V0.3', 'Visualisierung mit Grafik', fdw(-28)], ['V1.0', 'Freigabestand', S.approved ? S.approved : 'offen']];
  return head(s) + `<h2>Kommentare am Modell</h2><div class="row"><button class="btn ${S.pinMode ? 'pri' : ''}" data-act="pin">${S.pinMode ? 'Klicke ins 3D-Fenster …' : 'Kommentar im Modell setzen'}</button></div>
  <div class="checks">${S.pins.map((p, i) => `<div class="ck ${p.done ? 'ok' : 'warn'}"><i>${i + 1}</i><div><input id="pin${i}" data-pin="${i}" value="${esc(p.t)}" style="width:100%;border:0;background:transparent;font-weight:600;font-size:15px;padding:2px 0" aria-label="Kommentar ${i + 1}"><label class="c"><input type="checkbox" data-pdone="${i}" ${p.done ? 'checked' : ''}> erledigt</label></div></div>`).join('')}</div>
  <h2>Versionen</h2><div class="scroll"><table><thead><tr><th>Version</th><th>Inhalt</th><th>Datum</th></tr></thead><tbody>${vers.map(v => `<tr><td>${v[0]}</td><td>${esc(v[1])}</td><td>${esc(v[2])}</td></tr>`).join('')}</tbody></table></div>
  <div class="row" style="margin-top:14px"><button class="btn ${S.approved ? '' : 'pri'}" data-act="approve" ${S.pins.some(p => !p.done) ? 'title="Offene Kommentare werden als Auflage übernommen"' : ''}>${S.approved ? 'Freigegeben am ' + esc(S.approved) + ' ✓' : 'Konzept freigeben'}</button></div>
  <p class="note">${S.pins.filter(p => !p.done).length} offene Kommentare gehen als Auflagen in die Ausführungsplanung.</p>` + foot(s);
};
V3.freigabe = () => ({ pins: S.pins, pinMode: S.pinMode });

P.zuteilung = s => {
  const svg = hallPlan();
  return head(s) + `<h2>Zulassung und Standbestätigung</h2>
  <div class="form"><div class="fh"><div><h4>Standbestätigung · ${esc(FAIR.name)}</h4><span>Zulassung vom ${esc(fdw(-21))}</span></div><span>Stand 7A-412</span></div>
  ${[['Halle / Stand', 'Halle 7A · Stand 412'], ['Fläche', '9 × 7 m = 63 m²'], ['Standart', 'Eckstand, offen vorne (Gang H3) und rechts (Gang Q5)'], ['Besonderheit', 'Hallenstütze B7 innerhalb der Standfläche'], ['Aufbau', fd(d0(FAIR.aufbau)) + ' ab 07:00 Uhr'], ['Abbau', fd(d0(FAIR.end)) + ' ab 18:00 Uhr bis ' + fd(d0(FAIR.abbauEnd))]].map(r => `<div class="fr"><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}</div>
  <h2>Hallenplan (Auszug)</h2><div class="map-wrap">${svg}</div>
  <h2>Wunsch und Zuteilung</h2><div class="scroll"><table><thead><tr><th></th><th>Wunsch</th><th>Zuteilung</th><th>Folge</th></tr></thead><tbody>
   <tr><td>Fläche</td><td>10 × 8 m = 80 m²</td><td>9 × 7 m = 63 m²</td><td><span class="tag bad">−21 %</span></td></tr>
   <tr><td>Standart</td><td>Eckstand</td><td>Eckstand</td><td><span class="tag ok">passt</span></td></tr>
   <tr><td>Hallenstütze</td><td>–</td><td>0,6 × 0,6 m im Stand</td><td><span class="tag bad">Layout anpassen</span></td></tr>
   <tr><td>Standmiete</td><td>${eur(80 * 214)}</td><td>${eur(63 * 214)}</td><td><span class="tag ok">−${eur(17 * 214)}</span></td></tr></tbody></table></div>
  <div class="row" style="margin-top:12px"><button class="btn ${S.assigned ? '' : 'pri'}" data-act="assign">${S.assigned ? 'Zuteilung übernommen ✓' : 'Zuteilung ins Modell übernehmen'}</button></div>
  ${S.assigned ? '<p class="note">Rot markiert: Bauteile, die über die neue Fläche ragen. Die Hallendetails (Stütze, Schächte, Rigging) kommen im nächsten Schritt aus der IFC-Datei.</p>' : ''}` + foot(s);
};
function hallPlan() {
  if (!IFCMODEL) return '<p class="note" style="padding:12px">Hallenplan wird geladen …</p>';
  const h = window.IFC.toStand(IFCMODEL, '7A-412');
  const x0 = -14, z0 = -8, sc = 18, w = 40 * sc, hh = 27 * sc;
  const X = x => (x - x0) * sc, Z = z => (z - z0) * sc;
  let s = `<svg viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}" font-family="Geist,Arial" role="img" aria-label="Hallenplan-Auszug Halle 7A"><rect width="${w}" height="${hh}" fill="var(--sunk)"/>`;
  h.spaces.forEach(e => { const a = e.lx - e.dx / 2, b = e.lz - e.dy / 2; s += e.otype === 'Gang' ? `<rect x="${X(a)}" y="${Z(b)}" width="${e.dx * sc}" height="${e.dy * sc}" fill="var(--card)"/><text x="${X(e.lx)}" y="${Z(e.lz) + 4}" font-size="11" text-anchor="middle" fill="var(--mute)">${esc(e.name)}</text>` : `<rect x="${X(a)}" y="${Z(b)}" width="${e.dx * sc}" height="${e.dy * sc}" fill="var(--bg)" stroke="var(--mute)"/><text x="${X(e.lx)}" y="${Z(e.lz) + 4}" font-size="12" text-anchor="middle" fill="var(--mute)">${esc(e.name)}</text>`; });
  s += `<rect x="${X(0)}" y="${Z(0)}" width="${10 * sc}" height="${8 * sc}" fill="none" stroke="#e4002b" stroke-dasharray="6 4" stroke-width="2"/><text x="${X(10) - 4}" y="${Z(8) + 14}" font-size="11" text-anchor="end" fill="#e4002b">Wunsch 10 × 8</text>`;
  s += `<rect x="${X(0)}" y="${Z(0)}" width="${9 * sc}" height="${7 * sc}" fill="#ff4f00" fill-opacity=".18" stroke="#ff4f00" stroke-width="2.5"/><text x="${X(4.5)}" y="${Z(3.6)}" font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)">7A-412 · 63 m²</text>`;
  h.columns.forEach(c => { s += `<rect x="${X(c.lx - 0.3)}" y="${Z(c.lz - 0.3)}" width="${0.6 * sc}" height="${0.6 * sc}" fill="var(--ink)"/>`; });
  h.shafts.forEach(c => { s += `<rect x="${X(c.lx - 0.22)}" y="${Z(c.lz - 0.22)}" width="${0.45 * sc}" height="${0.45 * sc}" fill="#0f8a8a"/>`; });
  s += `<text x="${X(4.5)}" y="${hh - 8}" font-size="12" text-anchor="middle" fill="var(--mute)">↓ Eingang Mitte</text></svg>`;
  return s;
}
V3.zuteilung = () => S.assigned ? { ghost: { W: 10, D: 8, label: 'Wunsch 10 × 8 m' }, flag: true } : {};

P.ifc = s => {
  const m = IFCMODEL;
  return head(s) + `<h2>Datei</h2><div class="card"><dl class="kv"><dt>Datei</dt><dd>${esc(m ? m.header : 'halle-7a-ausschnitt.ifc')}</dd><dt>Schema</dt><dd>${esc(m ? m.schema : '–')}</dd><dt>Entitäten</dt><dd>${m ? nf(m.total) : '–'}</dd><dt>Quelle</dt><dd>Technische Abteilung der Messe (Beispiel)</dd></dl>
  <div class="row" style="margin-top:10px"><button class="btn ${S.ifcLoaded ? '' : 'pri'}" data-act="ifc">${S.ifcLoaded ? 'Eingelesen ✓' : 'IFC einlesen und Halle aufbauen'}</button><a class="btn" href="data/halle-7a-ausschnitt.ifc" target="_blank" rel="noopener">IFC-Datei ansehen</a><label class="btn">Eigene IFC laden<input id="ifcfile" type="file" accept=".ifc" hidden></label></div></div>
  ${S.ifcLoaded && HALL ? `<h2>Erkannte Bauteile</h2><div class="scroll"><table class="stack"><thead><tr><th>Typ</th><th>Name</th><th class="n">Lage im Stand (x / z)</th><th class="n">Maße (m)</th></tr></thead><tbody>
   ${[...HALL.columns, ...HALL.shafts].filter(e => Math.abs(e.lx - 4.5) < 12).map(e => `<tr><td>${esc(e.type.replace('IFC', 'Ifc').replace('BUILDINGELEMENTPROXY', 'BuildingElementProxy').replace('COLUMN', 'Column'))}</td><td>${esc(e.name)}</td><td class="n">${nf(e.lx, 1)} / ${nf(e.lz, 1)}</td><td class="n">${nf(e.dx, 2)} × ${nf(e.dy, 2)} × ${nf(e.dz, 2)}</td></tr>`).join('')}
   <tr><td>IfcBuildingElementProxy</td><td>${HALL.rig.length} Abhängepunkte</td><td class="n">Raster 4 m</td><td class="n">UK ${nf(HALL.rig[0].z, 1)} m</td></tr>
   <tr><td>IfcBuildingElementProxy</td><td>${HALL.ducts.length} Bodenkanäle</td><td class="n">z ${HALL.ducts.map(d => nf(d.lz, 1)).join(' / ')}</td><td class="n">Breite ${nf(HALL.ducts[0].dy, 2)}</td></tr>
   <tr><td>IfcSpace</td><td>${HALL.spaces.length} Nachbarflächen und Gänge</td><td></td><td></td></tr></tbody></table></div>
  <h2>Vorgaben aus Pset_Messe_Standvorgaben</h2><div class="card"><dl class="kv">${Object.entries(HALL.stand.props).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(typeof v === 'number' ? nf(v, v % 1 ? 1 : 0) : v)}</dd>`).join('')}<dt>Hallenhöhe</dt><dd>${nf(HALL.hallH, 1)} m</dd></dl></div>` : ''}` + foot(s);
};
V3.ifc = () => ({ cam: 'halle', flag: S.ifcLoaded, heightPlane: S.ifcLoaded ? (HALL.stand.props.MaxBauhoehe || 4) : 0 });

P.anpassung = s => {
  const r = rules().list, nb = r.filter(x => x.st === 'bad').length;
  return head(s) + `<div class="big"><div class="${nb ? 'acc' : ''}"><b>${nb}</b><small>Verstöße</small></div><div><b>${r.filter(x => x.st === 'warn').length}</b><small>Hinweise</small></div><div><b>${r.filter(x => x.st === 'ok').length}</b><small>erfüllt</small></div></div>
  ${!S.ifcLoaded ? '<p class="note tip">Erst die IFC-Hallendaten einlesen, dann prüft das System auch Stütze, Schächte und Abhängepunkte.</p>' : ''}
  <div class="row"><button class="btn pri" data-act="fit" ${nb ? '' : 'disabled'}>Automatisch anpassen</button></div>
  <h2>Prüfung gegen Technische Richtlinien und Hallendaten</h2><div class="checks">${r.map(x => `<div class="ck ${x.st}"><i>${x.st === 'ok' ? '✓' : x.st === 'bad' ? '×' : '!'}</i><div><b>${esc(x.t)}</b><br>${esc(x.d)}</div></div>`).join('')}</div>
  <p class="note">Die automatische Anpassung setzt die Traverse auf zwei Abhängepunkte, verkleidet die Stütze als Medienstele, kürzt den Pylon auf die zulässige Höhe und sucht für jedes Bauteil den nächsten freien Platz – wichtige Bauteile zuerst. Danach kann im 3D-Fenster weiter verschoben werden.</p>` + foot(s);
};
V3.anpassung = () => ({ edit: true, flag: true, heightPlane: HALL ? (HALL.stand.props.MaxBauhoehe || 4) : 0, cam: 'iso' });

P.technik = s => {
  const t = tech();
  return head(s) + `<div class="big"><div class="acc"><b>${t.tier} kW</b><small>Anschluss Standversorgung</small></div><div><b>${nf(t.sum / 1000, 1)} kW</b><small>installierte Leistung</small></div><div><b>${t.lan}</b><small>LAN-Ports</small></div><div><b>${t.rig}</b><small>Abhängepunkte</small></div></div>
  <h2>Leistungsbilanz</h2><div class="scroll"><table><thead><tr><th>Verbraucher</th><th class="n">Anzahl</th><th class="n">je W</th><th class="n">Summe W</th></tr></thead><tbody>${t.rows.filter(r => r[1]).map(r => `<tr><td>${esc(r[0])}</td><td class="n">${r[1]}</td><td class="n">${nf(r[2])}</td><td class="n">${nf(r[1] * r[2])}</td></tr>`).join('')}
  <tr class="grp"><td>Installiert</td><td></td><td></td><td class="n">${nf(t.sum)}</td></tr><tr><td>Gleichzeitigkeit ${nf(t.gz * 100)} %</td><td></td><td></td><td class="n">${nf(t.need * 1000)}</td></tr></tbody></table></div>
  <h2>Anforderungen an den Messe-Service</h2><div class="checks">
   <div class="ck ok"><i>⚡</i><div><b>Standversorgung ${t.tier} kW, 230/400 V</b><br>Einspeisung aus Schacht 7A-S118, Unterverteilung in der Kabine.</div></div>
   ${t.ex ? '<div class="ck ok"><i>⚡</i><div><b>Separater CEE-Anschluss 16 A für das Exponat</b><br>3 kW Demo-Betrieb, eigener FI, Not-Aus am Sockel.</div></div>' : ''}
   ${t.fridge ? '<div class="ck ok"><i>⚡</i><div><b>24-h-Dauerstrom</b><br>Kühlschrank in der Bar bleibt nachts versorgt.</div></div>' : ''}
   ${t.water ? '<div class="ck warn"><i>💧</i><div><b>Wasser und Abwasser</b><br>Für Siebträgermaschine, Zuleitung im Podest von Schacht 7A-S119.</div></div>'.replace('💧', 'W') : ''}
   <div class="ck ok"><i>L</i><div><b>Internet LAN, ${t.lan} Ports</b><br>LED-Wand, Displays und Fernwartung des Exponats.</div></div>
   ${t.rig ? `<div class="ck ok"><i>R</i><div><b>${t.rig} Abhängepunkte mit Kettenzug</b><br>Traverse 4 m, Gesamtlast ca. 90 kg.</div></div>` : ''}
   <div class="ck ok"><i>☀</i><div><b>Beleuchtung</b><br>${structure().spots} Wandstrahler plus Traversenspots, rechnerisch ca. ${nf(t.lux)} lx auf der Standfläche.</div></div></div>` + foot(s);
};
V3.technik = () => ({ conns: conns() });
function conns() {
  if (!HALL) return [];
  const sh = HALL.shafts.filter(s => s.lx >= 0 && s.lx <= S.stand.W && s.lz >= 0 && s.lz <= S.stand.D);
  if (!sh.length) return [];
  const near = it => sh.reduce((a, b) => Math.hypot(a.lx - it.x, a.lz - it.z) < Math.hypot(b.lx - it.x, b.lz - it.z) ? a : b);
  const out = [];
  S.items.forEach(it => {
    const c = CAT[it.cat]; if (!c.W && !c.water) return; if (c.hang) return;
    const n = near(it);
    if (c.W) out.push({ x: it.x, z: it.z, col: it.cat === 'exponat' ? '#e4002b' : '#ff4f00', label: (it.cat === 'exponat' ? 'CEE 16 A · ' : '') + nf(c.W) + ' W', to: { x: n.lx, z: n.lz } });
    if (c.water) out.push({ x: it.x + 0.4, z: it.z + 0.3, col: '#2f6fb0', label: 'Wasser', to: { x: n.lx, z: n.lz } });
  });
  return out;
}

P.bestellung = s => {
  const sel = SERV.find(x => x.id === S.ordSel) || SERV[0], t = tech();
  const rows = SERV.map(x => ({ ...x, q: orderQty(x.id), p: orderPrice(x) })).filter(x => x.q);
  const sum = rows.reduce((a, x) => a + x.q * x.p, 0);
  const st = id => S.orders[id] || 'offen';
  const today = new Date(); const daysLeft = due => Math.round((addD(FS, -due * 7) - today) / 864e5);
  return head(s) + `<div class="big"><div><b>${rows.length}</b><small>Bestellungen</small></div><div class="acc"><b>${rows.filter(x => st(x.id) === 'offen').length}</b><small>offen</small></div><div><b>${eur(sum)}</b><small>Summe (Beispielpreise)</small></div></div>
  <div class="row"><button class="btn pri" data-act="orderall">Alle offenen bestellen</button></div>
  <h2>Bestellübersicht</h2><div class="scroll"><table class="stack"><thead><tr><th>Leistung</th><th class="n">Menge</th><th class="n">Betrag</th><th>Frist</th><th>Status</th></tr></thead><tbody>
  ${rows.map(x => `<tr class="${x.id === sel.id ? 'hi' : ''}"><td><button class="btn sm" data-osel="${x.id}" style="min-height:30px;border:0;padding:0;background:none;text-align:left;font-weight:500;text-decoration:underline">${esc(x.name)}</button></td><td class="n">${nf(x.q, x.q % 1 ? 1 : 0)} ${esc(x.unit.replace('je ', ''))}</td><td class="n">${eur(x.q * x.p)}</td><td>${esc(fdw(-x.due))}</td><td><select id="o-${x.id}" data-ord="${x.id}" aria-label="Status ${esc(x.name)}" style="min-height:34px;font-size:14px">${['offen', 'bestellt', 'bestätigt'].map(o => `<option ${st(x.id) === o ? 'selected' : ''}>${o}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>
  <h2>Formular: ${esc(sel.name)}</h2>
  <div class="form"><div class="fh"><div><h4>Bestellung ${esc(sel.grp)} · ${esc(FAIR.name)}</h4><span>Aussteller-Serviceportal · Formular ${esc(sel.id.toUpperCase())}</span></div><span>Frist ${esc(fdw(-sel.due))}</span></div>
  ${formRows(sel, t).map(r => `<div class="fr"><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}</div>
  <p class="note">Nach Fristablauf berechnen Messegesellschaften üblicherweise Zuschläge. Frist für Medienanschlüsse in diesem Beispiel: ${esc(fdw(-6))}.</p>` + foot(s);
};
function formRows(s, t) {
  const base = [['Aussteller', API.cur().customer], ['Halle / Stand', API.cur().main?'7A-412':'offen'], ['Rechnungsempfänger', 'Aussteller, Kopie an Standbauer']];
  const sh = HALL ? HALL.shafts.find(x => x.name.includes('118')) : null;
  const spec = {
    strom: [['Anschlusswert', t.tier + ' kW, 230/400 V, 3-phasig'], ['Lage', sh ? 'Schacht 7A-S118, x ' + nf(sh.lx, 1) + ' m / z ' + nf(sh.lz, 1) + ' m ab Standecke hinten links' : 'lt. Plan'], ['Bereitstellung', fd(d0(FAIR.aufbau)) + ', 07:00 Uhr'], ['Installierte Leistung', nf(t.sum) + ' W']],
    cee: [['Anschluss', 'CEE 16 A, 400 V, mit FI 30 mA'], ['Verbraucher', info(S.brand).product+' · Anschluss prüfen']],
    wasser: [['Anschluss', 'Frischwasser ½", Abwasser DN 40'], ['Verbraucher', 'Siebträgermaschine, Spüle']],
    lan: [['Bandbreite', '50 Mbit/s symmetrisch'], ['Ports', t.lan + ' (Switch am Stand)'], ['Feste IP-Adressen', '5']],
    rigg: [['Anzahl Punkte', String(t.rig)], ['Last je Punkt', 'ca. 45 kg'], ['Höhe Unterkante Traverse', '4,6 m']],
    stapler: [['Einsätze', 'Anlieferung und Abholung Exponat'], ['Gewicht', '850 kg auf Palette 1,4 × 1,2 m']],
    zeitfenster: [['Fahrzeug', LP ? LP.veh.name : '–'], ['Zeitfenster', fd(d0(FAIR.aufbau)) + ', 07:00–09:00 Uhr'], ['Kennzeichen', 'folgt']],
    genehm: [['Grund', s.why], ['Unterlagen', 'Grundriss 1:50, Ansichten, Statik Pylon, B1-Nachweise']]
  }[s.id] || [['Menge', nf(orderQty(s.id), 1) + ' ' + s.unit]];
  return [...base, ...spec];
}

P.stueckliste = s => {
  const rows = bom(), bx = boxes();
  const grp = [...new Set(rows.map(r => r.grp))];
  const src = k => rows.filter(r => r.src === k).length;
  return head(s) + `<div class="big"><div><b>${rows.length}</b><small>Positionen</small></div><div><b>${nf(rows.reduce((a, r) => a + r.kg, 0))} kg</b><small>Gewicht</small></div><div class="acc"><b>${bx.length}</b><small>Packstücke</small></div></div>
  <div class="row">${['Lager', 'Miete', 'Neu', 'Kunde', 'Messe'].map(k => `<span class="chip">${k}: <b>${src(k)}</b></span>`).join('')}<button class="btn sm" data-act="csv">Als CSV kopieren</button></div>
  <h2>Stückliste aus dem Modell</h2><div class="scroll"><table><thead><tr><th>Artikel</th><th class="n">Menge</th><th>Quelle</th><th class="n">kg</th></tr></thead><tbody>
  ${grp.map(g => `<tr class="grp"><td colspan="4">${esc(g)}</td></tr>` + rows.filter(r => r.grp === g).map(r => `<tr><td>${esc(r.art)}</td><td class="n">${nf(r.qty, r.qty % 1 ? 1 : 0)} ${esc(r.unit)}</td><td><span class="tag ${r.src === 'Neu' ? 'acc' : ''}">${esc(r.src)}</span></td><td class="n">${r.kg ? nf(r.kg) : ''}</td></tr>`).join('')).join('')}</tbody></table></div>
  <h2>Fertigungsaufträge</h2><ul class="help">${rows.filter(r => r.src === 'Neu').map(r => `<li><span class="lv A">${esc(fdw(-8))}</span><span>${esc(r.art)} · ${nf(r.qty, r.qty % 1 ? 1 : 0)} ${esc(r.unit)}</span></li>`).join('')}</ul>
  <h2>Packliste</h2><div class="scroll"><table class="stack"><thead><tr><th>Packstück</th><th class="n">L × B × H (m)</th><th class="n">kg</th><th>Hinweis</th></tr></thead><tbody>${bx.map(b => `<tr><td>${esc(b.label)} #${b.n}</td><td class="n">${nf(b.l, 2)} × ${nf(b.w, 2)} × ${nf(b.h, 2)}</td><td class="n">${nf(b.kg)}</td><td>${flags(b.fl)}</td></tr>`).join('')}</tbody></table></div>
  <p class="note">Teppich kommt vom Messe-Service und fährt nicht mit. ${S.exhibitOwn ? 'Exponat liefert der Kunde separat.' : ''}</p>` + foot(s);
};
const flags = f => [f.includes('s') && '<span class="tag ok">stapelbar</span>', f.includes('n') && '<span class="tag bad">nicht belastbar</span>', f.includes('h') && '<span class="tag warn">nur hochkant</span>', f.includes('f') && '<span class="tag bad">zerbrechlich</span>'].filter(Boolean).join(' ');

P.logistik = s => {
  if (!LP) return head(s) + '<p class="loading">Ladeplan wird berechnet …</p>';
  const L = LP.loads[S.loadIdx || 0] || LP.loads[0], Vh = L.V;
  const vol = Vh.L * Vh.B * Vh.H;
  const lifo = L.lifo;
  const trips = LP.loads.length, km = FAIR.distanceKm * 4 * trips;
  const vcmp = VEH.map(v => {
    const b = LP.boxes, tk = b.reduce((a, x) => a + x.kg, 0), tv = b.reduce((a, x) => a + x.l * x.w * x.h, 0);
    const why = tk > v.kg ? 'Nutzlast ' + nf(tk) + ' > ' + nf(v.kg) + ' kg' : b.some(x => Math.max(x.l, x.w) > v.L || x.h > v.H || Math.min(x.l, x.w) > v.B) ? 'Packstück zu groß' : tv > v.L * v.B * v.H * 0.95 ? 'Volumen ' + nf(tv, 1) + ' > ' + nf(v.L * v.B * v.H, 1) + ' m³' : '';
    return { v, why, ok: v.id === LP.veh.id ? 'gewählt' : (VEH.indexOf(v) > VEH.indexOf(LP.veh) ? 'größer als nötig' : (why || 'Stapelbild passt nicht')) };
  });
  const cur = S.loadStep;
  const curB = cur != null ? L.placed[cur - 1] : null;
  const wh = curB ? window.PACK.why(curB, Vh, L) : null;
  const unused = vol - L.vol;
  return head(s) + `<div class="row"><span class="chip"><b>${esc(LP.multi ? trips + ' × ' + LP.veh.name : LP.veh.name)}</b></span><span class="chip">${nf(Vh.L, 1)} × ${nf(Vh.B, 2)} × ${nf(Vh.H, 1)} m · ${nf(Vh.kg)} kg</span>${LP.multi ? LP.loads.map((x, i) => `<button class="btn sm ${i === (S.loadIdx || 0) ? 'pri' : ''}" data-load="${i}">Ladung ${i + 1}</button>`).join('') : ''}</div>
  <div class="big"><div><b>${nf(L.kg)} kg</b><small>von ${nf(Vh.kg)} kg</small></div><div><b>${nf(L.vol, 1)} m³</b><small>von ${nf(vol, 1)} m³</small></div><div><b>${nf(L.lm, 2)} m</b><small>Lademeter, frei am Heck ${nf(Vh.L - L.lm, 2)} m</small></div><div class="${L.left.length ? 'acc' : ''}"><b>${L.placed.length} / ${L.placed.length + L.left.length}</b><small>geladen</small></div></div>
  <h2>Beladung simulieren</h2><div class="row"><button class="btn pri" data-act="play">${cur != null && cur < L.placed.length && playing ? 'Pause' : '▶ Beladung abspielen'}</button><input id="ls" type="range" min="0" max="${L.placed.length}" value="${cur == null ? L.placed.length : cur}" data-k="loadStep" aria-label="Ladeschritt" style="flex:1;min-width:140px"><span class="chip">${cur == null ? L.placed.length : cur} / ${L.placed.length}</span></div>
  ${curB ? `<div class="selbox"><b>${cur}. ${esc(curB.label)} #${curB.n}</b> – ${esc(wh.pos)}${curB.on ? ' · auf ' + esc(curB.on) : ''}<br><small>Warum so? ${esc(wh.w)}</small><br><small>Sicherung: ${esc(window.PACK.hint(curB, Vh))}</small></div>` : ''}
  <h2>Schwerpunkt und Balance</h2>
  <div class="bar"><span>Längs: vorne ${nf(L.front * 100)} %</span><span class="t"><i style="width:${L.front * 100}%"></i><u style="left:55%"></u></span><span>hinten ${nf(100 - L.front * 100)} %</span></div>
  <div class="bar"><span>Quer: links ${nf(L.lside * 100)} %</span><span class="t"><i style="width:${L.lside * 100}%"></i><u style="left:50%"></u></span><span>rechts ${nf(100 - L.lside * 100)} %</span></div>
  <p class="note">Schwerpunkt ${nf(L.cx, 2)} m hinter der Stirnwand, ${nf((L.cz - Vh.B / 2) * 100)} cm ${L.cz < Vh.B / 2 ? 'links' : 'rechts'} der Mitte. Rote Linie = Zielwert.</p>
  <h2>Besondere Hinweise</h2><div class="checks">
   <div class="ck ok"><i>✓</i><div><b>Ladefolge machbar</b><br>Geladen wird Wand für Wand von der Stirnwand zum Heck. Kein Stück muss an bereits geladenen vorbei, Unterlagen kommen vor den Stücken darauf.</div></div>
   <div class="ck ${lifo ? 'warn' : 'ok'}"><i>${lifo ? '!' : '✓'}</i><div><b>Entladereihenfolge</b><br>${lifo ? lifo + ' Packstücke liegen hinter später benötigten Stücken – am Stand muss umgeräumt werden.' + lifoAlt() : 'Was zuerst aufgebaut wird (Podest, Werkzeug, Wände), steht am Heck und kommt zuerst heraus.'}</div></div>
   <div class="ck ${L.left.length ? 'bad' : 'ok'}"><i>${L.left.length ? '×' : '✓'}</i><div><b>Vollständigkeit</b><br>${L.left.length ? L.left.map(b => esc(b.label) + ' (' + esc(b.why) + ')').join(', ') : 'Alle Packstücke geladen, Nutzlast eingehalten.'}</div></div>
   <div class="ck ${L.above > 4 ? 'warn' : 'ok'}"><i>${L.above > 4 ? '!' : '✓'}</i><div><b>Freiraum</b><br>Ungenutzt ${nf(unused, 1)} m³, davon ${nf(L.above, 1)} m³ über nicht belastbaren oder zerbrechlichen Stücken. ${L.above > 4 && !S.deck ? 'Abhilfe: Zwischenboden.' : ''}</div></div>
   ${LP.boxes.some(b => b.kg >= 500) ? '<div class="ck warn"><i>!</i><div><b>Stapler am Stand</b><br>Exponat 850 kg: Staplerdienst des Vertragsspediteurs ist bestellt, Ladebordwand reicht nicht.</div></div>' : ''}</div>
  <div class="row"><label class="c"><input id="l-deck" type="checkbox" ${S.deck ? 'checked' : ''} data-k="deck"> Zwischenboden (2,4 m vorne, auf 1,3 m)</label><label class="c"><input id="l-own" type="checkbox" ${S.exhibitOwn ? 'checked' : ''} data-k="exhibitOwn"> Exponat liefert der Kunde separat</label></div>
  <h2>Packverfahren im Vergleich</h2><div class="scroll"><table><thead><tr><th>Strategie</th><th class="n">geladen</th><th class="n">Lademeter</th><th class="n">Umräumen am Stand</th></tr></thead><tbody>
  ${(LP.cmp || []).map(r => `<tr class="${r.strat.id === L.strat.id ? 'hi' : ''}"><td><label class="c" style="min-height:28px"><input type="radio" name="strat" data-strat="${r.strat.id}" ${S.strat === r.strat.id ? 'checked' : ''}> ${esc(r.strat.name)}${r === LP.cmp[0] ? ' <span class="tag acc">beste</span>' : ''}</label></td><td class="n">${r.placed.length}/${r.placed.length + r.left.length}</td><td class="n">${nf(r.lm, 2)} m</td><td class="n">${r.lifo} Stück</td></tr>`).join('')}
  <tr><td colspan="4"><label class="c" style="min-height:28px"><input type="radio" name="strat" data-strat="auto" ${S.strat === 'auto' ? 'checked' : ''}> Automatisch die beste wählen</label></td></tr></tbody></table></div>
  <p class="note tip">Bewertung: zuerst Vollständigkeit, dann Nutzlast, dann Entladereihenfolge, dann Lademeter, dann Balance.</p>
  <h2>Fahrzeugwahl</h2><div class="scroll"><table><tbody>${vcmp.map(x => `<tr class="${x.ok === 'gewählt' ? 'hi' : ''}"><td>${esc(x.v.name)}</td><td class="n">${nf(x.v.L, 1)} m · ${nf(x.v.kg)} kg</td><td>${x.ok === 'gewählt' ? '<span class="tag acc">gewählt</span>' : `<span class="tag ${x.ok === 'größer als nötig' ? '' : 'bad'}">${esc(x.ok)}</span>`}</td></tr>`).join('')}</tbody></table></div>
  <p class="note">Hin- und Rücktransport: ${trips * 2} Fahrten, ${nf(km)} km, ca. ${eur(km * LP.veh.eur)} (Beispielsatz ${nf(LP.veh.eur, 2)} €/km).</p>
  <h2>Ladeliste</h2><div class="seg" style="margin-bottom:8px"><button data-tab="liste" class="${S.tab === 'liste' ? 'on' : ''}">Ladeliste</button><button data-tab="sich" class="${S.tab === 'sich' ? 'on' : ''}">Ladungssicherung</button></div>
  <div class="scroll"><table class="stack"><thead><tr><th class="n">Nr.</th><th>Packstück</th><th>${S.tab === 'liste' ? 'Position' : 'Sicherung'}</th><th class="n">kg</th></tr></thead><tbody>${L.placed.map((b, i) => `<tr class="${cur === i + 1 ? 'hi' : ''}"><td class="n">${i + 1}</td><td>${esc(b.label)} #${b.n} <small>Phase ${b.ph}</small></td><td>${S.tab === 'liste' ? esc(window.PACK.why(b, Vh, L).pos) + (b.on ? ' · auf ' + esc(b.on) : '') : esc(window.PACK.hint(b, Vh))}</td><td class="n">${nf(b.kg)}</td></tr>`).join('')}</tbody></table></div>` + foot(s);
};
function lifoAlt() {
  const r = (LP.cmp || []).find(x => x.strat.id === 'aufbau'); if (!r) return '';
  return r.left.length ? ` Streng nach Aufbaufolge geladen wären es nur ${r.lifo}, dann passen aber ${r.left.length} Stücke nicht in dieses Fahrzeug. Abwägung: Umräumen (ca. ${nf(Math.ceil(lifo2h(LP.loads[0].lifo)))} Std. Team) oder größeres Fahrzeug.` : ' Strategie „Aufbaufolge rückwärts“ passt ebenfalls – in der Tabelle unten auswählen.';
}
const lifo2h = n => n * 6 / 60;
let playing = false, playT = 0;
function hudBox(i) {
  const L = LP && (LP.loads[S.loadIdx || 0] || LP.loads[0]); const b = L && i != null ? L.placed[i] : null;
  $('#hud').innerHTML = b ? `<span class="chip"><b>${esc(b.label)} #${b.n}</b> · ${nf(b.l, 2)} × ${nf(b.w, 2)} × ${nf(b.h, 2)} m · ${nf(b.kg)} kg · Phase ${b.ph} ${flags(b.fl)}</span>` : legendHud();
}
const PH_COL = ['#7a8594', '#2f6fb0', '#5b8def', '#8a4fd1', '#ff4f00', '#e4002b', '#0f8a8a', '#c49a00', '#6b7a3a', '#3a3f47'];
function legendHud() { return `<span class="chip" style="flex-wrap:wrap">${AUF.slice(0, 8).map(([n, t]) => `<span><i class="swatch" style="background:${PH_COL[n]}"></i>${esc(t)}</span>`).join(' ')}</span>`; }
V3.logistik = () => ({ truck: true });

P.ablauf = s => {
  const rng = [-50, 4], span = rng[1] - rng[0], X = w => (w - rng[0]) / span * 100;
  const today = (new Date() - FS) / (7 * 864e5);
  const T = [['Anfrage, Briefing, Angebot', -40, -36, '#5b6b7f'], ['Standanmeldung', -36, -34, '#5b6b7f'], ['Konzept und 3D', -33, -24, '#8a4fd1'], ['Kundenfreigabe', -23, -22, '#8a4fd1'], ['Zuteilung, IFC, Anpassung', -21, -18, '#0f8a8a'], ['Technik und Bestellungen', -17, -6, '#0f8a8a'], ['Standbaugenehmigung', -10, -8, '#0f8a8a'], ['Fertigung und Grafik', -10, -2, '#ff4f00'], ['Logistik-Zwilling (laufend)', -30, -1, '#ff4f00'], ['Ladeplanung final, Verladung', -3, -0.6, '#ff4f00'], ['Aufbau', -0.57, 0, '#2f6fb0'], ['Messe', 0, 0.43, '#e4002b'], ['Abbau, Rücktransport', 0.29, 0.6, '#2f6fb0'], ['Abrechnung', 1, 4, '#2f6fb0']];
  const MS = [['Anmeldeschluss', -34], ['Zulassung', -21], ['Medienfrist', -6]];
  const days = [
    [d0(FAIR.aufbau), 'Lkw-Zeitfenster 07:00–09:00 · Entladen in Aufbaufolge', 'Podest, Bodenkanäle anschließen (Messe-Elektriker), Wände und Kabine', 'Team A · 4 Monteure'],
    [addD(d0(FAIR.aufbau), 1), 'Rigging-Termin 08:00', 'Traverse und Banner heben, LED-Wand, Pylon, Stützenverkleidung', 'Team A + Rigger der Messe'],
    [addD(d0(FAIR.aufbau), 2), 'Stapler 10:00 (Vertragsspediteur)', 'Exponat einbringen, Theke, Bar, Elektroabnahme', 'Team A · Elektriker'],
    [addD(d0(FAIR.aufbau), 3), 'Abnahme mit Kunde 15:00', 'Möbel, Pflanzen, Grafik-Finish, Reinigung, Leergut ins Lager', 'Team A · Projektleitung'],
    [d0(FAIR.end), 'Abbau ab 18:00', 'Exponat zuerst sichern, Leergut zurück, Rückbau in umgekehrter Folge', 'Team B'],
    [addD(d0(FAIR.end), 1), 'Lkw-Zeitfenster 08:00–10:00', 'Rückladung nach Ladeplan, Übergabe Fläche an die Messe', 'Team B']];
  return head(s) + `<h2>Terminplan rückwärts ab Messebeginn</h2><div class="gantt">${T.map(t => `<div class="gr" style="--c:${t[3]}"><span>${esc(t[0])}</span><span class="t"><i style="left:${X(t[1])}%;width:${Math.max(0.8, X(t[2]) - X(t[1]))}%"></i>${today > rng[0] && today < rng[1] ? `<u style="left:${X(today)}%"></u>` : ''}</span></div>`).join('')}
  <div class="gr"><span>Meilensteine</span><span class="t" style="background:none">${MS.map(m => `<s style="left:${X(m[1])}%" title="${esc(m[0])}"></s>`).join('')}</span></div>
  <div class="gr"><span></span><span class="row" style="justify-content:space-between;font-size:12px;color:var(--mute)"><span>KW −50</span><span>−36</span><span>−21</span><span>−6</span><span>Messe</span></span></div></div>
  <p class="note">Orange Linie: heute (${esc(fd(new Date()))}). Rauten: ${MS.map(m => esc(m[0]) + ' ' + esc(fdw(m[1]))).join(' · ')}.</p>
  <h2>Aufbau- und Abbauplan</h2><div class="scroll"><table class="stack"><thead><tr><th>Tag</th><th>Termin</th><th>Arbeiten</th><th>Team</th></tr></thead><tbody>${days.map(d => `<tr><td>${esc(fd(d[0]))}</td><td>${esc(d[1])}</td><td>${esc(d[2])}</td><td>${esc(d[3])}</td></tr>`).join('')}</tbody></table></div>
  <h2>Entladereihenfolge am Stand</h2><ul class="help">${AUF.map(([n, t]) => { const c = (LP ? LP.boxes : []).filter(b => b.ph === n).length; return c ? `<li><span class="lv M" style="border-color:${PH_COL[n]};color:${PH_COL[n]}">Phase ${n}</span><span>${esc(t)} · ${c} Packstücke</span></li>` : ''; }).join('')}</ul>` + foot(s);
};
V3.ablauf = () => ({ cam: 'iso' });

P.aufbau = s => {
  const t = S.aufT, ph = Math.min(9, Math.floor(t / 10) + 1);
  const stage = t >= 100 ? 'Messe läuft' : t >= 90 ? 'Abnahme' : AUF[ph - 1][1];
  const day = t < 25 ? fd(d0(FAIR.aufbau)) : t < 50 ? fd(addD(d0(FAIR.aufbau), 1)) : t < 75 ? fd(addD(d0(FAIR.aufbau), 2)) : t < 100 ? fd(addD(d0(FAIR.aufbau), 3)) : fd(FS);
  const ab = ['Standfläche frei von Kabeln und Stolperstellen', 'Elektroabnahme durch Messe-Elektriker', 'Grafiken faltenfrei, Farben nach Proof', 'Exponat läuft im Demo-Modus, Not-Aus geprüft', 'Fluchtweg und Feuerlöscher gekennzeichnet', 'Schlüssel Kabine übergeben', 'Leergut im Lager des Spediteurs'];
  return head(s) + `<h2>Aufbaufortschritt</h2><div class="row"><input id="auf" type="range" min="0" max="100" step="1" value="${t}" data-k="aufT" aria-label="Aufbaufortschritt"><button class="btn" data-act="aufplay">▶ Aufbau abspielen</button></div>
  <div class="big"><div class="acc"><b>${esc(stage)}</b><small>${esc(day)}</small></div><div><b>${nf(Math.min(100, t))} %</b><small>fertig</small></div></div>
  <h2>Abnahmeprotokoll</h2><div class="checks">${ab.map((a, i) => `<label class="ck ${S.checks[i] ? 'ok' : 'warn'}" style="cursor:pointer"><i>${S.checks[i] ? '✓' : i + 1}</i><span><input type="checkbox" data-chk="${i}" ${S.checks[i] ? 'checked' : ''} style="vertical-align:-3px;margin-right:8px">${esc(a)}</span></label>`).join('')}</div>
  <p class="note">${Object.values(S.checks).filter(Boolean).length} von ${ab.length} Punkten abgenommen.${S.pins.some(p => !p.done) ? ' Offene Kundenkommentare aus der Freigabe: ' + S.pins.filter(p => !p.done).map(p => esc(p.t)).join('; ') + '.' : ''}</p>` + foot(s);
};
V3.aufbau = () => ({ aufbau: true, cam: 'iso' });

P.abrechnung = s => {
  const ist = costs(), plan = costs(10, 8);
  const keys = Object.keys(ist); const tI = keys.reduce((a, k) => a + ist[k], 0), tP = keys.reduce((a, k) => a + plan[k], 0);
  const mx = Math.max(...keys.map(k => Math.max(ist[k], plan[k])));
  const fees = ist['Standbau und Ausstattung'] + ist['Montage Auf- und Abbau'] + ist['Transport und Logistik'];
  const revenue = fees * 1.28 + (ist['Messe-Services'] + ist['Standmiete und Nebenkosten']) * 1.06;
  return head(s) + `<div class="big"><div><b>${eur(tP)}</b><small>Angebot (${API.cur().W*API.cur().D} m²)</small></div><div class="acc"><b>${eur(tI)}</b><small>Ist (${S.stand.W * S.stand.D} m²)</small></div><div><b>${eur(S.brief.budget)}</b><small>Kundenbudget</small></div></div>
  <h2>${tI <= S.brief.budget ? 'Im Budget: ' + eur(S.brief.budget - tI) + ' Reserve' : 'Budget überschritten um ' + eur(tI - S.brief.budget)}</h2>
  ${keys.map(k => `<div class="bar"><span>${esc(k)}</span><span class="t"><i style="width:${ist[k] / mx * 100}%" class="acc"></i><u style="left:${plan[k] / mx * 100}%"></u></span><span>${eur(ist[k])}</span></div>`).join('')}
  <p class="note tip">Balken = Ist, rote Marke = Angebot. Kleinere Fläche senkt die Standmiete, Stützenverkleidung und Neuplanung kommen dazu.</p>
  <h2>Rechnungsentwurf an den Kunden</h2><div class="scroll"><table><thead><tr><th>Position</th><th class="n">Betrag</th></tr></thead><tbody>
   <tr><td>Standbau, Ausstattung, Grafik (inkl. Planung)</td><td class="n">${eur(ist['Standbau und Ausstattung'] * 1.28)}</td></tr>
   <tr><td>Montage Auf- und Abbau</td><td class="n">${eur(ist['Montage Auf- und Abbau'] * 1.28)}</td></tr>
   <tr><td>Transport, Stapler, Leergut</td><td class="n">${eur(ist['Transport und Logistik'] * 1.28)}</td></tr>
   <tr><td>Messe-Services und Standmiete (weiterberechnet, 6 % Handling)</td><td class="n">${eur((ist['Messe-Services'] + ist['Standmiete und Nebenkosten']) * 1.06)}</td></tr>
   <tr class="grp"><td>Summe netto</td><td class="n">${eur(revenue)}</td></tr>
   <tr><td>abzüglich Abschlag 1 (40 % bei Auftrag)</td><td class="n">−${eur(revenue * 0.4)}</td></tr><tr><td>abzüglich Abschlag 2 (40 % vor Aufbau)</td><td class="n">−${eur(revenue * 0.4)}</td></tr>
   <tr class="grp"><td>Schlussrechnung</td><td class="n">${eur(revenue * 0.2)}</td></tr></tbody></table></div>
  <h2>Nachkalkulation</h2><div class="big"><div><b>${eur(revenue)}</b><small>Erlös</small></div><div><b>${eur(tI)}</b><small>Kosten</small></div><div class="acc"><b>${nf((revenue - tI) / revenue * 100)} %</b><small>Deckungsbeitrag</small></div></div>
  <h3>Lessons Learned</h3><ul class="help"><li><span class="lv K">KI</span><span>Hallenstütze früher anfragen: IFC-Daten schon vor der Zuteilung anfordern spart eine Planungsschleife.</span></li><li><span class="lv K">KI</span><span>Bei Exponaten über 500 kg den Staplerdienst gleich mit der Anmeldung reservieren.</span></li><li><span class="lv A">auto</span><span>Bauteile, Packstücke und Fahrzeug als Vorlage für das nächste Projekt dieses Kunden gespeichert.</span></li></ul>` + foot(s);
};
V3.abrechnung = () => ({ mode: 'foto', cam: 'besucher' });

/* ---------------- 3D aufbauen ---------------- */
function dark() { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }
const metres = n => n.toFixed(2).replace('.', ',') + ' m';
function inspect(it) {
  const c = CAT[it.cat], f = fp(it), {W,D} = S.stand;
  const dimsText = [...dims(it), it.h || c.h].map(n => n.toFixed(2).replace('.', ',')).join(' × ');
  const title = '<b>' + esc(c.name) + '</b> · ' + dimsText + ' m (B × T × H)';
  if (c.hang) return title + '<br>Aufhängung · keine Bodenprüfung';
  const rest = S.items.filter(j => j.uid !== it.uid && !CAT[j.cat].hang);
  const conflict = hit(it, rest);
  const gaps = [[f.x0,'Stand links'],[W-f.x1,'Stand rechts'],[f.z0,'Stand hinten'],[D-f.z1,'Stand vorne']];
  for (const o of obstacles().concat(rest.map(j => ({...fp(j), n:CAT[j.cat].name})))) {
    gaps.push([Math.hypot(Math.max(0,o.x0-f.x1,f.x0-o.x1),Math.max(0,o.z0-f.z1,f.z0-o.z1)),o.n]);
  }
  const [gap,name] = gaps.sort((a,b)=>a[0]-b[0])[0];
  return title + '<br>' + (conflict ? '<strong>⚠ ' + esc(conflict) + '</strong>' :
    'Kleinster Planabstand · ' + metres(Math.max(0,gap)) + ' bis ' + esc(name));
}
function build3d() {
  planner.reset();
  document.body.classList.toggle('loadingPlan',S.step==='logistik');
  document.body.classList.toggle('planning', ['grob','anpassung','foto'].includes(S.step));
  if (!V) return;
  const st = STEPS.find(x => x.id === S.step); if (!st) return;
  const v = (V3[S.step] || (() => ({})))();
  if (v.custom) { v.custom(V); hudTools(false); return; }
  if (v.truck && LP) {
    document.body.classList.add('loadingPlan');
    const L = LP.loads[S.loadIdx || 0] || LP.loads[0];
    const upto = S.loadStep == null ? L.placed.length : S.loadStep;
    V.build({ view: 'truck', mode: S.mode, dark: dark(), brand:S.brand,layoutType:S.layoutType,brandVer:JSON.stringify([S.pid,S.brand]), brandFn: brandDraw, load: { V: L.V, placed: L.placed, upto, deck: S.deck ? { x: 2.4, y: 1.3 } : null }, animateLast: playing, hi: S.loadStep ? S.loadStep - 1 : null, cog: S.loadStep == null ? { x: L.cx, z: L.cz } : null, cam: S.truckCam, camKey: S.step + (S.loadIdx || 0) });
    hudTools(true); hudBox(null); if(S.step==='logistik')V.plan(planner); return;
  }
  if (v.empty) { V.build({ view: 'stand', empty: true, W: v.W, D: v.D, mode: S.mode, dark: dark(), show: {}, cam: 'iso', camKey: 'empty' + S.step }); hudTools(false); $('#hud').innerHTML = `<span class="chip">${esc(v.hint)}</span>`; return; }
  const R = (v.flag || S.step === 'anpassung' || S.step === 'zuteilung') && S.assigned ? rules() : { bad: {} };
  let items = v.items || S.items.map(it => ({ ...it, c1: S.brand.c1, c2: S.brand.c2, state: R.bad[it.uid] ? R.bad[it.uid].st : 'ok', note: R.bad[it.uid] ? R.bad[it.uid].note : '' }));
  let show = Object.assign({}, v.show || {});
  if (v.aufbau) {
    const ph = S.aufT >= 100 ? 99 : Math.floor(S.aufT / 10) + 1;
    items = items.map(i => ({ ...i, hidden: CAT[i.cat].ph > ph }));
    show = { floor: ph >= 1, walls: ph >= 2, graphics: ph >= 4, light: ph >= 6 };
  }
  items.forEach(i => { delete i.appear; });
  S.items.forEach(i => { if (i.appear) { const x = items.find(j => j.uid === i.uid); if (x) x.appear = 1; delete i.appear; } });
  const hall = S.ifcLoaded && HALL ? HALL : null;
  V.build({
    view: 'stand', W: S.stand.W, D: S.stand.D, mode: v.mode && S.modeForced !== S.step ? v.mode : S.mode, dark: dark(), evening: S.evening, items, show,
    podest: S.podest, cabin: S.cabin, zones: v.zones, labels: v.labels, hall, ghost: v.ghost,
    cladding: S.adapted && hall ? colsIn().map(c => ({ x: c.lx, z: c.lz })) : null,
    sel: S.sel, edit: !!v.edit, pins: v.pins, pinMode: v.pinMode, conns: v.conns, heightPlane: v.heightPlane,
    brand:S.brand,layoutType:S.layoutType,brandVer:JSON.stringify([S.pid,S.brand]), brandFn: brandDraw, cam: v.cam || 'iso', camKey: (v.camKey || S.step) + S.stand.W + 'x' + S.stand.D + (hall ? 'h' : ''), ...(v.extra || {})
  });
  hudTools(false);
  if (document.body.classList.contains('planning')) {
    const item = S.items.find(i => i.uid === S.sel);
    $('#hud').innerHTML = '<div class="readout">' + (item ? inspect(item) :
      '<b>' + metres(S.stand.W) + ' × ' + metres(S.stand.D) + '</b> · ' + m2(S.stand.W*S.stand.D) +
      '<br>' + (v.edit ? 'Bauteil ziehen · 5 cm Raster · Klick für Maße' : 'Bauteil für Planmaße auswählen')) + '</div>';
    const tools = document.createElement('div');
    tools.className = 'seg drafting';
    tools.innerHTML = '<button aria-pressed="false">Messen</button><button aria-pressed="false">Fokus</button>' +
      (v.edit ? '<button title="Letzte Änderung rückgängig machen">Rückgängig</button>' : '');
    $('#vtools').append(tools);
    const [measure,focus,back] = tools.children;
    measure.onclick = () => {if(planner.state.walk || planner.state.explode){planner.state.explode=false;build3d();} V.measure($(".drafting button"));};
    focus.onclick = () => {
      const on = $('#stage').classList.toggle('focus');
      focus.setAttribute('aria-pressed',on);
      focus.textContent = on ? 'Schließen' : 'Fokus';
    };
    if (back) back.onclick = undo;
    V.plan(planner);
    if ($('#stage').classList.contains('focus')) { focus.textContent = 'Schließen'; focus.setAttribute('aria-pressed',true); }
  } else $('#hud').innerHTML = '';
}
function hudTools(truck) {
  const m = curMode();
  $('#vtools').innerHTML = `<div class="seg"><button data-mode="schema" class="${m === 'schema' ? 'on' : ''}">Schema</button><button data-mode="foto" class="${m === 'foto' ? 'on' : ''}">Foto</button></div>` +
    (truck ? `<div class="seg">${[['ausgang', 'Übersicht'], ['vorn', 'Vorn'], ['seite', 'Seite'], ['oben', 'Oben'], ['heck', 'Heck']].map(([k, t]) => `<button data-tcam="${k}" class="${S.truckCam === k ? 'on' : ''}">${t}</button>`).join('')}</div>`
      : `<div class="seg">${[['iso', 'Übersicht'], ['besucher', 'Besucher'], ['vogel', 'Draufsicht']].concat(S.ifcLoaded ? [['halle', 'Halle']] : []).map(([k, t]) => `<button data-cam="${k}">${t}</button>`).join('')}</div>`);
}
function curMode() { const v = (V3[S.step] || (() => ({})))(); return v.mode && S.modeForced !== S.step ? v.mode : S.mode; }

/* ---------------- Rendern ---------------- */
function renderPanel() {
  const st = STEPS.find(x => x.id === S.step);
  const y = $('#panel').scrollTop;
  $('#panel').innerHTML = P[S.step] ? P[S.step](st) : P.prozess();
  $('#panel').scrollTop = y;
  API.businessUpdate?.(); API.fieldUpdate?.(); API.trafficUpdate?.();
}
function render() {
  $('#main').classList.toggle('full', FULL.includes(S.step));
  document.body.dataset.view = FULL.includes(S.step) ? 'full' : 'step';
  rail(); renderPanel(); build3d(); keep(); HOOK.render.forEach(f => f());
  window.claude?.hot?.snapshot?.(() => S);
}
const MODELLED = ['grob', 'foto', 'branding', 'szenarien', 'varianten', 'praesentation', 'feedback', 'freigabe', 'zuteilung', 'ifc', 'anpassung', 'technik', 'bestellung', 'stueckliste', 'komponenten', 'logistik', 'tour', 'montage', 'ablauf', 'aufbau', 'vorort', 'abrechnung'];
const FULL = ['prozess', 'start', 'cockpit', 'neu'];
const HOOK = { render: [], act: {}, go: [], change: [] };
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (V?.stopMeasure()) return;
  if ($('#stage').classList.contains('focus')) $('.drafting button:nth-child(2)')?.click();
});
function go(id) {
  if (!FULL.includes(id) && !STEPS.find(s => s.id === id)) id = 'start';
  HOOK.go.forEach(f => { id = f(id) || id; });
  if (S.step === id) return;
  $('#stage').classList.remove('focus');
  planner.reset(); V?.stopMeasure();
  playing = false; S.step = id; S.sel = null; S.pinMode = false;
  if (MODELLED.includes(id) && !S.modelled) { S.modelled = true; refreshLogistics(); }
  if (id === 'logistik') S.loadStep = null;
  $('#panel').scrollTop = 0;
  render();
}

/* ---------------- Ereignisse ---------------- */
let toastT = 0;
function toast(html) { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 4200); }
const DESIGN = () => JSON.stringify({ items: S.items, podest: S.podest, cabin: S.cabin, stand: S.stand, brand: S.brand, deck: S.deck, exhibitOwn: S.exhibitOwn });
let hist = [], lastDesign = null;
function changed(reason) {
  const now = DESIGN();
  if (lastDesign && lastDesign !== now) { hist.push(lastDesign); hist = hist.slice(-40); }
  lastDesign = now;
  HOOK.change.forEach(f => f(reason));
  refreshLogistics(reason); render();
}
function undo() {
  if (!hist.length) { toast('Nichts zum Rückgängigmachen.'); return; }
  const d = JSON.parse(hist.pop()); Object.assign(S, d); S.brand.v++; V && V.resetBrand(); lastDesign = DESIGN();
  refreshLogistics('Rückgängig'); render(); toast('Letzte Änderung rückgängig gemacht.');
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act],[data-add],[data-mode],[data-cam],[data-tcam],[data-eve],[data-logo],[data-osel],[data-load],[data-tab],[data-strat]');
  if (!b) return;
  const d = b.dataset;
  if (d.act && HOOK.act[d.act]) { HOOK.act[d.act](b, e); return; }
  if (d.add) { const it = addItem(d.add); S.sel = it.uid; changed('Neu: ' + CAT[d.add].name); return; }
  if (d.mode) { S.mode = d.mode; S.modeForced = S.step; render(); return; }
  if (d.cam) { if(planner.state.walk)build3d(); V && V.cam(d.cam); return; }
  if (d.tcam) { S.truckCam = d.tcam; build3d(); V && V.cam(d.tcam); return; }
  if (d.eve) { S.evening = d.eve === '1'; S.mode = 'foto'; render(); return; }
  if (d.logo) { S.brand.logo = +d.logo; S.brand.v++; V && V.resetBrand(); render(); return; }
  if (d.osel) { S.ordSel = d.osel; renderPanel(); return; }
  if (d.load) { S.loadIdx = +d.load; S.loadStep = null; render(); return; }
  if (d.tab) { S.tab = d.tab; renderPanel(); return; }
  if (d.strat) { S.strat = d.strat; changed(); return; }
  const it = S.items.find(i => i.uid === S.sel);
  switch (d.act) {
    case 'extract': S.extracted = true; renderPanel(); break;
    case 'accept': S.done.anfrage = true; toast('Projekt <b>P-2027-118</b> angelegt, Auftragsbestätigung an den Kunden vorbereitet.'); render(); break;
    case 'brief': {
      const want = S.brief.meet, have = S.items.filter(i => i.cat === 'tisch');
      for (let k = have.length; k < want; k++) addItem('tisch');
      have.slice(want).forEach(t => { S.items = S.items.filter(i => i !== t); });
      if (!S.brief.lounge) S.items = S.items.filter(i => i.cat !== 'lounge'); else if (!S.items.some(i => i.cat === 'lounge')) addItem('lounge');
      if (!S.brief.bar) S.items = S.items.filter(i => i.cat !== 'bar'); else if (!S.items.some(i => i.cat === 'bar')) addItem('bar');
      S.done.briefing = true; toast('Briefing übernommen: Bauteile im Modell angepasst.'); changed('Briefing'); break;
    }
    case 'anm': S.anm = true; S.done.anmeldung = true; render(); break;
    case 'rot': if (it) { it.r = (it.r + 1) % 4; changed(); } break;
    case 'dup': if (it) { const n = addItem(it.cat); n.r = it.r; S.sel = n.uid; changed('Kopie: ' + CAT[it.cat].name); } break;
    case 'del': if (it) { S.items = S.items.filter(i => i !== it); S.sel = null; changed('Entfernt: ' + CAT[it.cat].name); } break;
    case 'series': if(V){
      const {W,D}=S.stand;
      const target=(cat,x,y,z)=>{const it=S.items.find(i=>i.cat===cat);return [it?.x??x,y,it?.z??z]};
      const views=[['Eingang',[W*.48,1.65,D+5],[W*.5,1.45,D*.48]],
        ['Empfang',[W*.88,1.65,D+3],target('theke',W*.7,1.1,D*.74)],
        ['Exponat',[W*.67,1.68,D*.84],target('exponat',W*.5,1,D*.51)],
        ['Besprechung',[W*.7,1.6,D*.62],target('tisch',W*.9,1,D*.28)]];
      const base=V.planSpec();
      renders=views.map(([t,camPos,camTarget])=>({t,src:V.thumb({...base,mode:'foto',sel:null,edit:false,camPos,camTarget},1600,900,.94)}));
      S.done.foto=true;render();
    } break;
    case 'shot': if (V) { renders.unshift({ src: V.snap(), t: (S.evening ? 'Abendempfang' : 'Messetag') + ' · ' + new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) }); renders = renders.slice(0, 6); S.done.foto = true; renderPanel(); } break;
    case 'pin': S.pinMode = !S.pinMode; render(); break;
    case 'approve': S.approved = fd(new Date()); S.done.freigabe = true; S.done.konzept = S.done.grob = S.done.foto = S.done.branding = true; render(); break;
    case 'assign': S.assigned = true; if(API.cur().main) S.stand = { W: 9, D: 7 }; S.done.zuteilung = true; changed('Zuteilung 9 × 7 m'); break;
    case 'ifc': loadIfc(IFCTEXT); break;
    case 'fit': autoFit(); S.done.anpassung = true; changed('Anpassung'); break;
    case 'orderall': SERV.forEach(x => { if (orderQty(x.id) && (S.orders[x.id] || 'offen') === 'offen') S.orders[x.id] = 'bestellt'; }); S.done.technik = S.done.bestellung = true; toast('Bestellungen an das Aussteller-Serviceportal übergeben (Simulation).'); render(); break;
    case 'csv': { const r = bom(); const txt = 'Baugruppe;Artikel;Menge;Einheit;Quelle;kg\n' + r.map(x => [x.grp, x.art, nf(x.qty, 1), x.unit, x.src, Math.round(x.kg)].join(';')).join('\n'); navigator.clipboard.writeText(txt).then(() => toast('Stückliste als CSV in der Zwischenablage.'), () => toast('Kopieren wurde vom Browser abgelehnt.')); S.done.stueckliste = true; break; }
    case 'play': togglePlay(); break;
    case 'aufplay': playAufbau(); break;
    case 'reset': if (b.dataset.sure) { const pid = S.pid; S = fresh(); S.pid = pid; renders = []; lastVeh = null; HALL = null; hist = []; S.step = 'prozess'; HOOK.reset && HOOK.reset(); refreshLogistics(); render(); } else { b.dataset.sure = 1; b.textContent = 'Wirklich zurücksetzen?'; } break;
    case 'next': S.done[S.step] = true; break;
  }
});
function setPath(path, val) { const k = path.split('.'); let o = S; while (k.length > 1) o = o[k.shift()]; o[k[0]] = val; }
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.k;
  if (t.dataset.pin != null) { S.pins[+t.dataset.pin].t = t.value; keep(); return; }
  if (!k) return;
  const val = t.type === 'checkbox' ? t.checked : t.type === 'number' || t.type === 'range' ? +t.value : t.value;
  if (k === 'loadStep') { playing = false; S.loadStep = val; renderPanel(); build3d(); return; }
  if (k === 'aufT') { S.aufT = val; renderPanel(); build3d(); return; }
  if (k.startsWith('brand.')) { setPath(k, val); S.brand.v++; V && V.resetBrand(); clearTimeout(bT); bT = setTimeout(() => { build3d(); document.querySelectorAll('.logos button[data-logo]').forEach(b => { b.innerHTML = logoSVG(+b.dataset.logo); }); }, 150); return; }
  if (t.type === 'checkbox') return;
  setPath(k, val); if (k.startsWith('brief')) { const y = $('#panel').scrollTop; clearTimeout(bT); bT = setTimeout(() => { renderPanel(); const el = document.getElementById(t.id); el && (el.focus(), $('#panel').scrollTop = y); }, 400); }
});
let bT = 0;
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.pdone != null) { S.pins[+t.dataset.pdone].done = t.checked; render(); return; }
  if (t.dataset.chk != null) { S.checks[t.dataset.chk] = t.checked; renderPanel(); keep(); return; }
  if (t.dataset.ord) { S.orders[t.dataset.ord] = t.value; renderPanel(); keep(); return; }
  if (t.id === 'ifcfile' && t.files[0]) { t.files[0].text().then(loadIfc); return; }
  const k = t.dataset.k;
  if (k && t.type === 'checkbox') { setPath(k, t.checked); changed(k === 'podest' ? (t.checked ? 'Podest ergänzt' : 'Podest entfernt') : k === 'cabin' ? 'Kabine geändert' : k === 'deck' ? 'Zwischenboden' : k === 'exhibitOwn' ? 'Exponat separat' : ''); }
});
addEventListener('hashchange', () => go(location.hash.slice(1) || 'start'));
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); HOOK.palette && HOOK.palette(); return; }
  if (e.target.matches('input,textarea,select')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
  if (e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const i = STEPS.findIndex(s => s.id === S.step); const n = STEPS[i + (e.key === 'ArrowRight' ? 1 : -1)]; if (n) location.hash = n.id; e.preventDefault(); return; }
  const it = S.items.find(i => i.uid === S.sel);
  if (it && (e.key === 'r' || e.key === 'R')) { it.r = (it.r + 1) % 4; changed(); }
  if (it && (e.key === 'Delete' || e.key === 'Backspace')) { S.items = S.items.filter(i => i !== it); S.sel = null; changed('Entfernt: ' + CAT[it.cat].name); }
});

function togglePlay() {
  if (playing) { playing = false; renderPanel(); return; }
  const L = LP.loads[S.loadIdx || 0] || LP.loads[0];
  if (S.loadStep == null || S.loadStep >= L.placed.length) S.loadStep = 0;
  playing = true; clearTimeout(playT);
  const tick = () => {
    if (!playing || S.step !== 'logistik') return;
    S.loadStep++; renderPanel(); build3d();
    if (S.loadStep >= L.placed.length) { playing = false; renderPanel(); S.done.logistik = true; return; }
    playT = setTimeout(tick, V && V.reduced ? 200 : 700);
  };
  tick();
}
function playAufbau() {
  S.aufT = 0; render();
  const tick = () => { if (S.step !== 'aufbau') return; S.aufT = Math.min(100, S.aufT + 10); renderPanel(); build3d(); if (S.aufT < 100) setTimeout(tick, 650); else { S.done.aufbau = true; rail(); } };
  setTimeout(tick, 500);
}

function loadIfc(text) {
  try {
    const m = window.IFC.parse(text); const h = window.IFC.toStand(m, '7A-412');
    if (!h) { toast('In dieser IFC-Datei wurde keine Standfläche (IfcSpace) gefunden.'); return; }
    IFCMODEL = m; HALL = h; S.ifcLoaded = true; S.done.ifc = true;
    if (!S.assigned) { S.assigned = true; S.stand = { W: Math.round(h.stand.W * 10) / 10, D: Math.round(h.stand.D * 10) / 10 }; }
    toast(`IFC eingelesen: <b>${nf(m.total)}</b> Entitäten, ${h.columns.length} Stützen, ${h.shafts.length} Schächte, ${h.rig.length} Abhängepunkte.`);
    changed('Hallendaten');
  } catch (err) { toast('IFC konnte nicht gelesen werden: ' + esc(err.message)); }
}

/* ---------------- Start ---------------- */
function start(saved) {
  try { const ls = saved && saved.items ? saved : JSON.parse(localStorage.getItem('messe-demo-v1') || 'null'); if (ls && ls.items) S = Object.assign(fresh(), ls); } catch (e) {}
  initViewer();
  (window.EXT || []).forEach(f => f(API));
  HOOK.start && HOOK.start();
  lastDesign = DESIGN();
  fetch('data/halle-7a-ausschnitt.ifc').then(r => r.text()).then(t => {
    IFCTEXT = t; IFCMODEL = window.IFC.parse(t);
    if (S.ifcLoaded) HALL = window.IFC.toStand(IFCMODEL, '7A-412');
    if (S.step === 'zuteilung' || S.ifcLoaded) render();
  }).catch(() => {});
  S.step = location.hash.slice(1) || 'start';
  if (!STEPS.find(s => s.id === S.step) && !FULL.includes(S.step)) S.step = 'start';
  if (MODELLED.includes(S.step)) S.modelled = true;
  refreshLogistics(); render();
}
const API = {
  get S() { return S; }, set S(v) { S = v; }, get LP() { return LP; }, get V() { return V; }, get HALL() { return HALL; }, set HALL(v) { HALL = v; },
  get renders() { return renders; }, set renders(v) { renders = v; }, set lastVeh(v) { lastVeh = v; },
  P, V3, HOOK, FULL, MODELLED, $, esc, nf, eur, m2, fd, fdw, d0, addD, setFair, get FS() { return FS; }, fresh, keep, render, renderPanel, build3d, go, changed, undo, toast, rail,
  obstacles, addItem, dims, fp, hit, freeSpot, rules, autoFit, structure, bom, boxes, planLoad, refreshLogistics, costs, tech, zones, colsIn, orderQty, orderPrice,
  logoSVG, brandDraw, dark, head, foot, flags, curMode, PH_COL, resetHist() { hist = []; lastDesign = DESIGN(); }
};
const planner=window.createPlanner(API);
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? null);
}


