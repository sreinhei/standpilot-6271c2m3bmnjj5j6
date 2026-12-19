window.EXT.push(A=>{
 const {P,HOOK,esc,nf,eur}=A;
 const normalize=s=>s.toLowerCase().replace(/\b(gmbh|ag|kg|se)\b/g,'').replace(/[^a-z0-9äöü]/g,'');
 const categories={tisch:'Besprechungstische',exponat:'Exponate',ledwand:'LED-Wände',lounge:'Lounges',theke:'Infotheken',bar:'Bars',display:'Displays',stehtisch:'Stehtische',pflanze:'Pflanzen',pylon:'Pylone',traverse:'Traversen',prospekt:'Prospektständer'};
 const patterns=['Besprechungstisch|Konferenztisch','Prozesspumpe|Exponat|Maschine|Pumpe','LED[- ]?Wand','Lounge','Infotheke|Empfangstheke','Kaffeebar|Bar','Display','Stehtisch','Pflanze','Pylon','Traverse','Prospektständer'];
 const types=['Eckstand','Reihenstand','Kopfstand','Inselstand'];
 const parse=text=>{
 const customer=(text.match(/(?:Auftraggeber|Kunde|Firma|From|Von)\s*:\s*([^\n\r<]+)/i)?.[1]||'').trim();
 const m=text.match(/(\d+(?:[.,]\d+)?)\s*m?\s*[×x]\s*(\d+(?:[.,]\d+)?)/i);
 const budget=+(text.match(/([\d. ]+)\s*(?:€|EUR)/i)?.[1]||'').replace(/[. ]/g,'');
 const fair=Object.keys(D.FAIRS).find(k=>normalize(text).includes(normalize(D.FAIRS[k].name.split(' ')[0])));
 const counts={};Object.keys(categories).forEach((key,i)=>{const x=text.match(new RegExp('(\\d+|zwei|drei|vier|kein[e]?)?\\s*(?:'+patterns[i]+')','i'));counts[key]=x?({zwei:2,drei:3,vier:4,kein:0,keine:0}[x[1]?.toLowerCase()]??+(x[1]||1)):0});
 return {customer,budget,fair,type:types.find(t=>text.toLowerCase().includes(t.toLowerCase())),W:m?.[1].replace(',','.'),D:m?.[2].replace(',','.'),counts,cabin:/kabine|lagerraum/i.test(text)};
 };
 let pdfLib;
 async function read(file,signal){
 if(file.size>12e6)throw Error('Bitte eine Datei unter 12 MB auswählen.');
 if(!/\.pdf$/i.test(file.name)){const raw=await file.text();if(!/\.(eml|txt)$/i.test(file.name))throw Error('Bitte PDF, EML oder TXT wählen.');return raw}
 const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length===atob(demoSpec.pdf).length&&bytes.every((x,i)=>x===sample.charCodeAt(i)))return demoSpec.text;
 if(!pdfLib){const links=await Promise.all(window.pdfModules.map(async x=>{const stream=new Blob([Uint8Array.from(atob(x),k=>k.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));return URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type:'text/javascript'}))}));pdfLib=await import(links[0]);pdfLib.GlobalWorkerOptions.workerSrc=links[1]}
 signal.throwIfAborted();const task=pdfLib.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true});signal.addEventListener('abort',()=>task.destroy(),{once:true});
 try{const doc=await task.promise;let str='';for(let i=1;i<=Math.min(20,doc.numPages);i++){signal.throwIfAborted();const page=await doc.getPage(i);str+=(await page.getTextContent()).items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('')+'\n'}if(!str.trim())throw Error('Kein lesbarer PDF-Text. Bitte Text einfügen.');return str}finally{await task.destroy()}
 }
 const sample=atob(demoSpec.pdf);
 function intake(){
 const d=A.detail('Kundenanfrage','<main class="spFlow"></main>'),body=d.querySelector('main');
 const show=html=>{body.innerHTML=html;d.scrollTop=0};
 const q=s=>body.querySelector(s);let source=demoSpec.mail;
 function first(){
 show(`<h3>1 / 4 · Eingang simulieren</h3><div class="row"><button class="btn" id="mail">Beispielmail</button><button class="btn" id="pdf">PDF-Spezifikation</button><a download="Nordwerk-Anfrage.eml" href="data:message/rfc822;charset=utf-8,${encodeURIComponent(demoSpec.mail)}">EML ↓</a><a download="Nordwerk-Spezifikation.pdf" href="data:application/pdf;base64,${demoSpec.pdf}">PDF ↓</a></div>
 <label>Datei öffnen · PDF mit Text (erste 20 Seiten), einfache UTF-8-Mail oder TXT<input type="file" accept=".pdf,.eml,.txt" id="specFile"></label><p role="status">Die Auswertung erfolgt lokal. Es wird keine Nachricht versendet.</p><label>Quelltext prüfen oder ersetzen<textarea id="source" style="height:33vh"></textarea></label><div class="row"><button class="btn pri" id="analyse">Angaben erkennen</button><button id="cancel" class="btn" disabled>Abbrechen</button></div>`);
 const input=q('#source');input.value=source;
 q('#mail').onclick=()=>input.value=demoSpec.mail;q('#pdf').onclick=()=>input.value=demoSpec.text;
 q('#analyse').onclick=()=>{source=input.value;review(parse(source))};
 q('#specFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;
 const status=q('[role=status]'),controller=new AbortController();const lock=on=>body.querySelectorAll('button,input,textarea').forEach(b=>{b.disabled=b.id==='cancel'?!on:on;b.setAttribute('aria-disabled',String(b.disabled))});
 lock(true);status.textContent='Dokument wird gelesen …';q('#cancel').onclick=()=>controller.abort();d.addEventListener('close',()=>controller.abort(),{once:true});
 try{const text=await read(f,controller.signal);controller.signal.throwIfAborted();input.value=text;status.textContent=f.name+' · bitte Text prüfen'}catch(e){status.textContent=controller.signal.aborted?'Abgebrochen':'Datei nicht lesbar. Bitte Klartext einfügen.'}finally{e.target.value='';lock(false)}};
 }
 function review(x){
 const field=(k,label,val,extra)=>`<label>${label}<input required name="${k}" ${extra} value="${esc(String(val??''))}"></label>`;
 const select=(key,label,list)=>`<label>${label}<select name="${key}" required><option value="">Bitte auswählen</option>${list.map(([id,n])=>`<option value="${id}" ${id===x[key]?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
 show(`<h3>2 / 4 · Erkannte Angaben prüfen</h3><small>Regelbasierte Vorschläge. Mengen, fehlende Angaben und Verneinungen bitte prüfen.</small><form><div class="specGrid">${field('customer','Auftraggeber',x.customer,'maxlength="80"')}${select('fair','Messe',Object.entries(D.FAIRS).map(([k,f])=>[k,f.name+' · '+f.venue]))}${['W','D'].map((k,i)=>field(k,i?'Tiefe (m)':'Breite (m)',x[k],'type="number" step=".1" min="3" max="35"')).join('')}${select('type','Standform',types.map(t=>[t,t]))}${field('budget','Richtbudget €',x.budget,'type="number" min="0" max="10000000"')}</div>
 <div class="specGrid" style="grid-template-columns:repeat(3,1fr)">${Object.entries(categories).map(([k,n])=>field(k,n,x.counts[k],'type="number" min="0" max="12"')).join('')}</div>
 <label><input type="checkbox" name="cabin" style="display:inline;width:auto" ${x.cabin?'checked':''}> Lagerkabine</label><div class="row"><button type="button" class="btn" id="prev">Zurück</button><button class="btn pri">Frühere Projekte suchen</button></div></form>`);
 q('#prev').onclick=first;q('form').onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));for(const k of ['W','D','budget'])f[k]=+f[k];f.cabin=!!f.cabin;f.counts=Object.fromEntries(Object.keys(categories).map(k=>[k,+f[k]]));match(f)}
 }
 function match(f){
 const old=A.projects().filter(p=>p.status==='fertig'),same=old.filter(p=>normalize(p.customer)===normalize(f.customer));
 const need=Object.keys(f.counts).filter(k=>f.counts[k]);
 const ranked=old.map(p=>{const st=A.stateOf(p),area=p.W*p.D,target=f.W*f.D,common=need.filter(k=>st.items.some(i=>i.cat===k));return {p,score:Math.round(40*Math.min(area,target)/Math.max(area,target)+20*(p.type===f.type)+40*common.length/Math.max(1,need.length)),common}}).sort((a,b)=>b.score-a.score);
 const row=({p,score,common})=>`<button class="spRow" data-use="${p.id}"><span>${esc(p.customer)} · ${esc(A.fairOf(p).name)}<br><small>${p.type} · ${p.W*p.D} m² · ${common.map(k=>categories[k]).join(', ')||'Keine gleiche Ausstattung'}</small></span><b>${score} % · Als Basis ›</b></button>`;
 show(`<h3>3 / 4 · Welcher Stand soll als Grundlage dienen?</h3><h3>Früher für ${esc(f.customer)}</h3>${ranked.filter(x=>same.includes(x.p)).map(row).join('')||'Keine abgeschlossenen Aufträge gefunden.'}<h3>Ähnliche Projekte</h3><small>40 % Fläche · 40 % Ausstattung · 20 % Standform</small>${ranked.map(row).join('')}<div class="row"><button class="btn" id="prev">Zurück</button><button class="btn" data-use="">Ohne Vorlage</button></div>`);
 q('#prev').onclick=()=>review(f);body.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>draft(f,old.find(p=>p.id===b.dataset.use),same[0]));
 }
 function draft(f,p,same){
 const st=A.fresh(),base=p?A.stateOf(p):null;
 st.brand={v:1,...(same?.brand||{name:f.customer.split(' ')[0].slice(0,15).toUpperCase(),sub:'Messeauftritt',c1:'#235975',c2:'#efb342',logo:0})};
 Object.assign(st,{stand:{W:f.W,D:f.D},layoutType:f.type,items:[],uid:0,cabin:f.cabin,pins:[],modelled:true,extracted:true,step:'grob'});
 Object.assign(st.brief,{budget:f.budget,meet:f.counts.tisch,bar:!!f.counts.bar,lounge:!!f.counts.lounge});
 const missing=[],hall=A.HALL;A.HALL=null;
 try{A.withState(st,()=>{for(const cat of ['ledwand','tisch',...Object.keys(categories).filter(k=>!['ledwand','tisch'].includes(k))]){
 const src=base?.items.filter(i=>i.cat===cat)||[];
 for(let n=0;n<f.counts[cat];n++){
 const ref=src[n],it={cat,uid:++st.uid,x:ref?ref.x*f.W/base.stand.W:f.W*.5,z:ref?ref.z*f.D/base.stand.D:f.D*.5,r:ref?.r||0};
 if(cat==='ledwand'&&!n)Object.assign(it,{x:Math.min(f.W-1.6,Math.max(3.8,it.x)),z:.24,r:0});
 if(cat==='tisch'&&f.counts.ledwand)Object.assign(it,{x:f.W-1.4,z:1.55+n*2.35});
 if(!D.CAT[cat].hang&&!A.freeSpot(it,st.items)){missing.push(categories[cat]);continue}st.items.push(it)
 }}})}finally{A.HALL=hall}
 const questions=['Welche Halle, Standnummer und offenen Seiten bestätigt der Veranstalter?'];if(f.counts.exponat)questions.push('Welche Maße, Masse und Anschlüsse hat das Exponat?');if(f.counts.ledwand)questions.push('Läuft der Film mit Ton? Welche Lautstärke ist am Gesprächsplatz akzeptabel?');if(f.counts.bar)questions.push('Gibt es Wasser und Abwasser an der Bar?');if(!f.budget)questions.push('Welcher Budgetrahmen ist vorgesehen?');
 const summary=`${f.type} · ${f.W} × ${f.D} m · ${st.items.length} Elemente · Basis ${p?.id||'ohne Vorlage'}`;
 const lessons=[...new Set([...(same?.lessons||[]),...(p?.lessons||[])])];
 show(`<h3>4 / 4 · Grobentwurf für ${esc(f.customer)}</h3><p>${esc(summary)}</p>${A.iso(st,410,200)}<p>${p?'Positionen aus der Vorlage wurden skaliert. ':''}${f.counts.tisch&&f.counts.ledwand?'Gespräche rechts, Videowand links hinten. ':''}${missing.length?'Noch zu platzieren – '+missing.join(', '):''}</p><small>${lessons.map(esc).join(' · ')}</small><h3>Rückfragen an den Kunden</h3><textarea></textarea><div class="row"><button class="btn" id="prev">Zurück</button><button id="create" class="btn pri">Als neues 3D-Projekt anlegen</button></div>`);
 q('textarea').value=questions.join('\n');q('#prev').onclick=()=>match(f);q('#create').onclick=()=>{st.intake={summary,questions:q('textarea').value,lessons,missing};d.close();const {customer,W,D,type,budget,fair}=f;A.createIntake({customer,W,D,type,budget,fair,short:summary,fromTpl:p?.id},st)}
 }
 first()
 }
 HOOK.act.intake=intake;
 const old=P.grob;P.grob=s=>{const x=A.S.intake;return (x?`<details open><summary>${esc(x.summary)}</summary><p>${x.lessons.map(esc).join(' · ')}</p><p style="white-space:pre-line">${esc(x.questions)}</p>${x.missing.length?'Offen · '+x.missing.join(', '):''}</details>`:'')+old(s)};
 const neu=P.neu;P.neu=s=>'<button class="btn pri" data-act="intake">Anfrage einlesen</button>'+neu(s);
});
