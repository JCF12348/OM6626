// A read-only view of state already fetched by the console. Never issue a GATT request.
(()=>{
 const by=id=>document.getElementById(id),links=[...document.querySelectorAll('.workspace-links a')];
 // Move the original controls, keeping their live values and input handlers.
 const phone=matchMedia('(max-width: 599px)');
 const tone=document.querySelector('#image-panel .console-tone');
 const actions=document.querySelector('#image-panel .image-action-bar');
 const reset=tone.querySelector('.reset-adjustments-button');
 const desktopLabel=reset.textContent;
 function placeTone(){
  if(phone.matches)actions.before(tone);
  else by('sceneRail').after(tone);
  tone.querySelector('.tone-title').hidden=!phone.matches;
  reset.textContent=phone.matches?'还原默认':desktopLabel;
 }
 phone.addEventListener('change',placeTone);
 placeTone();
 const write=(id,value)=>{const e=by(id);if(e.textContent!==value)e.textContent=value;};
 const trigger=by('ledColorTrigger'),field=by('ledColorField'),pop=by('ledColorPop'),color=by('ledColor');
 const sv=by('ledSv'),hue=by('ledHue'),knob=sv.firstElementChild,rgb=['ledR','ledG','ledB'].map(by);
 let h=240,s=1,v=1;
 function close(){field.classList.remove('open');trigger.setAttribute('aria-expanded','false');}
 function place(){if(!field.classList.contains('open'))return;
  const r=trigger.getBoundingClientRect(),nav=document.querySelector('.app-top-nav').getBoundingClientRect(),gap=8;
  const safeTop=Math.max(0,nav.bottom)+gap,safeBottom=innerHeight-gap;
  if(r.bottom<=safeTop||r.top>=safeBottom){close();return;}
  const row=trigger.closest('.led-controls').getBoundingClientRect();
  const below=safeBottom-row.bottom-gap,above=row.top-gap-safeTop;
  const desired=pop.scrollHeight+2,down=below>=desired||below>=above;
  const available=down?below:above;
  if(available<40){close();return;}
  pop.style.maxHeight=available+'px';
  pop.style.left=Math.max(gap,Math.min(r.left,innerWidth-pop.offsetWidth-gap))+'px';
  pop.style.top=(down?row.bottom+gap:row.top-gap-pop.offsetHeight)+'px';
 }
 function showLed(){
  const c=color.value,values=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)), [r,g,b]=values.map(x=>x/255);
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
  if(d)h=((hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
  s=hi?d/hi:0;v=hi;paintLed(c,values);
 }
 function paintLed(c,values){
  by('ledCtSw').style.background=c;by('ledPip').style.background=c;write('ledCtHex',c);
  rgb.forEach((el,i)=>{if(document.activeElement!==el)el.value=values[i]});
  sv.style.background='linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl('+h+' 100% 50%))';
  knob.style.left=(s*100)+'%';knob.style.top=((1-v)*100)+'%';
  by('ledColorPreset').value=c;
 }
 function send(values,turnOn=false){
  const c='#'+values.map(n=>Math.max(0,Math.min(255,Math.round(n)||0)).toString(16).padStart(2,'0')).join('');
  if(turnOn){pickLed(c);showLed();return;}
  if(color.disabled)return;by('ledMode').value='1';color.value=c;liveLed();
 }
 function hsv(){
  const k=n=>(n+h/60)%6,f=n=>255*(v-v*s*Math.max(0,Math.min(k(n),4-k(n),1)));
  return [f(5),f(3),f(1)];
 }
 for(const [el,select] of [[sv,(x,y)=>{s=x;v=1-y;}],[hue,x=>{h=Math.min(359.9,x*360);if(!s)s=1;if(!v)v=1;}]]) {
  function move(e){const b=el.getBoundingClientRect(),clip=x=>Math.min(1,Math.max(0,x));select(clip((e.clientX-b.left)/b.width),clip((e.clientY-b.top)/b.height));const values=hsv().map(Math.round);send(values);paintLed(color.value,values);}
  el.addEventListener('pointerdown',e=>{if(e.button!==0||color.disabled)return;el.setPointerCapture(e.pointerId);move(e);});
  el.addEventListener('pointermove',e=>{if(el.hasPointerCapture(e.pointerId))move(e);});
 }
 rgb.forEach(e=>{e.addEventListener('input',()=>{if(rgb.every(x=>x.value!=='')){send(rgb.map(x=>+x.value));showLed();}});e.addEventListener('change',()=>{e.value=parseInt(color.value.slice(1+rgb.indexOf(e)*2,3+rgb.indexOf(e)*2),16);});});
 field.querySelectorAll('[data-rgb]').forEach(e=>e.addEventListener('click',()=>{pickLed(e.dataset.rgb);showLed();close();trigger.focus();}));
 trigger.addEventListener('click',()=>{if(field.classList.contains('open')){close();return;}if(trigger.getBoundingClientRect().top<document.querySelector('nav').getBoundingClientRect().bottom+8||trigger.getBoundingClientRect().bottom>innerHeight-8)trigger.scrollIntoView({block:'center',behavior:'instant'});showLed();field.classList.add('open');trigger.setAttribute('aria-expanded','true');place();});
 document.addEventListener('click',e=>{if(!field.contains(e.target))close();});
 field.addEventListener('keydown',e=>{if(e.key==='Escape'){close();trigger.focus();}});
 window.addEventListener('resize',place);window.addEventListener('scroll',place,{passive:true});
 new MutationObserver(()=>{trigger.disabled=color.disabled;if(color.disabled)close();showLed();}).observe(color,{attributes:true,attributeFilter:['disabled','value']});
 function sync(){
  trigger.disabled=color.disabled;showLed();
  const on=!!(tx&&dev?.gatt?.connected),id=reportedPanel,v=galleryVariant();
  by('omOverview').dataset.online=String(on);
  const model=id?inkPanels[id]:omDefault;
  write('console-link-text',on?'已连接':'未连接');by('connStatus').classList.toggle('online',on);write('kpi-conn',on?(by('idInk').textContent||'OM6626'):'—');
  write('kpi-conn-sub',on?(model?.[0]||'OM6626'):'等待连接设备');
  const phys=slotMap?.[1]??caps?.[3],blocks=id&&model?galleryBlocks(id,v):1;
  const n=Math.floor(phys/blocks),map=id?(nativeCatalog?.[0]===id?nativeCatalog:null):slotMap;
  let occupied=0;
  if(on&&Number.isFinite(n)&&(map||(!id&&caps))){for(let i=0;i<n;i++){
   const mask=map?map[(id?galleryOffset(v):2)+(i>>3)]:(i<8?caps[4]:0);if(mask&(1<<(i&7)))occupied++;
  }write('kpi-slots',occupied+' / '+n);write('kpi-slots-sub',id?'当前驱动 · 图片槽':'已存图片 / 总槽位');}
  else {write('kpi-slots','—');write('kpi-slots-sub','等待设备目录');}
  const voltage=on&&by('vbatInk').textContent.match(/[\d.]+\s*V\b/);
  write('kpi-power',voltage?voltage[0]:'—');write('kpi-power-sub',on?by('batteryStatus').textContent:'等待设备读数');
 }
 let scheduled=false;function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;sync();});}}
 const ob=new MutationObserver(schedule);
 for(const id of ['connectInk','idInk','vbatInk','extraInfo','slotGrid','batteryStatus'])ob.observe(by(id),{childList:true,characterData:true,subtree:id!=='slotGrid'});
 function active(){const threshold=document.querySelector('.app-top-nav').getBoundingClientRect().bottom+48;
  let current=links[0],best=-Infinity;for(const link of links){const top=by(link.hash.slice(1)).getBoundingClientRect().top;if(top<=threshold&&top>best){best=top;current=link;}}
  if(scrollY>0&&scrollY+innerHeight>=document.documentElement.scrollHeight-2)current=links[links.length-1];
  else if(location.hash&&links.some(link=>link.hash===location.hash)){
   const target=links.find(link=>link.hash===location.hash);
   const top=by(target.hash.slice(1)).getBoundingClientRect().top;
   if(top>=threshold-56&&top<=threshold)current=target;
  }
  for(const link of links){if(link===current){link.setAttribute('aria-current','location');link.classList.add('on');}else {link.removeAttribute('aria-current');link.classList.remove('on');}}
 }
 const nav=document.querySelector('.app-top-nav');
 new ResizeObserver(()=>{document.documentElement.style.setProperty('--console-nav-height',nav.getBoundingClientRect().height+'px');active();place();}).observe(nav);
 window.addEventListener('hashchange',active);window.addEventListener('scroll',active,{passive:true});window.addEventListener('resize',active);
 document.addEventListener('DOMContentLoaded',()=>{sync();active();});schedule();
})();

// Local display preference only; never redraw or filter image pixels.
(()=>{
 const root=document.documentElement,button=document.getElementById('nightToggle');
 function apply(night){
  root.toggleAttribute('data-night',night);
  button.setAttribute('aria-pressed',String(night));
  button.title=night?'切换到日间模式':'切换到夜间模式';
 }
 apply(root.hasAttribute('data-night'));
 let switching=false;
 button.addEventListener('click',async()=>{
  if(switching)return;
  const night=!root.hasAttribute('data-night');
  try{localStorage.setItem('om-night',night?'1':'0');}catch{}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!document.startViewTransition){
   apply(night);return;
  }
  const r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  const radius=Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)));
  switching=true;
  root.classList.add('night-reveal');
  try{
   const change=document.startViewTransition(()=>apply(night));
   await change.ready;
   root.animate({clipPath:[0,radius].map(size=>'circle('+size+'px at '+x+'px '+y+'px)')},
    {duration:520,easing:'cubic-bezier(.35,0,.2,1)',pseudoElement:'::view-transition-new(root)'});
   await change.finished;
  }catch{apply(night);}
  finally{switching=false;root.classList.remove('night-reveal');}
 });
})();
