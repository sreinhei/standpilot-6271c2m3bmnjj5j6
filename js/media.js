/* Medienbibliothek: Markenpaket am Kunden (Logo, CI-Farben, Schrift, Styleguide), vom Projekt geerbt und
   bei Bedarf projektspezifisch übersteuert; Projektmedien (Druckdaten mit Version und Freigabe, Renderings,
   Dokumente). Dateien liegen in IndexedDB, Metadaten und Verweise im Kunden- bzw. Projektzustand. */
(window.EXT = window.EXT || []).push(A => {
const { $, esc, HOOK, P } = A, D = window.D;
const DB = 'messe-media', ST = 'files', MAX = 25 * 1024 * 1024;
const BRAND_F = ['name', 'sub', 'c1', 'c2', 'logo', 'img'];
const KINDS = { logo: 'Logo', guide: 'Styleguide / CI', font: 'Schrift', druck: 'Druckdaten', render: 'Rendering', doc: 'Dokument', foto: 'Foto', other: 'Sonstiges' };
const SURF = ['Rückwand innen', 'Seitenwand innen', 'Theke Front', 'Logo-Pylon', 'Traverse / Banner', 'Bildschirm-Content', 'Sonstige Fläche'];
const STAT = { entwurf: 'Entwurf', pruefung: 'Zur Freigabe', frei: 'Freigegeben', alt: 'Ersetzt' };

/* ---------- Speicher ---------- */
let files = [];                       // Metadaten + Blob aller Dateien
const urls = {}, imgs = {};
const idb = new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = (mode, fn) => idb.then(db => new Promise((res, rej) => { const t = db.transaction(ST, mode), s = t.objectStore(ST), out = fn(s); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }));
const put = f => tx('readwrite', s => s.put(f));
const del = id => tx('readwrite', s => s.delete(id));
const ready = tx('readonly', s => s.getAll()).then(all => { files = all || []; if (A.S.brand?.logo === 'img') { A.S.brand.v = (A.S.brand.v || 0) + 1; A.V?.resetBrand(); A.build3d(); } refresh(); }).catch(() => A.toast('Medienbibliothek nicht verfügbar: Der Browser erlaubt keinen lokalen Dateispeicher.'));
const fileOf = id => files.find(f => f.id === id);
function url(id) { const f = fileOf(id); if (!f) return null; return urls[id] || (urls[id] = URL.createObjectURL(f.blob)); }
function img(id) {
  if (imgs[id]) return imgs[id].dataset.ok ? imgs[id] : null;
  const u = url(id); if (!u) return null;
  const im = new Image(); im.onload = () => { im.dataset.ok = '1'; A.S.brand.v = (A.S.brand.v || 0) + 1; A.V?.resetBrand(); A.build3d(); }; im.src = u; imgs[id] = im; return null;
}
const ofOwner = o => files.filter(f => f.owner === o).sort((a, b) => b.at.localeCompare(a.at));
const size = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' kB';
const fdt = iso => { const d = new Date(iso); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear(); };
async function add(file, meta) {
  if (file.size > MAX) { A.toast(`${esc(file.name)} ist größer als 25 MB.`); return null; }
  const f = { id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: file.name, type: file.type || 'application/octet-stream', size: file.size, blob: file, at: new Date().toISOString(), status: 'entwurf', ...meta };
  if (f.kind === 'druck') { const same = files.filter(x => x.owner === f.owner && x.kind === 'druck' && x.surface === f.surface); f.ver = same.length + 1; same.forEach(x => { if (x.status !== 'alt') { x.status = 'alt'; put(x); } }); }
  try { await put(f); files.push(f); return f; } catch (e) { A.toast('Speichern fehlgeschlagen: ' + esc(e.message || e)); return null; }
}
async function remove(id) { await del(id); files = files.filter(f => f.id !== id); if (urls[id]) URL.revokeObjectURL(urls[id]); delete urls[id]; delete imgs[id]; }

/* ---------- Markenpaket am Kunden ---------- */
const crm = () => A.crm;
const custOf = p => { const c = crm(); return c && p ? c.db.customers.find(x => x.id === c.db.pmap[p.id]) : null; };
function brandOf(c) {
  if (c.brand) return c.brand;
  const db = crm().db, p = A.projects().find(x => db.pmap[x.id] === c.id && x.brand);
  c.brand = p ? { name: p.brand.name, sub: p.brand.sub, c1: p.brand.c1, c2: p.brand.c2, logo: p.brand.logo || 0 } : { name: c.name.split(/\s+/)[0].toUpperCase().slice(0, 14), sub: c.segment || '', c1: '#123c8c', c2: '#f2b705', logo: 0 };
  c.brand.font = c.brand.font || ''; crm().save(); return c.brand;
}
const same = (a, b) => BRAND_F.every(k => (a[k] ?? '') === (b[k] ?? ''));
const sig = b => BRAND_F.map(k => b[k] ?? '').join('|');
/* Projekt erbt die Kundenmarke, solange es sie nicht selbst angepasst hat */
function sync() {
  const p = A.cur(), c = custOf(p); if (!c || !A.S.brand) return;
  const cb = brandOf(c), sb = A.S.brand;
  if (A.S.brandOwn) return;
  if (A.S.brandFrom === undefined) { if (same(sb, cb)) A.S.brandFrom = sig(cb); else { A.S.brandOwn = true; A.keep(); } return; }
  if (sig(sb) !== A.S.brandFrom) { A.S.brandOwn = true; A.keep(); return; }   // anderweitig geändert (Assistent, Variante …)
  if (same(sb, cb)) return;
  BRAND_F.forEach(k => { if (cb[k] === undefined) delete sb[k]; else sb[k] = cb[k]; });
  A.S.brandFrom = sig(cb);
  sb.v = (sb.v || 0) + 1; A.V?.resetBrand(); A.build3d(); A.keep();
}
function mark() { if (!A.S.brandOwn) { A.S.brandOwn = true; A.keep(); setTimeout(() => { const b = document.querySelector('#panel .mbBox'); if (b) b.outerHTML = brandBox(); }, 0); } }
document.addEventListener('input', e => { if (e.target.matches?.('#panel [data-k^="brand."]')) mark(); }, true);
document.addEventListener('click', e => { if (e.target.closest?.('#panel [data-logo]')) mark(); }, true);

/* Box im Schritt „Grafik, Logo & Druckdaten“ */
function brandBox() {
  const p = A.cur(), c = custOf(p); if (!c) return '';
  const own = A.S.brandOwn, cb = brandOf(c), guides = ofOwner('cust:' + c.id).filter(f => f.kind === 'guide');
  return `<div class="mbBox ${own ? 'own' : ''}"><div class="mbSw" style="--a:${esc(cb.c1)};--b:${esc(cb.c2)}"></div><div>
  <b>${own ? 'Projektspezifische Marke' : 'Marke aus der Kundenakte'}</b>
  <small>${own ? `Für dieses Projekt angepasst. Die Kundenmarke von ${esc(c.name)} bleibt unverändert.` : `Geerbt von ${esc(c.name)}${cb.font ? ' · Hausschrift ' + esc(cb.font) : ''}${guides.length ? ' · ' + guides.length + ' Styleguide(s)' : ''}. Änderungen hier gelten nur für dieses Projekt.`}</small></div>
  <div class="row">${own ? `<button class="btn sm" data-act="mbReset">Kundenmarke verwenden</button><button class="btn sm" data-act="mbPromote">Als Kundenmarke speichern</button>` : ''}<button class="btn sm" data-act="crmCust" data-id="${esc(c.id)}">Kundenakte</button></div></div>`;
}
const old = P.branding;
P.branding = s => {
  let h = old(s);
  const i = h.indexOf('<h2>Marke</h2>'); if (i >= 0) h = h.slice(0, i + 14) + brandBox() + h.slice(i + 14);
  const L = h.indexOf('<div class="logos">');
  if (L >= 0) {
    const e = h.indexOf('</div>', L), b = A.S.brand, u = b.img && url(b.img);
    const btn = u ? `<button data-act="mbUseImg" class="${b.logo === 'img' ? 'on' : ''}" aria-label="Eigenes Logo"><img class="ulogo" src="${u}" alt=""></button>` : '';
    h = h.slice(0, e) + btn + `<label class="mbUp" data-tip="SVG, PNG oder JPG. Gilt nur für dieses Projekt; für alle Projekte in der Kundenakte hochladen."><input type="file" accept="image/svg+xml,image/png,image/jpeg,image/webp" data-mbup="proj-logo" hidden><span>+</span>Eigenes Logo</label>` + h.slice(e);
  }
  return h;
};

/* Abschnitt in der Kundenakte */
A.custMedia = c => {
  const b = brandOf(c), fs = ofOwner('cust:' + c.id), u = b.img && url(b.img);
  const f = (lbl, k, v, type = 'text', extra = '') => `<label class="f">${lbl}<input type="${type}" value="${esc(v || '')}" data-mb="${esc(c.id)}:${k}" ${extra}></label>`;
  return `<h3>Marke & Medien</h3><div class="mbCust">
  <div class="mbPrev" style="--a:${esc(b.c1)}">${A.logoSVG(b.logo, b)}<small>Gilt für alle Projekte dieses Kunden, solange ein Projekt die Marke nicht selbst anpasst.</small></div>
  <div class="crmForm">${f('Wortmarke', 'name', b.name, 'text', 'maxlength="14"')}${f('Zusatz', 'sub', b.sub, 'text', 'maxlength="24"')}${f('Primärfarbe', 'c1', b.c1, 'color')}${f('Akzentfarbe', 'c2', b.c2, 'color')}${f('Hausschrift', 'font', b.font)}</div>
  <div class="logos mbLogos">${[0, 1, 2].map(v => `<button data-act="mbCustLogo" data-id="${esc(c.id)}" data-v="${v}" class="${b.logo === v ? 'on' : ''}" aria-label="Variante ${v + 1}">${A.logoSVG(v, b)}</button>`).join('')}${u ? `<button data-act="mbCustLogo" data-id="${esc(c.id)}" data-v="img" class="${b.logo === 'img' ? 'on' : ''}" aria-label="Hochgeladenes Logo"><img class="ulogo" src="${u}" alt=""></button>` : ''}</div>
  <div class="row"><label class="btn sm"><input type="file" accept="image/svg+xml,image/png,image/jpeg,image/webp" data-mbup="cust-logo" data-id="${esc(c.id)}" hidden>Logo hochladen</label><label class="btn sm"><input type="file" data-mbup="cust-guide" data-id="${esc(c.id)}" hidden multiple>Styleguide / CI-Dokument</label><label class="btn sm"><input type="file" accept=".ttf,.otf,.woff,.woff2,font/*" data-mbup="cust-font" data-id="${esc(c.id)}" hidden>Schriftdatei</label></div>
  ${fs.length ? `<div class="mbList">${fs.map(row).join('')}</div>` : '<p class="note">Noch keine Dateien beim Kunden.</p>'}</div>`;
};

/* ---------- Dateiliste ---------- */
function row(f) {
  const u = url(f.id), isImg = /^image\//.test(f.type);
  return `<div class="mbRow ${f.status === 'alt' ? 'alt' : ''}">${isImg ? `<img src="${u}" alt="">` : `<span class="mbExt">${esc((f.name.split('.').pop() || '').slice(0, 4).toUpperCase())}</span>`}
  <div><a href="${u}" download="${esc(f.name)}" class="mbName">${esc(f.name)}</a><small>${esc(KINDS[f.kind] || f.kind)}${f.surface ? ' · ' + esc(f.surface) : ''}${f.ver ? ' · v' + f.ver : ''} · ${size(f.size)} · ${fdt(f.at)}</small></div>
  ${f.kind === 'druck' || f.kind === 'render' ? `<select data-mbst="${f.id}" aria-label="Status">${Object.entries(STAT).map(([k, t]) => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}
  <button class="mbDel" data-act="mbDel" data-id="${f.id}" aria-label="${esc(f.name)} löschen" title="Löschen">×</button></div>`;
}

/* ---------- Reiter „Medien“ in der Schublade ---------- */
function drawerView() {
  const p = A.drawerProject?.() || null;
  if (!p) return '<p class="gdEmpty">Wählen Sie oben ein Projekt, um Marke, Druckdaten und Dateien zu sehen.</p>';
  const c = custOf(p), isCur = p.id === A.S.pid;
  const pf = ofOwner('proj:' + p.id), st = isCur ? A.S : A.stateOf(p), photos = (st.photos || []).length, rnd = isCur ? (A.renders || []).length : 0;
  let h = `<h3>Medien · ${esc(p.customer.replace(/ (GmbH|AG|SE)$/, ''))}</h3>`;
  if (c) {
    const b = brandOf(c), cf = ofOwner('cust:' + c.id);
    h += `<h4>Vom Kunden · gilt für alle Projekte</h4><div class="mbInh"><span class="mbLogo">${A.logoSVG(b.logo, b)}</span><div><b>${st.brandOwn ? 'Projekt nutzt eigene Marke' : 'Projekt erbt diese Marke'}</b><small>${esc(b.c1)} · ${esc(b.c2)}${b.font ? ' · ' + esc(b.font) : ''}</small></div></div>
    ${cf.length ? `<div class="mbList">${cf.map(row).join('')}</div>` : ''}<div class="gdRow"><button class="btn sm" data-gact="crmCust" data-id="${esc(c.id)}">Marke in der Kundenakte pflegen</button></div>`;
  }
  const druck = pf.filter(f => f.kind === 'druck'), cur = SURF.map(s => druck.find(f => f.surface === s && f.status !== 'alt')).filter(Boolean);
  h += `<h4>Projekt · nur für diesen Messeauftritt</h4>
  <div class="mbUpForm"><select id="mbKind" aria-label="Art">${['druck', 'render', 'doc', 'logo', 'other'].map(k => `<option value="${k}">${KINDS[k]}</option>`).join('')}</select><select id="mbSurf" aria-label="Fläche">${SURF.map(s => `<option>${esc(s)}</option>`).join('')}</select>
  <label class="btn sm pri"><input type="file" data-mbup="proj" hidden multiple>Hochladen</label></div>
  <p class="gdSmall">Druckdaten je Fläche werden versioniert: Eine neue Datei ersetzt die vorige Version, die als „Ersetzt“ erhalten bleibt.</p>
  ${druck.length ? `<div class="mbStat"><b>${cur.filter(f => f.status === 'frei').length}</b> von ${SURF.length - 1} Flächen freigegeben · <b>${cur.filter(f => f.status === 'pruefung').length}</b> zur Freigabe</div>` : ''}
  ${pf.length ? `<div class="mbList">${pf.map(row).join('')}</div>` : '<p class="gdSmall">Noch keine Projektdateien.</p>'}
  <div class="gdRow">${rnd ? `<button class="btn sm" data-act="mbRenders">${rnd} aktuelle Rendering(s) übernehmen</button>` : ''}${photos ? `<button class="btn sm" data-ggo="${esc(p.id)}|vorort">${photos} Foto(s) vor Ort ansehen</button>` : ''}</div>`;
  return h;
}
(A.drawerTabs = A.drawerTabs || []).push({ k: 'medien', t: 'Medien', at: 3, render: drawerView });

/* ---------- Aktionen ---------- */
const act = (n, fn) => { HOOK.act[n] = fn; };
function refresh() { A.drawerPaint?.(true); if (['branding', 'kunden'].includes(A.S.step)) A.renderPanel(); }
act('mbReset', () => { A.S.brandOwn = false; A.S.brandFrom = '~'; const c = custOf(A.cur()); if (c) { A.S.brandFrom = sig(A.S.brand); } sync(); A.renderPanel(); A.toast('Projekt verwendet wieder die Kundenmarke.'); });
act('mbPromote', () => { const c = custOf(A.cur()); if (!c) return; const b = brandOf(c); BRAND_F.forEach(k => { if (A.S.brand[k] === undefined) delete b[k]; else b[k] = A.S.brand[k]; }); A.S.brandOwn = false; A.S.brandFrom = sig(b); crm().save(); A.keep(); A.renderPanel(); A.toast(`Marke für ${esc(c.name)} übernommen. Alle erbenden Projekte zeigen sie jetzt.`); });
act('mbUseImg', () => { A.S.brand.logo = 'img'; mark(); A.S.brand.v++; A.V?.resetBrand(); A.build3d(); A.renderPanel(); });
act('mbCustLogo', b => { const c = crm().db.customers.find(x => x.id === b.dataset.id); const br = brandOf(c); br.logo = b.dataset.v === 'img' ? 'img' : +b.dataset.v; crm().save(); sync(); A.renderPanel(); });
act('mbDel', b => {
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Löschen?'; b.classList.add('sure'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = '×'; b.classList.remove('sure'); } }, 3000); return; }
  const id = b.dataset.id, f = fileOf(id);
  remove(id).then(() => {
    crm()?.db.customers.forEach(c => { if (c.brand?.img === id) { delete c.brand.img; if (c.brand.logo === 'img') c.brand.logo = 0; crm().save(); } });
    if (A.S.brand.img === id) { delete A.S.brand.img; if (A.S.brand.logo === 'img') A.S.brand.logo = 0; A.S.brand.v++; A.V?.resetBrand(); A.build3d(); A.keep(); }
    A.toast(`${esc(f ? f.name : 'Datei')} gelöscht.`); sync(); refresh();
  });
});
act('mbRenders', async () => {
  const p = A.cur(); let n = 0;
  for (const r of A.renders || []) { const blob = await (await fetch(r.src)).blob(); const ok = await add(new File([blob], `Rendering-${p.id}-${r.t.replace(/[^\wäöüÄÖÜß-]+/g, '_')}.jpg`, { type: blob.type || 'image/jpeg' }), { owner: 'proj:' + p.id, kind: 'render' }); if (ok) n++; }
  A.toast(`${n} Rendering(s) in der Medienbibliothek abgelegt.`); refresh();
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset?.mbst) { const f = fileOf(t.dataset.mbst); if (f) { f.status = t.value; await put(f); A.toast(`${esc(f.name)}: ${STAT[f.status]}`); refresh(); } return; }
  if (t.dataset?.mb) { const [cid, k] = t.dataset.mb.split(':'), c = crm().db.customers.find(x => x.id === cid); brandOf(c)[k] = t.value; crm().save(); sync(); if (t.type === 'color' || k === 'name' || k === 'sub') crm().rerender(); return; }
  if (!t.dataset?.mbup || !t.files?.length) return;
  const kind = t.dataset.mbup, p = (kind === 'proj' && A.drawerProject?.()) || A.cur(), list = [...t.files]; t.value = '';
  for (const file of list) {
    if (kind === 'cust-logo' || kind === 'proj-logo') {
      if (!/^image\//.test(file.type)) { A.toast('Bitte eine Bilddatei (SVG, PNG, JPG) wählen.'); continue; }
      if (kind === 'cust-logo') { const c = crm().db.customers.find(x => x.id === t.dataset.id), f = await add(file, { owner: 'cust:' + c.id, kind: 'logo' }); if (!f) continue; const b = brandOf(c); b.img = f.id; b.logo = 'img'; crm().save(); sync(); A.toast(`Logo für ${esc(c.name)} gespeichert. Erbende Projekte zeigen es im 3D-Stand.`); }
      else { const f = await add(file, { owner: 'proj:' + p.id, kind: 'logo' }); if (!f) continue; A.S.brand.img = f.id; A.S.brand.logo = 'img'; A.S.brandOwn = true; A.S.brand.v++; A.V?.resetBrand(); A.build3d(); A.keep(); A.toast('Projektlogo gespeichert und auf den Stand gelegt.'); }
    } else if (kind === 'cust-guide' || kind === 'cust-font') { const c = crm().db.customers.find(x => x.id === t.dataset.id); if (await add(file, { owner: 'cust:' + c.id, kind: kind === 'cust-font' ? 'font' : 'guide' })) A.toast(`${esc(file.name)} beim Kunden abgelegt.`); }
    else if (kind === 'proj') { const k = $('#mbKind')?.value || 'doc'; if (await add(file, { owner: 'proj:' + p.id, kind: k, surface: k === 'druck' ? $('#mbSurf')?.value : undefined })) A.toast(`${esc(file.name)} im Projekt abgelegt.`); }
  }
  refresh(); if (A.S.step === 'kunden') crm().rerender();
});
document.addEventListener('change', e => { if (e.target.id === 'mbKind') { const s = $('#mbSurf'); if (s) s.hidden = e.target.value !== 'druck'; } });

/* ---------- Beispieldaten (einmalig) ---------- */
const SEEDED = 'messe-media-seeded-v1';
const svgFile = (name, svg) => new File([svg], name, { type: 'image/svg+xml' });
const xmlns = s => s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
function druckSVG(b, surf, w, h) {
  const logo = A.logoSVG(typeof b.logo === 'number' ? b.logo : 0, b, true).replace('<svg ', `<svg x="${w * 0.05}" y="${h * 0.1}" width="${w * 0.45}" height="${h * 0.3}" `);
  return xmlns(`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${b.c1}"/><rect y="${h * 0.86}" width="${w}" height="${h * 0.04}" fill="${b.c2}"/>${logo}<text x="${w * 0.05}" y="${h * 0.62}" font-family="Arial" font-size="${h * 0.06}" fill="#fff">${esc(b.name)} · ${esc(b.sub || '')}</text><text x="${w * 0.05}" y="${h * 0.97}" font-family="Arial" font-size="${h * 0.025}" fill="#fff" opacity=".7">${esc(surf)} · Endformat ${w * 10} × ${h * 10} mm · Maßstab 1:10 · Beschnitt 5 mm</text></svg>`);
}
async function seedMedia() {
  if (localStorage.getItem(SEEDED) === '1' || !crm()) return;
  if (localStorage.getItem(SEEDED) === 'running') { for (const f of [...files]) await remove(f.id); }
  localStorage.setItem(SEEDED, 'running');
  const db = crm().db, day = n => new Date(Date.parse(D.TODAY + 'T10:00:00') - n * 864e5).toISOString();
  for (const c of db.customers) {
    const b = brandOf(c), slug = b.name.replace(/[^\wÄÖÜäöü]+/g, '');
    const l = await add(svgFile(`Logo_${slug}.svg`, xmlns(A.logoSVG(typeof b.logo === 'number' ? b.logo : 0, b))), { owner: 'cust:' + c.id, kind: 'logo' }); if (l) l.at = day(120);
    const pal = xmlns(`<svg viewBox="0 0 420 200" width="420" height="200"><rect width="420" height="200" fill="#fff"/><rect x="20" y="20" width="180" height="110" rx="8" fill="${b.c1}"/><rect x="220" y="20" width="180" height="110" rx="8" fill="${b.c2}"/><text x="20" y="160" font-family="Arial" font-size="16">Primär ${b.c1}</text><text x="220" y="160" font-family="Arial" font-size="16">Akzent ${b.c2}</text><text x="20" y="188" font-family="Arial" font-size="12" fill="#666">${esc(c.name)} · CI-Farbpalette (Beispiel)</text></svg>`);
    const g = await add(svgFile(`CI-Farbpalette_${slug}.svg`, pal), { owner: 'cust:' + c.id, kind: 'guide' }); if (g) g.at = day(110);
    if (!b.font) b.font = ['Archivo', 'Inter', 'Source Sans 3', 'Roboto', 'Helvetica Neue'][db.customers.indexOf(c) % 5];
  }
  crm().save();
  for (const p of A.projects()) {
    if (p.status === 'neu') continue;
    const c = custOf(p); if (!c) continue;
    const b = brandOf(c), surfs = [['Rückwand innen', 600, 280], ['Seitenwand innen', 400, 280], ['Theke Front', 186, 78], ['Logo-Pylon', 60, 450]];
    for (const [i, [s, w, h]] of surfs.entries()) {
      const v1 = await add(svgFile(`${p.id}_${s.replace(/\W+/g, '-')}_v1.svg`, druckSVG(b, s, w, h)), { owner: 'proj:' + p.id, kind: 'druck', surface: s });
      if (!v1) continue; v1.at = day(40 - i);
      let last = v1;
      if (i === 0 && p.status !== 'planung') { last = await add(svgFile(`${p.id}_${s.replace(/\W+/g, '-')}_v2.svg`, druckSVG({ ...b, sub: (b.sub || '') + ' · Korrektur Kunde' }, s, w, h)), { owner: 'proj:' + p.id, kind: 'druck', surface: s }); if (!last) continue; last.at = day(30); }
      last.status = p.status === 'fertig' ? 'frei' : p.status === 'abwicklung' ? (i < 3 ? 'frei' : 'pruefung') : (i === 0 ? 'pruefung' : 'entwurf');
      await put(last);
    }
  }
  files.forEach(f => put(f)); localStorage.setItem(SEEDED, '1'); refresh();
}
ready.then(() => setTimeout(seedMedia, 800));

HOOK.render.push(sync);
A.media = { url, img, files: () => files, ready, add, ofOwner, brandOf, custOf, sync, refresh };
});
