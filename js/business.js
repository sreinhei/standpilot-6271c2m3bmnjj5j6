(()=>{
const designs={
 KESSLER:['KX-400','Antriebstechnik','Effizienz Präzision Service','#4a5563',''],
 BRANDT:['OP-Leuchte','Licht im Operationssaal','Licht Hygiene Optik','#b3cccf','M22 4H42V22H60V42H42V60H22V42H4V22H22Z'],
 NORDWERK:['Prozesspumpe','Pumpen im Schnitt','Druck Fluss Service','#384b56','M31 2Q68 39 52 54Q31 72 12 54Q-3 39 31 2M26 27Q10 51 34 52Q20 42 26 27'],
 VELA:['Verkostung','Zutaten für die Backstube','Aroma Textur Genuss','#b79a70','M5 57Q-2 5 61 5Q62 61 12 58L48 17Z'],
 HOLLMANN:['Roboterarm','Flexible Fertigung','Sensorik Robotik Zellen','#48474c','M3 16L32 0L61 16V48L32 64L3 48ZM17 24V40L32 48L47 40V24L32 16Z'],
 SANOVA:['Laborproben','Analytik im Labor','Proben Analyse Labor','#a7bba4','M19 3H45V10H41V25L61 60H3L23 25V10H19ZM29 10V27L24 36H40L35 27V10Z'],
 AGRIMAX:['Traktormodell','Landtechnik im Einsatz','Ernte Boden Anbau','#806c52','M30 62V49Q6 48 4 25Q26 26 30 43V31Q9 30 8 8Q28 9 32 25Q36 9 56 8Q55 30 34 31V43Q38 26 60 25Q58 48 34 49V62Z'],
 TERRABAU:['Wandaufbau','Material im Detail','Holz Dämmung Fassade','#aa9b90','M1 22L32 6L63 22L32 38ZM1 35L10 30L32 42L54 30L63 35L32 51ZM1 48L10 43L32 55L54 43L63 48L32 64Z'],
 LUMEN:['Energiespeicher','Solarstrom speichern','Solar Speicher Netz','#343d51','M35 1H56L36 24H55L13 63L25 35H8Z'],
 'PACK&GO':['Faltkarton','Verpackungen aus Karton','Falten Packen Versand','#766184','M1 15L31 1L63 15L32 29ZM2 21L29 34V62L2 49ZM62 21L35 34V62L62 49Z']
};
window.clientDesign=b=>{const [product,headline,tags,floor,path]=designs[b.name]||['Produktpräsentation',b.sub||b.name,'Idee Produkt Service','#687581','M3 32L32 3L61 32L32 61Z'];return {product,headline,tags:tags.split(' '),floor,path}};
const plans={
 BRANDT:[6,4,false,'display 1 0.6|exponat 2.7 1.5|tisch 4.7 1.4|theke 1.45 3.2|prospekt 5.3 3.4'],
 NORDWERK:[12,10,false,'traverse 6 5|ledwand 4 2|bar 2 4 1|exponat 5 5|display 5 6.6|theke 4 8.7|tisch 10 2|tisch 10 5|tisch 10 8|lounge 7.5 2|stehtisch 7 7|pylon 1 1|pflanze 11 9.5'],
 VELA:[9,6,true,'bar 3.5 1|bar 6 1|theke 4.5 4.9|stehtisch 1.4 3|stehtisch 7.8 3|stehtisch 7.8 5|pflanze 1 5|display 8 1'],
 HOLLMANN:[18,12,false,'traverse 4 5|traverse 14 5|exponat 4 6|exponat 14 6|ledwand 4 3|ledwand 14 3|display 2 7|display 16 7|tisch 7 2|tisch 11 2|tisch 9 5|pylon 9 9|theke 6 10|theke 12 10|stehtisch 2 10|stehtisch 16 10'],
 SANOVA:[7,5,true,'exponat 3.5 1|exponat 5.5 1|display 1 2.4|display 6.5 2.5|stehtisch 5 3.7|theke 1.6 4.35'],
 AGRIMAX:[20,12,true,'exponat 10 7|traverse 10 7|pylon 2 10|pylon 18 10|bar 10 1|tisch 4 2|tisch 16 2|tisch 7 2|tisch 13 2|lounge 4 6|lounge 16 6|theke 10 10|pflanze 2 6|pflanze 18 6|ledwand 10 4|stehtisch 5 10|stehtisch 15 10'],
 TERRABAU:[14,4,false,'exponat 2 1.2|exponat 5 1.2|exponat 8 1.2|tisch 10.4 1.5|tisch 12.6 1.5|prospekt 6 3.4|display 3.5 1|theke 1.4 3.4'],
 LUMEN:[5,4,false,'display 0.6 1 1|exponat 2.2 1.1|stehtisch 4.1 1|theke 1.4 3.5|pylon 4.5 3.5'],
 'PACK&GO':[12,7,true,'exponat 3 3|exponat 6 3|exponat 9 3|display 4.5 1|display 7.5 1|theke 6 6|tisch 1.3 5.5|tisch 10.7 5.5|traverse 6 3']
};
for(const p of D.PROJECTS){const plan=plans[p.brand.name];if(!plan)continue;
 [p.W,p.D,p.cabin]=plan;p.plan=plan[3].split('|').map(x=>{const [cat,u,v,r]=x.split(' ');return [cat,+u,+v,+r||0]});
 if(p.brand.name==='LUMEN'){p.short='20 m² Eckstand mit Batteriespeicher, digitaler Simulation und Stehtisch.';p.brand.c1='#263568';p.brand.c2='#dbff37';p.budget=31000}
 if(p.brand.name==='BRANDT')p.short='Kompakter Beratungsstand mit OP-Leuchte und digitaler Produktinformation.';
 if(p.brand.name==='AGRIMAX')p.short='Offene Landtechnikschau mit Traktormodell, zwei Lounges und zentraler Kaffeebar.';
}
window.EXT.push(A=>{
 const {P,V3,HOOK,esc,nf,eur}=A;
 const modal=(title,html)=>{const d=document.createElement('dialog');d.className='spDetail';d.innerHTML=`<div class="spHead"><h2>${esc(title)}</h2><button class="btn" aria-label="Schließen">×</button></div>${html}`;document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.onkeydown=e=>e.stopPropagation();d.showModal();return d};A.detail=modal;
 const lm=document.querySelector('#lm');lm.setAttribute('aria-haspopup','dialog');
 lm.onclick=()=>{
 const lp=A.LP||A.planLoad();
 const bar=(label,used,total,unit,places=1)=>`<div class="spMeter"><b>${label} · ${nf(100*used/total,1)} %</b><span>${nf(used,places)} / ${nf(total,places)} ${unit}</span><progress max="${total}" value="${used}"></progress><small>${nf(Math.abs(total-used),places)} ${unit} ${used>total?'über Kapazität':'frei'}</small></div>`;
 const d=modal('Fahrzeugauslastung',`<p>${esc(A.cur().customer)} · ${A.S.modelled?'Aktueller Ladeplan':'Vorläufige Modellrechnung'} · ${lp.boxes.length} Packstücke</p>`+lp.loads.map((l,i)=>`<article><h3>${i+1} / ${lp.loads.length} · ${esc(l.V.name)}</h3>${bar('Nutzlast',l.kg,l.V.kg,'kg',0)}${bar('Volumen',l.vol,l.V.L*l.V.B*l.V.H,'m³')}${bar('Belegte Länge',l.lm,l.V.L,'m',2)}<details><summary>${l.placed.length} Packstücke</summary>${l.placed.map(p=>`<div>${esc(p.label)} #${p.n} · ${nf(p.kg)} kg</div>`).join('')}</details></article>`).join('')+`<p>${lp.boxes.length-lp.loads.reduce((s,l)=>s+l.placed.length,0)} Packstücke unverladen · Restvolumen kann verteilt sein.</p><a class="btn pri" href="#logistik">Zum 3D-Ladeplan</a>`);d.querySelector('a').onclick=()=>d.close()
 };
 function drill(k,title){
 const all=A.projects(),active=all.filter(p=>['planung','abwicklung'].includes(p.status)),fin=all.filter(p=>p.status==='fertig');
 const row=(p,val)=>`<button class="spRow" data-open="${p.id}"><span><strong>${esc(p.customer)}</strong><br><small>${p.id} · ${esc(A.fairOf(p).name)} · ${p.W*p.D} m² · ${esc(p.pl)} · ${D.STATUS.find(x=>x[0]===p.status)[1]}</small></span><b>${val} ›</b></button>`;
 let html;
 if(k===3){const peak=A.crewTable(A.weeksFrom(A.d0(D.TODAY),16)).sort((a,b)=>b.util-a.util)[0];html=`${nf(peak.tot,1)} von ${peak.cap} Personentagen`+peak.need.map(([p,t])=>row(p,nf(t,1)+' PT')).join('')}
 else if(k===4)html=A.invConflicts().map(c=>`<h3>${esc(D.CAT[c.cat]?.name||c.cat)} · Bedarf ${c.need} / Bestand ${c.have}</h3>`+row(c.a,'Öffnen')+row(c.b,'Öffnen')).join('')||'Keine Konflikte';
 else{const [list,calc,fmt,caption]=({
 '-4':[active,p=>p.offer,eur,'Projekte in Planung und Abwicklung'],
 '-3':[active,p=>p.offer,eur,'Auftragswerte'],
 '-2':[fin,p=>100*(p.offer-p.costAct)/p.offer,n=>nf(n,1)+' %','Deckungsbeitrag je Projekt'],
 '-1':[fin,p=>p.rating,n=>nf(n,1)+' / 5','Bewertungen'],
 0:[active,p=>p.offer,eur,'Auftragswerte'],1:[active,p=>p.offer-p.costPlan,eur,'Auftragswert abzüglich Plankosten'],
 2:[all.filter(p=>p.status==='neu'),p=>p.budget*(p.prob||.5),eur,'Budget × Abschlusswahrscheinlichkeit'],5:[all.filter(p=>p.status!=='neu'),p=>A.metrics(p).co2,n=>nf(n)+' kg','CO₂ für Hin- und Rückfahrt']})[k];
 const mean=k===-2||k===-1;html=`<p>${caption} · ${mean?'Mittelwert':'Summe'} ${fmt(list.reduce((t,p)=>t+calc(p),0)/(mean?list.length:1))}</p>`+list.sort((a,b)=>calc(b)-calc(a)).map(p=>row(p,fmt(calc(p)))).join('')}
 const d=modal(title,html);d.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{d.close();A.openProject(b.dataset.open,'prozess')})
 }
 A.businessUpdate=()=>{if(!['start','cockpit'].includes(A.S.step))return;
 document.querySelector('#panel .big')?.querySelectorAll(':scope > div').forEach((el,i)=>{el.setAttribute('role','button');el.tabIndex=0;el.onclick=()=>drill(i-(A.S.step==='start'?4:0),el.querySelector('small').textContent);el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();el.click()}}})};
 for(const k of ['anfrage','konzept','zuteilung','ifc','anpassung']){
 const old=P[k];P[k]=s=>{const p=A.cur(),b=A.S.brand;if(p.main)return old(s);
 return A.head(s)+`<h2>${esc(p.customer)}</h2><p class="lead">${esc(p.short)}</p><p>${esc(A.fairOf(p).name)} · ${esc(p.type)} · ${p.W} × ${p.D} m</p>`+({
 anfrage:`<h2>Kundenbriefing</h2>${esc(b.sub)} · ${eur(p.budget)} Richtbudget<br><a href="#briefing" class="btn pri">Briefing prüfen</a>`,
 konzept:`<h2>${esc(clientDesign(b).headline)}</h2>${A.logoSVG(b.logo,b)}<p>${[...new Set(A.S.items.map(i=>D.CAT[i.cat].name))].map(esc).join(' · ')}</p>`,
 zuteilung:'Standfläche laut Projektplanung. Hallenzuteilung für dieses Beispiel offen.',
 ifc:'Für diese Messe liegen keine IFC-Hallendaten vor. Das Modell zeigt die geplante Fläche.',
 anpassung:'Bei geänderter Standfläche Positionen im 3D-Modell prüfen. <a class="btn" href="#grob">Layout bearbeiten</a>'})[k]+A.foot(s)}
 }
 const z=V3.zuteilung;V3.zuteilung=()=>A.cur().main?z():{};
});
})();
