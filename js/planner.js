/* Planmaße in Metern. Flächen beziehen sich auf die gedrehten Katalogrechtecke. */
window.createPlanner = A => {
  const { $, fp, dims, obstacles, nf, toast }=A, CAT=window.D.CAT;
  const state={measure:false,heat:false,snap:true,explode:false,walk:false,cargo:false};
  const get=()=>A.S, clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const rects=(items,skip)=>obstacles().concat(items.filter(i=>i.uid!==skip&&!CAT[i.cat].hang).map(fp));
  const distance=(x,z,r)=>Math.hypot(Math.max(0,r.x0-x,x-r.x1),Math.max(0,r.z0-z,z-r.z1));
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.classList.add('ruler','dimensions');$('#vp').append(svg);
  const info=document.createElement('div');info.id='spaceKey';$('#stage').append(info);
  const map=document.createElement('canvas'),ctx=map.getContext('2d');
  const hud=$('#hud');
  const fitKey=()=>{info.style.bottom=(hud.offsetHeight+17)+'px'};
  new ResizeObserver(fitKey).observe(hud);
  let view,layer,selected,lines=[],lastStep='',history=[],walkPad,guide=[];
  const load=()=>A.LP.loads[get().loadIdx||0]||A.LP.loads[0];
  function heat(items){
    const {W,D}=get().stand,rs=rects(items),w=Math.ceil(W*10),h=Math.ceil(D*10);
    map.width=w;map.height=h;
    const pixels=ctx.createImageData(w,h),colors=[[34,46,66],[230,77,65],[255,182,57],[25,184,157]];
    let free=0,wide=0;
    for(let i=0;i<w*h;i++){
      const x=(i%w+.5)*W/w,z=(Math.floor(i/w)+.5)*D/h;
      let d=Math.min(x,W-x,z,D-z);
      for(const r of rs)d=Math.min(d,distance(x,z,r));
      const band=d<=0?0:d<.45?1:d<.75?2:3;
      if(band)free++;if(band===3)wide++;
      pixels.data.set([...colors[band],255],4*i);
    }
    ctx.putImageData(pixels,0,0);
    info.innerHTML='<b>Frei ≈ '+nf(free*W*D/(w*h),1)+' m²</b> · davon '+nf(wide*W*D/(w*h),1)+' m² mit ≥ 75 cm Radius<br>Freier Radius <i></i> &lt;45 <i></i> 45–74 <i></i> ≥75 cm · Planwerte';
    info.title='Abstand zur nächsten Stellfläche oder Standgrenze im 10-cm-Raster. Keine Prüfung von Fluchtwegen.';
    if(!layer){
      const texture=new THREE.CanvasTexture(map);texture.encoding=THREE.sRGBEncoding;
      layer=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.MeshBasicMaterial({map:texture,transparent:true,opacity:.83,depthWrite:false,toneMapped:false}));
      layer.rotation.x=-Math.PI/2;layer.position.set(W/2,(get().podest?.1:0)+.017,D/2);
      layer.raycast=()=>{};view.world.add(layer);
    }
    layer.material.map.needsUpdate=true;
  }
  function dimensions(items,it){
    lines=[];if(!state.measure)return;
    const {W,D}=get().stand,y=(get().podest?.1:0)+.045;
    const line=(x,z,X,Z,h=0,base=y)=>{
      const len=Math.hypot(X-x,Z-z,h);
      if(len>.009)lines.push([[x,base,z],[X,base+h,Z],nf(len,2)+' m']);
    };
    if(!it){line(0,D+.24,W,D+.24);line(W+.24,0,W+.24,D);return}
    const {x0,x1,z0,z1}=fp(it),c=CAT[it.cat],base=c.hang?(it.y||4.6)-.15:y;
    line(x0,z1,x1,z1,0,base);line(x1,z0,x1,z1,0,base);line(x1,z1,x1,z1,it.h||c.h,base);
    if(c.hang)return;
    let left=0,right=W,back=0,front=D,lz=it.z,rz=it.z,bx=it.x,fx=it.x;
    for(const r of rects(items,it.uid)){
      if(r.z0<z1&&r.z1>z0){
        if(r.x1<=x0&&r.x1>left){left=r.x1;lz=clamp(it.z,r.z0,r.z1)}
        if(r.x0>=x1&&r.x0<right){right=r.x0;rz=clamp(it.z,r.z0,r.z1)}
      }
      if(r.x0<x1&&r.x1>x0){
        if(r.z1<=z0&&r.z1>back){back=r.z1;bx=clamp(it.x,r.x0,r.x1)}
        if(r.z0>=z1&&r.z0<front){front=r.z0;fx=clamp(it.x,r.x0,r.x1)}
      }
    }
    if(x0>left)line(left,lz,x0,lz);
    if(x1<right)line(x1,rz,right,rz);
    if(z0>back)line(bx,back,bx,z0);
    if(z1<front)line(fx,z1,fx,front);
  }
  function project(){
    if(!view||(!lines.length&&!guide.length)){svg.replaceChildren();return}
    const w=svg.clientWidth,h=svg.clientHeight,used=[];
    const xy=a=>{const p=new THREE.Vector3(...a).project(view.cam);return [(p.x+1)*w/2,(1-p.y)*h/2,p.z]};
    let html='';
    for(const [a,b,t] of [...lines,...guide]){
      const [x,y,z]=xy(a),[X,Y,Z]=xy(b);
      if(Math.abs(z)>1||Math.abs(Z)>1)continue;
      const path='M'+x+' '+y+' L'+X+' '+Y;
      if(!t){html+='<path d="'+path+'" stroke="#07fbd3" stroke-width="2" stroke-dasharray="6 3"/>';continue}
      let u=clamp((x+X)/2,34,w-34),v=(y+Y)/2;
      if(v<0||v>h)continue;
      const mid=v;
      for(const offset of [0,-24,24,-48,48,-72,72,-96,96]){
        v=mid+offset;
        if(v>10&&v<h-10&&!used.some(([i,j])=>Math.abs(i-u)<64&&Math.abs(j-v)<23))break;
      }
      if(v!==mid)html+='<path d="M'+u+' '+mid+' V'+v+'" stroke="#122238" stroke-dasharray="2 2"/>';
      used.push([u,v]);
      html+='<path d="'+path+'" stroke="#14273d" stroke-width="4"/><path d="'+path+'" stroke="#ffd476" stroke-width="2"/>';
      for(const [i,j] of [[x,y],[X,Y]])html+='<circle cx="'+i+'" cy="'+j+'" r="3" fill="#ffbe47" stroke="#13243a"/>';
      html+='<g transform="translate('+u+' '+v+')"><rect x="-30" y="-10" width="60" height="20" rx="5" fill="#102238"/><text y="4" fill="white" text-anchor="middle" font-size="12" font-weight="600">'+t+'</text></g>';
    }
    svg.innerHTML=html;
  }
  function align(uid,pos,alt){
    guide=[];
    const {items,stand:{W,D}}=get(),it=items.find(i=>i.uid===uid);
    if(!it)return;
    if(state.snap&&!alt){
      const [w,d]=dims(it),rs=rects(items,uid);
      for(const [k,size,max] of [['x',w,W],['z',d,D]]){
        let diff=.106,best=pos[k],axis;
        const test=(a,b)=>{if(Math.abs(a-pos[k])<diff){diff=Math.abs(a-pos[k]);best=a;axis=b}};
        for(const [lo,hi] of [[0,max],...rs.map(r=>[r[k+'0'],r[k+'1']])]){
          test((lo+hi)/2,(lo+hi)/2);
          for(const edge of [lo,hi])for(const sign of [-1,1])test(edge+sign*size/2,edge);
        }
        if(axis!==undefined){
          pos[k]=best;guide.push(k==='x'?[[axis,.16,0],[axis,.16,D]]:[[0,.16,axis],[W,.16,axis]]);
        }
      }
    }
    const moved={...it,x:pos.x,z:pos.z},list=items.map(i=>i===it?moved:i);
    dimensions(list,moved);if(state.heat)heat(list);
  }
  function improve(){
    const {items,stand:{W,D}}=get();
    const candidates=items.filter(i=>!CAT[i.cat].hang&&(!get().sel||get().sel===i.uid));
    let best=null,delta=.005;
    for(const item of candidates){
      const rest=items.filter(i=>i!==item),rs=rects(rest);
      // Count only points that remain usable without this object.
      const cells=[],w=Math.ceil(W*10),h=Math.ceil(D*10);
      for(let j=0;j<w*h;j++){
        const x=(j%w+.5)*W/w,z=(Math.floor(j/w)+.5)*D/h;
        if(Math.min(x,z,W-x,D-z)>=.75&&rs.every(r=>distance(x,z,r)>=.75))cells.push({x,z});
      }
      function loss(i){
        const f=fp(i);let n=0;
        for(const p of cells){
          const dx=Math.max(0,f.x0-p.x,p.x-f.x1),dz=Math.max(0,f.z0-p.z,p.z-f.z1);
          if(dx*dx+dz*dz<.75*.75)n++;
        }
        return n;
      }
      const baseline=loss(item);
      const minGap=i=>{
        const f=fp(i);
        return Math.min(W-f.x1,D-f.z1,...rs.map(r=>Math.hypot(Math.max(0,r.x0-f.x1,f.x0-r.x1),Math.max(0,r.z0-f.z1,f.z0-r.z1))));
      };
      const previousGap=minGap(item);
      function score(i){
        if(A.hit(i,rest))return -10;
        const f=fp(i);
        const ds=rs.map(r=>Math.hypot(Math.max(0,r.x0-f.x1,f.x0-r.x1),Math.max(0,r.z0-f.z1,f.z0-r.z1)));
        ds.push(W-f.x1,D-f.z1);
        const gained=baseline-loss(i);
        if(gained<0||minGap(i)<previousGap-.00001)return -10;
        return gained*.012+ds.reduce((s,d)=>s+Math.min(.95,d),0)-.38*Math.hypot(i.x-item.x,i.z-item.z);
      }
      const old=score(item);
      for(let x=-8;x<=8;x++)for(let z=-8;z<=8;z++){
        const next={...item,x:item.x+x/10,z:item.z+z/10},gain=score(next)-old;
        if(gain>delta){delta=gain;best={item,next}}
      }
    }
    if(!best)return toast('Keine bessere Position im Suchbereich gefunden.');
    Object.assign(best.item,best.next);get().sel=best.item.uid;state.measure=true;
    A.changed('Platzoptimierung');toast(A.esc(CAT[best.item.cat].name)+' neu platziert · Rückgängig zum Vergleichen');
  }
  function cargoMove(i,p){
    const L=load(),b=L.placed[i],x=+(p.x-b.l/2).toFixed(3),z=+(p.z-b.w/2).toFixed(3);
    const old=L.placed,next=old.map((q,j)=>i===j?{...q,x,z}:{...q});
    const msg=PACK.validateMove(next,L.V,get().deck,i);
    if(!msg){history.push([L,old]);history=history.slice(-32);L.placed=next;Object.assign(L,PACK.analyse(next,L.V));}
    A.render();toast(msg||'Packstück verschoben · Freies Heck '+nf(L.V.L-L.lm,2)+' m');
  }
  function reset(){
    layer?.material.map.dispose();layer?.material.dispose();layer=null;
    guide=[];lines=[];svg.replaceChildren();info.innerHTML='';walkPad?.remove();
    if(view&&state.walk){view.ctl.enabled=true;state.walk=false;view.ctl.target.copy(view.target);view.cam.position.copy(view.eye);view.ctl.update()}
    view=null;
  }
  function move(side,forward){
    if(!state.walk)return;
    const {cam,ctl}=view,dir=cam.getWorldDirection(new THREE.Vector3());dir.y=0;dir.normalize();
    const offset=new THREE.Vector3(-dir.z,0,dir.x).multiplyScalar(side).addScaledVector(dir,forward);
    const pt=cam.position.clone().add(offset),{W,D}=get().stand;
    if(pt.x<-.5||pt.x>W+3||pt.z<-.5||pt.z>D+4||rects(get().items).some(r=>distance(pt.x,pt.z,r)<.19))return;
    cam.position.copy(pt);ctl.target.add(offset);view.redraw();
  }
  function turn(dx,dy){
    const {cam,ctl}=view;
    const angle=new THREE.Euler().setFromQuaternion(cam.quaternion,'YXZ');
    angle.y-=dx*.006;angle.x=clamp(angle.x-dy*.006,-1.15,1.15);angle.z=0;
    cam.quaternion.setFromEuler(angle);
    ctl.target.copy(cam.position).add(cam.getWorldDirection(new THREE.Vector3()));view.redraw();
  }
  function walk(){
    const {cam,ctl}=view,{W,D}=get().stand;
    view.eye=cam.position.clone();view.target=ctl.target.clone();ctl.enabled=false;
    cam.position.set(W*.48,1.65+(get().podest?.1:0),D+2);
    ctl.target.set(W/2,1.4,D/2);cam.lookAt(ctl.target);view.redraw();
    walkPad=document.createElement('div');walkPad.className='seg walkPad';
    for(const [t,x,z] of [['←',-.2,0],['↑',0,.2],['↓',0,-.2],['→',.2,0]]){
      const b=document.createElement('button');b.textContent=t;b.onclick=()=>move(x,z);walkPad.append(b)
    }
    $('#stage').append(walkPad);$('#hud').innerHTML='<div class="readout">Rundgang · Ziehen zum Umsehen · WASD / Pfeile · Esc</div>';
  }
  const keys={w:[0,.18],a:[-.18,0],s:[0,-.18],d:[.18,0],arrowup:[0,.18],arrowleft:[-.18,0],arrowdown:[0,-.18],arrowright:[.18,0]};
  document.addEventListener('keydown',e=>{
    if(!state.walk||e.target.matches('input,textarea,select')||e.ctrlKey||e.altKey)return;
    const step=keys[e.key.toLowerCase()];
    if(step){e.preventDefault();move(...step)}
    if(e.key==='Escape'){e.stopImmediatePropagation();A.build3d()}
  },true);
  function mount(v){
    view=v;
    if(history.length&&(!A.LP||!A.LP.loads.includes(history.at(-1)[0])))history=[];
    if(lastStep!==get().step){state.explode=false;state.cargo=false;lastStep=get().step}
    const truck=v.spec.view==='truck',tools=document.createElement('div');
    tools.className='seg planTools';
    const button=(key,title,tip,action,disabled=false)=>{
      const b=document.createElement('button');b.textContent=title;b.title=tip;
      if(key)b.setAttribute('aria-pressed',!!state[key]);
      b.disabled=disabled;b.setAttribute('aria-disabled',disabled);
      b.onclick=action||(()=>{state[key]=!state[key];A.build3d()});tools.append(b);return b;
    };
    $('#vtools').append(tools);
    if(truck){
      fitKey();
      const L=load(),locked=get().loadStep!=null&&get().loadStep<L.placed.length;
      button('cargo','Umladen','Im vollständigen Ladeplan Packstücke ziehen',null,locked);
      button(null,'Zurück','Letzte Verschiebung zurücknehmen',()=>{
        L.placed=history.pop()[1];Object.assign(L,PACK.analyse(L.placed,L.V));A.render()
      },locked||history.at(-1)?.[0]!==L);
      if(state.cargo&&!locked){v.spec.cargo=true;info.textContent='Ziehen · 5 cm Raster · Heck frei '+nf(L.V.L-L.lm,2)+' m · Neuplanung verwirft Änderungen'}
      return;
    }
    const toggle=k=>()=>{state[k]=!state[k];if(k==='explode'&&state[k]){state.heat=false;state.measure=false}else state.explode=false;A.build3d()};
    button('measure','Maßlinien','Stand oder ausgewähltes Objekt bemaßen',toggle('measure'));
    button('heat','Heatmap','Freie Bodenfläche auswerten',toggle('heat'));
    if(v.spec.edit){
      button('snap','Einrasten','Kanten und Mittellinien · Alt für Raster');
      button(null,'Optimieren','Eine Position verbessern · Auswahl bevorzugt',improve,state.explode);
    }
    const wb=button('walk','Rundgang','Auf Augenhöhe durch den Stand gehen',()=>{
      if(state.walk||state.explode||state.heat||state.measure){
        const exit=state.walk;state.explode=state.heat=state.measure=false;A.build3d();if(exit)return;
      }
      A.V.stopMeasure();state.walk=true;walk();
      $('#vtools .walkButton').setAttribute('aria-pressed','true');
    });wb.classList.add('walkButton');
    button('explode','Explosion','Bauteile nach Montagephase auffächern',toggle('explode'));
    if(state.explode){
      v.spec.edit=false;
      for(const g of v.pick){
        const it=get().items.find(i=>i.uid===g.userData.uid);if(!it)continue;
        const h=CAT[it.cat].ph*.35;
        const start=g.position.clone();g.position.y+=h;
        g.position.x+=(it.x-v.spec.W/2)*.24;g.position.z+=(it.z-v.spec.D/2)*.24;
        const link=new THREE.Line(new THREE.BufferGeometry().setFromPoints([start,g.position]),new THREE.LineDashedMaterial({color:0xe37828,dashSize:.1,gapSize:.07}));
        link.computeLineDistances();v.world.add(link);
      }
      info.textContent='Montagephasen · gestrichelte Linien zeigen die Einbauposition';v.redraw();return;
    }
    selected=get().items.find(i=>i.uid===get().sel);
    dimensions(get().items,selected);if(state.heat)heat(get().items);v.redraw();
  }
  return {mount,reset,project,align,cargoMove,state,turn};
};
