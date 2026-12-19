/* 3D-Viewer: Messestand in der Halle (schematisch oder fotorealistisch) und Lkw-Ladung. */
window.Viewer = function (host, cb) {
  const T = THREE;
  const R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.outputEncoding = T.sRGBEncoding;
  R.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(R.domElement);
  const S = new T.Scene();
  const cam = new T.PerspectiveCamera(42, 1, 0.1, 400);
  cam.position.set(14, 9, 18);
  const ctl = new T.OrbitControls(cam, R.domElement);
  ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.maxPolarAngle = Math.PI * 0.495;
  ctl.target.set(4.5, 1, 3.5);
  let dirty = true, anims = [];
  ctl.addEventListener('change', () => (dirty = true));

  let envTex = null;
  function env() {
    if (envTex) return envTex;
    if (!T.RoomEnvironment) return null;
    const pm = new T.PMREMGenerator(R);
    envTex = pm.fromScene(new T.RoomEnvironment(), 0.04).texture;
    return envTex;
  }

  /* ---------- Texturen ---------- */
  const texCache = {};
  function canvasTex(key, w, h, draw, rep) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    texCache[key] = t; return t;
  }
  /* ---------- Prozedurale PBR-Texturen (nur Foto-Modus, einmal erzeugt und gecacht) ---------- */
  function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const fieldCache = {};
  // kachelbares Value-Noise (fBm), Werte 0..1
  function field(key, size, cells, oct, seed) {
    if (fieldCache[key]) return fieldCache[key];
    const out = new Float32Array(size * size), r = rng(seed); let amp = 1, tot = 0, c = cells;
    for (let o = 0; o < oct && c <= size; o++, c *= 2, amp *= 0.5) {
      const gr = new Float32Array(c * c); for (let i = 0; i < gr.length; i++) gr[i] = r();
      const k = c / size; tot += amp;
      for (let y = 0; y < size; y++) {
        const fy = y * k, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % c) * c, r1 = ((y0 + 1) % c) * c;
        for (let x = 0; x < size; x++) {
          const fx = x * k, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), a = x0 % c, b = (x0 + 1) % c;
          const top = gr[r0 + a] + (gr[r0 + b] - gr[r0 + a]) * sx, bot = gr[r1 + a] + (gr[r1 + b] - gr[r1 + a]) * sx;
          out[y * size + x] += amp * (top + (bot - top) * sy);
        }
      }
    }
    for (let i = 0; i < out.length; i++) out[i] /= tot;
    return fieldCache[key] = out;
  }
  function white(key, size, seed) {
    if (fieldCache[key]) return fieldCache[key];
    const r = rng(seed), o = new Float32Array(size * size); for (let i = 0; i < o.length; i++) o[i] = r();
    return fieldCache[key] = o;
  }
  const maxAniso = Math.min(8, R.capabilities.getMaxAnisotropy());
  function pixTex(key, size, srgb, rep, px) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data;
    for (let i = 0, n = size * size; i < n; i++) { px(d, i * 4, i, i % size, (i / size) | 0); d[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
    const t = new T.CanvasTexture(c); if (srgb) t.encoding = T.sRGBEncoding; // Farbkarten sRGB, Daten-Karten linear
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; if (rep) t.repeat.set(rep[0], rep[1]);
    return texCache[key] = t;
  }
  const rgbOf = h => { const n = new T.Color(h).getHex(); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const TX = {
    // Teppich: feine Florstruktur + großflächige Wolkigkeit, Farbe = Standfarbe
    carpet: col => { const [r, g, b] = rgbOf(col), F = white('fib', 512, 3), L = field('carpL', 512, 4, 4, 5), Q = field('carpQ', 512, 64, 2, 9);
      return pixTex('fxCarpet' + col, 512, true, null, (d, o, i) => { const v = 0.8 + 0.2 * F[i] + 0.16 * (L[i] - 0.5) + 0.14 * (Q[i] - 0.5); d[o] = r * v; d[o + 1] = g * v; d[o + 2] = b * v; }); },
    carpetBump: () => { const F = white('fib', 512, 3), Q = field('carpQ', 512, 64, 2, 9);
      return pixTex('fxCarpetB', 512, false, null, (d, o, i) => { d[o] = d[o + 1] = d[o + 2] = (0.55 * F[i] + 0.45 * Q[i]) * 255; }); },
    // Hallenestrich: Wolken, Sprenkel, Dehnfugen (an den Kachelrändern = alle 6 m)
    concrete: (joints, rough) => { const s = joints ? 1024 : 512, N = field('conc' + s, s, 4, 6, 7), S = white('cw' + s, s, 8), n = s * s, sh = s * (s >> 1) + (s >> 2);
      return pixTex('fxConc' + s + (joints ? 'j' : '') + (rough ? 'r' : ''), s, !rough, null, (d, o, i, x, y) => {
        const j = joints && (x < 3 || y < 3);
        if (rough) { d[o] = d[o + 1] = d[o + 2] = j ? 245 : (0.4 + 0.42 * N[(i + sh) % n] + 0.08 * S[i]) * 255; return; }
        let v = 0.6 + 0.17 * (N[i] - 0.5) + 0.06 * (S[i] - 0.5); if (j) v *= (x < 2 || y < 2) ? 0.45 : 0.78;
        d[o] = v * 262; d[o + 1] = v * 256; d[o + 2] = v * 246; }); },
    // Holz: verwirbelte Jahresringe, Maserung längs u
    wood: () => { const N = field('woodN', 512, 4, 4, 21), W = white('woodW', 512, 22), A = [204, 160, 112], B = [124, 80, 44];
      return pixTex('fxWood', 512, true, [2, 2], (d, o, i, x, y) => {
        let t = 0.5 + 0.5 * Math.sin((y / 512) * Math.PI * 20 + N[i] * 9); t = Math.min(1, Math.max(0, Math.pow(t, 1.7) * 0.72 + 0.16 * (W[i] - 0.5) + 0.12 * N[i]));
        d[o] = A[0] + (B[0] - A[0]) * t; d[o + 1] = A[1] + (B[1] - A[1]) * t; d[o + 2] = A[2] + (B[2] - A[2]) * t; }); },
    // gebürstetes Aluminium: Schliffriefen längs u (Farbe + Rauheit)
    brushed: rough => { const N = field('brN', 512, 8, 3, 31), W = white('brW', 512, 32), rr = rng(33), row = Float32Array.from({ length: 512 }, () => rr());
      return pixTex('fxBrushed' + (rough ? 'r' : ''), 512, !rough, [2, 2], (d, o, i, x, y) => {
        const v = 0.5 + 0.35 * (row[y] - 0.5) + 0.25 * (N[i] - 0.5) + 0.1 * (W[i] - 0.5);
        d[o] = d[o + 1] = d[o + 2] = (rough ? 0.24 + 0.3 * v : 0.84 + 0.16 * v) * 255; }); },
    // Stoff: Leinwandbindung + Noise
    fabric: (col, bump) => { const [r, g, b] = rgbOf(col), W = white('fabW', 256, 41), N = field('fabN', 256, 8, 3, 42);
      return pixTex('fxFab' + (bump ? 'B' : col), 256, !bump, [4, 4], (d, o, i, x, y) => {
        const wv = (((x >> 1) & 1) ^ ((y >> 1) & 1)) ? 1 : 0;
        if (bump) { d[o] = d[o + 1] = d[o + 2] = (0.5 * wv + 0.3 * W[i] + 0.2 * N[i]) * 255; return; }
        const v = 0.86 + 0.08 * wv + 0.08 * (W[i] - 0.5) + 0.1 * (N[i] - 0.5); d[o] = r * v; d[o + 1] = g * v; d[o + 2] = b * v; }); },
    // Wandfarbe: kaum sichtbare Wolkigkeit gegen „Plastik-Look“
    paint: () => { const N = field('paintN', 256, 4, 4, 51); return pixTex('fxPaint', 256, true, null, (d, o, i) => { d[o] = d[o + 1] = d[o + 2] = (0.955 + 0.06 * (N[i] - 0.5)) * 255; }); }
  };
  // Verlaufs-/Glow-Texturen für Licht-Effekte (Alpha-Verläufe, additiv geblendet)
  const GX = {
    wash: () => canvasTex('fxWash', 4, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(0.25, 'rgba(255,255,255,.45)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h); }),
    spill: () => canvasTex('fxSpill', 128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }),
    ao: dir => canvasTex('fxAo' + dir, dir === 'z' ? 4 : 64, dir === 'z' ? 64 : 4, (g, w, h) => {
      const l = dir === 'z' ? g.createLinearGradient(0, 0, 0, h) : dir === 'x' ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(w, 0, 0, 0);
      l.addColorStop(0, 'rgba(3,10,20,.34)'); l.addColorStop(0.35, 'rgba(3,10,20,.12)'); l.addColorStop(1, 'rgba(3,10,20,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h); }),
    halo: (w, h, m) => { const W2 = w + 2 * m, H2 = h + 2 * m, cw = 128, ch = Math.max(16, Math.min(512, Math.round(128 * H2 / W2))), mx = cw * m / W2, my = ch * m / H2;
      return canvasTex('fxHalo' + cw + 'x' + ch + '-' + Math.round(mx) + '-' + Math.round(my), cw, ch, g => {
        g.shadowColor = '#fff'; g.shadowBlur = Math.min(mx, my) * 0.9; g.fillStyle = '#fff'; g.fillRect(mx, my, cw - 2 * mx, ch - 2 * my);
        g.shadowBlur = 0; g.clearRect(mx, my, cw - 2 * mx, ch - 2 * my); }); }
  };
  const fxMats = {};
  const fxMat = (k, make) => fxMats[k] || (fxMats[k] = make());
  const glowMat = (tex, col, op, side) => fxMat('g' + tex.uuid + col + op + (side || ''), () => new T.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: side || T.FrontSide }));
  const ledMat = col => fxMat('led' + col, () => new T.MeshBasicMaterial({ color: new T.Color(col).lerp(new T.Color('#ffffff'), 0.35), toneMapped: false }));
  function avgCol(tex) {
    if (tex.userData.avg) return tex.userData.avg;
    let c = '#bcd6ff';
    try { const k = document.createElement('canvas'); k.width = k.height = 1; const g = k.getContext('2d'); g.drawImage(tex.image, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; const col = new T.Color(`rgb(${d[0]},${d[1]},${d[2]})`); const hsl = {}; col.getHSL(hsl); col.setHSL(hsl.h, Math.min(1, hsl.s * 1.2 + 0.1), Math.max(0.55, hsl.l)); c = '#' + col.getHexString(); } catch (e) { /* tainted canvas → neutral */ }
    return tex.userData.avg = c;
  }

  /* ---------- Materialien ---------- */
  let mode = 'schema', mats = {};
  const SCH = { floor: '#e3e5e8', wall: '#ffffff', print: '#ffffff', wood: '#d9c3a5', metal: '#b9bec6', dark: '#3a3f47', screen: '#2a3240', glass: '#cfe3ff', plant: '#7fae6a', pot: '#8f9399', fabric: '#c9ced6', accent: '#ff4f00', concrete: '#c7c7c3', hall: '#eceeef', aisle: '#d4d9e0', neighbor: '#f4f5f7', duct: '#5d6670', shaft: '#ff9f43', rig: '#e4002b', carpet: '#9aa7b8' };
  const SCHD = { hall: '#34373d', aisle: '#454b54', neighbor: '#4b5058', floor: '#2b2e33', concrete: '#7d7d79', duct: '#8a939c' };
  // Foto-Materialien (lazy, damit Texturen erst bei Bedarf erzeugt werden). tile = Meter pro Kachel, env = envMapIntensity
  const carpetP = (col, tile) => ({ color: '#ffffff', roughness: 1, map: TX.carpet(col), bumpMap: TX.carpetBump(), bumpScale: 0.012, tile, env: 0.25 });
  const FOTO = {
    floor: () => carpetP('#5b6573', 1),
    carpet: o => carpetP(o.color || '#4a5563', 1),
    aisle: () => carpetP('#5c6a7a', 1.5),
    wall: () => ({ color: '#f7f7f5', roughness: 0.72, map: TX.paint(), env: 0.5 }),
    print: () => ({ color: '#ffffff', roughness: 0.85 }),
    wood: () => ({ color: '#ffffff', roughness: 0.5, map: TX.wood() }),
    metal: () => ({ color: '#d6dade', roughness: 1, metalness: 1, map: TX.brushed(false), roughnessMap: TX.brushed(true), env: 1.0 }),
    dark: () => ({ color: '#24272c', roughness: 0.4, metalness: 0.25 }),
    screen: () => ({ color: '#0b0f16', roughness: 0.12, metalness: 0.1, env: 0.4 }),
    glass: () => ({ color: '#eef6ff', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, env: 1.6 }),
    plant: () => ({ color: '#557a3a', roughness: 0.6, env: 0.4 }),
    pot: () => ({ color: '#3d3f43', roughness: 0.45, map: TX.paint() }),
    fabric: o => ({ color: '#ffffff', roughness: 1, map: TX.fabric(o.color || '#59606b'), bumpMap: TX.fabric('#808080', true), bumpScale: 0.008, env: 0.3 }),
    accent: o => ({ color: o.color || '#ff4f00', roughness: 0.35, metalness: 0.3 }),
    concrete: () => ({ color: '#ffffff', roughness: 1, map: TX.concrete(false), roughnessMap: TX.concrete(false, true), tile: 3, env: 0.7 }),
    hall: () => ({ color: '#ffffff', roughness: 1, map: TX.concrete(true), roughnessMap: TX.concrete(true, true), tile: 6, env: 0.9 }),
    neighbor: () => ({ color: '#f2f2f0', roughness: 0.7, transparent: true, opacity: 0.85, map: TX.paint() }),
    duct: () => ({ color: '#6d747c', roughness: 0.4, metalness: 0.8 }), shaft: () => ({ color: '#a8adb3', roughness: 0.4, metalness: 0.8 }), rig: () => ({ color: '#e4002b', roughness: 0.4 }),
    podest: () => ({ color: '#2a2d33', roughness: 0.32, metalness: 0.15, env: 0.8 })
  };
  function M(name, opt = {}) {
    const key = [name, opt.color, opt.emap && opt.emap.uuid, opt.glow, opt.op, opt.side, mode, spec.dark].join('|');
    if (mats[key]) return mats[key];
    let m;
    if (mode === 'schema') {
      const col = opt.color || (spec.dark && SCHD[name]) || SCH[name] || '#cccccc';
      m = new T.MeshLambertMaterial({ color: col, transparent: !!opt.op, opacity: opt.op || 1, map: opt.map && opt.mapSchema ? opt.map : null, side: opt.side || T.FrontSide });
      if (opt.emap) { m.map = opt.emap; m.color.set('#ffffff'); }
    } else {
      const F = FOTO[name], P = F ? F(opt) : { color: opt.color || '#cccccc', roughness: name === 'skin' ? 0.55 : 0.8 };
      const tile = P.tile, ei = P.env; delete P.tile; delete P.env;
      m = new T.MeshStandardMaterial(P);
      m.userData.tile = tile; // Meter pro Texturkachel → plane() skaliert die UVs weltmaßstäblich
      if (opt.color && name !== 'carpet' && name !== 'fabric') m.color.set(opt.color);
      m.envMapIntensity = ei != null ? ei : 0.6;
      if (opt.emap) {
        m.map = opt.emap; m.color.set('#ffffff'); m.roughnessMap = m.bumpMap = null; m.userData.tile = undefined;
        if (opt.glow >= 0.5) { // Bildschirm/LED-Wand: selbstleuchtend, glänzend schwarzes Panel, Markenfarben exakt (ohne Tonemapping)
          m.color.setScalar(0.05); m.roughness = 0.12; m.metalness = 0; m.emissive = new T.Color('#ffffff'); m.emissiveMap = opt.emap; m.emissiveIntensity = Math.min(1, opt.glow); m.toneMapped = false; m.envMapIntensity = 0.3;
        } else if (opt.glow) { m.emissive = new T.Color('#ffffff'); m.emissiveMap = opt.emap; m.emissiveIntensity = opt.glow; }
        else if (name === 'print') { m.emissive = new T.Color('#ffffff'); m.emissiveMap = opt.emap; m.emissiveIntensity = 0.06; m.envMapIntensity = 0.35; } // hält Markenfarben im Schatten satt
      }
      if (opt.op) { m.transparent = true; m.opacity = opt.op; }
    }
    mats[key] = m; return m;
  }
  const edgeMat = new T.LineBasicMaterial({ color: '#2b3038', transparent: true, opacity: 0.55 });

  function box(g, w, h, d, mat, x, y, z, o = {}) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = o.cast !== false; m.receiveShadow = true;
    if (mode === 'schema' && o.edge !== false) m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry), edgeMat));
    g.add(m); return m;
  }
  function cyl(g, rt, rb, h, mat, x, y, z, seg = 24, o = {}) {
    const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    if (mode === 'schema' && o.edge) m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry, 30), edgeMat));
    g.add(m); return m;
  }
  function plane(g, w, h, mat, x, y, z, ry = 0, rx = 0) {
    const geo = new T.PlaneGeometry(w, h), tl = mode === 'foto' && mat.userData && mat.userData.tile;
    if (tl) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tl, uv.getY(i) * h / tl); }
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; g.add(m); return m;
  }
  // nicht pickbare Effekt-Fläche (Glow, Lichtschein, Kontaktschatten)
  function fxPlane(g, w, h, mat, x, y, z, ry = 0, rx = 0) {
    const p = plane(g, w, h, mat, x, y, z, ry, rx); p.raycast = () => {}; p.userData.overlay = true; p.receiveShadow = false; p.renderOrder = 3; return p;
  }
  // Leuchtrand um selbstleuchtende Flächen (Fake-Bloom); Fläche liegt knapp vor dem Screen, Innenbereich transparent
  function halo(g, w, h, col, x, y, z, ry = 0, op = 0.32) {
    const m = Math.min(0.45, 0.12 + 0.12 * Math.max(w, h));
    return fxPlane(g, w + 2 * m, h + 2 * m, glowMat(GX.halo(w, h, m), col, op), x, y, z, ry);
  }
  // sichtbarer Lichtkegel (Dunst) eines Spots
  function beam(g, a, b, angle, col, op = 0.07) {
    const dir = b.clone().sub(a), L = dir.length() * 0.8; dir.normalize();
    const c = new T.Mesh(new T.ConeGeometry(Math.tan(angle * 0.8) * L, L, 20, 1, true), glowMat(GX.wash(), col, op, T.DoubleSide));
    c.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), dir); c.position.copy(a).addScaledVector(dir, L / 2);
    c.raycast = () => {}; c.userData.overlay = true; c.renderOrder = 4; g.add(c); return c;
  }
  function label(text, o = {}) {
    const c = document.createElement('canvas'); const g = c.getContext('2d');
    const fs = 44; g.font = `600 ${fs}px Geist, Arial, sans-serif`;
    const w = Math.ceil(g.measureText(text).width) + 36; c.width = w; c.height = fs + 26;
    g.font = `600 ${fs}px Geist, Arial, sans-serif`;
    g.fillStyle = o.bg || 'rgba(20,21,23,.86)'; roundRect(g, 0, 0, w, c.height, 14); g.fill();
    g.fillStyle = o.fg || '#fff'; g.textBaseline = 'middle'; g.fillText(text, 18, c.height / 2 + 2);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    const sc = o.size || 0.32; s.scale.set(sc * w / c.height, sc, 1); s.renderOrder = 10; return s;
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  /* ---------- Marken-Texturen (vom App-Modul gezeichnet) ---------- */
  let brandVer = -1, brandFn = null;
  function brandTex(kind, w, h) {
    const key = 'brand-' + kind + '-' + brandVer + '-' + w + 'x' + h;
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas');
    const px = 160; c.width = Math.min(2048, Math.round(w * px)); c.height = Math.min(2048, Math.round(h * px));
    brandFn && brandFn(c, kind);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
    texCache[key] = t; return t;
  }

  /* ---------- Bauteile ---------- */
  const B = {
    theke(g, it) {
      box(g, 2.0, 1.0, 0.6, M('wall'), 0, 0.5, 0);
      box(g, 2.06, 0.04, 0.66, M('wood'), 0, 1.02, 0);
      plane(g, 1.86, 0.78, M('print', { emap: brandTex('counter', 1.86, 0.78) }), 0, 0.52, 0.302);
      if (mode === 'foto') { // LED-Sockelleiste mit Lichtschein auf dem Boden
        const c = it.c1 || '#ff4f00';
        box(g, 1.9, 0.02, 0.02, ledMat(c), 0, 0.06, 0.29, { edge: false, cast: false });
        fxPlane(g, 2.6, 0.9, glowMat(GX.spill(), c, 0.3), 0, 0.011, 0.62, 0, -Math.PI / 2);
      } else box(g, 1.9, 0.02, 0.02, M('accent', { color: it.c1 }), 0, 0.06, 0.29, { edge: false });
    },
    bar(g) {
      box(g, 2.0, 1.05, 0.8, M('dark'), 0, 0.525, 0);
      box(g, 2.06, 0.04, 0.86, M('wood'), 0, 1.07, 0);
      box(g, 0.55, 0.45, 0.45, M('metal'), -0.5, 1.31, -0.1);
      box(g, 0.6, 0.85, 0.6, M('metal'), 0.6, 0.43, -0.05);
      for (let i = 0; i < 4; i++) cyl(g, 0.04, 0.035, 0.09, M('wall'), 0.1 + i * 0.12, 1.14, 0.2, 12);
    },
    tisch(g) {
      cyl(g, 0.4, 0.4, 0.03, M('wood'), 0, 0.735, 0, 32, { edge: true });
      cyl(g, 0.035, 0.035, 0.72, M('metal'), 0, 0.36, 0, 12);
      cyl(g, 0.25, 0.25, 0.02, M('metal'), 0, 0.01, 0, 24);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; chair(g, Math.cos(a) * 0.72, Math.sin(a) * 0.72); }
    },
    stehtisch(g) {
      cyl(g, 0.35, 0.35, 0.03, M('wall'), 0, 1.1, 0, 32, { edge: true });
      cyl(g, 0.035, 0.035, 1.08, M('metal'), 0, 0.55, 0, 12);
      cyl(g, 0.22, 0.22, 0.02, M('metal'), 0, 0.01, 0, 24);
      for (const s of [-1, 1]) { cyl(g, 0.18, 0.18, 0.06, M('fabric', { color: '#2f3640' }), s * 0.5, 0.78, 0.1, 20); cyl(g, 0.025, 0.025, 0.75, M('metal'), s * 0.5, 0.38, 0.1, 10); }
    },
    display(g) {
      box(g, 0.8, 0.02, 0.45, M('metal'), 0, 0.01, 0);
      box(g, 0.76, 1.95, 0.08, M('dark'), 0, 0.98, -0.05);
      const st = brandTex('screen', 0.7, 1.22);
      plane(g, 0.7, 1.22, M('screen', { emap: st, glow: 0.9 }), 0, 1.2, -0.005);
      if (mode === 'foto') halo(g, 0.7, 1.22, avgCol(st), 0, 1.2, 0.002, 0, 0.26);
    },
    exponat(g, it) {
      box(g, 1.6, 0.45, 1.4, M('wall'), 0, 0.225, 0);
      const brand=spec.brand?.name;
      if(brand!=='KESSLER'){
        const col=M('accent',{color:it.c2||'#f87020'}),ink=M('accent',{color:it.c1||'#344052'}),metal=M('metal');
        const cube=(w,h,d,x,y,z,m=ink)=>box(g,w,h,d,m,x,y,z);
        const round=(r,h,x,y,z,m=metal)=>cyl(g,r,r,h,m,x,y,z,32);
        switch(brand){
        case 'LUMEN':for(let i=0;i<5;i++){cube(1,.17,.6,0,.55+i*.19,0);cube(.32,.026,.01,.23,.55+i*.19,.304,col)}break;
        case 'NORDWERK':round(.36,.8,0,.9,0,ink);round(.39,.09,0,1.29,0,col);round(.16,.5,.4,.75,0).rotation.z=1.57;round(.24,.09,.65,.75,0,ink).rotation.z=1.57;round(.12,.3,0,.95,.32,col).rotation.x=1.57;break;
        case 'BRANDT':round(.04,.93,-.47,.92,0);cube(.73,.06,.06,-.12,1.37,0,ink);round(.4,.1,.22,1.24,0,col).rotation.x=.85;for(let i=-1;i<2;i++)round(.084,.08,.22+i*.2,1.29,.08,ink).rotation.x=.85;break;
        case 'HOLLMANN':round(.33,.17,-.26,.55,0,ink);cube(.28,.78,.28,-.38,.93,0,col).rotation.z=.34;cube(.96,.2,.26,-.04,1.28,0,col).rotation.z=-.22;for(const x of [-.51,.39])round(.16,.32,x,x<0?1.38:1.18,0,ink).rotation.x=1.57;for(const x of [.3,.5])cube(.05,.25,.08,x,.95,0,metal);break;
        case 'AGRIMAX':cube(1.14,.36,.53,0,.93,0);cube(.46,.43,.48,-.27,1.28,0,metal);cube(.6,.05,.62,-.27,1.51,0);for(const x of [-.38,.46])for(const z of [-.36,.36]){round(x<0?.35:.23,.2,x,x<0?.8:.68,z,M('dark')).rotation.x=1.57;round(.13,.21,x,x<0?.8:.68,z,col).rotation.x=1.57}break;
        case 'SANOVA':for(let i=-2;i<=2;i++){round(.106,.56,i*.26,.74,0,col);round(.076,.13,i*.26,1.08,0,ink)}break;
        case 'TERRABAU':for(let i=0;i<5;i++)cube(1.3-i*.15,1-i*.11,.14,-i*.075,.95-i*.055,-.32+i*.16,i%2?col:ink);break;
        default:for(let i=0;i<3;i++){cube(.46,.42+i*.18,.55,(i-1)*.49,.66+i*.09,0,i===1?col:ink);cube(.14,.43+i*.18,.57,(i-1)*.49,.66+i*.09,0,metal)}
        }return
      }
      for(const x of [-.43,-.04])box(g,.1,.2,.32,M('dark'),x,.5,0);
      const c1 = it.c1 || '#123c8c';
      const m = cyl(g, 0.27, 0.27, 0.8, M('accent', { color: c1 }), -0.25, 0.85, 0, 32, { edge: true }); m.rotation.z = Math.PI / 2;
      for (let i = 0; i < 6; i++) { const f = cyl(g, 0.29, 0.29, 0.02, M('accent', { color: c1 }), -0.55 + i * 0.12, 0.85, 0, 32); f.rotation.z = Math.PI / 2; }
      box(g, 0.5, 0.6, 0.55, M('metal'), 0.38, 0.78, 0);
      const sh = cyl(g, 0.06, 0.06, 0.3, M('metal'), 0.78, 0.78, 0, 16); sh.rotation.z = Math.PI / 2;
      box(g, 0.25, 0.12, 0.3, M('dark'), -0.25, 1.2, 0);
      box(g, 1.5, 1.05, 1.3, M('glass'), 0, 0.98, 0, { cast: false, edge: false });
    },
    pflanze(g) {
      cyl(g, 0.3, 0.24, 0.55, M('pot'), 0, 0.275, 0, 24, { edge: true });
      cyl(g, 0.035, 0.05, 1.0, M('wood', {}), 0, 1.0, 0, 8);
      if (mode === 'foto') {
        cyl(g,0.28,0.28,0.02,M('dark'),0,0.55,0);
        const leaves = new T.InstancedMesh(new T.SphereGeometry(1,8,5), M('plant',{color:'#ffffff'}), 96);
        const leaf = new T.Object3D();
        for (let i=0;i<leaves.count;i++) {
          const a=i*2.39996, t=i/leaves.count, r=0.11+0.14*Math.sin(t*Math.PI);
          leaf.position.set(r*Math.cos(a),0.98+t*0.94,r*Math.sin(a));
          leaf.rotation.set(0,-a,0.22+0.75*t+0.32*Math.sin(i),'YXZ');
          leaf.scale.set(r+0.03,0.012,0.055+0.02*Math.cos(i));
          leaf.updateMatrix(); leaves.setMatrixAt(i,leaf.matrix);
          leaves.setColorAt(i,new T.Color().setHSL(0.23+0.04*Math.sin(i),0.52,0.055+0.12*t));
        }
        leaves.castShadow=true; g.add(leaves); return;
      }
      const pm = M('plant');
      [[0, 1.55, 0, 0.42], [0.22, 1.4, 0.1, 0.3], [-0.2, 1.42, -0.08, 0.32], [0.05, 1.8, -0.1, 0.3], [-0.1, 1.3, 0.2, 0.25]].forEach(([x, y, z, r]) => {
        const s = new T.Mesh(new T.IcosahedronGeometry(r, 1), pm); s.position.set(x, y, z); s.castShadow = true; g.add(s);
      });
    },
    lounge(g) {
      const f = M('fabric', { color: '#3b4250' });
      box(g, 2.0, 0.42, 0.85, f, 0, 0.21, -0.5); box(g, 2.0, 0.45, 0.18, f, 0, 0.62, -0.84); box(g, 0.16, 0.25, 0.85, f, -0.92, 0.55, -0.5); box(g, 0.16, 0.25, 0.85, f, 0.92, 0.55, -0.5);
      for (const s of [-1, 1]) { box(g, 0.8, 0.4, 0.8, f, s * 0.8, 0.2, 0.55); box(g, 0.8, 0.4, 0.15, f, s * 0.8, 0.6, 0.88); }
      box(g, 0.9, 0.04, 0.55, M('wood'), 0, 0.42, 0.1); cyl(g, 0.03, 0.03, 0.4, M('metal'), 0, 0.2, 0.1, 10);
      plane(g, 2.3, 1.85, M('carpet', { color: '#8c7b6b' }), 0, 0.006, 0, 0, -Math.PI / 2);
    },
    prospekt(g, it) {
      box(g, 0.45, 1.5, 0.04, M('metal'), 0, 0.75, -0.1);
      for (let i = 0; i < 4; i++) box(g, 0.38, 0.28, 0.03, M('accent', { color: i % 2 ? it.c2 : it.c1 }), 0, 0.35 + i * 0.32, -0.05, { edge: false });
      box(g, 0.5, 0.02, 0.4, M('metal'), 0, 0.01, 0);
    },
    pylon(g, it) {
      const H = it.h || 4.5;
      box(g, 0.6, H, 0.6, M('wall'), 0, H / 2, 0);
      const t = brandTex('pylon', 0.58, Math.min(H, 4.5));
      for (let i = 0; i < 4; i++) { const p = plane(g, 0.58, H - 0.1, M('print', { emap: t, glow: mode === 'foto' ? 0.25 : 0 }), Math.sin(i * Math.PI / 2) * 0.301, H / 2, Math.cos(i * Math.PI / 2) * 0.301, i * Math.PI / 2); p.castShadow = false; }
    },
    traverse(g, it, ctx) {
      const y = it.y || 4.6, L = 4.0;
      for (const [dy, dz] of [[0.14, 0.14], [0.14, -0.14], [-0.14, 0.14], [-0.14, -0.14]]) { const c = cyl(g, 0.025, 0.025, L, M('metal'), 0, y + dy, dz, 8); c.rotation.z = Math.PI / 2; }
      for (let i = 0; i <= 8; i++) box(g, 0.02, 0.3, 0.3, M('metal'), -L / 2 + i * 0.5, y, 0, { edge: false, cast: false });
      const bt = brandTex('banner', 4.0, 1.0);
      plane(g, 3.9, 1.0, M('print', { emap: bt }), 0, y - 0.75, 0.01);
      plane(g, 3.9, 1.0, M('print', { emap: bt }), 0, y - 0.75, -0.01, Math.PI);
      const top = (ctx.hallH || 10) - 0.5;
      for (const s of [-1, 1]) { const c = cyl(g, 0.008, 0.008, top - y, M('dark'), s * L / 2 * 0.98, (top + y) / 2, 0, 4); c.castShadow = false; }
      for (let i = 0; i < 4; i++) { const s = cyl(g, 0.05, 0.07, 0.14, M('dark'), -1.5 + i, y - 0.2, 0.18, 12); s.rotation.x = 0.5; }
      if (mode === 'foto') {
        for (let i = 0; i < 4; i++) { const l = cyl(g, 0.062, 0.062, 0.006, ledMat('#fff1d8'), -1.5 + i, y - 0.264, 0.146, 16); l.rotation.x = 0.5; l.castShadow = false; } // leuchtende Linsen
        for (const sx of [-1.5, 1.5]) { // warme Strahler (Candela, physikalischer Abfall) + Dunstkegel
          const sp = new T.SpotLight('#ffe6c4', Math.max(3, 55 * Math.min(1, (y / 4.6) ** 2)), 12, 0.5, 0.55, 2); sp.position.set(sx, y - 0.27, 0.2); sp.target.position.set(sx * 0.6, 0, 1.2); g.add(sp, sp.target);
          beam(g, sp.position, sp.target.position, 0.5, '#ffdcae');
        }
      }
    },
    ledwand(g) {
      box(g, 3.0, 2.5, 0.12, M('dark'), 0, 1.35, -0.015);
      box(g, 3.0, 0.1, 0.15, M('dark'), 0, 0.05, 0);
      const lt = brandTex('led', 2.9, 2.4);
      plane(g, 2.9, 2.4, M('screen', { emap: lt, glow: 1.1 }), 0, 1.35, 0.047);
      if (mode === 'foto') { const c = avgCol(lt); halo(g, 2.9, 2.4, c, 0, 1.35, 0.056, 0, 0.3); fxPlane(g, 3.6, 1.8, glowMat(GX.spill(), c, 0.22), 0, 0.012, 0.95, 0, -Math.PI / 2); }
    }
  };
  function chair(g, x, z) {
    const c = new T.Group(); c.position.set(x, 0, z); c.rotation.y = Math.atan2(x, z); g.add(c); // Lehne (+Z) radial vom Tisch weg
    box(c, 0.45, 0.06, 0.45, M('fabric', { color: '#2f3640' }), 0, 0.46, 0);
    box(c, 0.45, 0.42, 0.05, M('fabric', { color: '#2f3640' }), 0, 0.7, 0.2);
    for (const [a, b] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) cyl(c, 0.012, 0.012, 0.44, M('metal'), a, 0.22, b, 6);
  }

  /* ---------- Szene aufbauen ---------- */
  let world = new T.Group(); S.add(world);
  let pick = [], spec = {}, lastCamKey = '', crowd = [], crowdT0 = 0, lastCrowdKey = '';
  const ray = new T.Raycaster(), mouse = new T.Vector2();

  function clear() {
    S.remove(world);
    world.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    world = new T.Group(); S.add(world); pick = []; crowd = []; ctl.autoRotate = false;
    S.children.filter(o => o.isLight).forEach(l => { l.shadow?.dispose(); if (l.target) S.remove(l.target); S.remove(l); });
  }

  function lights(foto, area) {
    // Foto: physikalische Lichteinheiten (Spots in Candela mit quadratischem Abfall); Schema bleibt im Legacy-Modus.
    R.physicallyCorrectLights = !!foto;
    if (foto) {
      const ev = !!spec.evening, PI = Math.PI, bg = ev ? '#2a2d33' : '#b3b8bf';
      S.environment = env(); S.background = new T.Color(bg); S.fog = new T.Fog(bg, ev ? 22 : 26, ev ? 70 : 85); // leichter Hallendunst in der Tiefe
      R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = ev ? 0.68 : 0.74; R.shadowMap.enabled = true;
      // kühles Hallentageslicht von oben vs. warme Standbeleuchtung (Spots im Stand)
      S.add(new T.HemisphereLight('#e2eaf6', '#5c5750', (ev ? 0.12 : 0.3) * PI));
      const d = new T.DirectionalLight('#f1f5ff', (ev ? 0.28 : 1.1) * PI); d.position.set(area.cx - 6, 14, area.cz + 9); d.target.position.set(area.cx, 0, area.cz);
      const hs = Math.min(16, Math.max(6, (area.r || 14) * 0.75 + 3)); // Schattenkamera eng um den Stand → schärfere, stabile Schatten
      d.castShadow = true; d.shadow.mapSize.set(2048, 2048); const sc = d.shadow.camera; sc.left = -hs; sc.right = hs; sc.top = hs; sc.bottom = -hs; sc.near = 4; sc.far = 36; sc.updateProjectionMatrix();
      d.shadow.normalBias = 0.02; d.shadow.bias = -0.0002;
      S.add(d, d.target);
      const rim = new T.DirectionalLight('#c2ddff', (ev ? 0.3 : 0.45) * PI);
      rim.position.set(6, 5, -8); S.add(rim);
    } else {
      S.environment = null; S.background = new T.Color(spec.dark ? '#24272c' : '#f4f5f6'); S.fog = null;
      R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = false;
      S.add(new T.HemisphereLight('#ffffff', '#b7bcc4', 0.85));
      const d = new T.DirectionalLight('#ffffff', 0.55); d.position.set(-6, 12, 8); S.add(d);
    }
  }

  let contact;
  function groundShadow(g,c) {
    if (!contact) {
      const map = canvasTex('contact',128,128,ctx=>{
        const ramp=ctx.createRadialGradient(64,64,0,64,64,64);
        ramp.addColorStop(0,'rgba(3,10,20,.38)');
        ramp.addColorStop(.52,'rgba(3,10,20,.19)');
        ramp.addColorStop(1,'rgba(3,10,20,0)');
        ctx.fillStyle=ramp; ctx.fillRect(0,0,128,128);
      });
      contact=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
    }
    const shade=plane(g,c.w*1.45+.22,c.d*1.45+.22,contact,0,.009,0,0,-Math.PI/2);
    shade.raycast=()=>{};
  }
  function build(sp) {
    stopMeasure(); spec = sp; clear();
    if (mode !== (sp.mode || 'schema')) { mode = sp.mode || 'schema'; mats = {}; }
    if (sp.brandVer !== brandVer) { brandVer = sp.brandVer; brandFn = sp.brandFn; }
    if (sp.view === 'truck') return buildTruck(sp);
    if (sp.view === 'single') return buildSingle(sp);
    const W = sp.W, D = sp.D, foto = mode === 'foto';
    lights(foto, { cx: W / 2, cz: D / 2, r: Math.max(W, D) });
    const ctx = { hallH: sp.hall ? sp.hall.hallH : 10 };
    const fy = sp.podest ? 0.1 : 0.0;

    // Umgebung
    if (sp.hall) buildHall(sp.hall, W, D, foto);
    else {
      const gp = plane(world, 60, 60, foto ? M('hall') : M('floor', { color: spec.dark ? '#24272c' : '#eceef0' }), W / 2, -0.001, D / 2, 0, -Math.PI / 2);
      if (!foto) { const gr = new T.GridHelper(40, 40, spec.dark ? '#3a3f47' : '#d5d9de', spec.dark ? '#30343a' : '#e2e5e9'); gr.position.set(W / 2, 0.001, D / 2); world.add(gr); }
      gp.receiveShadow = true;
      if(foto){
        // Neutral hall backdrop behind the two closed sides of the stand.
        const steel=M('metal',{color:'#53627a'}),shell=M('wall',{color:'#435268'});
        for(let x=-10;x<W+12;x+=4){
          box(world,3.98,3.6,2.4,shell,x,1.8,-6,{cast:false});
          box(world,3.9,.05,.04,M('wall'),x,3.25,-4.78,{cast:false});
          box(world,.22,10,.22,steel,x,5,-10,{cast:false});
          box(world,.22,.38,32,steel,x,9,0,{cast:false});
        }
        for(let z=-6;z<D+10;z+=4)box(world,2.5,3.6,3.97,shell,-6,1.8,z,{cast:false});
        box(world,60,11,.12,shell,0,5,-10.2,{cast:false});
        box(world,.12,11,60,shell,-11,5,0,{cast:false});
      }
    }
    if (sp.ghost) outline(sp.ghost.W, sp.ghost.D, '#e4002b', 0.012, true, sp.ghost.label);
    if (sp.empty) { outline(W, D, '#ff4f00', 0.014, false); camFit(W, D, sp.cam || 'iso'); dirty = true; return; }

    // Boden
    if (sp.show.floor !== false) {
      if (sp.podest) {
        box(world, W, 0.1, D, M('wall', { color: '#dfe2e6' }), W / 2, 0.05, D / 2);
        plane(world, W - 0.02, D - 0.02, foto ? M('carpet', { color: sp.brand?clientDesign(sp.brand).floor:'#4a5563' }) : M('carpet'), W / 2, 0.101, D / 2, 0, -Math.PI / 2);
        box(world, W, 0.1, 0.03, M('metal'), W / 2, 0.05, D + 0.015, { edge: false });
        box(world, 0.03, 0.1, D, M('metal'), W + 0.015, 0.05, D / 2, { edge: false });
      } else plane(world, W, D, foto ? M('carpet', { color: sp.brand?clientDesign(sp.brand).floor:'#4a5563' }) : M('carpet'), W / 2, 0.004, D / 2, 0, -Math.PI / 2);
    }
    // Zonen
    if (sp.zones) sp.zones.forEach(z => {
      const p = plane(world, z.x1 - z.x0 - 0.06, z.z1 - z.z0 - 0.06, new T.MeshBasicMaterial({ color: z.col, transparent: true, opacity: 0.55 }), (z.x0 + z.x1) / 2, fy + 0.012, (z.z0 + z.z1) / 2, 0, -Math.PI / 2);
      p.receiveShadow = false;
      const l = label(z.name, { bg: 'rgba(255,255,255,.92)', fg: '#141517', size: 0.36 }); l.position.set((z.x0 + z.x1) / 2, fy + 0.5, (z.z0 + z.z1) / 2); world.add(l);
    });
    // Wände
    const WH = sp.wallH || 3.0;
    const side=!['Kopfstand','Inselstand'].includes(sp.layoutType);
    if (sp.show.walls !== false && sp.layoutType!=='Inselstand') {
      const wm = M('wall');
      box(world, W, WH, 0.1, wm, W / 2, fy + WH / 2, 0.05);
      if(sp.layoutType==='Reihenstand')box(world,.1,WH,D,wm,W-.05,fy+WH/2,D/2);
      if(side)box(world, 0.1, WH, D, wm, 0.05, fy + WH / 2, D / 2);
      if (!foto) for (let i = 1; i < W; i++) box(world, 0.012, WH, 0.012, M('metal'), i, fy + WH / 2, 0.106, { edge: false, cast: false });
      if(side)for (let i = 1; i < D; i++) box(world, 0.012, WH, 0.012, M('metal'), 0.106, fy + WH / 2, i, { edge: false, cast: false });
      if (sp.show.graphics !== false) {
        const gw = W - (sp.cabin ? 2.2 : 0);
        plane(world, gw - 0.1, WH - 0.2, M('print', { emap: brandTex('wall', gw - 0.1, WH - 0.2) }), W - gw / 2, fy + WH / 2, 0.102);
        if(side)plane(world, D - 0.3 - (sp.cabin ? 1.7 : 0), WH - 0.2, M('print', { emap: brandTex('side', D - 0.3 - (sp.cabin ? 1.7 : 0), WH - 0.2) }), 0.102, fy + WH / 2, (sp.cabin ? 1.7 : 0) + (D - (sp.cabin ? 1.7 : 0)) / 2, Math.PI / 2);
      }
      if (foto && sp.show.light !== false) for (let x = 1; x < W; x += 1.5) {
        cyl(world, 0.04, 0.05, 0.12, M('dark'), x, fy + WH + 0.05, 0.25, 10);
        cyl(world, 0.042, 0.042, 0.004, ledMat('#fff4e2'), x, fy + WH - 0.013, 0.25, 12).castShadow = false; // leuchtende Linse
        const s = new T.SpotLight('#ffe2bd', 4.5, 7, 0.62, 0.75, 2); s.position.set(x, fy + WH, 0.3); s.target.position.set(x, fy + 1, 0.1); world.add(s, s.target);
      }
      if (foto) {
        // Alu-Systemprofile: Abschlussprofil oben + Endprofile
        const al = M('metal');
        box(world, W, 0.05, 0.12, al, W / 2, fy + WH + 0.025, 0.05, { cast: false });
        box(world, 0.05, WH, 0.12, al, W - 0.025, fy + WH / 2, 0.05, { cast: false });
        if (side) { box(world, 0.12, 0.05, D, al, 0.05, fy + WH + 0.025, D / 2, { cast: false }); box(world, 0.12, WH, 0.05, al, 0.05, fy + WH / 2, D - 0.025, { cast: false }); }
        // Kontaktverschattung am Wandfuß (fake AO)
        const rw = sp.layoutType === 'Reihenstand';
        fxPlane(world, W - (rw ? 0.1 : 0), 0.7, fxMat('aoZ', () => new T.MeshBasicMaterial({ map: GX.ao('z'), transparent: true, depthWrite: false })), W / 2 - (rw ? 0.05 : 0), fy + 0.008, 0.45, 0, -Math.PI / 2);
        if (side) fxPlane(world, 0.7, D - 0.1, fxMat('aoX', () => new T.MeshBasicMaterial({ map: GX.ao('x'), transparent: true, depthWrite: false })), 0.45, fy + 0.008, D / 2 + 0.05, 0, -Math.PI / 2);
        if (rw) fxPlane(world, 0.7, D - 0.1, fxMat('aoX2', () => new T.MeshBasicMaterial({ map: GX.ao('x2'), transparent: true, depthWrite: false })), W - 0.45, fy + 0.008, D / 2 + 0.05, 0, -Math.PI / 2);
        // LED-Voute oben an der Rückwand: warmer Lichtstreifen + Streiflicht auf die Grafik
        if (sp.show.light !== false) {
          const led = ledMat('#fff0da'), wash = glowMat(GX.wash(), '#ffd9a6', 0.2);
          box(world, W - 0.2, 0.018, 0.03, led, W / 2, fy + WH - 0.03, 0.118, { edge: false, cast: false });
          fxPlane(world, W - 0.2, 1.1, wash, W / 2, fy + WH - 0.58, 0.106);
          if (side) { box(world, 0.03, 0.018, D - 0.2, led, 0.118, fy + WH - 0.03, D / 2, { edge: false, cast: false }); fxPlane(world, D - 0.2, 1.1, wash, 0.106, fy + WH - 0.58, D / 2, Math.PI / 2); }
        }
      }
    }
    if (sp.cabin && sp.show.walls !== false) {
      const wm = M('wall');
      if(!side)box(world,.06,2.5,1.6,wm,.1,fy+1.25,.8);
      if(sp.layoutType==='Inselstand')box(world,2.05,2.5,.06,wm,1.1,fy+1.25,.1);
      box(world, 2.0, 2.5, 0.06, wm, 0.1 + 0.45, fy + 1.25, 1.6);
      box(world, 0.06, 2.5, 1.5, wm, 2.1, fy + 1.25, 0.85);
      box(world, 0.06, 0.4, 0.06, wm, 1.96, fy + 2.3, 1.6, { edge: false });
      box(world, 1.0, 0.25, 0.04, M('wall'), 1.55, fy + 2.375, 1.6);
      const l = sp.labels && label('Lager / Kabine', { size: 0.24 }); if (l) { l.position.set(1.1, fy + 2.8, 0.9); world.add(l); }
    }
    if (sp.cladding) sp.cladding.forEach(c => {
      box(world, 0.9, 3.2, 0.9, M('wall'), c.x, fy + 1.6, c.z);
      for (let i = 0; i < 4; i++) plane(world, 0.84, 1.2, M('screen', { emap: brandTex('screen', 0.84, 1.2), glow: 0.8 }), c.x + Math.sin(i * Math.PI / 2) * 0.452, fy + 1.6, c.z + Math.cos(i * Math.PI / 2) * 0.452, i * Math.PI / 2);
      if (foto) { const hc = avgCol(brandTex('screen', 0.84, 1.2)); for (let i = 0; i < 4; i++) halo(world, 0.84, 1.2, hc, c.x + Math.sin(i * Math.PI / 2) * 0.458, fy + 1.6, c.z + Math.cos(i * Math.PI / 2) * 0.458, i * Math.PI / 2, 0.22); }
    });

    // Bauteile
    (sp.items || []).forEach(it => {
      if (it.hidden) return;
      const g = new T.Group(); g.position.set(it.x, fy, it.z); g.rotation.y = -(it.r || 0) * Math.PI / 2;
      B[it.cat] && B[it.cat](g, it, ctx);
      if (foto && !D_CAT[it.cat].hang) groundShadow(g,D_CAT[it.cat]);
      g.userData.uid = it.uid; g.traverse(o => { o.userData.uid = it.uid; });
      if (it.state && it.state !== 'ok' || it.uid === sp.sel) {
        const c = D_CAT[it.cat]; const h = it.cat === 'traverse' ? 0.3 : (it.h || c.h);
        const y0 = it.cat === 'traverse' ? (it.y || 4.6) - 1.3 : 0;
        const bh = new T.Mesh(new T.BoxGeometry(c.w + 0.1, (it.cat === 'traverse' ? 1.5 : h) + 0.06, c.d + 0.1), new T.MeshBasicMaterial({ color: it.uid === sp.sel ? '#ff4f00' : it.state === 'bad' ? '#e4002b' : '#f5a623', transparent: true, opacity: 0.16, depthWrite: false }));
        bh.position.y = y0 + ((it.cat === 'traverse' ? 1.5 : h) + 0.06) / 2; bh.userData.overlay = true; g.add(bh);
        const el = new T.LineSegments(new T.EdgesGeometry(bh.geometry), new T.LineBasicMaterial({ color: it.uid === sp.sel ? '#ff4f00' : it.state === 'bad' ? '#e4002b' : '#f5a623' }));
        el.position.copy(bh.position); g.add(el);
        if (it.note) { const l = label(it.note, { bg: it.state === 'bad' ? 'rgba(228,0,43,.92)' : 'rgba(245,166,35,.95)', size: 0.26 }); l.position.set(0, y0 + h + 0.45, 0); g.add(l); }
      }
      if (it.appear) { g.scale.setScalar(0.001); anims.push({ t0: performance.now(), dur: 450, fn: k => g.scale.setScalar(Math.max(0.001, easeOut(k))) }); }
      world.add(g); pick.push(g);
    });
    // Kommentar-Pins
    (sp.pins || []).forEach((p, i) => {
      const s = new T.Mesh(new T.SphereGeometry(0.14, 20, 14), new T.MeshBasicMaterial({ color: p.done ? '#8a8f96' : '#ff4f00' }));
      s.position.set(p.x, fy + p.y, p.z); world.add(s);
      const l = label(String(i + 1), { bg: p.done ? '#8a8f96' : '#ff4f00', size: 0.28 }); l.position.set(p.x, fy + p.y + 0.35, p.z); world.add(l);
    });
    // Anschlüsse (Technik)
    (sp.conns || []).forEach(c => {
      const m = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.04, 20), new T.MeshBasicMaterial({ color: c.col })); m.position.set(c.x, fy + 0.03, c.z); world.add(m);
      if (c.to) { const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(c.x, fy + 0.03, c.z), new T.Vector3(c.x, fy + 0.03, c.to.z), new T.Vector3(c.to.x, fy + 0.03, c.to.z)]); world.add(new T.Line(geo, new T.LineDashedMaterial({ color: c.col, dashSize: 0.15, gapSize: 0.08 })).computeLineDistances()); }
      const l = label(c.label, { bg: c.col, size: 0.22 }); l.position.set(c.x, fy + 0.45, c.z); world.add(l);
    });
    if (sp.heightPlane) {
      const p = plane(world, W + 0.6, D + 0.6, new T.MeshBasicMaterial({ color: '#e4002b', transparent: true, opacity: 0.08, side: T.DoubleSide, depthWrite: false }), W / 2, sp.heightPlane, D / 2, 0, -Math.PI / 2);
      p.userData.overlay = true; const l = label('max. Bauhöhe ' + sp.heightPlane.toFixed(1).replace('.', ',') + ' m', { bg: 'rgba(228,0,43,.9)', size: 0.26 }); l.position.set(W + 0.2, sp.heightPlane + 0.2, D); world.add(l);
    }
    // Szenario-Overlays: Flächen, Wege, Sichtkegel, Personen
    (sp.areas || []).forEach(a => {
      const p = plane(world, a.x1 - a.x0, a.z1 - a.z0, new T.MeshBasicMaterial({ color: a.col, transparent: true, opacity: a.op || 0.22, depthWrite: false }), (a.x0 + a.x1) / 2, fy + 0.025, (a.z0 + a.z1) / 2, 0, -Math.PI / 2);
      p.renderOrder = 2;
      if (a.label) { const l = label(a.label, { bg: a.col, size: 0.22 }); l.position.set((a.x0 + a.x1) / 2, fy + 0.35, (a.z0 + a.z1) / 2); world.add(l); }
    });
    (sp.paths || []).forEach(pt => {
      const geo = new T.BufferGeometry().setFromPoints(pt.pts.map(([x, z]) => new T.Vector3(x, fy + 0.04, z)));
      const ln = new T.Line(geo, new T.LineDashedMaterial({ color: pt.col, dashSize: 0.22, gapSize: 0.12, linewidth: 2 })); ln.computeLineDistances(); world.add(ln);
      const e = pt.pts[pt.pts.length - 1]; const dot = new T.Mesh(new T.CircleGeometry(0.16, 20), new T.MeshBasicMaterial({ color: pt.col })); dot.rotation.x = -Math.PI / 2; dot.position.set(e[0], fy + 0.045, e[1]); world.add(dot);
    });
    (sp.cones || []).forEach(c => {
      const sh = new T.Shape(); sh.moveTo(c.o[0], c.o[1]); sh.lineTo(c.a[0], c.a[1]); sh.lineTo(c.b[0], c.b[1]); sh.closePath();
      const m = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshBasicMaterial({ color: c.col, transparent: true, opacity: 0.18, side: T.DoubleSide, depthWrite: false }));
      m.rotation.x = Math.PI / 2; m.position.y = fy + 0.03; world.add(m);
    });
    if (sp.people) buildPeople(sp.people, fy, sp.peopleKey);
    outline(W, D, '#ff4f00', 0.016, false);
    camFit(W, D, sp.cam || 'iso');
    dirty = true;
  }

  /* ---------- Personen für Nutzungsszenarien ---------- */
  function person(col, kind) {
    const g = new T.Group(); const skin = M('skin', { color: '#d9a882' }), cloth = M('cloth', { color: col }), dark = M('pants', { color: kind === 'staff' ? '#22252b' : '#3b4452' });
    const legs = new T.Group(); legs.position.y = 0.88; g.add(legs);
    const l1 = box(legs, 0.13, 0.86, 0.14, dark, -0.08, -0.43, 0, { edge: false }), l2 = box(legs, 0.13, 0.86, 0.14, dark, 0.08, -0.43, 0, { edge: false });
    const body = new T.Group(); body.position.y = 0.88; g.add(body);
    box(body, 0.4, 0.58, 0.22, cloth, 0, 0.3, 0, { edge: false });
    const a1 = box(body, 0.1, 0.56, 0.12, cloth, -0.26, 0.28, 0, { edge: false }), a2 = box(body, 0.1, 0.56, 0.12, cloth, 0.26, 0.28, 0, { edge: false });
    const head = new T.Mesh(new T.SphereGeometry(0.115, 16, 12), skin); head.position.y = 0.74; head.castShadow = true; body.add(head);
    if (kind === 'wheel') { // Rollstuhl
      const w = M('metal'); cyl(g, 0.3, 0.3, 0.04, w, -0.3, 0.3, 0, 18).rotation.z = Math.PI / 2; cyl(g, 0.3, 0.3, 0.04, w, 0.3, 0.3, 0, 18).rotation.z = Math.PI / 2;
      body.position.y = 0.5; legs.position.y = 0.55; legs.rotation.x = -Math.PI / 2.2; legs.position.z = 0.05;
    }
    if (kind === 'staff') { const t = box(body, 0.16, 0.1, 0.02, M('badge', { color: '#ff4f00' }), 0.1, 0.45, 0.12, { edge: false }); }
    g.userData = { legs: [l1, l2], arms: [a1, a2], body, legsG: legs, kind };
    return g;
  }
  function buildPeople(list, fy, key) {
    if (key !== lastCrowdKey) { crowdT0 = performance.now(); lastCrowdKey = key; }
    list.forEach(p => {
      const g = person(p.col || '#5b6b7f', p.kind); g.position.set(p.path[0][0], fy, p.path[0][1]); world.add(g);
      let len = 0; const seg = []; for (let i = 1; i < p.path.length; i++) { const d = Math.hypot(p.path[i][0] - p.path[i - 1][0], p.path[i][1] - p.path[i - 1][1]); seg.push(d); len += d; }
      crowd.push({ g, p, seg, len, fy });
      if (p.label) { const l = label(p.label, { bg: p.col, size: 0.2 }); l.position.y = 2.1; g.add(l); }
    });
    placeCrowd(performance.now());
  }
  function placeCrowd(now) {
    const t = (now - crowdT0) / 1000;
    crowd.forEach(c => {
      const { p, g } = c; const sp = p.speed || 1.1; let d = Math.max(0, (t - (p.delay || 0)) * sp);
      if (p.loop && c.len) d = d % c.len;
      const moving = d > 0 && d < c.len;
      d = Math.min(d, c.len);
      let i = 0; while (i < c.seg.length - 1 && d > c.seg[i]) { d -= c.seg[i]; i++; }
      const a = p.path[i], b = p.path[Math.min(i + 1, p.path.length - 1)], k = c.seg[i] ? Math.min(1, d / c.seg[i]) : 1;
      g.position.x = a[0] + (b[0] - a[0]) * k; g.position.z = a[1] + (b[1] - a[1]) * k;
      let dir = Math.atan2(b[0] - a[0], b[1] - a[1]);
      if (!moving && p.face) dir = Math.atan2(p.face[0] - g.position.x, p.face[1] - g.position.z);
      g.rotation.y = dir;
      const u = g.userData, sw = moving ? Math.sin(t * 7 + (p.delay || 0) * 3) * 0.45 : 0;
      if (u.kind !== 'wheel') { u.legs[0].parent.children[0].rotation.x = sw; u.legs[0].parent.children[1].rotation.x = -sw; }
      u.arms[0].rotation.x = -sw * 0.7; u.arms[1].rotation.x = sw * 0.7;
      const sit = !moving && p.sit && d >= c.seg[i] - 1e-6 && t > (p.delay || 0);
      if (u.kind !== 'wheel') {
        u.body.position.y = sit ? 0.46 : 0.88; u.legsG.position.y = sit ? 0.46 : 0.88; u.legsG.rotation.x = sit ? -Math.PI / 2 : 0;
      }
      if (!moving && p.talk) u.arms[1].rotation.x = -0.6 + Math.sin(t * 3 + (p.delay || 0)) * 0.25;
    });
  }

  /* ---------- Einzelbauteil auf dem Drehteller ---------- */
  function buildSingle(sp) {
    const foto = mode === 'foto';
    const c = D_CAT[sp.cat]; const r = Math.max(c.w, c.d, c.h); lights(foto, { cx: 0, cz: 0, r: r + 2 });
    const disc = new T.Mesh(new T.CylinderGeometry(r * 0.85, r * 0.9, 0.06, 48), foto ? M('podest') : M('floor', { color: spec.dark ? '#2c3036' : '#e4e7ea' }));
    disc.position.y = -0.03; disc.receiveShadow = true; world.add(disc);
    const g = new T.Group(); B[sp.cat] && B[sp.cat](g, { cat: sp.cat, c1: sp.c1, c2: sp.c2, y: sp.cat === 'traverse' ? 0.6 : undefined }, { hallH: 10 }); world.add(g);
    if (sp.cat === 'traverse') g.position.y = -0.2;
    // Maßketten
    const dim = (txt, x, y, z) => { const l = label(txt, { size: 0.16 + r * 0.03 }); l.position.set(x, y, z); world.add(l); };
    dim(String(c.w).replace('.', ',') + ' m', 0, -0.02, c.d / 2 + r * 0.25); dim(String(c.d).replace('.', ',') + ' m', c.w / 2 + r * 0.25, -0.02, 0); dim(String(c.h).replace('.', ',') + ' m', -c.w / 2 - r * 0.2, c.h / 2, 0);
    const k = 'single' + sp.cat;
    if (k !== lastCamKey) { lastCamKey = k; cam.position.set(r * 1.5, r * 1.0 + 0.6, r * 1.9); ctl.target.set(0, Math.min(c.h, 3) / 2, 0); ctl.update(); }
    ctl.autoRotate = !reduced; ctl.autoRotateSpeed = 1.4; dirty = true;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D_CAT = window.D.CAT;
  function easeOut(k) { return 1 - (1 - k) ** 3; }

  function outline(W, D, col, y, dashed, text) {
    const pts = [[0, 0], [W, 0], [W, D], [0, D], [0, 0]].map(([x, z]) => new T.Vector3(x, y, z));
    const geo = new T.BufferGeometry().setFromPoints(pts);
    const l = new T.Line(geo, dashed ? new T.LineDashedMaterial({ color: col, dashSize: 0.3, gapSize: 0.15 }) : new T.LineBasicMaterial({ color: col }));
    if (dashed) l.computeLineDistances(); world.add(l);
    if (text) { const s = label(text, { bg: col, size: 0.28 }); s.position.set(W / 2, 0.4, D + 0.3); world.add(s); }
  }

  function buildHall(h, W, D, foto) {
    const g = world;
    const fl = plane(g, 90, 70, M('hall'), W / 2, -0.002, D / 2, 0, -Math.PI / 2);
    fl.receiveShadow = true;
    h.spaces.forEach(s => {
      const x0 = s.lx - s.dx / 2, z0 = s.lz - s.dy / 2;
      if (s.otype === 'Gang') { plane(g, s.dx, s.dy, M('aisle'), s.lx, 0.003, s.lz, 0, -Math.PI / 2); return; }
      box(g, s.dx - 0.1, 0.04, s.dy - 0.1, M('neighbor', { color: '#e9ebee' }), s.lx, 0.02, s.lz, { edge: false });
      // generische Rückwände des Nachbarstands
      const wmat = M('neighbor');
      if (s.lz < 0) box(g, s.dx - 0.2, 2.5, 0.08, wmat, s.lx, 1.25, z0 + 0.2, { edge: false });
      if (s.lx < 0) box(g, 0.08, 2.5, s.dy - 0.2, wmat, x0 + 0.2, 1.25, s.lz, { edge: false });
      const l = label(s.name, { bg: 'rgba(90,96,105,.85)', size: 0.3 }); l.position.set(s.lx, 2.9, s.lz); g.add(l);
    });
    h.ducts.forEach(d => box(g, d.dx, 0.012, d.dy, M('duct'), d.lx, 0.006, d.lz, { edge: false, cast: false }));
    h.shafts.forEach(s => {
      box(g, s.dx, 0.02, s.dy, M('shaft'), s.lx, 0.012, s.lz, { edge: false, cast: false });
      if (s.lx > -0.5 && s.lx < W + 0.5 && s.lz > -0.5 && s.lz < D + 0.5) { const l = label(s.name.replace('Versorgungsschacht ', 'Schacht '), { bg: 'rgba(15,138,138,.92)', size: 0.22 }); l.position.set(s.lx, 0.5, s.lz); g.add(l); }
    });
    h.columns.forEach(c => box(g, c.dx, c.dz, c.dy, M('concrete'), c.lx, c.dz / 2, c.lz));
    const rm = M('rig');
    h.rig.forEach(r => { const s = new T.Mesh(new T.SphereGeometry(0.09, 12, 8), rm); s.position.set(r.lx, r.z, r.lz); g.add(s); });
    // Binder
    [...new Set(h.rig.map(r => r.lz))].forEach(z => box(g, 40, 0.5, 0.25, M('metal', { color: '#9aa1a9' }), W / 2, h.hallH - 0.5, z, { edge: false, cast: false }));
  }

  /* ---------- Lkw ---------- */
  const PH_COL = ['#7a8594', '#2f6fb0', '#5b8def', '#8a4fd1', '#ff4f00', '#e4002b', '#0f8a8a', '#c49a00', '#6b7a3a', '#3a3f47'];
  function buildTruck(sp) {
    const { V, placed, upto, deck } = sp.load; const foto = mode === 'foto';
    lights(foto, { cx: V.L / 2, cz: V.B / 2, r: V.L + 4 });
    const g = world, FH = V.cab === 'van' ? 0.55 : 1.15;
    plane(g, 80, 60, foto ? M('concrete') : M('floor', { color: spec.dark ? '#24272c' : '#eceef0' }), V.L / 2, 0, V.B / 2, 0, -Math.PI / 2);
    // Fahrgestell, Kabine, Räder
    const body = M('accent', { color: '#e8eaed' });
    box(g, V.L + 0.3, 0.25, V.B * 0.7, M('dark'), V.L / 2, FH - 0.2, V.B / 2);
    if (V.cab === 'semi') {
      box(g, 2.3, 2.9, 2.45, M('accent', { color: '#ff4f00' }), -1.6, 1.55 + 0.4, V.B / 2);
      box(g, 2.6, 0.3, 1.2, M('dark'), -1.3, 1.0, V.B / 2);
    } else {
      const ch = V.cab === 'van' ? 1.9 : 2.4;
      box(g, 1.9, ch, V.B, M('accent', { color: V.cab === 'van' ? '#e8eaed' : '#ff4f00' }), -1.1, ch / 2 + 0.45, V.B / 2);
      box(g, 0.05, ch * 0.4, V.B * 0.85, M('glass'), -2.06, ch * 0.75 + 0.45, V.B / 2, { edge: false });
    }
    const wheelsX = V.cab === 'semi' ? [-2.6, -0.9, V.L - 3.2, V.L - 1.9, V.L - 0.6] : [-1.4, V.L - (V.cab === 'van' ? 0.9 : 1.5)];
    wheelsX.forEach(x => [0.1, V.B - 0.1].forEach(z => { const w = cyl(g, 0.48, 0.48, 0.35, M('dark'), x, 0.48, z, 24, { edge: true }); w.rotation.x = Math.PI / 2; }));
    // Laderaum
    box(g, V.L, 0.04, V.B, M('wood'), V.L / 2, FH - 0.02, V.B / 2);
    const shell = new T.Mesh(new T.BoxGeometry(V.L, V.H, V.B), new T.MeshBasicMaterial({ color: '#9fb3c8', transparent: true, opacity: 0.08, depthWrite: false, side: T.BackSide }));
    shell.position.set(V.L / 2, FH + V.H / 2, V.B / 2); g.add(shell);
    const sl = new T.LineSegments(new T.EdgesGeometry(shell.geometry), new T.LineBasicMaterial({ color: spec.dark ? '#c8d0da' : '#3a3f47' })); sl.position.copy(shell.position); g.add(sl);
    box(g, 0.05, V.H, V.B, body, -0.03, FH + V.H / 2, V.B / 2, { edge: false });
    if (deck) box(g, deck.x, 0.04, V.B, M('metal', { color: '#9aa1a9' }), deck.x / 2, FH + deck.y - 0.02, V.B / 2);
    for (let x = 1; x < V.L; x += 1) { const t = label(x + ' m', { bg: 'rgba(0,0,0,0)', fg: spec.dark ? '#c8d0da' : '#5d6670', size: 0.2 }); t.position.set(x, FH + 0.02, V.B + 0.35); g.add(t); }
    // Packstücke
    placed.forEach((b, i) => {
      if (i >= upto) return;
      const col = PH_COL[b.ph] || '#888';
      const m = new T.Mesh(new T.BoxGeometry(b.l - 0.02, b.h - 0.02, b.w - 0.02), foto ? new T.MeshStandardMaterial({ color: col, roughness: 0.7 }) : new T.MeshLambertMaterial({ color: col }));
      const px = b.x + b.l / 2, py = FH + b.y + b.h / 2, pz = b.z + b.w / 2;
      m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true;
      m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry), new T.LineBasicMaterial({ color: i === sp.hi ? '#ffffff' : '#141517', transparent: true, opacity: i === sp.hi ? 1 : 0.6 })));
      if (b.fl.includes('n') || b.fl.includes('f')) { const t = new T.Mesh(new T.PlaneGeometry(b.l * 0.6, b.w * 0.6), new T.MeshBasicMaterial({ color: '#e4002b', transparent: true, opacity: 0.5 })); t.rotation.x = -Math.PI / 2; t.position.y = b.h / 2 + 0.001; m.add(t); }
      if (i === sp.hi) { m.material = m.material.clone(); m.material.emissive = new T.Color('#ffffff'); m.material.emissiveIntensity = 0.25; }
      m.userData.box = i; g.add(m); pick.push(m);
      if (i === upto - 1 && sp.animateLast) {
        m.position.x = V.L + 2.5; m.position.y = py + 0.6;
        anims.push({ t0: performance.now(), dur: 520, fn: k => { const e = easeOut(k); m.position.x = V.L + 2.5 + (px - V.L - 2.5) * e; m.position.y = py + 0.6 * (1 - e); } });
      }
    });
    if (sp.cog) {
      const cg = new T.Mesh(new T.SphereGeometry(0.13, 20, 14), new T.MeshBasicMaterial({ color: '#e4002b' }));
      cg.position.set(sp.cog.x, FH + 0.05, sp.cog.z); g.add(cg);
      const l = label('Schwerpunkt', { bg: '#e4002b', size: 0.24 }); l.position.set(sp.cog.x, FH + V.H + 0.4, sp.cog.z); g.add(l);
      const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(sp.cog.x, FH, sp.cog.z), new T.Vector3(sp.cog.x, FH + V.H + 0.2, sp.cog.z)]);
      g.add(new T.Line(geo, new T.LineDashedMaterial({ color: '#e4002b', dashSize: 0.12, gapSize: 0.08 })).computeLineDistances());
    }
    truckCam(V, sp.cam || 'ausgang', FH);
    dirty = true;
  }

  /* ---------- Kamera ---------- */
  function camFit(W, D, key, force) {
    if (!force) { const k = spec.camKey || key + W + 'x' + D; if (k === lastCamKey) return; lastCamKey = k; }
    const c = { x: W / 2, z: D / 2 };
    const r = Math.max(W, D), fit = Math.max(1,1.14/cam.aspect);
    const P = {
      iso: [c.x + r * 0.95 * fit, r * 0.85 * fit, c.z + r * 1.35 * fit, c.x, 0.9, c.z],
      besucher: [W + 2.2, 1.65, D + 3.4, c.x - 0.6, 1.3, c.z - 0.5],
      gang: [c.x - 1, 1.7, D + 5.5, c.x, 1.4, c.z],
      vogel: [c.x, Math.max(D,W/cam.aspect) * 1.75 + 3, c.z + 0.02, c.x, 0, c.z],
      halle: [c.x + r * 1.7, r * 1.5, c.z + r * 2.2, c.x, 0, c.z]
    }[key] || [c.x + r, r, c.z + r * 1.4, c.x, 1, c.z];
    cam.position.set(P[0], P[1], P[2]); ctl.target.set(P[3], P[4], P[5]); ctl.update();
  }
  function truckCam(V, key, FH, force) {
    if (!force) { const k = 'truck' + V.id + (spec.camKey || ''); if (k === lastCamKey) return; lastCamKey = k; }
    const L = V.L, cx = L / 2, cz = V.B / 2, y = FH + V.H / 2;
    const P = {
      ausgang: [L + L * 0.45 + 3, y + 3.5, cz + L * 0.55 + 3, cx + 0.5, y - 0.4, cz],
      vorn: [-L * 0.35 - 3, y + 3, cz + 2, cx, y - 0.5, cz],
      seite: [cx, y + 0.5, cz + L * 1.32 / Math.min(1,cam.aspect) + 4, cx, y - 0.3, cz],
      oben: [cx + 0.01, L * 1.48 + 5, cz, cx, 0, cz],
      heck: [L + 4.5 + L * 0.2, y + 0.6, cz, cx, y - 0.2, cz]
    }[key];
    cam.position.set(P[0], P[1], P[2]); ctl.target.set(P[3], P[4], P[5]); ctl.update();
  }

  /* ---------- Interaktion ---------- */
  let drag = null, downAt = null;
  const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function setMouse(e) { cam.updateMatrixWorld(); world.updateMatrixWorld(true); const r = R.domElement.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, cam); }
  // Screen-space line anchored to two world-space mesh hits.
  const ruler = document.createElementNS('http://www.w3.org/2000/svg','svg');
  ruler.classList.add('ruler');
  host.append(ruler);
  const hud = document.getElementById('hud');
  let active = null, saved = '', points = [];
  const metre = v => v.toFixed(2).replace('.', ',') + ' m';
  function stopMeasure() {
    if (!active) return false;
    active.setAttribute('aria-pressed',false);
    active = null; points = []; ruler.replaceChildren();
    R.domElement.style.cursor = ''; hud.innerHTML = saved;
    return true;
  }
  function measure(button) {
    if (stopMeasure()) return;
    saved = hud.innerHTML; active = button;
    active.setAttribute('aria-pressed',true);
    R.domElement.style.cursor = 'crosshair';
    hud.innerHTML = '<div class="readout"><b>Startpunkt wählen</b><br>Auf eine Oberfläche tippen · Esc beendet</div>';
  }
  function plot() {
    if (!active || !points.length) return;
    const projected = points.map(p => p.clone().project(cam));
    if (projected.some(p => Math.abs(p.z)>1)) { ruler.replaceChildren(); return; }
    const [a,b] = projected.map(p => [(1+p.x)*host.clientWidth/2,(1-p.y)*host.clientHeight/2]);
    const line = b ? '<path d="M'+a.join(' ')+' L'+b.join(' ')+'" ' : '';
    ruler.innerHTML = (b ? line+'stroke="#12243a" stroke-width="5"/>'+line+'stroke="#ffbc47" stroke-width="2.5"/>' : '') +
      [a,b].filter(Boolean).map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="5" stroke="#142338" stroke-width="2" fill="#ffbc47"/>').join('');
  }
  function mark(e) {
    setMouse(e);
    const h = ray.intersectObjects(world.children,true).find(h => h.object.isMesh && !h.object.userData.overlay && h.object.visible);
    if (!h) return;
    if (points.length === 2) points = [];
    points.push(h.point.clone()); plot();
    const [a,b] = points;
    hud.innerHTML = '<div class="readout">' + (b ?
      '<b>Direkt ' + metre(a.distanceTo(b)) + '</b> · Grundriss ' + metre(Math.hypot(a.x-b.x,a.z-b.z)) +
      '<br>Höhenunterschied ' + metre(Math.abs(a.y-b.y)) + ' · Klick für neue Messung' :
      '<b>Endpunkt wählen</b><br>Ziehen dreht die Ansicht') + '</div>';
  }
  let planner,look;
  function hitUid(e) {
    setMouse(e);
    const hits = ray.intersectObjects(pick, true);
    for (const h of hits) { if(!h.object.isMesh || h.object.userData.overlay)continue; let o = h.object; while (o && o.userData.uid == null && o.userData.box == null) o = o.parent; if (o) return o; }
    return null;
  }
  R.domElement.addEventListener('pointerdown', e => {
    if(!e.isPrimary)return;
    downAt = [e.clientX, e.clientY];
    if(planner?.state.walk){look=downAt;R.domElement.setPointerCapture(e.pointerId);return}
    if(spec.cargo && e.button===0){
      const g=hitUid(e);
      if(g){
        floorPlane.constant=-g.position.y;
        const pt=ray.ray.intersectPlane(floorPlane,new T.Vector3());
        if(pt){drag={g,id:e.pointerId,origin:g.position.clone(),off:{x:g.position.x-pt.x,z:g.position.z-pt.z},moved:false};
          ctl.enabled=false;R.domElement.setPointerCapture(e.pointerId)}
      }
      return;
    }
    if (active || e.button !== 0 || !e.isPrimary || spec.view === 'truck') return;
    const o = hitUid(e);
    if (o && spec.edit) {
      const g = pick.find(p => p.userData.uid === o.userData.uid);
      floorPlane.constant = -(spec.podest ? 0.1 : 0); const pt = ray.ray.intersectPlane(floorPlane,new T.Vector3()); if (!pt) return;
      drag = { g, id:e.pointerId, origin:g.position.clone(), off: { x: g.position.x - pt.x, z: g.position.z - pt.z }, moved: false };
      ctl.enabled = false; R.domElement.setPointerCapture(e.pointerId);
    }
  }, true);
  R.domElement.addEventListener('pointercancel', () => {
    look=null; downAt = null;
    if (!drag) return;
    drag.g.position.copy(drag.origin); drag = null; ctl.enabled = true; dirty = true;
    if(!spec.cargo)cb.onSelect(spec.sel);
  });
  R.domElement.addEventListener('pointermove', e => {
    if(planner?.state.walk){if(look&&e.isPrimary){planner.turn(e.clientX-look[0],e.clientY-look[1]);look=[e.clientX,e.clientY]}return}
    if (drag) {
      if (drag.id !== e.pointerId || (!drag.moved && Math.hypot(e.clientX-downAt[0], e.clientY-downAt[1]) < 5)) return;
      setMouse(e); const pt = ray.ray.intersectPlane(floorPlane,new T.Vector3());
      if (!pt) return;
      drag.g.position.x = Math.round((pt.x + drag.off.x) * 20) / 20; drag.g.position.z = Math.round((pt.z + drag.off.z) * 20) / 20;
      if(spec.cargo){drag.moved=true;dirty=true;return}
      planner?.align(drag.g.userData.uid,drag.g.position,e.altKey);
      cb.onDrag?.(drag.g.userData.uid,drag.g.position.x,drag.g.position.z); drag.moved = true; dirty = true; return;
    }
    if (spec.view === 'truck' && cb.onHover) { const o = hitUid(e); cb.onHover(o ? o.userData.box : null); }
  });
  R.domElement.addEventListener('pointerup', e => {
    if (!e.isPrimary || e.button !== 0) return;
    if(planner?.state.walk){look=null;return}
    const click = downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 5;
    if (drag) {
      ctl.enabled = true;
      if(spec.cargo){const d=drag;drag=null;if(d.moved)planner.cargoMove(d.g.userData.box,d.g.position);else cb.onBox(d.g.userData.box);return}
      const uid = drag.g.userData.uid;
      if (drag.moved) cb.onMove && cb.onMove(uid, drag.g.position.x, drag.g.position.z); else cb.onSelect && cb.onSelect(uid);
      drag = null; return;
    }
    if (!click) return;
    if (active) return mark(e);
    if (spec.view === 'truck') { const o = hitUid(e); cb.onBox && cb.onBox(o ? o.userData.box : null); return; }
    const o = hitUid(e);
    if (spec.pinMode) {
      setMouse(e); const hits = ray.intersectObjects(world.children, true).filter(h => !(h.object.isSprite || h.object.isLine || h.object.isLineSegments));
      if (hits[0]) cb.onPin && cb.onPin(hits[0].point.x, Math.max(0.3, hits[0].point.y - (spec.podest ? 0.1 : 0) + 0.25), hits[0].point.z, o ? o.userData.uid : null);
      return;
    }
    cb.onSelect && cb.onSelect(o ? o.userData.uid : null);
  });

  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    const ratio = w / h;
    if(spec?.view==='truck' && spec.cam==='oben'){
      cam.position.sub(ctl.target).multiplyScalar(Math.min(1,cam.aspect/.6)/Math.min(1,ratio/.6)).add(ctl.target);
    }
    if (spec?.view === 'stand' && host.closest('.focus,body.planning')) {
      const k = Math.min(1,cam.aspect)/Math.min(1,ratio);
      cam.position.sub(ctl.target).multiplyScalar(k).add(ctl.target);
    }
    R.setSize(w, h, false); cam.aspect = ratio; cam.updateProjectionMatrix(); dirty = true;
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  function loop(t) {
    requestAnimationFrame(loop);
    if (!planner?.state.walk && (ctl.update() || ctl.autoRotate)) dirty = true;
    if (crowd.length) { placeCrowd(t); dirty = true; }
    if (anims.length) {
      anims = anims.filter(a => { const k = Math.min(1, (t - a.t0) / a.dur); a.fn(k); return k < 1; }); dirty = true;
    }
    if (dirty) { R.render(S, cam); plot(); planner?.project(); dirty = false; }
  }
  requestAnimationFrame(loop);

  return {
    build, measure, stopMeasure,
    planSpec(){return spec},
    plan(p){planner=p;p.mount({world,cam,ctl,pick,spec,redraw(){dirty=true}})},
    cam(key) { if (spec.view === 'truck') truckCam(spec.load.V, key, spec.load.V.cab === 'van' ? 0.55 : 1.15, true); else camFit(spec.W, spec.D, key, true); dirty = true; },
    snap() { R.render(S, cam); return R.domElement.toDataURL('image/jpeg', 0.86); },
    thumb(sp, w, h, q = 0.82) {
      const sz = new T.Vector2(); R.getSize(sz); const asp = cam.aspect, pos = cam.position.clone(), tg = ctl.target.clone(), key = lastCamKey, ar = ctl.autoRotate;
      R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
      build(Object.assign({}, sp, { camKey: 'thumb' + Math.random() })); if (sp.camPos) { cam.position.set(...sp.camPos); ctl.target.set(...sp.camTarget); ctl.update(); }
      if (crowd.length) placeCrowd(performance.now() + 60000);
      R.render(S, cam); const url = R.domElement.toDataURL('image/jpeg', q);
      R.setSize(sz.x || 300, sz.y || 150, false); cam.aspect = asp; cam.updateProjectionMatrix(); cam.position.copy(pos); ctl.target.copy(tg); ctl.update(); lastCamKey = key; ctl.autoRotate = ar; dirty = true;
      return url;
    },
    replay() { crowdT0 = performance.now(); dirty = true; },
    camState() { return { p: cam.position.toArray(), t: ctl.target.toArray() }; },
    resetBrand() { Object.keys(texCache).filter(k => k.startsWith('brand')).forEach(k => { texCache[k].dispose(); delete texCache[k]; }); },
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
  };
};

