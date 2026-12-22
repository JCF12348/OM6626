(() => {
 const host=document.getElementById('themeTools');
 const tip=document.createElement('figure'),caption=document.createElement('figcaption'),img=new Image();
 tip.id='calendarPreview'; tip.hidden=true; img.alt='';tip.append(caption,img);document.body.append(tip);
 let current=null,press=null,timer=0,blocked=null;
 const zoom=document.getElementById('themeZoom');
 try{zoom.checked=localStorage.getItem('om.themeZoom')!=='0';}catch{}
 zoom.onchange=()=>{cancel();hide();blocked=null;try{localStorage.setItem('om.themeZoom',zoom.checked?'1':'0');}catch{}};
 const hit=e=>{
   if(!zoom.checked)return null;
   if(!host.contains(e.target)||!host.dataset.previewPanel)return null;
   return [...host.querySelectorAll('button[data-theme]')].find(b=>{
     if((!Number(b.dataset.theme)&&!host.dataset.previewPanel.startsWith('xl'))||b.hidden||b.textContent==='铅印月历')return false;
     const r=b.getBoundingClientRect();return r.width&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
   });
 };
 function hide(){current=null;tip.hidden=true;}
 function cancel(){clearTimeout(timer);press=null;hide();}
 function thumb(b,panel){
   if(!panel||b.hidden||(!Number(b.dataset.theme)&&!panel.startsWith('xl'))||b.textContent==='铅印月历')return '';
   const clock=host.dataset.clock==='1';
   if(clock&&b.dataset.theme==='0')return '';
   if(host.dataset.gf213==='1'&&(!clock||Number(b.dataset.theme)<=4)){
     return 'assets/calendar/'+(clock?'clock-':'')+panel+'-v313-'+b.dataset.theme.padStart(2,'0')+'.png';
   }
   if(host.dataset.clock==='1'){
     const id=b.dataset.theme;
     const size=id==='5'?panel:panel.replace(/tri$/,'');
     return 'assets/calendar/clock-'+size+'-'+id.padStart(2,'0')+'.png';
   }
   const big=panel.startsWith('xl'),extra420=panel.startsWith('420')&&Number(b.dataset.theme)>=6;
   if(extra420&&!host.dataset.ink420)return '';
   if(extra420&&host.dataset.lion311&&b.dataset.theme==='8')return 'assets/calendar/'+panel+'-v311-08.png';
   const updated=host.dataset.ink420==='281'&&!['7','9'].includes(b.dataset.theme);
   const url='assets/calendar/'+panel+(big?'-v283-':updated?'-v281-':'-')+b.dataset.theme.padStart(2,'0')+'.png'+(extra420?'?v='+host.dataset.ink420:'');
   return url;
 }
 window.syncThemeThumbs=()=>{
   const panel=host.dataset.previewPanel;
   for(const b of host.querySelectorAll('button[data-theme]')){
    const url=thumb(b,panel);
    if(!url){delete b.dataset.thumb;b.style.removeProperty('--thumb');continue;}
    if(b.dataset.thumb!==url){b.dataset.thumb=url;b.style.setProperty('--thumb','url("'+new URL(url,document.baseURI).href+'")');}
   }
 };
 function show(b){
   const panel=host.dataset.previewPanel,url=b?.isConnected&&thumb(b,panel);
   if(!url){hide();return;}
   const big=panel.startsWith('xl');
   if(current===b&&img.getAttribute('src')===url)return;
   const r=b.getBoundingClientRect(),above=r.top-16,below=innerHeight-r.bottom-16;
   const w=big?960:panel.startsWith('213')?250:400,h=big?Number(panel.slice(2)):panel.startsWith('213')?122:300;
   const width=Math.floor(Math.min(big?576:w,innerWidth-32,(Math.max(above,below)-36)*w/h));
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
   const b=e.target.closest('button[data-theme]');
   if(e.defaultPrevented||host.dataset.clock!=='1'||!b)return;
   e.preventDefault();e.stopImmediatePropagation();
   const pick=document.getElementById('clockFace');
   if(!tx||protectedAction||b.hidden||b.disabled)return;
   if(b.dataset.theme==='0'){pick.value='0';switchInk(2);return;}
   if(pick.disabled||b.getAttribute('aria-disabled')==='true')return;
   pick.value=b.dataset.theme;
   pick.dispatchEvent(new Event('change',{bubbles:true}));
 },true);
 window.addEventListener('scroll',cancel,true);window.addEventListener('resize',cancel);window.addEventListener('blur',cancel);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')cancel();});
 new MutationObserver(changes=>{if(changes.some(c=>c.oldValue!==host.getAttribute(c.attributeName)))cancel();})
 .observe(host,{attributes:true,attributeOldValue:true,attributeFilter:['data-preview-panel','data-ink420','data-clock','data-gf213']});
 img.addEventListener('error',hide);
})();
