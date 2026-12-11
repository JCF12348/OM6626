// Portable files contain layout data only; do not import CSS or HTML.
const layoutFormat='OM6626-EPD-layout';
function snapshotLayout(){
 return {format:layoutFormat,version:1,name:el('layoutTemplateName').value.trim()||'我的布局',
  grid:Number(el('omGridStep').value),align:el('omAlign').checked,
  logHeight:Math.round(el('log').getBoundingClientRect().height),offsets:readLayoutOffsets()};
}
function validateLayout(raw){
 const fail=()=>{throw Error('布局文件格式或坐标无效');};
 if(raw?.format!==layoutFormat||raw.version!==1||typeof raw.name!=='string'||raw.name.length>32||
  ![4,8,16].includes(raw.grid)||typeof raw.align!=='boolean'||!Number.isInteger(raw.logHeight)||
  raw.logHeight<0||raw.logHeight>10000||!raw.offsets||typeof raw.offsets!=='object'||Array.isArray(raw.offsets))fail();
 const pairs=Object.entries(raw.offsets);if(pairs.length>5000)fail();
 const offsets=Object.create(null);
 for(const [k,v] of pairs){
  if(!k||k.length>512||['__proto__','constructor','prototype'].includes(k)||!v||
   ![v.x,v.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=32768))fail();
  offsets[k]={x:v.x,y:v.y};
 }
 return {...raw,offsets};
}
function resizeInkLog(h,remember=true){
 const max=Math.max(64,Math.floor(innerHeight*.8));h=Math.max(64,Math.min(max,Math.round(h)));
 el('log').style.height=h+'px';scheduleLayoutFit();el('logGrip').setAttribute('aria-valuenow',h);
 if(remember)try{localStorage.setItem('om-log-height',String(h));}catch{}
}
async function importLayoutFile(file){
 if(!file)return;if(file.size>512*1024)throw Error('布局文件超过 524.288 KB');
 const v=validateLayout(JSON.parse(await file.text()));
 applyLayoutOffsets(v.offsets);el('omGridStep').value=v.grid;el('omGridStep').dispatchEvent(new Event('change'));
 el('omAlign').checked=v.align;el('layoutTemplateName').value=v.name;resizeInkLog(v.logHeight);
 addLog('已加载本地布局：'+v.name);
}
document.addEventListener('DOMContentLoaded',()=>{
 const grip=el('logGrip'),log=el('log');let drag=null;
 try{const h=Number(localStorage.getItem('om-log-height'));if(h>0)resizeInkLog(h,false);}catch{}
 grip.onpointerdown=e=>{if(e.button!==0)return;drag={y:e.clientY,h:log.getBoundingClientRect().height,id:e.pointerId};
  grip.setPointerCapture(e.pointerId);e.preventDefault();};
 grip.onpointermove=e=>{if(drag&&e.pointerId===drag.id)resizeInkLog(drag.h+e.clientY-drag.y,false);};
 grip.onlostpointercapture=()=>{if(drag)resizeInkLog(log.getBoundingClientRect().height);drag=null;};
 grip.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();resizeInkLog(log.getBoundingClientRect().height+(e.key==='ArrowDown'?16:-16));}};
 el('exportLayout').onclick=()=>{
  const data=snapshotLayout(),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=data.name.replace(/[<>:"/|?*\\]/g,'_')+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 el('importLayout').onclick=()=>el('layoutFile').click();
 el('layoutFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';
  try{await importLayoutFile(f);}catch(err){addLog('未加载布局：'+err.message);}};
});
