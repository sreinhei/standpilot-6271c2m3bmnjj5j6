/* Streckenvergleich mit öffentlichen Autobahn-Meldungen. Keine Projekt- oder Fahrerdaten im Abruf. */
window.EXT.push(A=>{
 const {esc,$}=A;
 const modes=['trafficjam','warning','roadworks','closure'];
 const cache=new Map();
 const number=(n,one,many)=>n+' '+(n===1?one:many);
 let batch=null,refreshTimer,live=false;
 const city=()=>A.fairOf(A.cur()).city;
 const H=A.hgv;
 let activeKey='',computed=[],allowed=false;
 const selected=()=>A.LP&&A.S.trafficPlan?.profile===H.stamp()?A.S.trafficPlan:null;
 const at=(i,j)=>activeKey===H.stamp()?computed[i]?.[j]:null;
 A.canDispatch=()=>allowed&&!!selected()&&activeKey===H.stamp();
 const stamp=d=>new Date(d).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'});
 const routes=()=>window.corridors[city()];
 const points={
   nuernberg:[['frankfurt','wuerzburg'],['mannheim','heilbronn']],
   muenchen:[['wuerzburg','nuernberg'],['stuttgart','augsburg']],
   hannover:[['kassel'],['frankfurt','kassel']],
   leipzig:[['kassel','erfurt'],['wuerzburg']],
   stuttgart:[[],['heilbronn']],essen:[['koeln'],['frankfurt']],
   koeln:[['frankfurt'],['frankfurt']],duesseldorf:[['koeln'],['koeln']]
 };
 A.travelRoute=(dest,index=selected()?.index||0,i=0)=>{
   const truck=A.LP&&at(i,index);if(truck?.truck)return truck;
   const path=window.corridors[dest]?.[index];
   return path?{...path,via:['darmstadt',...(points[dest]?.[index]||[]),dest]}:A.route(dest);
 };
 A.reserve=i=>selected()?.extra?.[i]||0;
 function project(path,[x,y]){
   let best=Infinity,at=0;
   for(let i=1;i<path.length;i++){
     const [a,b]=path[i-1],u=(x-a)*71,v=(y-b)*111,dx=(path[i][0]-a)*71,dy=(path[i][1]-b)*111;
     const t=Math.max(0,Math.min(1,(u*dx+v*dy)/(dx*dx+dy*dy||1)));
     const d=(u-t*dx)**2+(v-t*dy)**2;
     if(d<best){best=d;at=i-1+t}
   }
   return {d:Math.sqrt(best),at};
 }
 function direction(paths,row){
   const line=row.geometry?.type==='LineString'?row.geometry.coordinates:[];
   const start=line[0]||[row.coordinate?.long,row.coordinate?.lat],end=line.at(-1)||start;
   let unknown=false;
   for(const path of paths){
     const a=project(path,start),b=project(path,end);
     if(Math.min(a.d,b.d)>1.2)continue;
     if(a.d>1.2||b.d>1.2||Math.abs(a.at-b.at)<.04){unknown=true;continue}
     if(b.at>a.at)return 1;
   }
   return unknown?0:-1;
 }
 function parse(row,road,kind,paths){
   const dir=direction(paths,row);if(dir<0)return;
   const desc=(row.description||[]).join(' ').replace(/\s+/g,' ');
   const date=desc.match(/Ende:\s*(\d\d)\.(\d\d)\.(\d{2,4})\s+um\s+(\d\d):(\d\d)/i);
   const start=Date.parse(row.startTimestamp),end=Date.parse(row.endTimestamp)||(date?+new Date(+date[3]%100+2000,+date[2]-1,+date[1],+date[4],+date[5]):NaN);
   const wait=+(desc.match(/(?:Reisezeitverlust|Zeitverlust|Verzögerung)\s*:?\s*(\d+)\s*min/i)?.[1]||0);
   const ramp=/ENTRY|EXIT/.test(row.display_type);
   const blocked=!ramp&&(String(row.isBlocked)==='true'||/Vollsperrung|Fahrbahn gesperrt/i.test(desc)||kind==='closure');
   const jam=kind==='trafficjam'||wait>0||/\bStau\b|stockender Verkehr/i.test(desc);
   const type=blocked?'Sperrung':ramp?'Anschluss gesperrt':jam?'Stau':kind==='roadworks'?'Baustelle':'Hinweis';
   return {road,start,end,future:row.future,dir,wait,blocked,jam,kind,type,title:row.title||road,sub:row.subtitle||'',desc,
     id:row.identifier?.split('--')[0]||[row.title,row.subtitle,row.startTimestamp].join('/')};
 }
 function filter(route,data){
   if(!route.truck)return {events:[],missing:[],error:route.error};
   const events=new Map(),missing=[];
   for(const road of new Set(route.paths.map(x=>x[0]))){
     const paths=route.paths.filter(x=>x[0]===road).map(x=>x[1]);
     for(const kind of modes){
       const rows=data.get(road+'/'+kind);
       if(!rows){missing.push(road+'/'+kind);continue}
       for(const row of rows){
         const e=parse(row,road,kind,paths);
         if(!e)continue;
         const key=road+e.id+e.sub,old=events.get(key);
         if(!old||e.blocked||(!old.blocked&&e.wait>old.wait))events.set(key,e);
       }
     }
   }
   return {events:[...events.values()].sort((a,b)=>b.blocked-a.blocked||b.wait-a.wait),missing};
 }
 function evaluate(index,result,i,now,instant){
   const t=A.trip(A.LP.loads[i],i,index),start=instant?now:+t.dep,finish=instant?now:+t.slot;
   const events=result.events.filter(e=>{
     if(e.start>finish||e.end<start)return false;
     if(instant)return !e.future||e.start<=now;
     if(finish<now)return false;
     if(e.jam||!e.end)return Math.abs(start-now)<=2*3600000&&!e.future;
     return Number.isFinite(e.start);
   });
   const known=events.filter(e=>e.dir===1),blocked=events.some(e=>e.blocked);
   const wait=known.reduce((n,e)=>n+e.wait,0);
   const works=known.filter(e=>e.kind==='roadworks'&&!e.wait&&!e.blocked).length;
   const estimate=Math.min(30,works*5)+known.filter(e=>e.jam&&!e.wait).length*10;
   const extra=Math.ceil((wait+estimate)/5)*5;
   const route=at(i,index),L=A.LP.loads[i],dep=instant?now:+t.dep-extra*60000;
   const issues=result.error?[result.error]:[...H.bans(L,route,dep,instant?dep+(t.drive+t.breaks+extra)*60000:finish),...H.restrictions(L,events)];
   if(route?.timed)issues.push('Zeitabhängige Beschränkung · genaue Durchfahrtszeit prüfen');
   if(t.r.truck&&!t.r.paths.length)issues.push('Keine Autobahnabschnitte für den Live-Abgleich');
   if(blocked)issues.push('Mögliche Sperrung');
   return {t,events,issues,blocked:issues.length>0,wait,estimate,extra,dep:+t.dep-extra*60000,cost:t.drive+t.breaks+extra};
 }
 async function request(key,signal,force){
   const old=cache.get(key);
   if(!force&&old&&Date.now()-old.at<240000)return old.rows;
   const [road,kind]=key.split('/');
   try{
     const res=await fetch('https://verkehr.autobahn.de/o/autobahn/'+road+'/services/'+kind,{signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),cache:'no-store',referrerPolicy:'no-referrer'});
     if(!res.ok)return null;
     const rows=(await res.json())[kind];if(!Array.isArray(rows))return null;
     const slim=rows.map(({geometry,...item})=>({...item,geometry:geometry?.type==='LineString'?{type:'LineString',coordinates:[geometry.coordinates[0],geometry.coordinates.at(-1)]}:null}));
     cache.set(key,{rows:slim,at:Date.now()});return slim;
   }catch{return null}
 }
 const panel=()=>'<div class="fieldCard traffic" id="traffic"><div class="trafficHead"><h2>Verkehr &amp; Abfahrt</h2><button class="btn sm" id="reloadTraffic">Aktualisieren</button></div><div class="seg"><button id="plannedMode">Zum Termin</button><button id="liveMode">Jetzt</button></div><div id="routeReport" aria-live="polite"></div></div>';
 const base=A.P.tour;A.P.tour=s=>base(s).replace('<div class="fieldCard" id="weather">',H.card()+panel()+'<div class="fieldCard" id="weather">');
 function show(results,now){
   const el=$('#routeReport');if(!el)return;
   const plans=results.map((r,j)=>A.LP.loads.map((_,i)=>evaluate(j,r[i],i,now,live)));
   const [a,b]=plans.map(all=>({...all[0],blocked:all.some(x=>x.blocked)})),past=+a.t.slot<now;
   const current=selected()?.index||0;
   const complete=results.flat().every(r=>!r.missing.length&&!r.error);
   const chosen=selected();
   allowed=!!chosen&&!past&&results[chosen.index].every((r,i)=>{
     const x=evaluate(chosen.index,r,i,now,false);
     return !r.missing.length&&!x.blocked&&chosen.extra[i]===x.extra&&chosen.roads?.[i]===x.t.r.road;
   });
   dispatchButton();
   const preferred=a.blocked&&!b.blocked?1:b.blocked&&!a.blocked?0:b.cost<a.cost-4?1:0;
   const diff=Math.abs(Math.round(a.cost)-Math.round(b.cost));
   const summary=!live&&past?'Termin vergangen · aktuelle Lage unter „Jetzt“':!complete?'Daten unvollständig · Vergleich unter Vorbehalt':a.blocked&&b.blocked?'Beide Varianten gesperrt oder zu prüfen':(preferred?'Alternative':'Hauptroute')+(a.blocked||b.blocked?' als Ausweichroute prüfen':diff>=5?' voraussichtlich '+diff+' min kürzer':' · beide Varianten ähnlich schnell');
   $('#plannedMode').classList.toggle('on',!live);$('#liveMode').classList.toggle('on',live);
   const opened=new Set([...el.querySelectorAll('details[open]')].map(d=>d.id));
   el.innerHTML='<p class="note">Abruf '+stamp(now)+' · '+(live?'Momentaufnahme für eine Fahrt jetzt':'Anreise '+stamp(a.t.slot)+' Uhr · '+a.t.slot.getFullYear())+'</p><div class="advice">'+esc(summary)+'</div>'+
    plans.map((all,j)=>{
      const p=all[0],route=at(0,j),r={missing:results[j].flatMap(x=>x.missing)},failed=r.missing.length,allEvents=[...new Set(all.flatMap(x=>x.events))];
      const details=allEvents.map(e=>'<li><b>'+e.type+(e.wait?' · +'+e.wait+' min':'')+'</b> '+esc(e.title)+'<br>'+esc(e.sub)+(e.dir===0?' · Richtung unklar':'')+'<br><small>'+esc(e.desc)+'</small></li>').join('');
      return '<section><b>'+(j?'Alternative':'Hauptroute')+(route.truck?' · '+route.km+' km':' · ungeprüft')+'</b>'+(current===j?' <span class="tag">Im Plan</span>':'')+'<br>'+esc(route.road||'')+
       all.map((x,i)=>x.issues.length?'<div class="delay">Ladung '+(i+1)+' · '+esc(x.issues.join(' · '))+'</div>':'').join('')+
       (route.truck?
       '<div>'+Math.round(p.t.drive+p.t.breaks)+' min inkl. Pausen · '+p.wait+' min gemeldet · '+p.estimate+' min geschätzt</div>'+
       (failed?'<div class="delay">Fehlende Abrufe · '+esc(r.missing.join(', '))+'</div>':'')+
       (live?(p.blocked?'<div class="delay">Prüfung nötig · keine Zeitprognose</div>':'<b>Fahrzeit mit Reserve ≈ '+Math.round(p.cost)+' min</b>'+(p.extra?'<br>Bei Fahrt jetzt '+p.extra+' min mehr einplanen.':'')):past?'':all.map((x,i)=>'<div class="departure">Ladung '+(i+1)+' · '+(x.blocked?'Übernahme gesperrt':stamp(x.dep)+' Uhr'+(x.extra?' · '+x.extra+' min früher':' · planmäßig'))+'</div>').join(''))+
       '':'')+'<details id="events'+j+'" '+(opened.has('events'+j)?'open':'')+'><summary>'+allEvents.length+' Meldungen · '+number(allEvents.filter(e=>e.jam).length,'Stau','Staus')+' · '+number(allEvents.filter(e=>e.kind==='roadworks').length,'Baustelle','Baustellen')+' · '+number(allEvents.filter(e=>e.kind==='closure'||e.blocked).length,'Sperrung','Sperrungen')+'</summary><ul>'+details+'</ul></details>'+
       (!live&&!past?'<button class="btn sm" data-routechoice="'+j+'" '+(all.some(x=>x.blocked)||failed?'disabled':'')+'>In Fahrplan übernehmen</button>':'')+'</section>';
    }).join('')+
    (selected()?'<p class="note">Übernommen am '+stamp(selected().at)+' · Fahrplan bleibt bis zur erneuten Übernahme unverändert.</p><button class="btn sm" id="resetRoute">Standard wiederherstellen</button>':'')+
    '<p class="note tip">Live-Verkehr nur auf Autobahnen. Ohne Zeitangabe je Baustelle 5 min (max. 30), je Stau 10 min. Reserve auf 5 min aufgerundet, zusätzlich zum regulären Puffer. Unklare Richtung ohne Zeitzuschlag. Staus nur bei naher Abfahrt. Sperrungen und Lkw-Eignung vor Fahrt prüfen.</p>'+
    '<small><a href="https://verkehr.autobahn.de/" target="_blank" rel="noopener">Autobahn GmbH</a> · <a href="https://valhalla.openstreetmap.de/" target="_blank" rel="noopener">Valhalla Truck · FOSSGIS</a> · <a href="https://www.gesetze-im-internet.de/stvo_2013/__30.html">§ 30 StVO</a> · <a href="https://www.gesetze-im-internet.de/ferreisev_1985/__1.html">FerienreiseV</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></small>';
   el.querySelectorAll('[data-routechoice]').forEach(btn=>btn.onclick=()=>{
     const index=+btn.dataset.routechoice;
     A.S.trafficPlan={city:city(),profile:H.stamp(),roads:plans[index].map(p=>p.t.r.road),index,extra:plans[index].map(p=>p.extra),at:now};
     A.keep();A.persistCur();A.renderPanel();
   });
   if($('#resetRoute'))$('#resetRoute').onclick=()=>{delete A.S.trafficPlan;A.keep();A.persistCur();A.renderPanel()};
 }
 function dispatchButton(){
   const b=$('[data-act=tourmail]');if(!b)return;
   b.disabled=!A.canDispatch();b.setAttribute('aria-disabled',b.disabled);
   if(b.disabled&&$('#tourout'))$('#tourout').textContent='Zuerst unter „Zum Termin“ eine aktuelle Lkw-Route ohne offene Konflikte übernehmen.';
   else if($('#tourout')&&!$('#tourout pre'))$('#tourout').textContent='';
 }
 async function update(force=false){
   clearTimeout(refreshTimer);batch?.abort();
   const el=$('#routeReport');if(!el||!routes())return;
   allowed=false;dispatchButton();
   const ctrl=batch=new AbortController(),button=$('#reloadTraffic');
   button.textContent='Abbrechen';button.onclick=()=>ctrl.abort();
   el.textContent='Staus, Baustellen und Sperrungen werden abgerufen …';
   for(const id of ['#liveMode','#plannedMode']){$(id).disabled=true;$(id).setAttribute('aria-disabled','true')}
   el.textContent='Lkw-Routen werden berechnet …';
   const key=H.stamp(),next=[];
   for(const [i,L] of A.LP.loads.entries()){
     next[i]=[];
     for(const j of [0,1]){
       if(ctrl.signal.aborted)break;
       try{next[i][j]=await H.find(L,i,j,ctrl.signal)}
       catch(e){next[i][j]={error:H.validate(L)||'Keine Lkw-Route ermittelt · Dienst oder Streckenbeschränkung prüfen'}}
     }
   }
   if(!el.isConnected||batch!==ctrl)return;
   if(ctrl.signal.aborted){button.textContent='Aktualisieren';button.onclick=()=>update(true);el.textContent='Abruf abgebrochen.';return}
   if(key!==H.stamp()){A.renderPanel();return}
   const changed=activeKey!==key||computed.some((list,i)=>list.some((r,j)=>r.road!==next[i][j].road||r.km!==next[i][j].km||r.minutes!==next[i][j].minutes));
   computed=next;activeKey=key;
   if(changed){A.renderPanel();return}
   el.textContent='Verkehrsmeldungen werden abgeglichen …';
   const jobs=[...new Set(computed.flat().flatMap(r=>r.paths?.map(x=>x[0])||[]))].flatMap(road=>modes.map(kind=>road+'/'+kind)),data=new Map();
   await Promise.all(Array.from({length:5},async()=>{while(jobs.length&&!ctrl.signal.aborted){
     const key=jobs.shift();data.set(key,await request(key,ctrl.signal,force));
   }}));
   if(!el.isConnected||batch!==ctrl)return;
   button.textContent='Aktualisieren';button.onclick=()=>update(true);
   if(ctrl.signal.aborted){el.textContent='Abruf abgebrochen.';return}
   const results=[0,1].map(j=>computed.map(list=>filter(list[j],data))),now=Math.min(Date.now(),...[...data.keys()].map(k=>cache.get(k)?.at||Date.now()));
   for(const id of ['#liveMode','#plannedMode']){$(id).disabled=false;$(id).setAttribute('aria-disabled','false')}
   $('#plannedMode').onclick=()=>{live=false;show(results,now)};
   $('#liveMode').onclick=()=>{live=true;show(results,now)};
   show(results,now);
   refreshTimer=setTimeout(()=>{if(el.isConnected)update(true)},300000);
 }
 A.trafficUpdate=()=>{if($('#traffic')&&A.LP){H.bind();live=false;update()}else{batch?.abort();clearTimeout(refreshTimer)}};
});
