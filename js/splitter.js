(()=>{
 const main=document.querySelector('#main'),panel=document.querySelector('#panel'),stage=document.querySelector('#stage');
 const bar=document.createElement('div');
 bar.id='splitter';bar.tabIndex=0;bar.role='separator';bar.title='Größe ändern · Doppelklick zum Zurücksetzen';
 bar.setAttribute('aria-controls','panel stage');bar.setAttribute('aria-label','Aufteilung Text und Visualisierung');
 main.insertBefore(bar,stage);
 const narrow=matchMedia('(max-width:900px)');
 let drag=null;
 const limits=()=>narrow.matches?[400,Math.max(620,innerHeight*1.25)]:[330,main.clientWidth-365];
 function sync(){
   const vertical=!narrow.matches,[min,max]=limits();
   bar.setAttribute('aria-orientation',vertical?'vertical':'horizontal');
   bar.setAttribute('aria-valuemin',Math.round(min));bar.setAttribute('aria-valuemax',Math.round(max));
   bar.setAttribute('aria-valuenow',vertical?panel.offsetWidth:stage.offsetHeight);
 }
 function adjust(px){
   const [min,max]=limits(),size=Math.max(min,Math.min(max,px)),key=narrow.matches?'--viewHeight':'--textWidth';
   if(px==null)main.style.removeProperty(key);
   else main.style.setProperty(key,narrow.matches?size+'px':size/main.clientWidth*100+'%');
   sync();
 }
 bar.onpointerdown=e=>{
   if(e.button||!e.isPrimary)return;
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,size:narrow.matches?stage.offsetHeight:panel.offsetWidth};
   bar.setPointerCapture(e.pointerId);main.classList.add('resizing');
 };
 bar.onpointermove=e=>{if(drag?.id===e.pointerId)adjust(drag.size+(narrow.matches?e.clientY-drag.y:e.clientX-drag.x))};
 bar.onlostpointercapture=()=>{drag=null;main.classList.remove('resizing')};
 bar.ondblclick=()=>adjust(null);
 bar.onkeydown=e=>{
   const d=e.shiftKey?60:12,[min,max]=limits(),cur=+bar.getAttribute('aria-valuenow');
   const keys={Home:min,End:max,Enter:null,...(narrow.matches?{ArrowUp:cur-d,ArrowDown:cur+d}:{ArrowLeft:cur-d,ArrowRight:cur+d})};
   if(Object.hasOwn(keys,e.key)){e.preventDefault();e.stopPropagation();adjust(keys[e.key])}
 };
 const observer=new ResizeObserver(sync);observer.observe(panel);observer.observe(stage);addEventListener('resize',sync);sync();
})();
