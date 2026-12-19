'use strict';
// Per-board, per-driver, per-output photo recipes. Never persist pixels.
globalThis.omStudio=(()=>{
 const $=id=>document.getElementById(id),clamp=(v,max=1,min=0)=>Math.max(min,Math.min(v,max));
 const sections=[
 ['光影与细节','exposure:曝光 high:高光 shadow:阴影 whites:白色阶 blacks:黑色阶 gamma:Gamma clarity:清晰度 sharp:锐化'],
 ['色彩管理','temp:色温 tint:色调 vibrance:自然饱和度 red:红色增强 orange:橙色增强 yellow:黄色增强 blue:蓝灰增强 neutral:中性色保护'],
 ['人像与肤色','scope:识别范围 skinLight:肤色亮度 blush:肤色偏红 honey:肤色偏黄 skinSat:肤色饱和 smooth:肤色平滑 dots:肤色抖动 features:五官保护 shine:高光保护'],
 ['抖动与颗粒','density:颗粒密度 diffusion:误差扩散 luma:亮度抖动 chroma:色彩抖动 low:暗部抖动 bright:高光抖动 flat:平坦保护 edge:边缘保护'],
 ['多色映射','ro:红橙分界 oy:橙黄分界 yw:黄白分界 bg:蓝灰分界 kg:黑灰分界 blend:相邻色混合'],
 ['降噪与过渡','noise:色彩降噪 speck:孤点抑制 soften:渐变平滑']
 ];
 const defaults={gamma:1,scope:50,dots:100,density:50,diffusion:50,luma:50,chroma:50,low:50,bright:50,blend:50};
 const fields=sections.flatMap(([group,line],g)=>line.split(' ').map(pair=>{
  const [k,title]=pair.split(':'),signed='exposure high shadow whites blacks temp tint vibrance red orange yellow blue skinLight blush honey skinSat ro oy yw bg kg'.split(' ').includes(k);
  return {k,title,g,min:k==='gamma' ? .5:signed?-100:0,max:k==='gamma'?2.5:100,step:k==='gamma' ? .05:1,def:defaults[k]??0};
 }));
 const zero=Object.fromEntries(fields.map(f=>[f.k,f.def]));
 const scenes=[
 ['智能默认',{}],['人像',{scope:60,skinLight:8,skinSat:-6,smooth:32,dots:30,features:78,shine:60,flat:36,shadow:7,noise:12}],
 ['风景',{vibrance:14,blue:11,clarity:30,high:-12,shadow:16,soften:7,flat:28,edge:40}],
 ['宠物',{sharp:32,clarity:20,shadow:18,edge:50,neutral:30}],
 ['建筑',{sharp:35,clarity:26,neutral:60,edge:78,blacks:-8}],
 ['国风插画',{temp:4,orange:6,red:5,sharp:25,flat:45,edge:48,dots:10}],
 ['动漫',{flat:80,edge:85,sharp:21,noise:16,vibrance:12,speck:20}],
 ['美食',{temp:5,orange:10,red:5,vibrance:12,high:-10,clarity:19}],
 ['黑白摄影',{shadow:15,blacks:-7,clarity:25,neutral:100}],
 ['文字海报',{sharp:35,whites:20,blacks:-16,flat:100,edge:100}],
 ['经典 · Floyd–Steinberg',{}],
 ['夜景',{shadow:22,high:-18,blacks:-4,clarity:18,noise:22,low:34,neutral:24,shine:45}],
 ['自然写实',{shadow:6,high:-6,clarity:11,neutral:14,dots:60,features:42,flat:16}]
 ];
 const base=['ditherStrength','ditherContrast','ditherBrightness','ditherSaturation'];
 const pct=(x,v)=>x*v/100;
 // Process a new working copy only. The input remains the source for
 // future edits. Zero settings leave the established codec byte-exact.
 function process(src,img,opt){
  const t=opt.studio;if(!t)return;
  const a=src.data,d=img.data,w=img.width,h=img.height;
  const multi=['ink22','factory7'].includes(opt.mode);
  const spatial=t.sharp||t.clarity||t.smooth||t.noise||t.speck||t.soften||t.features||t.flat||t.edge;
  const mask=multi?new Uint8Array(w*h):null;
  const scale=multi?new Float32Array(w*h):null;
  const luma=(s,i)=>.299*s[i]+.587*s[i+1]+.114*s[i+2];
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
   if(!a[i+3])continue;
   const R=a[i],G=a[i+1],B=a[i+2],L=luma(a,i),v=L/255;
   const sat=(Math.max(R,G,B)-Math.min(R,G,B))/255;
   let r=d[i],g=d[i+1],b=d[i+2],Y=luma(d,i);
   let dr=0,dg=0,db=0,far=0,edge=0,n=0,n2=0;
   if(spatial)for(let j=0;j<8;j++){
    const step=j<4?1:3,dir=j%4,dx=dir===0?-step:dir===1?step:0,dy=dir===2?-step:dir===3?step:0;
    if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;
    const q=i+4*(dx+w*dy);if(!a[q+3])continue;
    const delta=L-luma(a,q);
    if(j>=4){far+=clamp(delta,50,-50);n2++;continue;}
    edge=Math.max(edge,Math.abs(delta));
    dr+=R-a[q];dg+=G-a[q+1];db+=B-a[q+2];n++;
   }
   n=n||1;dr/=n;dg/=n;db/=n;
   const near=.299*dr+.587*dg+.114*db;
   const red=clamp((R-G)/90)*clamp((R-B)/80),cool=clamp((B-R)/60);
   const gold=clamp((G-B)/65)*clamp((R-B)/65),orange=gold*clamp((R-G)/42);
   const scope=(t.scope-50)*.65;
   const skin=multi&&R>115-scope&&B>43-scope&&R-G>9-scope*.2&&G-B>1-scope*.2&&R-G<136+scope&&G-B<80+scope&&R-G>(G-B)*.5-scope*.4?
    clamp((G-55+scope)/37)*clamp((R-B-23+scope)/35):0;
   const protect=skin*(1-pct(clamp(edge/62),t.features));
   const shade=(1-v)**2,light=v*v;
   let delta=(Math.pow(Y/255,1/t.gamma)*255-Y)+Y*(2**(t.exposure/100)-1)
    +.8*(t.shadow*(1-v)*4*v*(1-v)+t.high*v*4*v*(1-v))+.64*(t.whites*light**2+t.blacks*shade**2);
   delta+=pct(clamp(near,38,-38),t.sharp)+pct(far/(n2||1),t.clarity);
   const denoise=pct(clamp(1-edge/42),t.soften)+pct(clamp((Math.abs(near)-14)/52),t.speck);
   delta-=near*clamp(denoise);
   const smooth=pct(protect,t.smooth)*clamp(1-edge/58),clean=clamp(t.noise/100+smooth);
   delta-=near*smooth;
   delta+=pct(protect,t.skinLight)*66*(1-pct(light,t.shine));
   // Retain original contrast around brows and lips and recover clipped highlights.
   delta+=pct(skin,t.features)*clamp(near,18,-26)*clamp(edge/40);
   delta-=pct(protect,t.shine)*clamp((Y-155)/70)*Math.max(0,Y-L+8);
   // Recover unadjusted highlight tones as the skin selection widens.
   delta+=protect*scope*(L-Y)/110;
   const chroma=t.vibrance/85*(1-sat)+pct(protect,t.skinSat)-pct(clamp(1-sat*4),t.neutral);
   const color=1-pct(clamp(1-sat*4),t.neutral);
   r+=delta+(r-Y)*chroma-(dr-near)*clean+color*(t.temp*.46+t.tint*.18)+red*t.red*.58+orange*t.orange*.35+protect*t.blush*.52;
   g+=delta+(g-Y)*chroma-(dg-near)*clean-color*t.tint*.4+gold*t.yellow*.51+orange*t.orange*.17-red*t.red*.21+protect*(t.honey*.43-t.blush*.24);
   b+=delta+(b-Y)*chroma-(db-near)*clean-color*(t.temp*.46-t.tint*.18)+cool*t.blue*.65-gold*t.yellow*.26-orange*t.orange*.24-protect*t.honey*.41;
   if(multi){
    g-=red*t.ro*.52+orange*t.oy*.56;
    b-=gold*t.yw*.56;
    const move=-cool*t.bg*.56-shade*t.kg*.64;
    const amount=clamp((t.density/50)*(t.blend/50)*(1+(t.low-50)*shade/50+(t.bright-50)*light/50)
     *(1-pct(clamp(1-edge/25),t.flat))*(1-pct(clamp(edge/64),t.edge)),3);
    scale[i>>2]=amount*(1-skin*(1-t.dots/100));
    mask[i>>2]=Math.round(255*skin);
    r+=move;g+=move;b+=move;
    if(t.blend!==50){
     const f=(50-t.blend)/100;
     r+=f*(r-Y);g+=f*(g-Y);b+=f*(b-Y);
    }
   }
   d[i]=r;d[i+1]=g;d[i+2]=b;
  }
  if(multi)opt.studioMap={mask,scale};
 }
 const dialog=$('inkStudio'),main=$('scenePick'),select=$('studioPick'),alg=$('ditherAlg'),filter=$('tgzFilter'),view=$('proofCanvas');
 let key='',mode='',state={...zero},selected='0',user=[],locked=null,original=false,ready=false,lastSource=null;
 const rows=new Map(),groups=[],status=msg=>$('proofStatus').textContent=msg;
 const nameKey=()=>activeBoard()+'/'+(Number(tx?reportedPanel:offlinePanel)||0)+'/'+$('ditherMode').value;
 const allowed=(el,value)=>[...el.options].some(o=>o.value===value&&!o.disabled&&!o.hidden);
 const recipe=()=>({schema:'om-photo/1',key,values:{...state},basic:base.map(id=>+$(id).value),algorithm:alg.value,filter:filter.value,solid:globalThis.omTune?.current()});
 function validate(p){
  const fits=(x,f)=>Number.isFinite(x)&&x>=+f.min&&x<=+f.max;
  if(!p||p.schema!=='om-photo/1'||p.key!==key||!allowed(alg,p.algorithm)||!allowed(filter,p.filter)||
   !Array.isArray(p.basic)||p.basic.length!==4||base.some((id,i)=>!fits(p.basic[i],$(id)))||
   fields.some(f=>!fits(p.values?.[f.k],f))||p.solid&&omXLCodec.tuneSpec.some(([k,,,min,max])=>!fits(p.solid[k],{min,max})))throw Error('驱动、模式不符或参数超出范围');
  return p;
 }
 function persist(){
  if(!ready)return;
  try{localStorage.setItem('om.studio.1/'+key,JSON.stringify({selected,user,last:recipe()}));}
  catch{status('无法写入本地存储，请导出参数');}
 }
 function fill(){
  for(const el of [main,select]){
   el.replaceChildren(...scenes.map(([s],i)=>new Option(s,i)),...user.map(({name},i)=>new Option('我的 · '+name,'u'+i)));
   if(!allowed(el,selected))selected='0';el.value=selected;
  }
  $('studioRename').disabled=$('studioDelete').disabled=!selected.startsWith('u');
 }
 function update(){
  for(const [k,[range,num]] of rows)range.value=num.value=k.startsWith('dither')?$(k).value:state[k];
  for(const id of base)$(id+'Value').textContent=Number($(id).value).toFixed(id==='ditherBrightness'?0:1);
  $('studioAlg').replaceChildren(...[...alg.options].filter(o=>!o.disabled&&!o.hidden).map(o=>new Option(o.text,o.value)));
  $('studioAlg').value=alg.value;$('studioFilter').value=filter.value;
  const multi=mode==='ink22'||mode==='factory7';
  for(const i of [2,3,4])groups[i].hidden=!multi;
  const noDots=['none','grayInkNone'].includes(alg.value);
  const diffuse=!noDots&&alg.value!=='bayer';
  for(const k of ['luma','chroma','diffusion'])rows.get(k)[0].parentElement.hidden=!diffuse;
  groups[3].hidden=noDots||!multi;
  rows.get('dots')[0].parentElement.hidden=noDots;
  $('proofProfile').textContent=canvas.width+' × '+canvas.height+' · '+$('ditherMode').selectedOptions[0]?.text;
  $('studioRestore').disabled=$('studioCompare').disabled=!locked;
 }
 function apply(p,render=true){
  validate(p);
  state=Object.fromEntries(fields.map(({k})=>[k,p.values[k]]));
  base.forEach((id,i)=>$(id).value=p.basic[i]);alg.value=p.algorithm;filter.value=p.filter;
  globalThis.omTune?.sync(mode==='factory7'&&lutImagePanel(tx?reportedPanel:offlinePanel));
  if(p.solid)globalThis.omTune?.setSolid(p.solid);
  update();fill();
  if(render){persist();applyDither();paint();}
 }
 // Sample the source once on selection. Saved recipes freeze the resulting values.
 function autoTone(){
  const src=typeof ditherSourceImageData==='undefined'?null:ditherSourceImageData;
  if(!src?.width)return {};
  const d=src.data,step=4*Math.max(1,Math.floor(d.length/16384));
  let n=0,lo=0,hi=0,chroma=0,edges=0;
  for(let i=0;i<d.length;i+=step){
   if(!d[i+3])continue;
   const y=.299*d[i]+.587*d[i+1]+.114*d[i+2];
   n++;lo+=y<72;hi+=y>208;chroma+=Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2]);
   if(i%(4*src.width))edges+=Math.abs(d[i+1]-d[i-3])>22;
  }
  if(!n)return {};
  return {shadow:Math.round(18*lo/n),high:-Math.round(12*hi/n),
   vibrance:Math.round(clamp(1-chroma/n/95)*8),clarity:Math.round(6+10*clamp(edges/n*4))};
 }
 function choose(id){
  selected=id;
  if(id.startsWith('u'))return apply(user[+id.slice(1)].data);
  const i=Number(id),p=recipe();
  const small=activeBoard()===213,multi=mode==='ink22'||mode==='factory7';
  p.basic=[1,1.2,0,i===8?0:1.2];p.filter='none';
  p.values={...zero,...scenes[i][1],...(i===0?autoTone():{})};
  if(i!==10&&i!==9){
   p.basic[1]=i===12?1:1.1;
   if(i!==8)p.basic[3]=i===12?1:1.1;
   if(multi&&small){p.values.dots=Math.round(p.values.dots*.8);p.values.sharp=Math.round(p.values.sharp*.8);}
  }
  const preferred=['inkPair','inkSoft','inkFine','inkFine','inkFine','inkSoft','inkSoft','inkAdaptive','floydSteinberg','none','floydSteinberg','inkSoft','inkPair'][i];
  p.algorithm=[preferred,'inkAdaptive','floydSteinberg','grayInkNone'].find(k=>allowed(alg,k))||
    [...alg.options].find(o=>!o.disabled&&!o.hidden)?.value;
  delete p.solid;apply(p);
 }
 function sync(){
  if(!ready)return;
  const next=nameKey();
  if(next===key){update();return;}
  key=next;mode=$('ditherMode').value;user=[];selected='0';state={...zero};unpin();
  base.forEach((id,i)=>$(id).value=[1,1.2,0,1.2][i]);filter.value='none';
  try{
   const saved=JSON.parse(localStorage.getItem('om.studio.1/'+key));
   if(saved){
    user=saved.user.filter(o=>{try{return typeof o.name==='string'&&!!validate(o.data);}catch{return false;}});
    selected=String(saved.selected);apply(saved.last,false);
   }
  }catch{status('未能恢复本地参数');}
  fill();update();
 }
 function values(){
  const multi=mode==='ink22'||mode==='factory7';
  if(!fields.some(f=>(multi||![2,3,4].includes(f.g))&&state[f.k]!==f.def))return;
  return {...state};
 }
 function row(parent,k,title,min,max,step,def,basic=false){
  const label=document.createElement('label');label.className='mixRow';
  const name=document.createElement('span');name.textContent=title;
  const slider=document.createElement('input'),num=document.createElement('input');
  for(const el of [slider,num]){Object.assign(el,{type:el===slider?'range':'number',min,max,step,value:def});el.setAttribute('aria-label',title);}
  slider.id='mix-'+k;
  const set=v=>{
   slider.value=v;num.value=slider.value;
   if(basic)$(k).value=slider.value;else state[k]=+slider.value;
   if(basic)$(k+'Value').textContent=slider.value;
   persist();scheduleDitherPreview();
  };
  slider.oninput=()=>set(slider.value);
  num.onchange=()=>set(num.value||slider.value);slider.ondblclick=()=>set(def);
  label.append(name,slider,num);parent.append(label);rows.set(k,[slider,num]);
 }
 function unpin(){
  locked=null;original=false;$('studioCompare').setAttribute('aria-pressed','false');
  $('proofSplit').hidden=true;$('studioRestore').disabled=$('studioCompare').disabled=true;
 }
 function paint(){
  if(!dialog.open)return;
  if(lastSource!==ditherSourceImageData){unpin();lastSource=ditherSourceImageData;}
  if(view.width!==canvas.width||view.height!==canvas.height){view.width=canvas.width;view.height=canvas.height;}
  const c=view.getContext('2d');
  if(original&&ditherSourceImageData)c.putImageData(ditherSourceImageData,0,0);
  else{
   c.drawImage(canvas,0,0);
   if(locked&&!$('proofSplit').hidden){
    const x=Math.round(view.width*$('proofSplit').value/100);
    c.putImageData(locked.img,0,0,0,0,x,view.height);
    c.fillStyle='#fff';c.fillRect(x,0,Math.ceil(view.width/550),view.height);
    c.fillStyle='#263835';c.fillRect(x-1,0,1,view.height);
   }
  }
  if(!original&&mode==='factory7'&&alg.value==='none'&&$('tuneEstimate').checked&&!$('inkTune').hidden)
   omTune.estimate(view);
  $('proofCaption').textContent=original?'原图':!ditherSourceImageData?'请先导入照片':$('proofSplit').hidden?'当前效果':'左 A · 右 B';
  layout();
 }
 function layout(){
  const pane=$('proofPane'),factor=Math.min(pane.clientWidth/view.width,pane.clientHeight/view.height);
  $('proofFrame').style.width=view.width*factor+'px';$('proofFrame').style.height=view.height*factor+'px';
 }
 function act(id,fn){$(id).onclick=async()=>{try{await fn();}catch(e){status(e.message);}};}
 function ask(old=''){
  const name=prompt('预设名称',old)?.trim().slice(0,36);
  if(!name)return;
  if(user.some(o=>o.name===name&&o.name!==old))throw Error('名称已存在');
  return name;
 }
 function saveAs(){
  const name=ask();if(!name)return;
  selected='u'+user.length;user.push({name,data:recipe()});fill();status('已保存 · '+name);persist();
 }
 function init(){
  for(const [i,id] of base.entries()){
   const q=$(id);row($('studioBase'),id,['抖动强度','对比度','亮度','饱和度'][i],q.min,q.max,q.step,[1,1.2,0,1.2][i],true);
   q.addEventListener('input',()=>{update();persist();});
  }
  sections.forEach(([title],i)=>{
   const group=document.createElement('details'),head=document.createElement('summary');
   head.textContent=title;
   const reset=document.createElement('button');reset.type='button';reset.textContent='本组复位';
   reset.onclick=e=>{e.preventDefault();for(const f of fields)if(f.g===i)state[f.k]=f.def;update();persist();applyDither();};
   head.append(reset);group.append(head);groups.push(group);$('studioGroups').append(group);
   for(const f of fields)if(f.g===i)row(group,f.k,f.title,f.min,f.max,f.step,f.def);
  });
  $('studioLegacy').append($('inkTune'));
  $('tuneEstimate').addEventListener('change',paint);
  $('studioFilter').replaceChildren(...[...filter.options].map(o=>new Option(o.text,o.value)));
  for(const [external,inside] of [[alg,$('studioAlg')],[filter,$('studioFilter')]]){
   external.addEventListener('change',()=>{update();persist();});
   inside.onchange=()=>{external.value=inside.value;external.dispatchEvent(new Event('change',{bubbles:true}));};
  }
  for(const el of [main,select])el.onchange=()=>choose(el.value);
  // Keep the old seven-ink controls in the same dock, not another pair of thumbnails.
  for(const el of $('tuneSliders').querySelectorAll('input')){
   el.title=el.parentElement.querySelector('small')?.textContent||'';
   el.ondblclick=()=>{
    el.value=omXLCodec.tuneSpec.find(row=>'tune-'+row[0]===el.id)[6];
    el.oninput();el.onchange();
   };
  }
  act('studioOpen',()=>{
   flushEditorPreview();sync();dialog.showModal();paint();
   status('调整即时生效 · 仅保存在本机');
  });
  act('studioDone',()=>{flushEditorPreview();dialog.close();});
  dialog.addEventListener('close',()=>{original=false;persist();});
  act('studioPin',()=>{
   flushEditorPreview();paint();if(!ditherSourceImageData)return status('请先导入照片');
   locked={estimate:$('tuneEstimate').checked,data:recipe(),img:ctx.getImageData(0,0,canvas.width,canvas.height),selected};
   $('proofSplit').hidden=false;$('proofSplit').value=50;$('proofFrame').style.setProperty('--split','50%');
   $('studioCompare').setAttribute('aria-pressed','true');update();paint();status('A 已锁定，拖动图中分界线');
  });
  act('studioCompare',()=>{const q=$('proofSplit');q.hidden=!q.hidden;$('studioCompare').setAttribute('aria-pressed',String(!q.hidden));paint();});
  act('studioRestore',()=>{if(locked){$('tuneEstimate').checked=locked.estimate;selected=locked.selected;apply(locked.data);status('已恢复 A 参数');}});
  $('proofSplit').oninput=paint;
  $('proofSplit').addEventListener('input',()=>{$('proofFrame').style.setProperty('--split',$('proofSplit').value+'%');});
  const peek=$('studioRaw');
  peek.onpointerdown=e=>{peek.setPointerCapture(e.pointerId);original=true;paint();};
  peek.onlostpointercapture=peek.onpointercancel=peek.onpointerup=()=>{original=false;paint();};
  peek.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){original=true;paint();}};
  peek.onkeyup=peek.onblur=()=>{original=false;paint();};
  act('studioSaveAs',saveAs);
  act('studioSave',()=>{
   if(!selected.startsWith('u'))return saveAs();
   const target=user[+selected.slice(1)];target.data=recipe();status('已更新 · '+target.name);persist();
  });
  act('studioRename',()=>{const o=user[+selected.slice(1)],n=ask(o.name);if(n){o.name=n;fill();persist();}});
  act('studioDelete',()=>{if(confirm('删除当前自定义预设？')){user.splice(+selected.slice(1),1);choose('0');}});
  act('studioReset',()=>choose('0'));
  act('studioCopy',async()=>{
   const txt=JSON.stringify(recipe(),null,2);
   try{await navigator.clipboard.writeText(txt);status('已复制全部参数');}
   catch{const box=$('studioText');box.hidden=false;box.value=txt;box.focus();box.select();status('已选中，手动复制即可');}
  });
  act('studioExport',()=>{
   const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(recipe(),null,2)],{type:'application/json'}));
   link.download='OM-'+key.replaceAll('/','-')+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  });
  act('studioImport',()=>$('studioFile').click());
  $('studioFile').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file)return;
   try{if(file.size>65536)throw Error('文件过大');
    const p=validate(JSON.parse(await file.text()));selected='0';apply(p);status('已导入，另存为可加入我的预设');
   }catch(err){status('未载入：'+err.message);}
  };
  new ResizeObserver(layout).observe($('proofPane'));
  ready=true;sync();
 }
 document.addEventListener('DOMContentLoaded',init);
 return {process,values,sync,paint,persist,reset:()=>choose('0')};
})();
