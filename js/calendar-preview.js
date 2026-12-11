(() => {
 const host=document.getElementById('themeTools');
 const tip=document.createElement('figure'),caption=document.createElement('figcaption'),img=new Image();
 tip.id='calendarPreview'; tip.hidden=true; img.alt='';tip.append(caption,img);document.body.append(tip);
 let current=null,press=null,timer=0,blocked=null;
 const hit=e=>{
   if(!host.contains(e.target)||!host.dataset.previewPanel)return null;
   return [...host.querySelectorAll('button[data-theme]')].find(b=>{
     if(!Number(b.dataset.theme)||b.hidden||b.textContent==='铅印月历')return false;
     const r=b.getBoundingClientRect();return r.width&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
   });
 };
 function hide(){current=null;tip.hidden=true;}
 function cancel(){clearTimeout(timer);press=null;hide();}
 function show(b){
   const panel=host.dataset.previewPanel;if(!b?.isConnected||!panel){hide();return;}
   const url='assets/calendar/'+panel+'-'+b.dataset.theme.padStart(2,'0')+'.png';
   if(current===b&&img.getAttribute('src')===url)return;
   const r=b.getBoundingClientRect(),above=r.top-16,below=innerHeight-r.bottom-16;
   const w=panel.startsWith('213')?250:400,h=panel.startsWith('213')?122:300;
   const width=Math.floor(Math.min(w,innerWidth-32,(Math.max(above,below)-36)*w/h));
   if(width<60){hide();return;}
   current=b;caption.textContent=b.textContent;img.width=width;img.height=Math.round(width*h/w);
   img.src=url;tip.style.width=width+14+'px';tip.hidden=false;
   const box=tip.getBoundingClientRect();
   tip.style.left=Math.max(8,Math.min(innerWidth-box.width-8,r.left+(r.width-box.width)/2))+'px';
   tip.style.top=(above>=box.height?r.top-box.height-8:r.bottom+8)+'px';
 }
 host.addEventListener('pointermove',e=>{
   if(e.pointerType==='mouse'){const b=hit(e);b?show(b):hide();}
 });
 host.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')show(hit(e));});
 host.addEventListener('pointerleave',()=>{if(!press)hide();});
 host.addEventListener('pointerdown',e=>{
   blocked=null;cancel();const b=hit(e);if(!e.isPrimary||e.pointerType==='mouse'||!b)return;
   press={b,id:e.pointerId,x:e.clientX,y:e.clientY};
   timer=setTimeout(()=>{blocked=b;show(b);},450);
 });
 document.addEventListener('pointermove',e=>{
   if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)cancel();
 },true);
 document.addEventListener('pointerup',e=>{if(press?.id===e.pointerId)cancel();},true);
 document.addEventListener('pointercancel',cancel,true);
 host.addEventListener('contextmenu',e=>{if(press||blocked)e.preventDefault();});
 host.addEventListener('click',e=>{
   if(blocked&&e.detail&&blocked.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();}
   blocked=null;hide();
 },true);
 window.addEventListener('scroll',cancel,true);window.addEventListener('resize',cancel);window.addEventListener('blur',cancel);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')cancel();});
 new MutationObserver(changes=>{if(changes.some(c=>c.oldValue!==host.dataset.previewPanel))cancel();})
 .observe(host,{attributes:true,attributeOldValue:true,attributeFilter:['data-preview-panel']});
 img.addEventListener('error',hide);
})();
