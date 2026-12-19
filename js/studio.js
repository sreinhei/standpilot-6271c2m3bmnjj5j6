/* Studio: Nutzungsszenarien mit Personen, Varianten & Vergleich, Konzeptpräsentation, Kundenfeedback mit Umsetzung, Pläne. */
(window.EXT = window.EXT || []).push(A => {
const { P, V3, HOOK, $, esc, nf, eur } = A;
const D = window.D, CAT = D.CAT;
const S = () => A.S;

/* ================= Änderungen aus Freitext ================= */
const SYN = [
  ['stehtisch', /steh-?tisch|bistrotisch/], ['ledwand', /led-?\s?wand|videowand|led\b|großbild/], ['prospekt', /prospekt|flyer|broschüre/],
  ['tisch', /besprechungs?-?tisch|besprechung|konferenztisch|\btisch/], ['lounge', /lounge|sitzgruppe|sofa|couch|sessel/],
  ['bar', /kaffeebar|\bbar\b|catering|kaffee/], ['theke', /theke|counter|empfang/], ['display', /display|bildschirm|monitor|stele|screen/],
  ['pflanze', /pflanze|grün|baum|olive/], ['pylon', /pylon|logo-?turm|turm/], ['traverse', /traverse|banner|hängend|abhängung/], ['exponat', /exponat|maschine|motor|produkt/]
];
const NUM = { ein: 1, eine: 1, einen: 1, einem: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, beide: 2, paar: 2 };
function qty(t) { const m = t.match(/\b(\d+)\b/); if (m) return +m[1]; for (const [w, n] of Object.entries(NUM)) if (new RegExp('\\b' + w + '\\b').test(t)) return n; return 1; }
function catIn(t) { const out = []; let rest = t; SYN.forEach(([c, re]) => { if (re.test(rest)) { out.push([c, rest.search(re)]); rest = rest.replace(re, ' '.repeat(10)); } }); return out.sort((a, b) => a[1] - b[1]).map(x => x[0]); }
function parseChanges(text) {
  const ops = [];
  const clauses = String(text).toLowerCase().replace(/\s+/g, ' ').split(/(?<!\d)\.|\.(?!\d)|[;!?\n]|,(?![^(]*\))| und dafür | dafür | außerdem | sowie | und (?=(?:die|der|das|den|dem|ein|eine|einen|zwei|drei|vier|bitte|auch|noch|wir|es|mehr|weniger|kein|keine|ohne)\b)/).map(x => x.trim()).filter(Boolean);
  clauses.forEach(c => {
    const neg = /\b(ohne|kein|keine|keinen|weg|entfern|raus|streich|weniger|reduz|nicht mehr)/.test(c);
    const cats = catIn(c);
    let m;
    if ((m = c.match(/budget[^0-9]*([\d.]+)\s*(t€|tsd|k|000)?/))) { let v = +m[1].replace(/\./g, ''); if (m[2] && v < 1000) v *= 1000; ops.push({ type: 'budget', val: v, txt: 'Budget ' + eur(v) }); return; }
    if ((m = c.match(/(\d+(?:,\d)?)\s*[x×]\s*(\d+(?:,\d)?)\s*m?/))) { const W = +m[1].replace(',', '.'), Dd = +m[2].replace(',', '.'); ops.push({ type: 'stand', W, D: Dd, txt: `Fläche ${nf(W, 1)} × ${nf(Dd, 1)} m` }); return; }
    if (/podest|boden/.test(c) && !cats.length) { ops.push({ type: 'set', key: 'podest', val: !neg, txt: neg ? 'ohne Podest' : 'mit Podest' }); return; }
    if (/kabine|lager/.test(c) && !cats.length) { ops.push({ type: 'set', key: 'cabin', val: !neg, txt: neg ? 'ohne Kabine' : 'mit Kabine' }); return; }
    if (/(farbe|blau|grün|rot|ton|hell|dunkel)/.test(c) && /(dunkler|kräftiger|satter|zu hell)/.test(c)) { ops.push({ type: 'color', d: -0.18, txt: 'Hauptfarbe dunkler' }); return; }
    if (/(farbe|blau|grün|rot|ton|hell|dunkel)/.test(c) && /(heller|freundlicher|zu dunkel)/.test(c)) { ops.push({ type: 'color', d: 0.18, txt: 'Hauptfarbe heller' }); return; }
    if ((m = c.match(/(?:statt|anstelle|anstatt)\s+(.+)/)) && cats.length >= 2) {
      const after = catIn(m[1])[0], other = cats.find(x => x !== after) || cats[1];
      ops.push({ type: 'del', cat: after, n: 1, txt: '1 × ' + CAT[after].name + ' entfernen' }, { type: 'add', cat: other, n: 1, txt: '1 × ' + CAT[other].name + ' ergänzen' }); return;
    }
    if (cats.length && /(größer|mehr platz|mehr sitz)/.test(c) && cats[0] === 'lounge') { ops.push({ type: 'add', cat: 'stehtisch', n: 1, txt: 'Lounge-Bereich erweitern: zusätzlicher Stehtisch' }, { type: 'add', cat: 'pflanze', n: 1, txt: 'Pflanze als Sichtschutz an der Lounge' }); return; }
    if (cats.length && /(abschirm|sichtschutz|ruhiger|diskret)/.test(c)) { ops.push({ type: 'add', cat: 'pflanze', n: 2, txt: '2 Pflanzen als Sichtschutz' }); return; }
    if (cats.length) {
      cats.forEach(cat => {
        const n = /\balle\b/.test(c) || /\b(ohne|kein|keine|keinen)\b/.test(c) ? 99 : qty(c);
        if (neg) ops.push({ type: 'del', cat, n, txt: (n >= 99 ? 'alle ' : n + ' × ') + CAT[cat].name + ' entfernen' });
        else ops.push({ type: 'add', cat, n, txt: n + ' × ' + CAT[cat].name + ' ergänzen' });
      });
      return;
    }
    if (c.length > 3) ops.push({ type: 'note', txt: c.charAt(0).toUpperCase() + c.slice(1) });
  });
  return ops;
}
function shade(hex, p) { const n = parseInt(hex.slice(1), 16); const f = v => Math.max(0, Math.min(255, Math.round(p < 0 ? v * (1 + p) : v + (255 - v) * p))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join(''); }
function applyOps(ops) {
  const s = S(); let n = 0;
  ops.forEach(o => {
    if (o.off) return;
    if (o.type === 'add') { for (let i = 0; i < Math.min(o.n, 6); i++) A.addItem(o.cat); n++; }
    if (o.type === 'del') { const l = s.items.filter(i => i.cat === o.cat); l.slice(Math.max(0, l.length - o.n)).forEach(it => { s.items = s.items.filter(i => i !== it); }); n++; }
    if (o.type === 'set') { s[o.key] = o.val; n++; }
    if (o.type === 'color') { s.brand.c1 = shade(s.brand.c1, o.d); s.brand.v++; n++; }
    if (o.type === 'budget') { s.brief.budget = o.val; n++; }
    if (o.type === 'stand') { const sx = o.W / s.stand.W, sz = o.D / s.stand.D; s.items.forEach(i => { i.x = +(i.x * sx).toFixed(2); i.z = +(i.z * sz).toFixed(2); }); s.stand = { W: o.W, D: o.D }; n++; }
  });
  A.V && A.V.resetBrand();
  return n;
}
A.parseChanges = parseChanges; A.applyOps = applyOps;

/* ================= Kennzahlen eines Entwurfs ================= */
function seats(st) { return st.items.reduce((s, i) => s + ({ tisch: 4, lounge: 4, stehtisch: 2, bar: 2 }[i.cat] || 0), 0); }
function evalDesign(st) {
  return A.withState(st, () => {
    const lp = A.planLoad(), c = A.costs(), tot = Object.values(c).reduce((a, b) => a + b, 0);
    const bt = A.buildTime ? A.buildTime() : null;
    const f = A.fairOf(A.cur());
    return { cost: tot, veh: lp.multi ? lp.loads.length + ' × ' + lp.veh.name : lp.veh.name, vehIdx: D.VEH.findIndex(v => v.id === lp.veh.id) + lp.loads.length - 1,
      kg: lp.total, n: lp.boxes.length, seats: seats(st), items: st.items.length, aufH: bt ? bt.total / 60 : 0, days: bt ? bt.days : 0,
      co2: Math.round(f.distanceKm * 2 * lp.loads.length * D.FUEL[lp.veh.id] / 100 * 2.65), budget: st.brief.budget, power: A.tech().tier };
  });
}
A.evalDesign = evalDesign;
const designOf = st => JSON.parse(JSON.stringify({ items: st.items, podest: st.podest, cabin: st.cabin, stand: st.stand, brand: st.brand, deck: st.deck, exhibitOwn: st.exhibitOwn, uid: st.uid }));
const stateWith = d => Object.assign({}, S(), JSON.parse(JSON.stringify(d)));

/* ================= Wegesuche im Grundriss ================= */
const G = 0.2;
function grid(inflate) {
  const s = S(), W = s.stand.W, Dd = s.stand.D, nx = Math.ceil((W + 3) / G), nz = Math.ceil((Dd + 3) / G);
  const block = new Uint8Array(nx * nz);
  const obs = [];
  s.items.forEach(i => { if (!CAT[i.cat].hang) obs.push(A.fp(i)); });
  obs.push({ x0: -9, x1: W, z0: -9, z1: 0.1 }, { x0: -9, x1: 0.1, z0: -9, z1: Dd + 9 });
  if (s.cabin) obs.push({ x0: 0, x1: 2.15, z0: 0, z1: 1.65 });
  A.colsIn().forEach(c => obs.push({ x0: c.lx - 0.45, x1: c.lx + 0.45, z0: c.lz - 0.45, z1: c.lz + 0.45 }));
  for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
    const x = (ix + 0.5) * G, z = (iz + 0.5) * G;
    if (obs.some(o => x > o.x0 - inflate && x < o.x1 + inflate && z > o.z0 - inflate && z < o.z1 + inflate)) block[ix * nz + iz] = 1;
  }
  return { nx, nz, block, obs };
}
function clearance(g, x, z) { let d = 9; g.obs.forEach(o => { const dx = Math.max(o.x0 - x, 0, x - o.x1), dz = Math.max(o.z0 - z, 0, z - o.z1); d = Math.min(d, Math.hypot(dx, dz)); }); return d; }
/* Durchgangsbreite quer zur Laufrichtung: links + rechts bis zum nächsten Hindernis, Start- und Zielbereich ausgenommen */
function corridor(g, pts) {
  const s = S(), inObs = (x, z) => g.obs.some(o => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1);
  let acc = 0, min = 9; const L = []; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(acc); }
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]; if (p[0] > s.stand.W || p[1] > s.stand.D || L[i - 1] < 0.8 || acc - L[i - 1] < 1.0) continue;
    const dx = pts[i + 1][0] - pts[i - 1][0], dz = pts[i + 1][1] - pts[i - 1][1], n = Math.hypot(dx, dz) || 1, nx = -dz / n, nz = dx / n;
    const ray = sg => { for (let d = 0.05; d < 3; d += 0.05) { const x = p[0] + nx * d * sg, z = p[1] + nz * d * sg; if (inObs(x, z) || x < 0 || z < 0) return d; if (x > s.stand.W + 0.05 || z > s.stand.D + 0.05) return 3; } return 3; };
    min = Math.min(min, ray(1) + ray(-1));
  }
  return min;
}
function astar(g, a, b) {
  const { nx, nz, block } = g, id = (x, z) => x * nz + z;
  const cell = p => [Math.max(0, Math.min(nx - 1, Math.floor(p[0] / G))), Math.max(0, Math.min(nz - 1, Math.floor(p[1] / G)))];
  const near = c => { if (!block[id(...c)]) return c; let best = null, bd = 1e9; for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) { const x = c[0] + dx, z = c[1] + dz; if (x < 0 || z < 0 || x >= nx || z >= nz || block[id(x, z)]) continue; const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = [x, z]; } } return best; };
  const s0 = near(cell(a)), t0 = near(cell(b)); if (!s0 || !t0) return null;
  const gS = new Float32Array(nx * nz).fill(1e9), from = new Int32Array(nx * nz).fill(-1), open = [[0, ...s0]]; gS[id(...s0)] = 0;
  const h = (x, z) => Math.hypot(x - t0[0], z - t0[1]);
  let it = 0;
  while (open.length && it++ < 60000) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, x, z] = open.splice(bi, 1)[0];
    if (x === t0[0] && z === t0[1]) break;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= nx || Z >= nz || block[id(X, Z)]) continue;
      if (dx && dz && (block[id(x + dx, z)] || block[id(x, z + dz)])) continue;
      const ng = gS[id(x, z)] + (dx && dz ? 1.414 : 1);
      if (ng < gS[id(X, Z)]) { gS[id(X, Z)] = ng; from[id(X, Z)] = id(x, z); open.push([ng + h(X, Z), X, Z]); }
    }
  }
  if (gS[id(...t0)] >= 1e9) return null;
  const pts = []; let c = id(...t0); while (c >= 0) { pts.push([(Math.floor(c / nz) + 0.5) * G, (c % nz + 0.5) * G]); c = from[c]; }
  pts.reverse();
  // vereinfachen: nur Richtungswechsel behalten
  const out = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const a1 = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), a2 = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]); if (Math.abs(a1 - a2) > 0.01) out.push(pts[i]); } out.push(pts[pts.length - 1]);
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return { pts: out, len, width: corridor(g, pts) };
}
function freeNear(g, p, taken = []) {
  const ok = (x, z) => { const ix = Math.floor(x / G), iz = Math.floor(z / G); return ix >= 0 && iz >= 0 && ix < g.nx && iz < g.nz && !g.block[ix * g.nz + iz] && !taken.some(t => Math.hypot(t[0] - x, t[1] - z) < 0.55); };
  if (ok(p[0], p[1])) return p;
  for (let r = 0.2; r < 3; r += 0.2) for (let a = 0; a < 6.28; a += 0.4) { const x = p[0] + Math.cos(a) * r, z = p[1] + Math.sin(a) * r; if (ok(x, z)) return [x, z]; }
  return p;
}
const first = cat => S().items.find(i => i.cat === cat);
const front = (it, d = 0.9) => { const f = A.fp(it); const r = it.r % 4; const cx = it.x, cz = it.z; return r === 0 ? [cx, f.z1 + d] : r === 1 ? [f.x1 + d, cz] : r === 2 ? [cx, f.z0 - d] : [f.x0 - d, cz]; };
function lineHits(a, b, h0, ignore = []) {
  const hits = [];
  S().items.forEach(i => { if (CAT[i.cat].hang || ignore.includes(i) || CAT[i.cat].h < h0) return; const f = A.fp(i);
    for (let k = 0.05; k < 0.97; k += 0.03) { const x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k; if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) { hits.push(i); break; } } });
  return hits;
}
const edgeDist = p => Math.min(S().stand.D - p[1], S().stand.W - p[0]);

/* ================= Nutzungsszenarien ================= */
const BLUE = '#257de0', STAFF = '#f47230', GRP = '#00b894', YEL = '#f2a600', VIO = '#6a4ce2';
const SCEN = {
  gespraech: { name: 'Kundengespräch in der Lounge', icon: '☕', run() {
    const s = S(), lo = first('lounge') || first('tisch'); if (!lo) return { err: 'Keine Lounge und kein Besprechungstisch im Entwurf.' };
    const g = grid(0.3), E = [s.stand.W * 0.75, s.stand.D + 1.6], th = first('theke'), bar = first('bar');
    const seat = [lo.x, lo.z], p1 = astar(g, E, seat), host0 = th ? front(th, 0.7) : [s.stand.W * 0.6, s.stand.D - 1];
    if (!p1) return { err: 'Die Lounge ist vom Gang aus nicht erreichbar – Weg zugestellt.' };
    const p2 = astar(g, host0, seat) || { pts: [host0, seat], len: 3 };
    const p3 = bar ? astar(g, front(bar, 0.6), seat) : null;
    const end = p1.pts[p1.pts.length - 1];
    const ax = lo.r % 2 ? [0, 1] : [1, 0], s1 = [lo.x - ax[0] * 0.55, lo.z - ax[1] * 0.55], s2 = [lo.x + ax[0] * 0.7, lo.z + ax[1] * 0.7];
    const people = [
      { path: p1.pts.concat([s1]), col: BLUE, label: 'Kunde', sit: true, face: s2, delay: 0.3, talk: true },
      { path: [host0, ...p2.pts.slice(1), s2], col: STAFF, kind: 'staff', label: 'Berater', sit: true, face: s1, delay: 1.2, talk: true }
    ];
    if (p3) people.push({ path: [...p3.pts.slice(0, -1), [end[0], end[1] + 0.55], ...p3.pts.slice(0, -1).reverse()], col: YEL, kind: 'staff', label: 'Service', delay: 7 });
    const priv = edgeDist(seat), checks = [
      [p1.width >= 1.2 ? 'ok' : p1.width >= 0.9 ? 'warn' : 'bad', 'Weg vom Gang zur Lounge', `${nf(p1.len, 1)} m, engste Stelle ${nf(p1.width, 2)} m`],
      [priv >= 2 ? 'ok' : 'warn', 'Diskretion', priv >= 2 ? `Sitzplatz ${nf(priv, 1)} m vom Gang entfernt – Gespräche nicht mithörbar.` : `Sitzplatz nur ${nf(priv, 1)} m vom Gang – Sichtschutz empfohlen.`, priv < 2 && 'screen'],
      [p3 ? (p3.len <= 6 ? 'ok' : 'warn') : 'warn', 'Bewirtung', p3 ? `Weg Bar → Lounge ${nf(p3.len, 1)} m${p3.len > 6 ? ' – Bar näher an die Lounge' : ''}` : 'Keine Bar im Entwurf – Bewirtung über Catering'],
      [seats(s) >= s.brief.meet * 4 ? 'ok' : 'warn', 'Sitzplätze', `${seats(s)} Plätze für ${s.brief.meet} parallele Gespräche à 4 Personen`]
    ];
    return { people, paths: [{ pts: p1.pts, col: BLUE }, { pts: p2.pts, col: STAFF }].concat(p3 ? [{ pts: p3.pts, col: YEL }] : []), checks, cam: 'iso', dur: 9 };
  } },
  video: { name: 'Gruppe schaut ein Video', icon: '▶', run() {
    const s = S(), sc = first('ledwand') || first('display'); if (!sc) return { err: 'Keine LED-Wand und kein Display im Entwurf.' };
    const c = CAT[sc.cat], g = grid(0.25), r = sc.r % 4, nrm = [[0, 1], [1, 0], [0, -1], [-1, 0]][r], sp = [sc.x, sc.z];
    const ideal = sc.cat === 'ledwand' ? 3.4 : 2.2, n = 8, people = [], pos = [], E = [s.stand.W * 0.7, s.stand.D + 1.8];
    let blocked = 0, outside = 0;
    for (let i = 0; i < n; i++) {
      const row = i < 5 ? 0 : 1, k = row ? (i - 5 - 1) : (i - 2), d = ideal + row * 0.8;
      const tx = [-nrm[1], nrm[0]], p = freeNear(g, [sp[0] + nrm[0] * d + tx[0] * k * 0.75, sp[1] + nrm[1] * d + tx[1] * k * 0.75], pos);
      if (p[0] < 0.3 || p[1] < 0.3 || p[0] > s.stand.W + 1.5 || p[1] > s.stand.D + 1.5) continue;
      if (p[0] > s.stand.W || p[1] > s.stand.D) outside++;
      const hs = lineHits(p, sp, 1.3, [sc]); if (hs.length) blocked++;
      const path = astar(g, E, p); pos.push(p);
      people.push({ path: path ? path.pts : [E, p], col: hs.length ? '#ec4647' : GRP, face: sp, delay: i * 0.5, label: i === 0 ? 'Gruppe (8)' : '' });
    }
    const w = c.w, a = [sp[0] + nrm[0] * 0.2 - nrm[1] * w / 2, sp[1] + nrm[1] * 0.2 + nrm[0] * w / 2];
    const cone = { o: sp, a: [sp[0] + nrm[0] * 6 - nrm[1] * 3.4, sp[1] + nrm[1] * 6 + nrm[0] * 3.4], b: [sp[0] + nrm[0] * 6 + nrm[1] * 3.4, sp[1] + nrm[1] * 6 - nrm[0] * 3.4], col: GRP };
    const tall = S().items.filter(i => i !== sc && CAT[i.cat].h > 1.3 && !CAT[i.cat].hang && pos.some(p => lineHits(p, sp, 1.3, [sc]).includes(i)));
    const checks = [
      [blocked === 0 ? 'ok' : 'bad', 'Sichtlinie', blocked ? `${blocked} von ${people.length} Personen sehen das Bild nicht frei – verdeckt durch ${tall.map(i => CAT[i.cat].name).join(', ')}.` : 'Alle Personen sehen das Bild frei.', blocked && 'sight'],
      [outside === 0 ? 'ok' : 'warn', 'Platz für die Gruppe', outside ? `${outside} Personen stehen im Gang – Zuschauerfläche reicht nicht.` : 'Gruppe steht vollständig auf der Standfläche.'],
      ['ok', 'Betrachtungsabstand', `${nf(ideal, 1)} m bei ${c.name} – angenehm für ${sc.cat === 'ledwand' ? 'Pixelabstand 2,6 mm' : '55"-Display'}.`],
      [A.zones().some(z => z.name === 'Besprechung' && Math.hypot((z.x0 + z.x1) / 2 - sp[0], (z.z0 + z.z1) / 2 - sp[1]) < 4) ? 'warn' : 'ok', 'Akustik', 'Abstand der Tonquelle zur Besprechungszone prüfen (Erfahrung Nordwerk 2026: LED-Wand zu laut neben Besprechung).']
    ];
    return { people, cones: [cone], checks, cam: 'iso', dur: 10 };
  } },
  demo: { name: 'Produktdemo am Exponat', icon: '⚙', run() {
    const s = S(), ex = first('exponat'); if (!ex) return { err: 'Kein Exponat im Entwurf.' };
    const g = grid(0.25), c = CAT[ex.cat], R = Math.max(c.w, c.d) / 2 + 1.0, E = [s.stand.W * 0.7, s.stand.D + 1.8], people = [];
    let free = 0;
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * 0.15 + i / 8 * Math.PI * 2, p = [ex.x + Math.cos(a) * R, ex.z + Math.sin(a) * R];
      const ok = p[0] > 0.3 && p[1] > 0.3 && p[0] < s.stand.W + 1 && p[1] < s.stand.D + 1 && !s.items.some(j => j !== ex && !CAT[j.cat].hang && (() => { const f = A.fp(j); return p[0] > f.x0 - 0.25 && p[0] < f.x1 + 0.25 && p[1] > f.z0 - 0.25 && p[1] < f.z1 + 0.25; })());
      if (!ok) continue; free++;
      const path = astar(g, i === 0 ? front(first('theke') || ex, 0.8) : E, p);
      people.push({ path: path ? path.pts : [E, p], col: i === 0 ? STAFF : VIO, kind: i === 0 ? 'staff' : '', face: [ex.x, ex.z], delay: i * 0.6, label: i === 0 ? 'Vorführer' : '', talk: i === 0 });
    }
    const t = A.tech();
    const checks = [
      [free >= 6 ? 'ok' : free >= 4 ? 'warn' : 'bad', 'Platz rund um das Exponat', `${free} von 8 Positionen im Abstand ${nf(R, 1)} m frei (Sicherheitsabstand 1 m zur Maschine).`, free < 6 && 'demo'],
      [t.ex ? 'ok' : 'warn', 'Starkstrom für Live-Betrieb', t.ex ? 'CEE 16 A ist eingeplant.' : 'Kein Starkstrom eingeplant.'],
      [edgeDist([ex.x, ex.z]) < 4 ? 'ok' : 'warn', 'Sichtbarkeit vom Gang', `Exponat ${nf(edgeDist([ex.x, ex.z]), 1)} m vom Gang – ${edgeDist([ex.x, ex.z]) < 4 ? 'zieht Laufpublikum an' : 'eher versteckt'}.`],
      ['ok', 'Absperrung', 'Bodenmarkierung und Not-Aus-Schalter am Sockel vorsehen (Maschinenrichtlinie, Vorführbetrieb).']
    ];
    return { people, areas: [{ x0: ex.x - R + 0.6, x1: ex.x + R - 0.6, z0: ex.z - R + 0.6, z1: ex.z + R - 0.6, col: '#ec4647', op: 0.12, label: 'Sicherheitsbereich' }], checks, cam: 'iso', dur: 9 };
  } },
  andrang: { name: 'Besucherandrang am Nachmittag', icon: '👥', run() {
    const s = S(), g = grid(0.28), pois = ['theke', 'exponat', 'ledwand', 'bar', 'prospekt', 'display', 'stehtisch'].map(first).filter(Boolean).map(i => front(i, 0.8));
    const starts = [[s.stand.W * 0.3, s.stand.D + 1.5], [s.stand.W + 1.5, s.stand.D * 0.5], [s.stand.W * 0.8, s.stand.D + 1.6]];
    const people = []; let narrow = 9, unreach = 0, lens = [];
    for (let i = 0; i < 18; i++) {
      const a = starts[i % 3], b = pois[i % pois.length], c = pois[(i * 3 + 1) % pois.length];
      const p1 = astar(g, a, b), p2 = astar(g, b, c);
      if (!p1 || !p2) { unreach++; continue; }
      narrow = Math.min(narrow, p1.width, p2.width); lens.push(p1.len + p2.len);
      people.push({ path: [...p1.pts, ...p2.pts.slice(1), ...p2.pts.slice(0, -1).reverse(), ...p1.pts.slice(0, -1).reverse()], col: [BLUE, GRP, VIO, YEL][i % 4], delay: i * 0.7, loop: true, speed: 0.9 + (i % 3) * 0.15 });
    }
    const st = A.structure(), freeA = s.stand.W * s.stand.D - s.items.filter(i => !CAT[i.cat].hang).reduce((t, i) => { const [w, d] = A.dims(i); return t + w * d; }, 0) - (s.cabin ? 3.5 : 0);
    const dens = freeA / (people.length + s.brief.staff);
    const checks = [
      [narrow >= 1.2 ? 'ok' : narrow >= 0.9 ? 'warn' : 'bad', 'Engstellen', `Engste Stelle auf den Hauptwegen ${nf(narrow, 2)} m (Ziel ≥ 1,20 m).`, narrow < 1.2 && 'narrow'],
      [dens >= 2 ? 'ok' : dens >= 1.2 ? 'warn' : 'bad', 'Flächen je Person', `${nf(dens, 1)} m² freie Fläche je Person bei ${people.length} Besuchern und ${s.brief.staff} Standpersonal.`],
      [unreach ? 'bad' : 'ok', 'Erreichbarkeit', unreach ? `${unreach} Ziele nicht erreichbar.` : 'Alle Anlaufpunkte sind erreichbar.'],
      ['ok', 'Rettungsweg', `Längster Weg zum Gang ca. ${nf(Math.hypot(s.stand.W, s.stand.D) * 0.6, 1)} m (Grenze nach Technischen Richtlinien meist 20 m).`]
    ];
    return { people, checks, cam: 'vogel', dur: 14 };
  } },
  barriere: { name: 'Barrierefrei mit Rollstuhl', icon: '♿', run() {
    const s = S(), g = grid(0.45), E = [s.stand.W * 0.75, s.stand.D + 1.6];
    const goals = [['Theke', first('theke')], ['Lounge', first('lounge')], ['Exponat', first('exponat')]].filter(x => x[1]);
    let at = E; const path = [E]; const checks = []; let ok = true;
    goals.forEach(([n, it]) => { const p = astar(g, at, front(it, 0.9)); if (!p) { ok = false; checks.push(['bad', n + ' mit Rollstuhl', 'nicht erreichbar mit 0,90 m Durchgang', 'narrow']); return; } path.push(...p.pts.slice(1)); at = p.pts[p.pts.length - 1]; checks.push([p.width >= 1.5 ? 'ok' : p.width >= 0.9 ? 'warn' : 'bad', n + ' mit Rollstuhl', `Weg ${nf(p.len, 1)} m, engste Stelle ${nf(p.width, 2)} m${p.width < 1.5 ? ' (Wendekreis 1,50 m nur eingeschränkt)' : ''}`]); });
    checks.push([s.podest ? 'warn' : 'ok', 'Podestkante', s.podest ? '10 cm Podest: Rampen an den Zugängen einplanen (in Stückliste enthalten: Alu-Kante mit Rampe).' : 'Kein Podest – stufenlos.']);
    checks.push([first('theke') ? 'warn' : 'ok', 'Thekenhöhe', 'Theke 1,10 m: abgesenkten Bereich 0,80 m für Rollstuhlnutzer vorsehen.']);
    return { people: [{ path, col: VIO, kind: 'wheel', label: 'Rollstuhl', speed: 0.8, delay: 0.3 }], paths: [{ pts: path, col: VIO }], checks, cam: 'iso', dur: 12 };
  } }
};
let scen = 'gespraech', scenRes = null, scenKey = 0;
function runScen() { scenRes = SCEN[scen].run(); scenKey++; return scenRes; }
let sumCache = null, sumSig = '';
A.scenarioSummary = () => { const sig = JSON.stringify([S().items, S().stand, S().cabin, S().podest]); if (sumCache && sig === sumSig) return sumCache; sumSig = sig; sumCache = Object.entries(SCEN).map(([k, sc]) => { const r = sc.run(); return { k, name: sc.name, err: r.err, bad: (r.checks || []).filter(c => c[0] === 'bad').length, warn: (r.checks || []).filter(c => c[0] === 'warn').length, checks: r.checks || [] }; }); return sumCache; };
A.runScenario = k => { if (SCEN[k]) { scen = k; scenRes = null; location.hash = 'szenarien'; A.render(); } };
A.SCEN = SCEN;
function fix(kind) {
  const s = S();
  if (kind === 'screen') { const lo = first('lounge') || first('tisch'); const it = A.addItem('pflanze'); it.x = Math.min(s.stand.W - 0.4, lo.x + 1.6); it.z = Math.min(s.stand.D - 0.4, lo.z + 1.4); if (A.hit(it, s.items.filter(j => j !== it))) A.freeSpot(it, s.items.filter(j => j !== it)); return 'Pflanze als Sichtschutz zwischen Lounge und Gang gesetzt'; }
  if (kind === 'sight') { const sc = first('ledwand') || first('display'); const sp = [sc.x, sc.z]; const pts = (scenRes.people || []).map(p => p.path[p.path.length - 1]); const bad = new Set(); pts.forEach(p => lineHits(p, sp, 1.3, [sc]).forEach(i => bad.add(i))); let n = 0;
    const nrm = [[0, 1], [1, 0], [0, -1], [-1, 0]][sc.r % 4];
    bad.forEach(i => { const ox = i.x, oz = i.z; const tries = [[nrm[1] * 2.6, nrm[0] * 2.6], [-nrm[1] * 2.6, -nrm[0] * 2.6], [nrm[0] * 1.6, nrm[1] * 1.6], [nrm[1] * 3.2 + nrm[0], nrm[0] * 3.2 + nrm[1]], [-nrm[1] * 3.2 + nrm[0], -nrm[0] * 3.2 + nrm[1]]];
      let done = false; for (const [dx, dz] of tries) { i.x = +(ox + dx).toFixed(2); i.z = +(oz + dz).toFixed(2); if (!A.hit(i, s.items.filter(j => j !== i)) && !pts.some(p => lineHits(p, sp, 1.3, [sc]).includes(i))) { done = true; break; } }
      if (!done) { i.x = ox; i.z = oz; } else n++; });
    return n + ' Bauteil(e) aus der Sichtachse verschoben'; }
  if (kind === 'narrow' || kind === 'demo') { const small = s.items.filter(i => ['stehtisch', 'prospekt', 'pflanze'].includes(i.cat)); const v = small[small.length - 1]; if (v) { s.items = s.items.filter(i => i !== v); return CAT[v.cat].name + ' entfernt, um Platz zu schaffen'; } }
  return 'Keine automatische Korrektur verfügbar';
}
P.szenarien = s => {
  const r = scenRes || runScen();
  const sum = A.scenarioSummary();
  return A.head(s) + `<h2>Szenario wählen</h2><div class="scen">${Object.entries(SCEN).map(([k, x]) => { const m = sum.find(y => y.k === k); return `<button class="${k === scen ? 'on' : ''}" data-act="scen" data-k="${k}"><span class="ic">${x.icon}</span><b>${esc(x.name)}</b><small>${m.err ? 'nicht möglich' : m.bad ? m.bad + ' Probleme' : m.warn ? m.warn + ' Hinweise' : 'alles in Ordnung'}</small><i class="dot ${m.err || m.bad ? 'bad' : m.warn ? 'warn' : 'ok'}"></i></button>`; }).join('')}</div>
  ${r.err ? `<div class="ck bad"><i>!</i><div>${esc(r.err)}</div></div>` : `<div class="row" style="margin:10px 0"><button class="btn pri" data-act="scenplay">▶ Szenario abspielen</button><span class="note">${(r.people || []).length} Personen, Wege per Wegesuche auf 20-cm-Raster</span></div>
  <h2>Ergebnis</h2><div class="checks">${r.checks.map(c => `<div class="ck ${c[0]}"><i>${c[0] === 'ok' ? '✓' : '!'}</i><div><b>${esc(c[1])}</b><br>${esc(c[2])}${c[3] ? ` <button class="btn sm" data-act="scenfix" data-k="${c[3]}">Automatisch beheben</button>` : ''}</div></div>`).join('')}</div>`}
  <h2>Alle Szenarien im Überblick</h2><table><thead><tr><th>Szenario</th><th class="n">Probleme</th><th class="n">Hinweise</th></tr></thead><tbody>${sum.map(m => `<tr class="${m.k === scen ? 'hi' : ''}"><td>${esc(m.name)}</td><td class="n">${m.err ? '–' : m.bad}</td><td class="n">${m.err ? '–' : m.warn}</td></tr>`).join('')}</tbody></table>
  <p class="note tip">Wegesuche mit Personenradius 30 cm, Rollstuhl 45 cm. Sichtlinien gegen alle Bauteile über 1,30 m Höhe. Richtwerte: Durchgang ≥ 1,20 m, Rollstuhl-Wendekreis 1,50 m.</p>` + A.foot(s);
};
V3.szenarien = () => { const r = scenRes || runScen(); return { camKey: 'szen' + scen, cam: r.cam || 'iso', extra: r.err ? {} : { people: r.people, paths: r.paths, cones: r.cones, areas: r.areas, peopleKey: 'k' + scenKey } }; };
HOOK.act.scen = b => { scen = b.dataset.k; scenRes = null; A.render(); };
HOOK.act.scenplay = () => { A.V && A.V.replay(); };
HOOK.act.scenfix = b => { const msg = fix(b.dataset.k); scenRes = null; A.changed('Szenario: ' + msg); A.toast(esc(msg)); };
HOOK.change.push(() => { scenRes = null; });

/* ================= Varianten ================= */
function vlist() { const s = S(); if (!s.variants) s.variants = []; return s.variants; }
function addVariant(name, note, d) {
  const s = S(), v = { id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, note, at: new Date().toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), d: d || designOf(s) };
  vlist().push(v); thumbV(v); return v;
}
A.addVariant = addVariant;
const vimg = {};
function thumbV(v) { try { const url = A.renderState(stateWith(v.d), { w: 400, h: 250 }); if (url) vimg[v.id] = url; } catch (e) {} }
function genVariant(kind) {
  const base = designOf(S()), st = stateWith(base);
  let name = '', note = '';
  A.withState(st, () => {
    const has = c => st.items.some(i => i.cat === c);
    const rm = (c, n = 1) => { const l = st.items.filter(i => i.cat === c); l.slice(-n).forEach(x => { st.items = st.items.filter(i => i !== x); }); };
    if (kind === 'kompakt') { name = 'Kompakt'; note = 'Kosten runter: LED-Wand → Display, weniger Deko, ohne Podest'; if (has('ledwand')) { rm('ledwand'); A.addItem('display'); } rm('pflanze', 9); rm('stehtisch', 1); st.podest = false; rm('traverse', 9); }
    if (kind === 'premium') { name = 'Premium'; note = 'Mehr Aufenthaltsqualität: zweite Lounge, LED-Wand, Traverse, Grün'; if (!has('ledwand')) A.addItem('ledwand'); A.addItem('lounge'); A.addItem('pflanze'); A.addItem('pflanze'); if (!has('traverse')) A.addItem('traverse'); }
    if (kind === 'logistik') {
      name = 'Logistik-optimiert'; const v0 = evalDesign(st).vehIdx; const steps = [];
      const tries = [['ledwand', () => { rm('ledwand'); A.addItem('display'); return 'LED-Wand → Display'; }], ['podest', () => { st.podest = false; return 'ohne Podest'; }], ['pflanze', () => { rm('pflanze', 9); return 'Pflanzen vor Ort mieten'; }], ['stehtisch', () => { rm('stehtisch', 9); return 'Stehtische vom Messe-Mietservice'; }], ['tisch', () => { rm('tisch', 1); return 'ein Besprechungstisch weniger'; }]];
      for (const [, f] of tries) { steps.push(f()); if (evalDesign(st).vehIdx < v0) break; }
      note = steps.join(', ') + (evalDesign(st).vehIdx < v0 ? ' → kleineres Fahrzeug' : ' → Fahrzeug bleibt, aber weniger Gewicht');
    }
    st.items.forEach(i => { delete i.appear; });
  });
  return addVariant(name, note, designOf(st));
}
P.varianten = s => {
  const cur = { id: 'cur', name: 'Aktueller Entwurf', note: 'Stand im Editor', d: designOf(S()) };
  const vs = [cur, ...vlist()];
  const ev = vs.map(v => evalDesign(stateWith(v.d)));
  const best = (k, min = true) => { const xs = ev.map(e => e[k]); const b = min ? Math.min(...xs) : Math.max(...xs); return xs.map(x => x === b && xs.filter(y => y === b).length < xs.length); };
  const rows = [['Kosten gesamt', 'cost', true, x => eur(x)], ['Fahrzeug', 'vehIdx', true, (x, e) => e.veh], ['Gewicht Ladung', 'kg', true, x => nf(x) + ' kg'], ['Packstücke', 'n', true, x => nf(x)], ['Sitzplätze', 'seats', false, x => nf(x)], ['Bauteile', 'items', null, x => nf(x)], ['Aufbau Mannstunden', 'aufH', true, x => nf(x, 1) + ' h'], ['CO₂ Transport', 'co2', true, x => nf(x) + ' kg'], ['Stromanschluss', 'power', true, x => x + ' kW']];
  return A.head(s) + `<h2>Varianten erzeugen</h2><div class="row"><button class="btn" data-act="vsave">Aktuellen Entwurf sichern</button><button class="btn" data-act="vgen" data-k="kompakt">+ Kompakt</button><button class="btn" data-act="vgen" data-k="premium">+ Premium</button><button class="btn" data-act="vgen" data-k="logistik">+ Logistik-optimiert</button></div>
  <h2>Vergleich</h2><div class="scroll"><table class="vcmp"><thead><tr><th></th>${vs.map((v, i) => `<th><div class="vthumb">${v.id === 'cur' ? '<span class="tag acc">im Editor</span>' : vimg[v.id] ? `<img src="${vimg[v.id]}" alt="Variante ${esc(v.name)}">` : A.iso(stateWith(v.d), 200, 120)}</div><b>${esc(v.name)}</b><br><small>${esc(v.note || '')}</small></th>`).join('')}</tr></thead>
  <tbody>${rows.map(([t, k, min, f]) => { const bb = min == null ? [] : best(k, min); return `<tr><td>${t}</td>${ev.map((e, i) => `<td class="n ${bb[i] ? 'best' : ''}">${f(e[k], e)}</td>`).join('')}</tr>`; }).join('')}
  <tr><td>Budget ${eur(S().brief.budget)}</td>${ev.map(e => `<td class="n"><span class="tag ${e.cost <= e.budget ? 'ok' : 'bad'}">${e.cost <= e.budget ? 'im Budget' : '+' + eur(e.cost - e.budget)}</span></td>`).join('')}</tr>
  <tr><td></td>${vs.map(v => v.id === 'cur' ? '<td></td>' : `<td class="n"><div class="row" style="justify-content:flex-end"><button class="btn sm pri" data-act="vuse" data-id="${v.id}">Aktivieren</button><button class="btn sm" data-act="vdel" data-id="${v.id}" aria-label="Variante ${esc(v.name)} löschen">✕</button></div></td>`).join('')}</tr></tbody></table></div>
  <p class="note tip">Grün = bester Wert. Jede Variante wird vollständig neu gerechnet: Packliste, Fahrzeugwahl, Kosten, Aufbauzeit. „Aktivieren“ lädt die Variante in den Editor, der vorherige Stand bleibt per Strg+Z erreichbar.</p>` + A.foot(s);
};
V3.varianten = () => ({ mode: 'foto', cam: 'iso' });
HOOK.act.vsave = () => { addVariant('Variante ' + String.fromCharCode(65 + vlist().length), 'gesichert'); A.renderPanel(); A.keep(); };
HOOK.act.vgen = b => { const v = genVariant(b.dataset.k); A.renderPanel(); A.keep(); A.toast(`Variante <b>${esc(v.name)}</b> erzeugt: ${esc(v.note)}`); };
HOOK.act.vuse = b => { const v = vlist().find(x => x.id === b.dataset.id); if (!v) return; Object.assign(S(), JSON.parse(JSON.stringify(v.d))); S().brand.v++; A.V && A.V.resetBrand(); A.changed('Variante ' + v.name); A.toast(`Variante <b>${esc(v.name)}</b> aktiv.`); };
HOOK.act.vdel = b => { S().variants = vlist().filter(x => x.id !== b.dataset.id); A.renderPanel(); A.keep(); };

/* ================= Kundenfeedback ================= */
let fbText = '', fbOps = null;
const FB_EX = ['Die Lounge bitte etwas abschirmen, da sollen Vertriebsgespräche stattfinden.', 'Statt dem Display hätten wir gern eine große LED-Wand.', 'Pflanzen bitte weg, dafür zwei Prospektständer mehr.', 'Das Blau ist uns zu hell.', 'Budget maximal 90.000 €, ohne Podest.', 'Zusätzlich ein Besprechungstisch.'];
P.feedback = s => {
  const st = S(); st.fb = st.fb || [];
  const ops = fbOps || [];
  return A.head(s) + `<h2>Rückmeldung des Kunden</h2>
  <label class="f"><span>Text aus Mail, Telefonnotiz oder Diktat</span><textarea id="fbt" rows="4" data-xk="fbt" placeholder="z. B. Die Lounge bitte abschirmen und statt dem Display eine LED-Wand.">${esc(fbText)}</textarea></label>
  <div class="row" style="margin:8px 0">${FB_EX.map(x => `<button class="btn sm" data-act="fbex" data-t="${esc(x)}">${esc(x.length > 38 ? x.slice(0, 36) + '…' : x)}</button>`).join('')}</div>
  <div class="row"><button class="btn pri" data-act="fbparse">In Änderungen übersetzen</button>${A.ai && A.ai.sample ? '<button class="btn" data-act="fbai">Mit Claude interpretieren</button>' : ''}<button class="btn" data-act="botmic">🎙 Diktieren</button>${st.pins && st.pins.filter(p => !p.done).length ? `<button class="btn" data-act="fbpins">${st.pins.filter(p => !p.done).length} offene 3D-Kommentare übernehmen</button>` : ''}</div>
  ${fbOps ? `<h2>Erkannte Änderungen</h2>${ops.length ? `<div class="checks">${ops.map((o, i) => `<label class="ck ${o.type === 'note' ? 'warn' : 'ok'} fbop"><i>${o.type === 'note' ? '?' : '✓'}</i><div><input type="checkbox" data-fbop="${i}" ${o.off ? '' : 'checked'} ${o.type === 'note' ? 'disabled' : ''}> <b>${esc(o.txt)}</b>${o.type === 'note' ? '<br><small>Nicht automatisch umsetzbar – als Aufgabe an Design & 3D</small>' : ''}</div></label>`).join('')}</div>
  <div class="row"><button class="btn pri" data-act="fbapply">Umsetzen als neue Variante</button></div>` : '<p>Keine konkreten Änderungen erkannt.</p>'}` : ''}
  ${st.fb.length ? `<h2>Feedback-Runden</h2><table><thead><tr><th>Runde</th><th>Rückmeldung</th><th class="n">Kosten vorher → nachher</th><th>Fahrzeug</th></tr></thead><tbody>${st.fb.map((f, i) => `<tr><td>${i + 1}<br><small>${esc(f.at)}</small></td><td>${esc(f.text)}<br><small>${f.ops.map(esc).join(' · ')}</small></td><td class="n">${eur(f.c0)} → <b>${eur(f.c1)}</b><br><small class="${f.c1 > f.c0 ? 'badtxt' : 'oktxt'}">${f.c1 > f.c0 ? '+' : ''}${eur(f.c1 - f.c0)}</small></td><td>${esc(f.v0)}${f.v0 !== f.v1 ? ' → <b>' + esc(f.v1) + '</b>' : ''}</td></tr>`).join('')}</tbody></table>` : ''}` + A.foot(s);
};
V3.feedback = () => ({ cam: 'iso' });
function fbApply() {
  const st = S(), ops = (fbOps || []).filter(o => !o.off && o.type !== 'note');
  if (!ops.length) return;
  const e0 = evalDesign(st); addVariant('vor Feedback ' + ((st.fb || []).length + 1), 'Stand vor der Rückmeldung');
  applyOps(ops);
  const e1 = evalDesign(st);
  st.fb = st.fb || []; st.fb.push({ at: new Date().toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), text: fbText, ops: ops.map(o => o.txt), c0: e0.cost, c1: e1.cost, v0: e0.veh, v1: e1.veh });
  addVariant('Feedback-Runde ' + st.fb.length, ops.map(o => o.txt).join(', '));
  (fbOps || []).filter(o => o.type === 'note').forEach(o => st.pins.push({ x: st.stand.W / 2, y: 2, z: st.stand.D / 2, t: 'Aus Feedback: ' + o.txt, done: false }));
  fbOps = null; fbText = '';
  A.changed('Kundenfeedback');
  A.toast(`Feedback umgesetzt: ${ops.length} Änderungen, Kosten ${e1.cost > e0.cost ? '+' : ''}${eur(e1.cost - e0.cost)}${e0.veh !== e1.veh ? ', Fahrzeug jetzt <b>' + esc(e1.veh) + '</b>' : ''}.`);
}
A.feedbackApply = (text) => { fbText = text; fbOps = parseChanges(text); fbApply(); };
HOOK.act.fbex = b => { fbText = b.dataset.t; fbOps = parseChanges(fbText); A.renderPanel(); };
HOOK.act.fbparse = () => { const t = $('#fbt'); fbText = t ? t.value : fbText; fbOps = parseChanges(fbText); A.renderPanel(); };
HOOK.act.fbpins = () => { fbText = S().pins.filter(p => !p.done).map(p => p.t).join('. '); fbOps = parseChanges(fbText); A.renderPanel(); };
HOOK.act.fbapply = () => fbApply();
HOOK.act.fbai = async b => {
  const t = $('#fbt'); fbText = t ? t.value : fbText; if (!fbText.trim()) return;
  b.disabled = true; b.textContent = 'Claude denkt …';
  try {
    const cats = Object.entries(CAT).map(([k, c]) => k + ' = ' + c.name).join('; ');
    const r = await A.ai.sample.json(`Du übersetzt Kundenfeedback zu einem Messestand in Änderungsbefehle. Bauteile: ${cats}. Erlaubte Befehle als JSON-Array von Objekten: {"type":"add"|"del","cat":"<bauteil>","n":<anzahl>,"txt":"<kurz deutsch>"}, {"type":"set","key":"podest"|"cabin","val":true|false,"txt":"…"}, {"type":"color","d":-0.18 oder 0.18,"txt":"…"}, {"type":"budget","val":<euro>,"txt":"…"}, {"type":"note","txt":"<nicht automatisch umsetzbar>"}. Antworte nur mit dem JSON-Array. Feedback: """${fbText}"""`, { modelTier: 'default' });
    fbOps = (Array.isArray(r) ? r : []).filter(o => o && o.type && (o.type !== 'add' && o.type !== 'del' || CAT[o.cat])).map(o => ({ ...o, n: Math.max(1, Math.min(99, +o.n || 1)), txt: String(o.txt || '').slice(0, 120) }));
  } catch (e) { A.toast('Claude nicht erreichbar – lokale Erkennung verwendet.'); fbOps = parseChanges(fbText); }
  A.renderPanel();
};
document.addEventListener('change', e => { const i = e.target.dataset.fbop; if (i != null && fbOps) { fbOps[+i].off = !e.target.checked; } });
document.addEventListener('input', e => { if (e.target.dataset.xk === 'fbt') fbText = e.target.value; });

/* ================= Pläne (Draufsicht) ================= */
function plan(kind = 'stand', w = 640) {
  const s = S(), W = s.stand.W, Dd = s.stand.D, m = 40, sc = (w - 2 * m) / (W + 1.5), h = Math.round(Dd * sc + 2 * m + 30);
  const X = x => m + x * sc, Y = z => m + z * sc;
  let o = `<svg viewBox="0 0 ${w} ${h}" width="100%" class="plan" role="img" aria-label="${kind === 'elektro' ? 'Elektroplan' : kind === 'zonen' ? 'Zonenplan' : 'Standplan'} ${nf(W, 1)} × ${nf(Dd, 1)} m" font-family="Geist, Arial, sans-serif">`;
  o += `<rect x="${X(0)}" y="${Y(0)}" width="${W * sc}" height="${Dd * sc}" fill="#f4f5f6" stroke="#111" stroke-width="1.5"/>`;
  o += `<rect x="${X(0)}" y="${Y(0) - 4}" width="${W * sc}" height="4" fill="#111"/><rect x="${X(0) - 4}" y="${Y(0)}" width="4" height="${Dd * sc}" fill="#111"/>`;
  for (let x = 1; x < W; x++) o += `<line x1="${X(x)}" y1="${Y(0)}" x2="${X(x)}" y2="${Y(Dd)}" stroke="#e1e3e6"/>`;
  for (let z = 1; z < Dd; z++) o += `<line x1="${X(0)}" y1="${Y(z)}" x2="${X(W)}" y2="${Y(z)}" stroke="#e1e3e6"/>`;
  if (kind === 'zonen') A.zones().forEach(z => { o += `<rect x="${X(z.x0)}" y="${Y(z.z0)}" width="${(z.x1 - z.x0) * sc}" height="${(z.z1 - z.z0) * sc}" fill="${z.col}" opacity=".28" stroke="${z.col}"/><text x="${X((z.x0 + z.x1) / 2)}" y="${Y((z.z0 + z.z1) / 2) + 4}" font-size="12" text-anchor="middle" fill="#111" font-weight="600">${esc(z.name)}</text>`; });
  if (s.cabin) o += `<rect x="${X(0)}" y="${Y(0)}" width="${2.15 * sc}" height="${1.65 * sc}" fill="#d3d6da" stroke="#111"/><text x="${X(1.07)}" y="${Y(0.9)}" font-size="11" text-anchor="middle">Kabine</text>`;
  s.items.forEach((i, n) => { const f = A.fp(i), c = CAT[i.cat];
    o += `<rect x="${X(f.x0)}" y="${Y(f.z0)}" width="${(f.x1 - f.x0) * sc}" height="${(f.z1 - f.z0) * sc}" fill="${c.hang ? 'none' : kind === 'stand' ? '#fff' : '#ffffffaa'}" stroke="${c.hang ? '#8a4fd1' : '#111'}" ${c.hang ? 'stroke-dasharray="5 3"' : ''}/>`;
    if (kind === 'stand') o += `<text x="${X(i.x)}" y="${Y(i.z) + 4}" font-size="11" text-anchor="middle" font-weight="600">${n + 1}</text>`;
    if (kind === 'elektro' && c.W) o += `<circle cx="${X(i.x)}" cy="${Y(i.z)}" r="9" fill="${i.cat === 'exponat' ? '#e4002b' : '#ff4f00'}"/><text x="${X(i.x)}" y="${Y(i.z) + 4}" font-size="9" fill="#fff" text-anchor="middle">${c.W >= 1000 ? nf(c.W / 1000, 1) + 'k' : c.W}</text>`;
  });
  if (kind === 'elektro') { const t = A.tech(); o += `<rect x="${X(0.3)}" y="${Y(1.8)}" width="${0.6 * sc}" height="${0.4 * sc}" fill="#111"/><text x="${X(1.0)}" y="${Y(2.05)}" font-size="11">Unterverteilung ${t.tier} kW</text>`;
    S().items.filter(i => CAT[i.cat].W).forEach(i => { o += `<path d="M${X(0.6)} ${Y(2)} L${X(0.6)} ${Y(i.z)} L${X(i.x)} ${Y(i.z)}" fill="none" stroke="#ff4f00" stroke-dasharray="4 3"/>`; }); }
  o += `<line x1="${X(0)}" y1="${Y(Dd) + 18}" x2="${X(W)}" y2="${Y(Dd) + 18}" stroke="#111"/><text x="${X(W / 2)}" y="${Y(Dd) + 32}" font-size="12" text-anchor="middle">${nf(W, 2)} m</text>`;
  o += `<line x1="${X(W) + 18}" y1="${Y(0)}" x2="${X(W) + 18}" y2="${Y(Dd)}" stroke="#111"/><text x="${X(W) + 24}" y="${Y(Dd / 2)}" font-size="12">${nf(Dd, 2)} m</text>`;
  o += `<text x="${X(W / 2)}" y="${Y(Dd) + 50}" font-size="11" text-anchor="middle" fill="#555">Gang · offene Seite</text></svg>`;
  return o;
}
A.plan = plan;

/* ================= Konzeptpräsentation ================= */
let deck = null, deckFor = '', slide = 0;
function makeDeck() {
  const s = S(), p = A.cur(), f = A.fairOf(p), t = A.tech(), c = A.costs(), tot = Object.values(c).reduce((a, b) => a + b, 0), lp = A.LP || A.planLoad(), e = evalDesign(s);
  const img = (o) => A.renderState(s, Object.assign({ w: 1280, h: 720, q: 0.86 }, o)) || '';
  const sum = A.scenarioSummary().filter(x => !x.err);
  const vs = vlist();
  const zs = A.zones();
  const ex = s.items.find(i => i.cat === 'exponat');
  const kfs = [['Fläche', `${nf(s.stand.W, 1)} × ${nf(s.stand.D, 1)} m`], ['Sitzplätze', seats(s)], ['Investition', eur(tot)], ['Fahrzeug', e.veh]];
  const sl = [
    { k: 'titel', t: `${s.brand.name} auf der ${f.name}`, sub: `Konzept für den Messeauftritt · ${f.venue} · ${A.fd(A.d0(f.start))}`, img: img({ cam: 'besucher' }), note: `Begrüßung und Ziel des Termins: Wir zeigen, wie ${p.customer} auf der ${f.name} auftritt, wie Besucher den Stand erleben und was der Auftritt kostet.` },
    { k: 'ziele', t: 'Ausgangslage & Ziele', bul: [`${s.brief.meet} parallele Kundengespräche über drei Messetage`, ex ? 'Exponat live im Betrieb zeigen' : 'Produkte digital präsentieren', s.brief.lounge ? 'Lounge für vertrauliche Gespräche' : 'Kompakte Besprechungsplätze', s.brief.bar ? 'Kaffeebar als Anziehungspunkt' : 'Bewirtung über Catering', `Budgetrahmen ${eur(s.brief.budget)}`], note: 'Die Ziele stammen aus dem Briefing. Jede Entscheidung im Konzept zahlt auf eines dieser Ziele ein.' },
    { k: 'zonen', t: 'Zonierung & Besucherfluss', plan: plan('zonen', 760), bul: zs.slice(0, 6).map(z => `${z.name}: ${nf((z.x1 - z.x0) * (z.z1 - z.z0), 1)} m²`), note: `Der Besucher betritt den Stand über die offenen Seiten. Empfang und Exponat liegen in der ersten Reihe, Besprechung und Lounge geschützt in der Tiefe.` },
    { k: 'entwurf', t: 'Der Entwurf', img: img({ cam: 'iso' }), bul: [`${s.items.length} Bauteile, ${s.podest ? 'mit' : 'ohne'} Podest`, `Markenwand und ${s.items.some(i => i.cat === 'pylon') ? 'Logo-Pylon für Fernwirkung' : 'Rückwand mit Logo'}`, `${s.items.some(i => i.cat === 'ledwand') ? 'LED-Wand für Bewegtbild' : 'Displays für Produktinhalte'}`], note: 'Das Rendering entsteht direkt aus dem Planungsmodell – Maße, Bauteile und Grafik sind identisch mit dem, was später gebaut und geladen wird.' },
    { k: 'abend', t: 'Stimmung am Abend', img: img({ cam: 'iso', evening: true }), bul: ['Hinterleuchtete Grafik und Spots für den Ausstellerabend', 'Lounge als Treffpunkt nach Messeschluss'], note: 'Für Abendveranstaltungen bleibt der Stand ohne Umbau nutzbar.' },
    { k: 'szen', t: 'Erlebnis & Nutzung geprüft', bul: sum.map(x => `${x.name}: ${x.bad ? x.bad + ' Problem(e)' : x.warn ? x.warn + ' Hinweis(e)' : 'in Ordnung'}`), note: 'Mit simulierten Personen wurden Kundengespräch, Videovorführung, Produktdemo, Besucherandrang und Rollstuhl-Route durchgespielt.' },
    { k: 'technik', t: 'Technik & Services der Messe', bul: [`Elektroanschluss ${t.tier} kW (Bedarf ${nf(t.need, 1)} kW)`, t.ex ? 'Starkstrom 400 V für das Exponat' : 'Kein Starkstrom nötig', t.water ? 'Wasser/Abwasser für die Kaffeebar' : 'Kein Wasseranschluss', t.lan ? `Internet LAN für ${t.lan} Geräte` : 'Kein LAN', t.rig ? `${t.rig} Abhängepunkte für die Traverse` : 'Keine Abhängung'], plan: plan('elektro', 640), note: 'Alle Anschlüsse werden fristgerecht über das Serviceportal der Messe bestellt.' },
    { k: 'logistik', t: 'Logistik & Nachhaltigkeit', bul: [`${lp.boxes.length} Packstücke, ${nf(lp.total)} kg`, `Transport: ${e.veh}`, `${nf(f.distanceKm)} km je Richtung, ca. ${nf(e.co2)} kg CO₂ für Hin- und Rückfahrt`, `${Math.round(s.items.filter(i => CAT[i.cat].src !== 'Neu').length / s.items.length * 100)} % der Bauteile aus Lager oder Miete wiederverwendet`], note: 'Ein Logistik-Zwilling rechnet bei jeder Änderung das passende Fahrzeug. Die Ladereihenfolge folgt dem Aufbau.' },
    { k: 'zeit', t: 'Zeitplan', bul: [['freigabe', 'Freigabe Konzept'], ['bestellung', 'Bestellungen bei der Messe'], ['logistik', 'Ladeplanung'], ['aufbau', 'Aufbau vor Ort']].map(([id, n]) => `${n}: ${A.fdw(D.STEPS.find(x => x.id === id).wk)}`).concat([`Messe: ${A.fd(A.d0(f.start))} bis ${A.fd(A.d0(f.end))}`]), note: 'Der Zeitplan ergibt sich aus den Fristen der Messe und der Aufbauzeit je Komponente.' },
    { k: 'kosten', t: 'Investition', table: Object.entries(c).map(([k, v]) => [k, eur(v)]).concat([['Summe netto', eur(tot)]]), bul: [tot <= s.brief.budget ? `Im Budget: ${eur(s.brief.budget - tot)} Reserve` : `Über Budget um ${eur(tot - s.brief.budget)} – Varianten zeigen Einsparungen`], note: 'Alle Positionen sind aus Stückliste, Servicebestellungen und Logistik berechnet, nicht geschätzt.' }
  ];
  if (vs.length) sl.push({ k: 'var', t: 'Varianten im Vergleich', table: vs.slice(-4).map(v => { const x = evalDesign(stateWith(v.d)); return [v.name, eur(x.cost) + ' · ' + x.veh]; }), note: 'Jede Variante ist vollständig durchgerechnet.' });
  sl.push({ k: 'next', t: 'Nächste Schritte', bul: ['Feedback zum Konzept bis in zwei Wochen', 'Freigabe von Entwurf und Budget', 'Bestellung der Messe-Services', 'Grafikdaten und Exponat-Logistik klären'], note: 'Rückmeldungen nehmen wir direkt im Modell auf und zeigen sofort die Auswirkungen.' });
  deck = sl; deckFor = JSON.stringify([A.S.pid, s.items.length, s.brand.v]); slide = 0;
}
function slideHTML(x, i, n) {
  const s = S();
  return `<section class="slide s-${x.k}"><header><span class="slogo">${A.logoSVG(s.brand.logo || 0, s.brand)}</span><span>${i + 1} / ${n}</span></header>
    <h2>${esc(x.t)}</h2>${x.sub ? `<p class="sub">${esc(x.sub)}</p>` : ''}
    <div class="sbody">${x.img ? `<img src="${x.img}" alt="${esc(x.t)}">` : ''}${x.plan ? `<div class="splan">${x.plan}</div>` : ''}
    ${x.bul || x.table ? `<div class="stext">${x.bul ? `<ul>${x.bul.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}${x.table ? `<table>${x.table.map(r => `<tr><td>${esc(r[0])}</td><td class="n">${esc(r[1])}</td></tr>`).join('')}</table>` : ''}</div>` : ''}</div>
    <aside class="snote"><b>Erläuterung</b> ${esc(x.note || '')}</aside></section>`;
}
P.praesentation = s => {
  const sig = JSON.stringify([A.S.pid, S().items.length, S().brand.v]);
  const stale = deck && deckFor !== sig;
  return A.head(s) + `<div class="row"><button class="btn pri" data-act="deckmake">${deck ? 'Präsentation neu erzeugen' : 'Präsentation erzeugen'}</button>${deck ? `<button class="btn" data-act="deckshow">▶ Vorführen</button><button class="btn" data-act="deckprint">Drucken / PDF</button>` : ''}${deck && A.ai && A.ai.sample ? '<button class="btn" data-act="deckai">Texte mit Claude verfeinern</button>' : ''}</div>
  ${stale ? '<p class="note">Der Entwurf hat sich seit dem Erzeugen geändert.</p>' : ''}
  ${deck ? `<h2>${deck.length} Folien</h2><div class="decks">${deck.map((x, i) => `<button class="dthumb" data-act="deckshow" data-i="${i}">${x.img ? `<img src="${x.img}" alt="">` : x.plan ? x.plan : ''}<b>${i + 1}. ${esc(x.t)}</b></button>`).join('')}</div>` : '<p class="note tip">Die Präsentation rendert vier Ansichten in 1280 × 720 und baut daraus Folien mit Erläuterungen.</p>'}
  <h2>Pläne</h2><div class="grid2"><figure class="pfig">${plan('stand', 520)}<figcaption>Standplan bemaßt, Bauteile nummeriert</figcaption></figure><figure class="pfig">${plan('zonen', 520)}<figcaption>Zonenplan</figcaption></figure><figure class="pfig">${plan('elektro', 520)}<figcaption>Elektroplan mit Verbrauchern (Watt)</figcaption></figure></div>
  <ol class="legend-list">${S().items.map((i, n) => `<li>${n + 1}. ${esc(CAT[i.cat].name)}</li>`).join('')}</ol>` + A.foot(s);
};
V3.praesentation = () => ({ mode: 'foto', cam: 'besucher' });
function show(i) {
  slide = i || 0; let el = $('#deckov');
  if (!el) { el = document.createElement('div'); el.id = 'deckov'; el.className = 'deckov'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Präsentation'); document.body.appendChild(el); }
  const draw = () => { el.innerHTML = slideHTML(deck[slide], slide, deck.length) + `<nav><button data-act="deckprev" aria-label="Vorherige Folie">‹</button><button data-act="deckclose">Schließen (Esc)</button><button data-act="decknext" aria-label="Nächste Folie">›</button></nav>`; };
  el.draw = draw; draw(); el.classList.add('on');
}
HOOK.act.deckmake = b => { b.disabled = true; b.textContent = 'Renderings werden erzeugt …'; setTimeout(() => { makeDeck(); A.renderPanel(); A.build3d(); A.toast(`Präsentation mit <b>${deck.length}</b> Folien erzeugt.`); }, 30); };
HOOK.act.deckshow = b => { if (deck) show(+(b.dataset.i || 0)); };
HOOK.act.deckclose = () => { const el = $('#deckov'); el && el.classList.remove('on'); };
HOOK.act.decknext = () => { slide = Math.min(deck.length - 1, slide + 1); $('#deckov').draw(); };
HOOK.act.deckprev = () => { slide = Math.max(0, slide - 1); $('#deckov').draw(); };
HOOK.act.deckprint = () => {
  let el = $('#deckprint'); if (!el) { el = document.createElement('div'); el.id = 'deckprint'; document.body.appendChild(el); }
  el.innerHTML = deck.map((x, i) => slideHTML(x, i, deck.length)).join(''); document.body.classList.add('printing'); setTimeout(() => { window.print(); document.body.classList.remove('printing'); }, 100);
};
HOOK.act.deckai = async b => {
  b.disabled = true; b.textContent = 'Claude formuliert …';
  try {
    const p = A.cur();
    const r = await A.ai.sample.json(`Du bist Messebau-Berater. Formuliere für jede Folie einer Konzeptpräsentation für ${p.customer} eine prägnante Erläuterung (2 Sätze, Deutsch, ohne Floskeln, konkret mit den Zahlen). Folien: ${JSON.stringify(deck.map(x => ({ titel: x.t, punkte: x.bul || [], tabelle: x.table || [] })))}. Antworte als JSON-Array von Strings in gleicher Reihenfolge.`, { modelTier: 'default' });
    if (Array.isArray(r)) r.forEach((t, i) => { if (deck[i] && typeof t === 'string') deck[i].note = t.slice(0, 400); });
    A.toast('Erläuterungen von Claude übernommen.');
  } catch (e) { A.toast('Claude nicht erreichbar.'); }
  A.renderPanel();
};
document.addEventListener('keydown', e => { const el = $('#deckov'); if (!el || !el.classList.contains('on')) return; if (e.key === 'Escape') el.classList.remove('on'); if (e.key === 'ArrowRight' || e.key === ' ') { slide = Math.min(deck.length - 1, slide + 1); el.draw(); } if (e.key === 'ArrowLeft') { slide = Math.max(0, slide - 1); el.draw(); } });
HOOK.go.push(id => { if (id !== 'praesentation') { const el = $('#deckov'); el && el.classList.remove('on'); } });
});
