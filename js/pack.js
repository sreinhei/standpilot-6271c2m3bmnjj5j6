/* Ladeplanung: Extreme-Point-Packverfahren mit Stapelregeln, fünf Strategien im Vergleich,
   Rückwärtsladen nach Aufbaureihenfolge, Schwerpunkt- und Freiraumanalyse.
   Koordinaten: x = Länge ab Stirnwand (0) Richtung Heck, y = Höhe, z = Breite (0 = links). */
window.PACK = (() => {
const EPS = 1e-6;

const STRATS = [
  { id: 'aufbau', name: 'Aufbaufolge rückwärts', key: b => [-b.ph, -b.l * b.w, -b.h] },
  { id: 'bloecke', name: 'Aufbaufolge in 3 Blöcken', key: b => [-(b.ph >= 6 ? 2 : b.ph >= 3 ? 1 : 0), -(b.l * b.w * b.h), -b.kg] },
  { id: 'schwer', name: 'Schwerste zuerst', key: b => [-b.kg, -b.l * b.w] },
  { id: 'flaeche', name: 'Größte Grundfläche zuerst', key: b => [-(b.l * b.w), -b.kg] },
  { id: 'volumen', name: 'Größtes Volumen zuerst', key: b => [-(b.l * b.w * b.h), -b.kg] },
  { id: 'laenge', name: 'Längste zuerst', key: b => [-Math.max(b.l, b.w), -b.kg] },
  { id: 'hoehe', name: 'Höchste zuerst', key: b => [-b.h, -b.kg] }
];

function cmp(a, b) { for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) return a[i] - b[i]; } return 0; }

/* Ein Fahrzeug, eine Strategie */
function packOne(boxes, V, strat, opt = {}) {
  const order = boxes.slice().sort((a, b) => cmp(strat.key(a), strat.key(b)));
  const placed = []; const left = [];
  let eps = [{ x: 0, y: 0, z: 0 }];
  const floors = opt.deck ? [0, opt.deckY] : [0];
  if (opt.deck) eps.push({ x: 0, y: opt.deckY, z: 0 });
  let kg = 0;
  for (const b of order) {
    if (kg + b.kg > V.kg) { left.push({ ...b, why: 'Nutzlast erschöpft' }); continue; }
    let best = null, bestScore = Infinity;
    const oris = b.l === b.w ? [[b.l, b.w]] : [[b.l, b.w], [b.w, b.l]];
    const curLM = placed.reduce((m, q) => Math.max(m, q.x + q.l), 0);
    for (const p of eps) {
      for (const [l, w] of oris) {
        if (p.x + l > V.L + EPS || p.z + w > V.B + EPS || p.y + b.h > V.H + EPS) continue;
        if (opt.deck && p.y < opt.deckY - EPS && p.y + b.h > opt.deckY + EPS && p.x < opt.deckX) continue;
        const c = { x: p.x, y: p.y, z: p.z, l, w, h: b.h };
        // Lademeter möglichst nicht verlängern, dann tief, dann an die Wand
        const sc = (p.x + l) * 10 + p.y * (opt.wy || 4) + p.z * 0.3 + Math.max(0, p.x + l - curLM) * (opt.wl || 6);
        if (sc >= bestScore) continue;
        if (placed.some(q => overlap(c, q))) continue;
        if (p.y > EPS && b.kg >= 300) continue; // schwere Stücke nur auf den Boden
        const sup = support(c, placed, floors, opt, b);
        if (!sup.ok) continue;
        best = { c, sup }; bestScore = sc;
      }
    }
    if (!best) { left.push({ ...b, why: 'kein passender Platz' }); continue; }
    const pb = { ...b, ...best.c, on: best.sup.on };
    placed.push(pb); kg += b.kg;
    eps.push({ x: pb.x + pb.l, y: pb.y, z: pb.z }, { x: pb.x, y: pb.y + pb.h, z: pb.z }, { x: pb.x, y: pb.y, z: pb.z + pb.w });
    // auf den Boden projizierte Punkte schließen Lücken
    eps.push({ x: pb.x + pb.l, y: 0, z: pb.z }, { x: pb.x, y: 0, z: pb.z + pb.w }, { x: pb.x + pb.l, y: pb.y, z: 0 }, { x: pb.x + pb.l, y: 0, z: 0 }, { x: pb.x, y: pb.y + pb.h, z: pb.z + pb.w });
    eps = eps.filter(p => !placed.some(q => inside(p, q)));
    const seen = new Set(); eps = eps.filter(p => { const k = p.x.toFixed(3) + ',' + p.y.toFixed(3) + ',' + p.z.toFixed(3); if (seen.has(k)) return false; seen.add(k); return true; });
  }
  const seq = sequence(placed);
  return { V, strat, placed: seq, left, kg, ...analyse(seq, V, opt) };
}

/* Ladereihenfolge aus den fertigen Plätzen ableiten (topologisch):
   1. Unterlage vor dem Stück, das darauf steht.
   2. Ein Stück, das in derselben Spur weiter hinten liegt, kommt erst danach – sonst wäre der Weg verbaut.
   Unter den ladbaren Stücken zuerst das mit der vordersten Hinterkante, dann das tiefste: Wand für Wand zum Heck. */
function sequence(P) {
  const n = P.length, pre = P.map(() => new Set());
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i === j) continue;
    const a = P[i], b = P[j];
    const under = a.y + a.h <= b.y + EPS && Math.abs(a.y + a.h - b.y) < 0.005 &&
      a.x < b.x + b.l - EPS && a.x + a.l > b.x + EPS && a.z < b.z + b.w - EPS && a.z + a.w > b.z + EPS;
    if (under || blocks(b, a)) pre[j].add(i); // a muss vor b geladen werden
  }
  const out = [], done = new Array(n).fill(false);
  while (out.length < n) {
    let pick = -1;
    for (let i = 0; i < n; i++) {
      if (done[i] || [...pre[i]].some(k => !done[k])) continue;
      if (pick < 0 || cmp([P[i].x + P[i].l, P[i].y, P[i].z], [P[pick].x + P[pick].l, P[pick].y, P[pick].z]) < 0) pick = i;
    }
    if (pick < 0) pick = done.findIndex(d => !d); // Sicherheitsnetz bei Zyklus
    done[pick] = true; out.push(P[pick]);
  }
  return out;
}

function overlap(a, b) {
  return a.x < b.x + b.l - EPS && a.x + a.l > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS && a.z < b.z + b.w - EPS && a.z + a.w > b.z + EPS;
}
/* Beladen geht nur vom Heck aus: Ein neues Stück c muss auf seiner Spur (Breite z) bis zur Tür
   durchgeschoben werden können. Jedes schon geladene Stück, das in dieser Spur weiter hinten liegt,
   versperrt den Weg – egal in welcher Höhe. Ausnahme: das Stück, auf dem c steht (liegt darunter). */
function blocks(q, c) {
  if (!(c.z < q.z + q.w - EPS && c.z + c.w > q.z + EPS)) return false;     // andere Spur
  if (q.x + q.l <= c.x + c.l + EPS) return false;                         // liegt nicht weiter hinten
  const under = q.y + q.h <= c.y + EPS && q.x < c.x + c.l - EPS;          // Unterlage, ragt nur nach hinten über
  return !under;
}
function inside(p, q) { return p.x > q.x - EPS && p.x < q.x + q.l - EPS && p.y > q.y - EPS && p.y < q.y + q.h - EPS && p.z > q.z - EPS && p.z < q.z + q.w - EPS; }

function support(c, placed, floors, opt, b) {
  if (c.y < EPS) return { ok: true, on: null };
  if (opt.deck && Math.abs(c.y - opt.deckY) < EPS && c.x + c.l <= opt.deckX + EPS) return { ok: true, on: 'Zwischenboden' };
  let area = 0; const on = [];
  for (const q of placed) {
    if (Math.abs(q.y + q.h - c.y) > 0.005) continue;
    const ox = Math.min(c.x + c.l, q.x + q.l) - Math.max(c.x, q.x);
    const oz = Math.min(c.z + c.w, q.z + q.w) - Math.max(c.z, q.z);
    if (ox > EPS && oz > EPS) {
      if (q.fl.includes('n') || q.fl.includes('f') || (b && b.kg > q.kg * 1.2 + 10)) return { ok: false };
      area += ox * oz; on.push(q);
    }
  }
  const ok = area >= 0.75 * c.l * c.w;
  return { ok, on: ok ? on.map(q => q.label + ' #' + q.n).join(', ') : null };
}

function analyse(P, V, opt) {
  const kg = P.reduce((s, b) => s + b.kg, 0);
  const vol = P.reduce((s, b) => s + b.l * b.w * b.h, 0);
  const floor = P.filter(b => b.y < EPS).reduce((s, b) => s + b.l * b.w, 0);
  const lm = P.reduce((m, b) => Math.max(m, b.x + b.l), 0);
  const cx = kg ? P.reduce((s, b) => s + b.kg * (b.x + b.l / 2), 0) / kg : V.L / 2;
  const cz = kg ? P.reduce((s, b) => s + b.kg * (b.z + b.w / 2), 0) / kg : V.B / 2;
  // ungenutzter Raum über nicht belastbaren Stücken
  const above = P.filter(b => b.fl.includes('n') || b.fl.includes('f')).reduce((s, b) => s + b.l * b.w * (V.H - b.y - b.h), 0);
  const frontShare = 1 - cx / V.L; // Anteil Last vorne
  // Entladereihenfolge: früh benötigte Stücke (kleine Phase) dürfen nicht hinter später benötigten liegen
  const lifo = P.filter(b => P.some(c => c.ph > b.ph && c.x >= b.x + b.l - 0.05 && c.z < b.z + b.w - EPS && c.z + c.w > b.z + EPS)).length;
  return { kg, vol, floor, lm, cx, cz, above, lifo, front: frontShare, lside: 1 - cz / V.B };
}

/* Bewertung wie im Ladeplaner: unplatzierte Stücke → Nutzlast → Balance → freie Länge */
function score(r) {
  const bal = Math.abs(r.cx / r.V.L - 0.45) + Math.abs(r.cz / r.V.B - 0.5);
  return [r.left.length, r.kg > r.V.kg ? 1 : 0, r.lifo > 3 ? 1 : 0, Math.ceil(r.lm * 2) / 2, +bal.toFixed(2)];
}

function best(boxes, V, opt) {
  const res = STRATS.map(s => packOne(boxes, V, s, opt));
  res.sort((a, b) => cmp(score(a), score(b)));
  return { best: res[0], all: res };
}

/* Fahrzeugwahl: kleinstes Fahrzeug, in das alles passt. Sonst mehrere Ladungen im größten. */
function plan(boxes, opt = {}) {
  const V = window.D.VEH;
  const total = boxes.reduce((s, b) => s + b.kg, 0);
  const vol = boxes.reduce((s, b) => s + b.l * b.w * b.h, 0);
  for (const v of V) {
    if (total > v.kg || vol > v.L * v.B * v.H * 0.95) continue;
    if (boxes.some(b => Math.min(b.l, b.w) > v.B + EPS || Math.max(b.l, b.w) > v.L + EPS || b.h > v.H + EPS)) continue;
    const r = best(boxes, v, opt);
    if (!r.best.left.length) return { loads: [r.best], cmp: r.all, veh: v, total, vol };
  }
  // mehrere Sattelzüge
  const loads = []; let rest = boxes; let guard = 0;
  while (rest.length && guard++ < 4) {
    const r = best(rest, V[V.length - 1], opt);
    loads.push(r.best); if (!r.best.placed.length) break;
    const ids = new Set(r.best.placed.map(b => b.uid)); rest = rest.filter(b => !ids.has(b.uid));
  }
  return { loads, cmp: null, veh: V[V.length - 1], total, vol, multi: true };
}

/* Ladungssicherung und Begründung je Packstück */
function hint(b, V) {
  const t = [];
  if (b.kg >= 500) t.push('Formschluss an der Stirnwand, 4 Zurrgurte LC 2.500 daN, Antirutschmatten unter Palette');
  else if (b.kg >= 100) t.push('2 Niederzurrungen, Antirutschmatten');
  else t.push('Formschluss mit Nachbarstücken, 1 Gurt über die Lage');
  if (b.fl.includes('f')) t.push('zerbrechlich: Kantenschutz, nichts darauf stellen');
  if (b.fl.includes('h')) t.push('nur aufrecht transportieren');
  if (b.fl.includes('n') && !b.fl.includes('f')) t.push('nicht belastbar: obenauf frei lassen');
  if (b.y > 0.01) t.push('liegt auf ' + (b.on || 'Unterlage') + ', gegen Verrutschen sichern');
  return t.join(' · ');
}
function why(b, V, r) {
  const pos = b.x + b.l / 2 < V.L * 0.33 ? 'vorne an der Stirnwand' : b.x + b.l / 2 > V.L * 0.66 ? 'hinten am Heck' : 'in der Mitte';
  const side = b.z + b.w / 2 < V.B * 0.4 ? 'links' : b.z + b.w / 2 > V.B * 0.6 ? 'rechts' : 'mittig';
  let w = `Aufbauphase ${b.ph} – ${b.ph >= 6 ? 'wird spät gebraucht, daher früh geladen' : 'wird früh gebraucht, daher spät geladen und zuerst entladen'}.`;
  if (b.kg >= 500) w = 'Schwerstes Stück: tief und nah an der Achse, damit der Schwerpunkt stimmt. ' + w;
  if (b.y > 0.01) w += ' Gestapelt, um Bodenfläche zu sparen.';
  return { pos: pos + ', ' + side, w };
}

function validateMove(list,V,deck,index){
  const c=list[index],opt={deck,deckX:2.4,deckY:1.3};
  if(c.x<0||c.z<0||c.x+c.l>V.L+EPS||c.z+c.w>V.B+EPS)return 'Außerhalb des Laderaums';
  if(deck&&c.x<2.4&&c.y<1.3-EPS&&c.y+c.h>1.26+EPS)return 'Zwischenboden im Weg';
  if(list.some(q=>q!==c&&overlap(q,c)))return 'Platz bereits belegt';
  for(let i=0;i<list.length;i++){
    const q=list[i],prev=list.slice(0,i),sup=support(q,prev,[],opt,q);
    if(!sup.ok)return 'Auflage reicht nicht aus';
    if((i===index && prev.some(b=>blocks(b,q)))||(i>index&&blocks(c,q)))return 'Ladeweg blockiert';
    q.on=sup.on;
  }
  return null;
}
return { analyse, validateMove, plan, best, packOne, STRATS, hint, why, score };
})();
