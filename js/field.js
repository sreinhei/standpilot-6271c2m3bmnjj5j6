/* Projektbezogene Einsatzplanung. Nur Ortskoordinaten und Tage gehen an Bright Sky. */
window.EXT.push(A=>{
 const {P,$,esc,addD,d0,nf}=A,D=window.D;
 const system={
  podest:'Akkuschrauber, Wasserwaage, Gummihammer, Richtlatte',
  wand:'Akkuschrauber, Wasserwaage, Systemschlüssel, Montagewinkel',
  grafik:'Kederroller, Saubere Handschuhe, Tritt',
  kabine:'Akkuschrauber, Wasserwaage, Systemschlüssel, Türjustierset',
  spot:'Zugangstechnik, Montagewerkzeug für Strahler',
  elektro:'Elektrofachkraft mit Mess- und Prüfgerät, Prüfprotokoll',
  stuetze:'Akkuschrauber, Wasserwaage, HDMI-Tester, Systemschlüssel',
  reinigung:'Staubsauger, Reinigungstücher, Abfallsäcke'
 };
 for(const [key,tools] of Object.entries(system))D.SYS[key].tools=tools;
 const basics=['Maßband','Bit- und Bohrersatz','Ersatzakkus mit Ladegerät','Inbussatz','Schraubendreher','Seitenschneider','Klebeband','Kabelbinder','Markierstifte','Taschenlampe','Erste-Hilfe-Set','Persönliche Schutzausrüstung'];
 const toolsOf=c=>c.d.tools&&c.d.tools!=='—'?c.d.tools.split(', '):[];
 function kit(){
  const rows=new Map();
  function add(name,source,q=1){
    const type=/Stapler|Kettenzug|Hubarbeits|Elektrofachkraft|Zugangstechnik/.test(name)?'Buchen':source==='Grundausstattung'?'Basis':'Montage';
    if(!rows.has(name))rows.set(name,{name,type,q,for:[]});
    const r=rows.get(name);r.q=Math.max(r.q,q);r.for.push(source);
  }
  basics.forEach(n=>add(n,'Grundausstattung',n==='Persönliche Schutzausrüstung'?(A.S.crewN||A.metrics(A.cur()).crew||1):1));
  for(const c of A.components())for(const n of toolsOf(c))add(n,c.name,/Schutzhaube|Ölwanne|Nivellierfüße/.test(n)?c.q:1);
  return [...rows.values()].map(r=>({...r,...A.S.kit?.[r.name]}));
 }
 function checklist(){
  const rows=kit();
  return '<details class="fieldCard kit"><summary>Werkzeug &amp; Ausstattung <span id="kitCount">'+rows.filter(r=>r.done).length+' / '+rows.length+'</span></summary>'+
    '<p class="note tip">Vorschlag für eine Montagegruppe. Gemeinsam genutzte Werkzeuge zählen einmal. Sätze, Verbrauchsmengen, Fachpersonal und parallele Einsätze vor Abfahrt abgleichen.</p>'+
    '<button class="btn sm" id="kitExport">Packliste als CSV</button><h3>Pro Aufbauelement</h3>'+
    A.components().sort((a,b)=>a.ph-b.ph).map(c=>'<div class="elementTools"><b>'+esc(c.name)+' · '+nf(c.q)+' '+esc(c.unit)+'</b><br>'+esc(toolsOf(c).join(', ')||'Kein Sonderwerkzeug hinterlegt')+'</div>').join('')+
    ['Basis','Montage','Buchen'].map(type=>'<h3>'+({Basis:'Grundausstattung',Montage:'Werkzeuge und Material',Buchen:'Fachkräfte und Mietgeräte'})[type]+'</h3>'+
    rows.filter(r=>r.type===type).map(r=>'<div class="kitRow"><label><input type="checkbox" data-kit="'+esc(r.name)+'" '+(r.done?'checked':'')+'> '+esc(r.name)+'</label><input type="number" min="1" max="999" aria-label="Menge '+esc(r.name)+'" data-kit="'+esc(r.name)+'" value="'+r.q+'"><small>'+esc(r.for.join(' · '))+'</small></div>').join('')).join('')+'</details>';
 }
 document.addEventListener('change',e=>{
   const n=e.target.dataset.kit;if(!n)return;
   const k=A.S.kit??={};const row=k[n]??={};
   if(e.target.type==='checkbox')row.done=e.target.checked;
   else e.target.value=row.q=Math.min(999,Math.max(1,Math.round(Number(e.target.value)||1)));
   const rows=kit();$('#kitCount').textContent=rows.filter(r=>r.done).length+' / '+rows.length;
   A.keep();A.persistCur();
 });
 document.addEventListener('click',e=>{
   if(e.target.id!=='kitExport')return;
   const csv=[['Bereich','Werkzeug / Leistung','Stück oder Satz','Für','Bereit'],...kit().map(r=>[r.type,r.name,r.q,r.for.join(', '),r.done?'Ja':'Nein'])]
    .map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n');
   const a=document.createElement('a');a.download='StandPilot-Werkzeug.csv';a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 });
 const regions={darmstadt:'HE',frankfurt:'HE',kassel:'HE',wuerzburg:'BY',nuernberg:'BY',augsburg:'BY',muenchen:'BY',mannheim:'BW',stuttgart:'BW',hannover:'NI',koeln:'NW',essen:'NW',duesseldorf:'NW',leipzig:'SN',erfurt:'TH'};
 const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const day=(d,n)=>iso(addD(d0(d),n));
 const short=d=>d.slice(8)+'.'+d.slice(5,7)+'.';
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
 function phases(f){
   const dep=A.LP?.loads.length?iso(A.trip(A.LP.loads[0],0).dep):f.aufbau;
   return [['Anreise',dep,f.aufbau],['Aufbau',f.aufbau,day(f.start,-1)],['Abbau',f.end,f.abbauEnd]];
 }
 function risks(f){
   const via=A.travelRoute(f.city).via,route=new Set(via.map(k=>regions[k]));
   return phases(f).map(([name,a,b],idx)=>{
     const notes=[],land=idx===1?new Set([regions[f.city]]):route;
     if(a<'2026-01-01'||b>'2028-12-31')notes.push('Kalender außerhalb des Datenstands');
     for(const h of window.fairCalendar){
       const states=h.regions==='*'?['DE']:h.regions.split(',').filter(k=>land.has(k));if(!states.length)continue;
       const event=(d,t)=>{if(d>=day(a,-2)&&d<=day(b,2))notes.push(t+' '+esc(h.name)+' · '+states.join('/')+' '+short(d))};
       if(h.school){if(h.from===h.to){if(h.from>=a&&h.from<=b)event(h.from,'Schulfrei')}else{event(h.from,'Ferienbeginn');event(h.to,'Ferienende')}}
       else if(h.from<=b&&h.to>=a)notes.push(esc(h.name)+' · '+states.join('/')+' '+short(h.from)+' · Zeitfenster prüfen');
     }
     for(let t=a;t<=b;t=day(t,1)){
       if(d0(t).getDay()===0){notes.push('Sonntag '+short(t)+' · Zufahrt und Personal prüfen');break}
     }
     if(idx!==1&&[5,6].includes(d0(a).getDay()))notes.push('Wochenendverkehr · Zeitreserve einplanen');
     return '<section><b>'+name+' · '+short(a)+(a!==b?' – '+short(b):'')+'</b><div data-phase="'+idx+'"></div>'+
       [...new Set(notes)].map(n=>'<div class="delay">△ '+n+'</div>').join('')+'</section>';
   }).join('');
 }
 function weatherCard(){
  const f=A.fairOf(A.cur());
  return '<div class="fieldCard" id="weather"><h2>Einsatzcheck · '+esc(D.CITIES[f.city][0])+' '+f.start.slice(0,4)+'</h2><p class="note">'+esc(A.travelRoute(f.city).road)+' · Ferienwechsel ± 2 Tage an Routenpunkten · Kalender 2026–2028</p>'+
   risks(f)+'<details id="near"><summary>Aktueller Wetterausblick am Messeort</summary><div id="nearData"></div></details>'+
   '<p class="note">Stundenwerte aus DWD-Daten via <a href="https://brightsky.dev/" target="_blank" rel="noopener">Bright Sky</a> · eigene Risikohinweise · <a href="https://www.dwd.de/DE/wetter/warnungen_gemeinden/warnWetter_node.html" target="_blank" rel="noopener">Amtliche Warnungen</a> · <a href="https://www.openholidaysapi.org/de/" target="_blank" rel="noopener">OpenHolidays</a> · <a href="https://www.autobahn.de/verkehr" target="_blank" rel="noopener">Verkehr prüfen</a></p></div>';
 }
 const cache=new Map();
 async function forecast(k,a,b){
   const [,lat,lon]=D.CITIES[k],id=[k,a,b].join('/');
   if(cache.has(id)&&Date.now()-cache.get(id).at<1800000)return cache.get(id).value;
   const value=fetch('https://api.brightsky.dev/weather?'+new URLSearchParams({lat,lon,date:a,last_date:day(b,1),tz:'Europe/Berlin'}),{signal:AbortSignal.timeout(10000),referrerPolicy:'no-referrer'})
    .then(r=>{if(!r.ok)throw Error();return r.json()}).then(r=>r.weather.filter(h=>h.timestamp.slice(0,10)>=a&&h.timestamp.slice(0,10)<=b))
    .catch(()=>{cache.delete(id);return []});
   cache.set(id,{value,at:Date.now()});return value;
 }
 function summary(rows){
   const temp=rows.map(h=>h.temperature).filter(Number.isFinite);
   if(!temp.length)return 'Keine Wetterdaten verfügbar';
   const has=f=>rows.some(f),notes=[],gust=rows.map(h=>h.wind_gust_speed).filter(Number.isFinite);
   if(has(h=>h.condition==='snow'||h.icon==='snow'))notes.push('Schnee');
   if(has(h=>Number.isFinite(h.temperature)&&h.temperature<=2&&(h.precipitation>0||['rain','snow','sleet'].includes(h.condition))))notes.push('Glätte möglich');
   if(Math.min(...temp)<0)notes.push('Frost');
   if(has(h=>h.condition==='thunderstorm'))notes.push('Gewitter');
   if(has(h=>h.visibility!=null&&h.visibility<500))notes.push('Sicht unter 500 m');
   if(has(h=>h.precipitation>=5))notes.push('Kräftiger Niederschlag');
   if(Math.max(...gust)>=50)notes.push('Starke Böen');
   const wet=rows.map(h=>h.precipitation).filter(Number.isFinite);
   return nf(Math.min(...temp),1)+' bis '+nf(Math.max(...temp),1)+' °C'+(wet.length?' · '+nf(wet.reduce((a,b)=>a+b,0),1)+' mm':'')+(gust.length?' · Böen bis '+nf(Math.max(...gust))+' km/h':'')+
    (notes.length?'<div class="delay">△ '+notes.join(' · ')+' · Puffer prüfen</div>':'');
 }
 async function fill(el,cities,a,b){
   const now=today(),edge=day(now,9);
   if(b<now){el.textContent='Termin vergangen';return}
   if(a>edge){el.textContent='Prognose ab ca. '+short(day(a,-9))+day(a,-9).slice(0,4);return}
   const start=a<now?now:a,end=b>edge?edge:b;
   el.textContent='Wetter wird abgerufen …';
   const results=await Promise.all(cities.map(async k=>{
     const rows=await forecast(k,start,end),html=[];
     for(let t=start;t<=end;t=day(t,1)){
       const data=rows.filter(h=>h.timestamp.startsWith(t));
       html.push('<div>'+short(t)+' '+esc(D.CITIES[k][0])+' · '+summary(data)+(data.length&&data.length<23?' · Teilzeitraum':'')+'</div>');
     }
     return html.join('');
   }));
   if(el.isConnected)el.innerHTML=results.join('')+(end<b?'<small>Weitere Tage noch ohne Prognose</small>':'');
 }
 A.fieldUpdate=()=>{
   if(!$('#weather'))return;
   const f=A.fairOf(A.cur());
   phases(f).forEach(([,a,b],i)=>fill($('[data-phase="'+i+'"]'),i?[f.city]:A.travelRoute(f.city).via,a,b));
   $('#near').ontoggle=e=>{if(e.target.open)fill($('#nearData'),[f.city],today(),day(today(),1))};
 };
 for(const step of ['tour','montage','stueckliste','aufbau']){
   const base=P[step];P[step]=s=>{
     const html=base(s),idx=html.indexOf('<div class="sh">');
     const end=idx<0?0:html.indexOf('</div>',html.indexOf('</div>',idx)+6)+6;
     return html.slice(0,end)+(step==='stueckliste'?'':weatherCard())+(step==='tour'?'':checklist())+html.slice(end);
   };
 }
});
