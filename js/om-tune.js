'use strict';
// Advanced solid-ink recipe only. No Bluetooth calls; the normal send path
// takes its own current settings via getDitherSettings().
globalThis.omTune=(()=>{
 const $=id=>document.getElementById(id),key='om6626.ink-tune.v1.';
 const spec=()=>omXLCodec.tuneSpec;
 const normalize=o=>omXLCodec.normalizeTune(o);
 let active=false,driver=null,current={},pin=null,pinImage=null,ready=false;
 const controls=new Map(),toneIds={brightness:'ditherBrightness',contrast:'ditherContrast',saturation:'ditherSaturation',strength:'ditherStrength',filter:'tgzFilter'};
 const panelId=()=>Number(tx?reportedPanel:offlinePanel)||0;
 function note(text){$('tuneMsg').textContent=text;}
 function panelName(){return inkPanels[driver]?.[0]||String(driver);}
 function storage(){try{localStorage.setItem(key+driver,JSON.stringify(current));}catch{note('浏览器存储不可用，请复制参数保留。');}}
 function load(id){try{return normalize(JSON.parse(localStorage.getItem(key+id)));}catch{return normalize();}}
 function recipe(){
   const tone={};for(const [k,id] of Object.entries(toneIds))tone[k]=k==='filter'?$(id).value:Number($(id).value);
   return {schema:'om6626-solid-tune/1',estimatedPreview:$('tuneEstimate').checked,calibration:'10.2SE-20261110-12',driver,model:panelName(),firmware:typeof deviceVer==='number'&&tx?deviceVer:null,canvas:[canvas.width,canvas.height],mode:'factory7',algorithm:'none',tone,thresholds:{...current}};
 }
 function restore(o){
   if(o?.schema!=='om6626-solid-tune/1'||o.mode!=='factory7'||o.algorithm!=='none'||o.driver!==driver)throw Error('版本、驱动或模式不同');
   for(const [k,,,min,max] of spec())if(!Number.isFinite(o.thresholds?.[k])||o.thresholds[k]<min||o.thresholds[k]>max)throw Error('阈值缺失或超范围：'+k);
   for(const [k,id] of Object.entries(toneIds)){const v=o.tone?.[k],el=$(id);
     if(k==='filter'?!Array.from(el.options).some(opt=>opt.value===v):(!Number.isFinite(v)||v<Number(el.min)||v>Number(el.max)))throw Error('基础参数无效：'+k);}
   for(const [k,id] of Object.entries(toneIds)){const el=$(id);el.value=o.tone[k];const out=$(id+'Value');if(out)out.textContent=el.value;}
   $('tuneEstimate').checked=o.estimatedPreview===true;if(pinImage)snapshot($('tuneA'),pinImage);current=normalize(o.thresholds);storage();values();applyDither();paint();
 }
 function values(){for(const [k,[inp,out]] of controls){inp.value=current[k];out.textContent=inp.value;}}
 function snapshot(to,from){
   if(!from?.width||!from.height)return;
   const s=Math.min(1,480/from.width,360/from.height);to.width=Math.max(1,Math.round(from.width*s));to.height=Math.max(1,Math.round(from.height*s));
   const ctx=to.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(from,0,0,to.width,to.height);
   if(to.id&&$('tuneEstimate').checked){
     const im=ctx.getImageData(0,0,to.width,to.height);
     const bytes=omXLCodec.pack(im,'tlsrSevenColor'),refs=Object.values(references)[0];
     for(let p=0;p<im.width*im.height;p++){const k=(bytes[p>>1]>>(p%2?0:4))&15,col=refs[k];im.data[p*4]=col[1];im.data[p*4+1]=col[2];im.data[p*4+2]=col[3];}ctx.putImageData(im,0,0);
   }
 }
 function paint(){if(!globalThis.omStudio&&ready&&active&&$('inkTune').open&&$('ditherAlg').value==='none')snapshot($('tuneB'),canvas);}
 function sync(enabled){
   active=!!enabled;if(!ready)return;
   const id=panelId();if(id!==driver){driver=id;current=load(id);values();pin=null;pinImage=null;$('tuneA').width=1;$('tuneJSON').value='';note('');}
   const on=active&&$('ditherAlg').value==='none';$('inkTune').hidden=!active;$('tuneBody').hidden=!on;$('tuneEnable').hidden=on;
   $('tuneRestore').disabled=!pin;$('tuneHint').textContent=on?'当前：'+panelName()+'。拖动实时预览，松手定稿；自动记住此驱动的高级阈值。不自动发送。':'当前算法不使用这些阈值。切换到「无抖动 · 七色实色」后生效。';
   if(on)paint();
 }
 function make(tag,s){const n=document.createElement(tag);if(s!==undefined)n.textContent=s;return n;}
 function init(){
   const root=$('inkTune');if(!root)return;
   const groups=new Map();
   for(const [k,group,title,min,max,step,def,help] of spec()){
     if(!groups.has(group)){const f=make('fieldset');f.append(make('legend',group));$('tuneSliders').append(f);groups.set(group,f);}
     const row=make('div');row.className='tuneRow';const label=make('label',title),inp=make('input'),out=make('output'),small=make('small',help);
     Object.assign(inp,{type:'range',min,max,step,value:def,id:'tune-'+k});label.htmlFor=inp.id;out.setAttribute('for',inp.id);
     inp.oninput=()=>{current[k]=Number(inp.value);out.textContent=inp.value;scheduleDitherPreview();};
     inp.onchange=()=>{current[k]=Number(inp.value);out.textContent=inp.value;storage();globalThis.omStudio?.persist();flushEditorPreview();};
     row.append(label,inp,out,small);groups.get(group).append(row);controls.set(k,[inp,out]);
   }
   $('ditherAlg').addEventListener('change',()=>sync(active));
   root.addEventListener('toggle',()=>{if(root.open)sync(active);});
   $('tuneEnable').onclick=()=>{$('ditherAlg').value='none';$('ditherAlg').dispatchEvent(new Event('change',{bubbles:true}));};
   $('tuneEstimate').onchange=()=>{if(pinImage)snapshot($('tuneA'),pinImage);paint();};
   $('tuneReset').onclick=()=>{current=normalize();storage();values();applyDither();paint();note('已恢复高级阈值；基础图像调整不变。');};
   $('tunePin').onclick=()=>{flushEditorPreview();pin=recipe();pinImage=make('canvas');snapshot(pinImage,canvas);snapshot($('tuneA'),pinImage);$('tuneRestore').disabled=false;note('已锁定 A 的预览和参数，继续调整 B。');};
   $('tuneRestore').onclick=()=>{if(pin){restore(pin);note('已恢复 A。');}};
   $('tuneCopy').onclick=async()=>{const box=$('tuneJSON');box.value=JSON.stringify(recipe(),null,2);try{await navigator.clipboard.writeText(box.value);note('已复制参数，可粘贴到聊天。');}catch{box.focus();box.select();note('参数已选中，可手动复制。');}};
   $('tuneImport').onclick=()=>{try{restore(JSON.parse($('tuneJSON').value));note('参数已载入。');}catch(e){note('未载入：'+e.message);}};
   for(const [title,data] of Object.entries(references)){
     const g=make('div');g.className='chips';$('tuneRefs').append(make('h4',title),g);
     for(const [label,r,gc,b] of data){const chip=make('span'),color=make('i');color.style.backgroundColor='rgb('+[r,gc,b]+')';chip.append(color,document.createTextNode(label+' · '+[r,gc,b].join(',')));g.append(chip);}
   }
   $('tuneRefs').append(make('small','22 个保留色来自 49 格照片，以左侧白纸校正。组合编号和列波形不是本机像素码。这里只作比色，不改波形或发送格式。'));
   ready=true;sync($('ditherMode').value==='factory7'&&lutImagePanel(panelId()));
 }
 const references={"双阶段七色 · 历史估色": [["黑", 24, 27, 27], ["白", 238, 238, 231], ["深灰", 86, 94, 98], ["灰", 165, 171, 169], ["红", 151, 42, 34], ["黄", 226, 164, 9], ["橙", 181, 82, 30]], "历史两阶段 · 16 组合": [["组合05", 34, 33, 35], ["组合06", 225, 222, 214], ["组合08", 110, 123, 125], ["组合07", 167, 177, 178], ["组合14", 150, 44, 34], ["组合10", 223, 173, 9], ["组合02", 185, 92, 46], ["组合01", 38, 33, 35], ["组合03", 130, 117, 80], ["组合04", 86, 85, 75], ["组合09", 34, 32, 33], ["组合11", 100, 101, 61], ["组合12", 69, 73, 64], ["组合13", 40, 36, 35], ["组合15", 133, 106, 66], ["组合16", 95, 86, 74]], "49 格 · 确认保留的 22 色": [["#15 红", 151, 26, 21], ["#29 浅灰", 143, 154, 154], ["#30 灰", 105, 121, 128], ["#31 灰", 103, 119, 127], ["#32 灰", 89, 108, 116], ["#33 深灰", 84, 102, 113], ["#34 深灰", 80, 99, 109], ["#35 深灰", 77, 96, 107], ["#36 橙", 177, 96, 16], ["#37 浅橙灰", 185, 144, 120], ["#38 橙红灰", 182, 107, 92], ["#39 橙红", 181, 75, 27], ["#40 橙红", 179, 70, 27], ["#41 深橙红", 177, 67, 27], ["#42 深橙红", 175, 67, 27], ["#43 浅棕灰", 131, 124, 81], ["#44 棕灰", 125, 108, 71], ["#45 棕灰", 126, 106, 67], ["#46 棕", 123, 100, 58], ["#47 棕", 123, 96, 53], ["#48 深棕", 123, 92, 47], ["#49 深棕", 122, 88, 44]]};
 document.addEventListener('DOMContentLoaded',init);
 return {sync,paint,estimate:to=>{
   const c=to.getContext('2d'),im=c.getImageData(0,0,to.width,to.height);
   const bytes=omXLCodec.pack(im,'tlsrSevenColor'),refs=Object.values(references)[0];
   for(let p=0;p<im.width*im.height;p++){
    const color=refs[(bytes[p>>1]>>(p%2?0:4))&15];
    if(color){im.data[p*4]=color[1];im.data[p*4+1]=color[2];im.data[p*4+2]=color[3];}
   }
   c.putImageData(im,0,0);
  },setSolid:o=>{current=normalize(o);storage();values();},current:()=>active&&ready&&$('ditherAlg').value==='none'?{...current}:undefined};
})();
