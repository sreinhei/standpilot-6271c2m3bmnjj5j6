(()=>{
const a={logo:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+CiA8cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHJ4PSIxNSIgZmlsbD0iIzEwMWMyYyIvPgogPHBhdGggZmlsbD0iI2ZmNjQyYiIgZD0iTTcgMTkgMzIgNmwyNSAxMy0xMiA2LTEzLTctMTMgN3YxNWwtMTIgNloiLz4KIDxwYXRoIGZpbGw9IiNmZmFjNTkiIGQ9Im03IDE5IDEyIDZ2MTVMNyA0NloiLz4KIDxwYXRoIGZpbGw9IiNmZmYiIGQ9Im0xMCA0OSAxMi02IDEwIDUgMTMtN1YyOGwxMi02djI1TDMyIDU5WiIvPgogPHBhdGggZmlsbD0iIzVjZTRjNSIgZD0ibTIwIDM5IDIyLTE2LTUgMjEtNS04WiIvPgo8L3N2Zz4NCg=='};
const style=document.createElement('style');
style.textContent=`
.ppStart,.rail a.ppStart{background:#101c2c!important;color:white!important}
dialog.pp{width:100vw;height:100dvh;max-width:none;max-height:none;border:0;margin:0;padding:0;background:white;color:#444;font:400 clamp(16px,1.3vw,23px)/1.52 Geist,Arial}
.pp[open]{display:grid;grid-template-rows:80px minmax(0,1fr) 68px}
.pp>div{display:flex;align-items:center;justify-content:space-between;padding:0 4vw;gap:12px}
.pp img{max-width:100%}.pp>div img{width:175px;height:60px;object-fit:contain}
.pp section{display:grid;grid-template-columns:42% 58%;overflow:auto;background:#f2f1f0}
.pp article{padding:3vw 4vw;align-self:center}
.pp h1{font:300 clamp(30px,3.2vw,66px)/1.08 Geist,Arial;letter-spacing:-.03em;color:#101c2c;margin:16px 0 24px}
.pp p{margin:0 0 1em;color:#444;font:inherit}.pp strong{color:#c23c00}
.pp small,.pp a{font-size:.77em;color:#666;line-height:1.45}
.pp figure{margin:0;position:relative;min-height:320px;background:#282625;overflow:hidden}
.pp figure img,.pp canvas{display:block;width:100%;height:100%;object-fit:contain;position:absolute;inset:0}
.pp figure.cover img{object-fit:cover}.pp figure span{position:absolute;bottom:0;left:0;padding:10px 18px;font-size:14px;color:#fff;background:#000a;pointer-events:none}
.pp button{height:42px;width:108px;padding:0;border:1px solid #ccc;font:700 15px Geist,Arial;color:#101c2c;background:white;cursor:pointer}
.pp button:hover,.pp button.active{background:#101c2c;color:white}.pp button:disabled{opacity:.35}
.pp nav{display:flex;gap:6px;align-items:center}.pp nav b{width:68px;text-align:center;font-size:16px}
.pp dl{font-size:.9em;display:grid;grid-template-columns:1fr 1.3fr;border-block:1px solid #ccc;padding:12px 0;margin:16px 0}
.pp dd{margin:0;text-align:right;font-weight:700}
.pp progress{width:28%;accent-color:#101c2c;height:5px}
@media(max-width:850px){.pp section{display:flex;flex-direction:column}.pp figure{order:-1;min-height:42vh}.pp article{padding:5vw}.pp progress{display:none}.pp button{width:76px;font-size:13px}.pp nav b{width:40px}.pp>div{gap:4px;padding:0 2vw}.pp nav{gap:2px}.pp>div:last-child{flex-wrap:wrap;justify-content:center}.pp[open]{grid-template-rows:64px minmax(0,1fr) 98px}}
`;
document.head.append(style);
const slides=[
['bakery','StandPilot Messebau   /   Beispielstudio','Was sollen Besucher an Ihrem Stand tun?','Probieren, eine Maschine verstehen oder in Ruhe verhandeln? Drei fiktive Messeauftritte zeigen, wie aus diesen Zielen ein Grundriss wird.'],
['heat','Darmstadt   /   Demo-Unternehmen','Von der ersten Skizze bis zur Montage','Ein Team aus Architektur, Lichtplanung und Messebau. Schon im Entwurf sehen Sie, wo Ihr Produkt auffällt und wie Gäste vom Gang ins Gespräch finden.<br><br><small>Alle Firmen, Projekte und Zahlen in dieser Präsentation sind erfunden.</small>'],
['bakery','Gastronomie-Fachmesse   /   Beispielprojekt','Backwaren zum Probieren','<strong>Probieren am Gang, beraten im Hintergrund.</strong> Mobile Backwarenstände laden zur Kostprobe ein. Ein farbiger Ring markiert den Treffpunkt schon von Weitem. Hinter den Theken bleibt Platz fürs Gespräch.','',122,'120–180','10–14','3–4'],
['heat','Fachmesse Thermoprozesstechnik   /   Beispielprojekt','Hitze sichtbar machen','<strong>Zwei leuchtende Ringe</strong> greifen das Glühen der Öfen auf. Die Maschinen rahmen die Mitte ein. Dort können sich die Besucher mit dem Fachteam zusammensetzen.','',195,'200–320','14–20','4–6'],
['rail','Fachmesse Verkehrstechnik   /   Beispielprojekt','Eine U-Bahn-Station in der Halle','<strong>Drei Bögen und verbindende Lamellen</strong> zitieren eine Tunnelröhre. Sie führen die Besucher entlang der Exponate und lassen den Stand von der Seite einsehbar.','',218,'250–400','16–24','5–7'],
['rail','Ihr nächster Messeauftritt','Was bringen Sie zur Messe mit?','<strong>01</strong> Messe, Standfläche und offene Seiten<br><br><strong>02</strong> Ihr wichtigstes Exponat und die gewünschte Besucheraktion<br><br><strong>03</strong> Budgetrahmen und Zeitplan<br><br>Mit diesen Angaben entsteht im StandPilot die erste Raumaufteilung, inklusive Logistik und Kosten.']
];

function model(el,id){
 const T=window.THREE,r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),c=new T.PerspectiveCamera(36,1,.1,120),ctrl=new T.OrbitControls(c,r.domElement);
 el.replaceChildren(r.domElement);el.insertAdjacentHTML('beforeend','<span>3D-Konzeptstudie · Ziehen zum Drehen · Mausrad zum Zoomen</span>');
 s.background=new T.Color(0xe4e1dc);s.add(new T.HemisphereLight(0xfffaf3,0x9396a4,1.25));const sun=new T.DirectionalLight(0xffefd7,1.08);sun.position.set(6,14,7);s.add(sun);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14});sun.shadow.mapSize.set(2048,2048);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
 const white=0xfefdfa,grey=0x333333,orange=0xff6017;
 function mesh(geo,color,x,y,z){const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,side:T.DoubleSide}));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;s.add(m);return m}
 const box=(x,y,z,w,h,d,col=white)=>mesh(new T.BoxGeometry(w,h,d),col,x,y,z);
 const disk=(x,y,z,rad,h,col)=>mesh(new T.CylinderGeometry(rad,rad,h,64),col,x,y,z);
 const ring=(x,col)=>{mesh(new T.CylinderGeometry(2.15,2.15,1,80,1,true),col,x,5,0);mesh(new T.TorusGeometry(2.13,.08,12,80),orange,x,4.52,0).rotation.x=Math.PI/2};
 function table(x,z){disk(x,.77,z,.62,.08,white);disk(x,.38,z,.08,.76,grey);for(let i=0;i<4;i++){const a=i*Math.PI/2,u=Math.cos(a),v=Math.sin(a);disk(x+u,.47,z+v,.26,.09,white);disk(x+u,.23,z+v,.045,.45,grey);box(x+1.23*u,.72,z+1.23*v,.46,.5,.065).rotation.y=Math.PI/2-a}}
 const w=id==='bakery'?12:16,d=id==='bakery'?10:13;
 box(0,-.12,0,w,.24,d,id==='bakery'?0x998878:0xcac6c0);
 if(id==='bakery'){
 ring(0,orange);box(0,2.4,-4.8,12,4.8,.24,orange);box(3.9,1.9,-2.7,4,3.8,4,grey);box(-5.8,2,-2,.25,4,6,orange);
 for(const [x,z] of [[-3.7,1],[0,3],[3.6,1]]){box(x,.62,z,3,1,1,grey);for(const n of [-1,1]){box(x+n*1.35,1.52,z,.07,.95,.07,grey);disk(x+n*1.2,.43,z+.53,.43,.09,orange).rotation.x=Math.PI/2}box(x,2,z,3,.14,1.2,grey);for(let j=-4;j<=4;j++)disk(x+j*.29,1.2,z,.135,.14,0xdfa453)}
 table(-3,-2);table(0,-2)
 }else if(id==='heat'){
 for(const n of [-1,1]){ring(n*4,white);box(n*3,2,-5,5,4,1,grey);box(n*3,3,-4.48,5,1.3,.1,orange);for(const z of [-3,0,3]){table(n*2,z);box(n*6.6,1,z,1.9,2,2,n>0?0xc1cf29:grey);disk(n*6.6,2.15,z,.65,.3,grey)}}
 box(0,.62,5,7,1.24,1);box(0,1.25,5,7,.05,1,grey)
 }else{
 for(const x of [-6,0,6]){mesh(new T.TorusGeometry(5,.37,12,80,Math.PI),white,x,0,0).rotation.y=Math.PI/2}
 for(let i=1;i<17;i++){const t=i*Math.PI/18;box(0,5*Math.sin(t),5*Math.cos(t),12,.065,.09)}
 box(7.5,2.6,0,.4,5.2,11,grey);box(0,1.9,-5.7,13,3.8,.3);box(0,3,-5.48,13,.4,.15,orange);
 for(let x=-5;x<=5;x+=2.5){box(x,.55,3,1.5,1.1,1);box(x,1.26,3,.85,.32,.6,grey);table(x,-2)}
 }
 ctrl.target.set(0,2,0);ctrl.maxPolarAngle=Math.PI*.49;ctrl.minDistance=5;ctrl.maxDistance=60;
 const draw=()=>r.render(s,c);ctrl.addEventListener('change',draw);
 const obs=new ResizeObserver(()=>{const W=el.clientWidth,H=el.clientHeight;if(!W||!H)return;r.setSize(W,H,false);c.aspect=W/H;c.position.set(12,10,19).multiplyScalar(Math.max(.9,1.42/c.aspect));c.updateProjectionMatrix();ctrl.update();draw()});obs.observe(el);
 return ()=>{obs.disconnect();ctrl.dispose();s.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});r.dispose();r.forceContextLoss()}
}
function show(){
 const dlg=document.createElement('dialog');dlg.className='pp';dlg.setAttribute('aria-label','Kundenpräsentation (Beispiel)');document.body.append(dlg);
 let i=0,dispose;
 dlg.innerHTML=`<div><img src="${a.logo}" alt="StandPilot"><button>Schließen</button></div><section></section><div><nav><button>Foto</button><button>3D-Modell</button></nav><progress max="6"></progress><nav><button>← Zurück</button><b></b><button>Weiter →</button></nav></div>`;
 const [close,photo,view,prev,next]=dlg.querySelectorAll('button');
 function slide(n){dispose?.();dispose=null;i=n;
 const [key,cap,title,text,,area,cost,weeks,days]=slides[i];
 dlg.querySelector('section').innerHTML=`<article><small>${cap}</small><h1>${title}</h1><p>${text}</p>${area?`<strong>Standfläche · ${area} m²</strong><dl><dt>Budget netto</dt><dd>ca. ${cost} T€</dd><dt>Planung</dt><dd>${weeks} Wochen</dd><dt>Montage</dt><dd>${days} Tage</dd></dl><small>Beispielwerte für einen vergleichbaren Neubau ohne Standmiete. Tatsächliche Kosten und Zeiten sind nicht veröffentlicht. Das 3D-Modell illustriert die Gestaltungsidee.</small><br>`:''}</article><figure></figure>`;
 dlg.querySelector('section').scrollTop=0;dlg.querySelector('b').textContent=(i+1)+' / 6';dlg.querySelector('progress').value=i+1;
 prev.disabled=!i;next.disabled=i===5;photo.parentElement.style.visibility='hidden';
 try{dispose=model(dlg.querySelector('figure'),key)}catch(e){dlg.querySelector('figure').innerHTML='<span>3D benötigt WebGL und Three.js. Bitte Internetverbindung prüfen.</span>'}
 }
 close.onclick=()=>dlg.close();prev.onclick=()=>slide(i-1);next.onclick=()=>slide(i+1);
 dlg.onkeydown=e=>{e.stopPropagation();if(e.key==='ArrowRight')next.click();if(e.key==='ArrowLeft')prev.click()};
 dlg.onclose=()=>{dispose?.();dlg.remove()};slide(0);dlg.showModal();
}
if(window.EXT)window.EXT.push(A=>{A.HOOK.act.showcase=show;document.addEventListener('click',e=>{if(e.target.closest('#ppLink')){e.preventDefault();show()}});if(location.hash==='#praesentation-kunden')show()});
else show();
})();
