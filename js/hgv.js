/* Vehicle envelopes are editable planning assumptions, not registration data.
   All masses in kg in the UI, metric tonnes in the Valhalla request. */
window.EXT.push(A=>{
 const {esc,$,nf}=A,D=window.D;
 const defaults={
   t35:[2.85,2.1,7,2450,3500,2250,2],
   t75:[3.65,2.55,8.5,5100,7500,5200,2],
   t12:[3.85,2.55,9.7,7000,12000,8000,2],
   t18:[4,2.55,12,10000,18000,11500,2],
   sz:[4,2.55,16.5,16000,40000,11500,5]
 };
 const fields=[
  ['height','Gesamthöhe (m)',.1,10,.01],['width','Breite (m)',.1,10,.01],['length','Länge (m)',1,50,.01],
  ['tare','Fahrbereit (kg)',1,100000,1],['gross','Zulässig (kg)',1,100000,1],['axle','Max. Achslast (kg)',1,32000,1],['count','Achsen',2,14,1]
 ];
 const fair=()=>A.fairOf(A.cur());
 const profile=L=>A.S.truckProfiles?.[L.V.id]||Object.fromEntries(fields.map(([key],i)=>[key,defaults[L.V.id][i]]));
 const stamp=()=>JSON.stringify([fair().city,fair().aufbau,fair().abbauEnd,A.LP?.loads.map(l=>[l.V.id,l.kg,profile(l)])]);
 const mass=(L,p=profile(L))=>Math.ceil(p.tare+L.kg);
 function validate(L,p=profile(L)){
   if(fields.some(([key,,lo,hi])=>!Number.isFinite(p[key])||p[key]<lo||p[key]>hi))return 'Profil unvollständig';
   if(p.height<=L.V.H||p.length<=L.V.L||p.width<L.V.B)return 'Außenmaße widersprechen dem Laderaum';
   if(mass(L,p)>p.gross||L.kg>L.V.kg)return 'Überladung · Fahrzeug oder Ladeplan ändern';
   if(p.axle*p.count<mass(L,p)||p.axle>p.gross)return 'Achslast und Gesamtmasse nicht plausibel';
   if(L.left?.length&&A.LP.loads.at(-1)===L)return 'Nicht alle Packstücke verladen';
   return '';
 }
 function brief(L){
   const p=profile(L);
   return 'H × B × L '+[p.height,p.width,p.length].map(n=>nf(n,2)).join(' × ')+' m · '+nf(mass(L))+' / '+nf(p.gross)+' kg · '+p.count+' Achsen · max. '+nf(p.axle)+' kg/Achse';
 }
 function card(){
   if(!A.LP)return '';
   const L=A.LP.loads[0],p=profile(L);
   return '<div class="fieldCard truckCheck"><h2>Lkw-Streckenprüfung</h2><b>'+esc(L.V.name)+'</b>'+
     A.LP.loads.map((l,i)=>'<div>Ladung '+(i+1)+' · '+nf(profile(l).tare)+' kg fahrbereit + '+nf(l.kg)+' kg Fracht</div><div>'+brief(l)+'</div>'+(validate(l)?'<div class="delay">'+validate(l)+'</div>':'')).join('')+
     '<details><summary>'+(A.S.truckProfiles?.[L.V.id]?'Projektwerte bearbeiten':'Beispielwerte prüfen und ändern')+'</summary>'+
     '<form id="truckForm"><div class="truckFields">'+fields.map(([k,label,min,max,step])=>'<label>'+label+'<input required type="number" min="'+min+'" max="'+max+'" step="'+step+'" name="'+k+'" value="'+p[k]+'"></label>').join('')+
     '</div><label><input type="checkbox" name="trailer" '+(p.trailer||L.V.id==='sz'?'checked ':'')+(L.V.id==='sz'?'disabled':'')+'> Anhänger / Auflieger</label>'+
     '<p class="note">Gesamten Zug inklusive Ladung und Anbauten vermessen. Fahrbereite Masse inklusive Fahrer und Betriebsstoffen. Höchste Achslast aus dem beladenen Fahrzeug übernehmen.</p>'+
     '<div class="row"><button class="btn sm pri">Neu berechnen</button><button type="button" class="btn sm" id="truckReset">Beispielwerte</button></div><div role="alert"></div></form></details>'+
     '<p class="note">Vor Fahrt Fahrzeugpapiere, Achslasten, örtliche Beschilderung und Zufahrt zum Messetor prüfen. Es gelten die hinterlegten Modellpunkte. Keine Sondertransporte oder Ausnahmen eingerechnet.</p></div>';
 }
 function bind(){
   const form=$('#truckForm');if(!form)return;
   function save(p){
     const key=A.LP.loads[0].V.id;
     A.S.truckProfiles??={};if(p)A.S.truckProfiles[key]=p;else delete A.S.truckProfiles[key];
     delete A.S.trafficPlan;A.keep();A.persistCur();A.renderPanel();
   }
   form.onsubmit=e=>{
     e.preventDefault();
     const p=Object.fromEntries(fields.map(([k])=>[k,form.elements.namedItem(k).valueAsNumber]));
     p.trailer=form.elements.namedItem('trailer').checked;
     const error=A.LP.loads.map(l=>validate(l,p)).find(Boolean);
     if(error){form.querySelector('[role=alert]').textContent=error;return}
     save(p);
   };
   $('#truckReset').onclick=()=>save(null);
 }
 const berlin=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const local=t=>berlin.format(new Date(t)).replace(' ','T');
 const summer=new Set('A1 A2 A3 A4 A5 A6 A7 A8 A9 A10 A45 A61 A67 A81 A92 A93 A99 A113 A115 A831 A980 A995 B31 B96'.split(' '));
 const national=new Set(['Neujahr','Karfreitag','Ostermontag','Tag der Arbeit','Christi Himmelfahrt','Pfingstmontag','Tag der Deutschen Einheit','1. Weihnachtsfeiertag','2. Weihnachtsfeiertag']);
 const regional={Fronleichnam:'BW BY HE NW RP SL',Reformationstag:'BB HB HH MV NI SN ST SH TH',Allerheiligen:'BW BY NW RP SL'};
 function bans(L,route,start,finish){
   const p=profile(L),out=[];
   if(p.gross<=7500&&!p.trailer&&L.V.id!=='sz')return out;
   const a=local(start),b=local(finish-1);
   for(let d=a.slice(0,10);d<=b.slice(0,10);d=new Date(Date.parse(d)+86400000).toISOString().slice(0,10)){
     const dow=new Date(d).getUTCDay(),date=d.split('-').reverse().join('.');
     if(a<d+'T22:00'){
       if(dow===0)out.push(date+' · Sonntagsfahrverbot bis 22 Uhr');
       if(d<'2026-01-01'||d>'2028-12-31')out.push(date+' · Feiertagskalender fehlt');
       for(const h of window.fairCalendar.filter(x=>!x.school&&x.from<=d&&x.to>=d)){
         if(national.has(h.name))out.push(date+' · '+h.name+' bis 22 Uhr');
         if(regional[h.name]){
           const states=regional[h.name].split(' ').filter(k=>!route.states?.length||route.states.includes(k));
           if(states.length)out.push(date+' · '+h.name+' bis 22 Uhr · Teilstrecken in '+states.join('/')+' prüfen');
         }
       }
     }
     if(dow===6&&['07','08'].includes(d.slice(5,7))&&a<d+'T20:00'&&b>=d+'T07:00'){
       const affected=route.roads.filter(k=>summer.has(k));
       if(affected.length)out.push(date+' · Ferienfahrverbot 7–20 Uhr · Abschnitte auf '+affected.join(', ')+' prüfen');
     }
   }
   return [...new Set(out)];
 }
 function restrictions(L,events){
   const p=profile(L),out=[];
   for(const e of events){
     const txt=e.desc.replace(/(\d),(\d)/g,'$1.$2');
     const tests=[
       [/\b(?:durchfahrtshöhe|höhenbeschränkung|maximale? höhe|lichte höhe)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*m\b/ig,p.height,'Höhe','m'],
       [/\b(?:durchfahrtsbreite|breitenbeschränkung|maximale? breite|lichte breite)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*m\b/ig,p.width,'Breite','m'],
       [/(?:achslast|achslastbeschränkung)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*t\b/ig,p.axle/1000,'Achslast','t'],
       [/(?:gewichtsbeschränkung|gesamtgewicht|gesamtmasse|fahrzeuge über|lkw über)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*t\b/ig,p.gross/1000,'Masse (vorsorglich zGM)','t']
     ];
     for(const [re,val,label,unit] of tests)for(const m of txt.matchAll(re))if(+m[1]>0&&val>+m[1])out.push(e.road+' · '+label+' über '+m[1]+' '+unit);
     if(/LKW[- ]?(?:Durchfahrts|Fahr)verbot|für (?:Lkw|Schwerverkehr) gesperrt/i.test(txt))out.push(e.road+' · Lkw-Verbot prüfen');
   }
   return [...new Set(out)];
 }
 function decode(s){
   if(s?.coordinates)return s.coordinates;
   let i=0,x=0,y=0;const points=[];
   function read(){
     let bits=0,n=0,c;
     do{if(i>=s.length||bits>30)throw Error('Ungültige Geometrie');c=s.charCodeAt(i++)-63;n|=(c&31)<<bits;bits+=5}while(c>=32);
     return n&1?~(n>>>1):n>>>1;
   }
   while(i<s.length){y+=read();x+=read();points.push([x/1e6,y/1e6])}
   return points;
 }
 function parse(trip,dest){
   if(!trip?.legs?.length||!trip.summary?.length||!trip.summary.time)throw Error('Keine Strecke');
   const paths=[],roads=new Set(),line=[],states=new Set();
   for(const leg of trip.legs){
     const pts=decode(leg.shape);
     for(const [i,p] of pts.entries())if(i%5===0||i===pts.length-1)line.push(p);
     for(const admin of leg.admins||trip.admins||[])if(admin.state_code)states.add(admin.state_code.split('-').at(-1));
     for(const m of leg.maneuvers){
       for(const road of m.street_names||[]){
         const id=road.replace(/\s/g,'');if(!/^[AB]\d+$/.test(id))continue;
         roads.add(id);
         if(id.startsWith('A'))paths.push([id,pts.slice(m.begin_shape_index,m.end_shape_index+1)]);
       }
     }
   }
   const via=['darmstadt'];
   const near=[];
   for(const [k,[,lat,lon]] of Object.entries(D.CITIES)){
     if(k===dest||k==='darmstadt')continue;
     const i=line.findIndex(([x,y])=>Math.hypot((x-lon)*71,(y-lat)*111)<22);
     if(i!==-1)near.push([i,k]);
   }
   via.push(...near.sort((a,b)=>a[0]-b[0]).map(x=>x[1]),dest);
   return {truck:true,via,line,roads:[...roads],states:[...states],paths,road:[...roads].join(' → ')||'Ortsstraßen',km:Math.ceil(trip.summary.length),minutes:Math.ceil(trip.summary.time/60),timed:!!trip.summary.has_time_restrictions};
 }
 const pivot={nuernberg:'A6',frankfurt:'A67',hannover:'A7',koeln:'A61',duesseldorf:'A61',muenchen:'A8',stuttgart:'A81',leipzig:'A70',essen:'A45'};
 const cache=new Map();
 let last=0;
 async function find(L,i,variant,signal){
   const f=fair(),dest=f.city,p=profile(L),err=validate(L);if(err)throw Error(err);
   const coords=k=>({lat:D.CITIES[k][1],lon:D.CITIES[k][2]});
   const locations=[coords('darmstadt'),coords(dest)];
   if(variant){
     const pts=window.corridors[dest][1].paths.find(([name])=>name===pivot[dest])[1];
     const [lon,lat]=pts[Math.floor(pts.length/2)];locations.splice(1,0,{lat,lon,type:'through'});
   }
   locations.forEach(l=>{l.search_filter={exclude_restricted:true};l.radius=150});
   const truck={height:p.height,width:p.width,length:p.length,weight:mass(L)/1000,axle_load:p.axle/1000,axle_count:p.count,hgv_no_access_penalty:43200};
   const q={locations,costing:'truck',costing_options:{truck},date_time:{type:2,value:f.aufbau+'T'+String(6+i*2).padStart(2,'0')+':00'},units:'kilometers',shape_format:'polyline6',admin_crossings:true,language:'de-DE'};
   const key=JSON.stringify(q),saved=cache.get(key);
   if(saved&&Date.now()-saved.at<1800000)return saved.route;
   await new Promise(resolve=>setTimeout(resolve,Math.max(0,last+1150-Date.now())));
   signal.throwIfAborted();last=Date.now();
   const res=await fetch('https://valhalla1.openstreetmap.de/route?json='+encodeURIComponent(key),{signal:AbortSignal.any([signal,AbortSignal.timeout(16000)]),headers:{'X-Client-Id':'StandPilot-local-demo'},referrerPolicy:'no-referrer'});
   if(!res.ok)throw Error('Routingdienst HTTP '+res.status);
   const data=await res.json();
   if(data.warnings?.length||data.trip?.status!==0)throw Error('Routingdienst meldet Einschränkung');
   const route=parse(data.trip,dest);
   cache.set(key,{at:Date.now(),route});return route;
 }
 A.hgv={stamp,profile,brief,validate,card,bind,bans,restrictions,find};
});
