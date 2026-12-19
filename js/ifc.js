/* Minimaler IFC-STEP-Leser: liest Entitäten, löst Referenzen auf und
   extrahiert Räume, Stützen, Proxies (Schächte, Kanäle, Abhängepunkte) und Property Sets.
   Unterstützt Platzierungen per IfcLocalPlacement (Translation) und IfcExtrudedAreaSolid mit
   IfcRectangleProfileDef – genau das, was Messegesellschaften für Hallenausschnitte üblich liefern. */
window.IFC = (() => {

function parseArgs(s) {
  let i = 0;
  function val() {
    while (s[i] === ' ') i++;
    const c = s[i];
    if (c === "'") { let j = i + 1, out = ''; while (j < s.length) { if (s[j] === "'" && s[j + 1] === "'") { out += "'"; j += 2; continue; } if (s[j] === "'") break; out += s[j++]; } i = j + 1; return decode(out); }
    if (c === '(') { i++; const arr = []; while (s[i] !== ')') { arr.push(val()); while (s[i] === ' ') i++; if (s[i] === ',') i++; } i++; return arr; }
    if (c === '#') { let j = i + 1; while (/\d/.test(s[j])) j++; const r = { ref: +s.slice(i + 1, j) }; i = j; return r; }
    if (c === '$' || c === '*') { i++; return null; }
    if (c === '.') { const j = s.indexOf('.', i + 1); const v = s.slice(i + 1, j); i = j + 1; return { enum: v }; }
    if (/[A-Z]/.test(c)) { let j = i; while (/[A-Z0-9_]/.test(s[j])) j++; const t = s.slice(i, j); i = j; const inner = val(); return { typed: t, v: inner[0] }; }
    let j = i; while (j < s.length && /[-+0-9.Ee]/.test(s[j])) j++; const num = parseFloat(s.slice(i, j)); i = j; return num;
  }
  const out = val();
  return out;
}
function decode(t) { return t.replace(/\\X2\\([0-9A-F]+)\\X0\\/g, (_, h) => h.match(/.{4}/g).map(x => String.fromCharCode(parseInt(x, 16))).join('')); }

function parse(text) {
  const ents = new Map();
  const body = text.split(/DATA;/)[1] || '';
  const re = /#(\d+)\s*=\s*([A-Z0-9_]+)\s*(\([\s\S]*?\));\s*(?=#\d+\s*=|ENDSEC)/g;
  let m;
  while ((m = re.exec(body))) {
    try { ents.set(+m[1], { id: +m[1], type: m[2], a: parseArgs(m[3]) }); } catch (err) { /* defekte Zeile überspringen */ }
  }
  const get = r => (r && r.ref ? ents.get(r.ref) : null);
  const count = {};
  ents.forEach(e => { count[e.type] = (count[e.type] || 0) + 1; });

  function placement(lp) {
    let x = 0, y = 0, z = 0, guard = 0;
    while (lp && guard++ < 20) {
      const ax = get(lp.a[1]); const pt = ax && get(ax.a[0]);
      if (pt) { const c = pt.a[0]; x += c[0] || 0; y += c[1] || 0; z += c[2] || 0; }
      lp = get(lp.a[0]);
    }
    return [x, y, z];
  }
  function box(pds) {
    const pd = get(pds); if (!pd) return null;
    for (const rr of pd.a[2] || []) {
      const rep = get(rr); if (!rep) continue;
      for (const it of rep.a[3] || []) {
        const so = get(it); if (!so || so.type !== 'IFCEXTRUDEDAREASOLID') continue;
        const pr = get(so.a[0]);
        if (pr && pr.type === 'IFCRECTANGLEPROFILEDEF') return { dx: pr.a[3], dy: pr.a[4], dz: so.a[3] };
        if (pr && pr.type === 'IFCCIRCLEPROFILEDEF') return { dx: pr.a[2] * 2, dy: pr.a[2] * 2, dz: so.a[3] };
      }
    }
    return null;
  }
  const psets = new Map();
  ents.forEach(e => {
    if (e.type !== 'IFCRELDEFINESBYPROPERTIES') return;
    const ps = get(e.a[5]); if (!ps || ps.type !== 'IFCPROPERTYSET') return;
    const props = {};
    for (const pr of ps.a[4] || []) { const p = get(pr); if (p && p.a[2]) props[p.a[0]] = p.a[2].v; }
    for (const o of e.a[4] || []) psets.set(o.ref, Object.assign(psets.get(o.ref) || {}, props));
  });
  const els = [];
  const kinds = { IFCSPACE: 1, IFCCOLUMN: 1, IFCBUILDINGELEMENTPROXY: 1, IFCWALL: 1, IFCSLAB: 1, IFCFLOWTERMINAL: 1 };
  ents.forEach(e => {
    if (!kinds[e.type]) return;
    const p = placement(get(e.a[5])); const b = box(e.a[6]);
    if (!b) return;
    els.push({ id: e.id, type: e.type, name: e.a[2] || '', desc: e.a[3] || '', otype: e.a[4] || '', x: p[0], y: p[1], z: p[2], ...b, props: psets.get(e.id) || {} });
  });
  const header = (text.match(/FILE_NAME\('([^']*)'/) || [])[1] || '';
  const schema = (text.match(/FILE_SCHEMA\(\('([^']*)'/) || [])[1] || '';
  return { count, els, header, schema, total: ents.size, building: [...psets.entries()].find(([id]) => ents.get(id)?.type === 'IFCBUILDING')?.[1] || {} };
}

/* Wandelt Hallenkoordinaten in Standkoordinaten (x nach rechts, z von Rückwand nach vorne) */
function toStand(model, standNo) {
  const st = model.els.find(e => e.type === 'IFCSPACE' && e.name === standNo) || model.els.find(e => e.type === 'IFCSPACE');
  if (!st) return null;
  const x0 = st.x - st.dx / 2, yb = st.y + st.dy / 2;
  const loc = e => ({ ...e, lx: e.x - x0, lz: yb - e.y });
  return {
    stand: { no: st.name, W: st.dx, D: st.dy, props: st.props },
    spaces: model.els.filter(e => e.type === 'IFCSPACE' && e !== st).map(loc),
    columns: model.els.filter(e => e.type === 'IFCCOLUMN').map(loc),
    shafts: model.els.filter(e => /schacht/i.test(e.otype)).map(loc),
    ducts: model.els.filter(e => /kanal/i.test(e.otype)).map(loc),
    rig: model.els.filter(e => /abh/i.test(e.otype)).map(loc),
    hallH: model.building.Hallenhoehe || 10
  };
}

return { parse, toStand };
})();
