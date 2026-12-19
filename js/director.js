/* Aufnahmesteuerung für das Info-Video. Nur aktiv mit ?video=1 in der Adresse.
   Playwright schreibt Befehle in das unsichtbare Feld #vcmd (Aktion „fill“); jeder Befehl ist eine JS-Zeile,
   die mit den Hilfsfunktionen unten ausgeführt wird. Ohne ?video=1 passiert hier nichts. */
(function () {
  if (!/[?&]video=1\b/.test(location.search)) return;
  window.__video = true;
  try { localStorage.setItem('messe-tour-seen', '1'); } catch (e) {}

  /* Playwright nimmt mit „reduced motion“ auf; für das Video sollen Animationen trotzdem laufen */
  const mm = window.matchMedia.bind(window);
  window.matchMedia = q => /prefers-reduced-motion/.test(q) ? { matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } } : mm(q);
  const unreduce = () => { for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; }
    for (let i = rs.length - 1; i >= 0; i--) if (rs[i].media && /prefers-reduced-motion/.test(rs[i].media.mediaText)) sh.deleteRule(i); } };

  document.documentElement.style.background = '#0b1420';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => document.querySelector(s);
  const A = () => window.__A;
  (window.EXT = window.EXT || []).push(a => { window.__A = a; });

  const css = `
  #vcmd{position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0;border:0;padding:0;z-index:99999}
  .vChap{position:fixed;inset:0;z-index:20000;display:grid;place-items:center;background:radial-gradient(circle at 30% 40%,#1b2c44,#0b1420 70%);color:#fff;font-family:Geist,system-ui,sans-serif;opacity:0;transition:opacity .5s}
  .vChap.on{opacity:1}
  .vChap .in{text-align:left;transform:translateY(12px);transition:transform .8s cubic-bezier(.2,.8,.2,1)}
  .vChap.on .in{transform:none}
  .vChap small{display:block;font-size:22px;letter-spacing:.3em;color:#ff4f00;font-weight:600;margin-bottom:14px}
  .vChap b{display:block;font-size:84px;font-weight:700;letter-spacing:-.02em;line-height:1}
  .vChap span{display:block;margin-top:18px;font-size:26px;color:#9fb3c8}
  .vChap i{display:block;height:4px;width:0;background:#ff4f00;margin-top:26px;transition:width 1.6s .3s}
  .vChap.on i{width:240px}
  .vEnd{position:fixed;inset:0;z-index:20000;pointer-events:none;font-family:Geist,system-ui,sans-serif;color:#fff;
    background:linear-gradient(90deg,rgba(9,16,26,.97) 0%,rgba(9,16,26,.93) 46%,rgba(9,16,26,.35) 70%,rgba(9,16,26,0) 100%);opacity:0;transition:opacity 1s}
  .vEnd.on{opacity:1}
  .vEnd .in{position:absolute;left:110px;top:120px;width:880px}
  .vEnd h1{font-size:76px;line-height:1.02;margin:0 0 34px;letter-spacing:-.02em;font-weight:700}
  .vEnd h1 em{font-style:normal;color:#ff4f00}
  .vEnd ul{list-style:none;margin:0;padding:0;font-size:25px;line-height:1.5}
  .vEnd li{opacity:0;transform:translateX(-14px);transition:all .5s;padding-left:40px;position:relative}
  .vEnd li.on{opacity:1;transform:none}
  .vEnd li:before{content:"✓";position:absolute;left:0;color:#62e1c4;font-weight:700}
  .vEnd .cta{margin-top:40px;opacity:0;transform:scale(.96);transition:all .7s}
  .vEnd .cta.on{opacity:1;transform:none}
  .vEnd .btn{display:inline-block;background:#ff4f00;color:#fff;font-size:30px;font-weight:700;padding:20px 36px;border-radius:14px;box-shadow:0 14px 40px rgba(255,79,0,.35)}
  .vEnd .url{margin-top:16px;font-size:20px;color:#9fb3c8;font-family:ui-monospace,Consolas,monospace}
  .vEnd .fine{margin-top:22px;font-size:16px;color:#6f8399}
  .vEnd .logo{position:absolute;right:70px;bottom:56px;font-size:26px;font-weight:700;opacity:.9}
  .vEnd .logo i{color:#ff4f00;font-style:normal}
  .vSpot{position:fixed;z-index:19000;pointer-events:none;border:3px solid #ff4f00;border-radius:12px;box-shadow:0 0 0 4000px rgba(5,10,18,.35),0 0 24px rgba(255,79,0,.6);transition:all .5s;opacity:0}
  .vSpot.on{opacity:1}
  `;

  const H = {
    wait,
    $,
    hide() { $('#tourInvite')?.remove(); $('#ibxNote')?.remove(); },
    async open(pid, step) { const a = A(); if (pid && a.S.pid !== pid) { a.openProject(pid, step); await wait(700); } if (step && a.S.step !== step) { location.hash = step; await wait(500); } H.hide(); },
    async go(hash) { location.hash = hash; await wait(500); H.hide(); },
    click(sel) { const e = typeof sel === 'string' ? $(sel) : sel; e?.click(); return !!e; },
    sec(re, block = 'start') { const h = [...document.querySelectorAll('#panel h2, #panel h3, #panel summary')].find(x => re.test(x.textContent)); h?.scrollIntoView({ behavior: 'smooth', block }); return !!h; },
    clickText(sel, re) { const e = [...document.querySelectorAll(sel)].find(x => re.test(x.textContent)); e?.click(); return !!e; },
    scroll(sel, block = 'start') { const e = typeof sel === 'string' ? $(sel) : sel; e?.scrollIntoView({ behavior: 'smooth', block }); },
    scrollBy(sel, y) { const e = $(sel) || document.scrollingElement; e.scrollBy({ top: y, behavior: 'smooth' }); },
    async glide(sel, y, ms = 3000) { const e = $(sel) || document.scrollingElement, y0 = e.scrollTop, t0 = performance.now();
      while (true) { const k = Math.min(1, (performance.now() - t0) / ms), s = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; e.scrollTop = y0 + y * s; if (k >= 1) break; await wait(16); } },
    drawer(tab) { A().openDrawer?.(tab); },
    drawerClose() { if ($('#gdraw.open')) $('#gdClose')?.click(); },
    drawerProject(pid) { const s = $('#gdProj'); if (s) { s.value = pid; s.dispatchEvent(new Event('change', { bubbles: true })); } },
    spot(sel, pad = 8) { let s = $('.vSpot'); if (!s) { s = document.createElement('div'); s.className = 'vSpot'; document.body.append(s); }
      const e = typeof sel === 'string' ? $(sel) : sel; if (!e) return; const r = e.getBoundingClientRect();
      Object.assign(s.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + 2 * pad + 'px', height: r.height + 2 * pad + 'px' }); requestAnimationFrame(() => s.classList.add('on')); },
    unspot() { $('.vSpot')?.classList.remove('on'); },
    async chapter(n, title, sub, ms = 2600) {
      const c = document.createElement('div'); c.className = 'vChap'; c.innerHTML = `<div class="in"><small>KAPITEL ${n}</small><b>${title}</b><span>${sub}</span><i></i></div>`;
      document.body.append(c); await wait(30); c.classList.add('on'); await wait(ms); c.classList.remove('on'); await wait(550); c.remove(); },
    chapterOn(n, title, sub) { const c = document.createElement('div'); c.className = 'vChap'; c.id = 'vChapHold'; c.innerHTML = `<div class="in"><small>KAPITEL ${n}</small><b>${title}</b><span>${sub}</span><i></i></div>`; document.body.append(c); requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('on'))); },
    async chapterOff() { const c = $('#vChapHold'); if (!c) return; c.style.transition = ''; await wait(30); c.classList.remove('on'); await wait(550); c.remove(); },
    async move(cat, x, z, ms = 1800) { const a = A(), it = [...a.S.items].reverse().find(i => i.cat === cat); if (!it) return;
      const x0 = it.x, z0 = it.z, t0 = performance.now();
      while (true) { const k = Math.min(1, (performance.now() - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        it.x = +(x0 + (x - x0) * e).toFixed(2); it.z = +(z0 + (z - z0) * e).toFixed(2); a.build3d(); if (k >= 1) break; await wait(40); }
      a.changed('Verschoben'); a.renderPanel?.(); },
    removeLast(cat) { const a = A(), i = a.S.items.map(x => x.cat).lastIndexOf(cat); if (i > 0) { a.S.items.splice(i, 1); a.changed('Entfernt'); a.build3d(); a.renderPanel?.(); } },
    spin(on = true, speed = 0.7) { A()?.V?.spin?.(on, speed); },
    async endcard(lines, url) {
      const e = document.createElement('div'); e.className = 'vEnd';
      e.innerHTML = `<div class="in"><h1>Weniger Excel.<br><em>Mehr Messe.</em></h1><ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul>
        <div class="cta"><span class="btn">▶ Geführte Tour starten</span><div class="url">${url}</div><div class="fine">Demo mit Beispieldaten · läuft im Browser, keine Anmeldung nötig</div></div></div>
        <div class="logo">Stand<i>Pilot</i></div>`;
      document.body.append(e); await wait(30); e.classList.add('on'); await wait(1400);
      for (const li of e.querySelectorAll('li')) { li.classList.add('on'); await wait(650); }
      await wait(300); e.querySelector('.cta').classList.add('on');
    }
  };
  window.V = H;

  const run = async code => { try { await (0, eval)(`(async () => { with (window.V) { ${code} } })()`); } catch (e) { console.warn('[video]', e); } };
  const boot = () => {
    const st = document.createElement('style'); st.textContent = css; document.head.append(st);
    const i = document.createElement('input'); i.id = 'vcmd'; i.setAttribute('aria-label', 'Aufnahmesteuerung'); i.tabIndex = -1;
    let q = Promise.resolve();
    i.addEventListener('input', () => { const code = i.value; if (!code.trim()) return; q = q.then(() => run(code)); });
    document.body.append(i);
    unreduce(); setTimeout(unreduce, 1500);
    const ch = new URLSearchParams(location.search).get('chap');   // Kapitelkarte sofort beim Laden zeigen (verdeckt das Laden)
    if (ch) { const [n, t, sub] = ch.split('|'); H.chapterOn(n, t, sub || ''); const c = $('#vChapHold'); c.style.transition = 'none'; c.classList.add('on'); }
    setInterval(() => { $('#tourInvite')?.remove(); }, 500);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
