function addLog(logTXT, action = '') {
  const log = document.getElementById("log");
  el("inkStatus").textContent=logTXT;
  if(!el('logDebug')?.checked){
   if(/^(已释放临时图片组|设备已接受签名清单|使用 \d+ 个临时空闲块)/.test(logTXT))return;
   logTXT=String(logTXT).replace(/，SDK rc=.*$/,'').replace(/ · (?:快速|可靠) · 重试 0/,'').replace(/ · \d+(?: \/ \d+)? 包 · /g,' · ');
  }
  const now = new Date();
  const time = String(now.getHours()).padStart(2, '0') + ":" +
    String(now.getMinutes()).padStart(2, '0') + ":" +
    String(now.getSeconds()).padStart(2, '0') + " ";

  const logEntry = document.createElement('div');
  const timeSpan = document.createElement('span');
  logEntry.className = 'log-line';
  timeSpan.className = 'time';
  timeSpan.textContent = time;
  logEntry.appendChild(timeSpan);

  const err=/失败|错误|超时|未完成/.test(logTXT);
  if(err) action='错误'; else if(!action && /完成|CRC 正确/.test(logTXT)) action='完成';
  if (action !== '') {
    const actionSpan = document.createElement('span');
    actionSpan.className = 'action';
    actionSpan.textContent = action+' ';
    logEntry.appendChild(actionSpan);
  }
  const message=document.createElement('span');message.className='log-message';message.textContent=logTXT;
  logEntry.appendChild(message);
  logEntry.classList.toggle('log-error',err);
  const warn=!err&&/警告|注意|重试|不足|不支持|请先/.test(logTXT);
  logEntry.classList.toggle('log-warning',warn);
  logEntry.classList.toggle('log-success',!err&&!warn&&(action==='完成'||/成功|已连接|已完成|CRC 正确/.test(logTXT)));

  const follow=log.scrollHeight-log.clientHeight-log.scrollTop<=4;
  log.appendChild(logEntry);
  if(follow) log.scrollTop = log.scrollHeight;

  while (log.childNodes.length > 1000) {
    log.removeChild(log.firstChild);
  }
  return logEntry;
}

// Average application-data throughput; excludes ATT headers and panel refresh.
function transferPace(start,bytes){
 const elapsed=Math.max(0,performance.now()-start);
 const rate=elapsed>0?bytes*1000/elapsed:0;
 return (readKB(rate)+' KB/s')+' · '+(elapsed/1000).toFixed(2)+' s';
}
// Update only at existing progress checkpoints, never inside the BLE write path.
let photoOwner=0;
function syncPhotoStop(){
 el('stopPhoto').hidden=!(tx&&locked&&!protectedAction&&running&&photoOwner===running&&running===sequence);
}
el('stopPhoto').addEventListener('click',()=>{
 if(!locked||protectedAction||!running||photoOwner!==running||running!==sequence)return;
 el('stopPhoto').hidden=true;
 meter('photo','正在取消…','#be8827');
 void interruptInk(true);
});
function meter(kind,label,color='#2889d6',pct,detail){
 if(kind==='photo')syncPhotoStop();
 const box=el(kind+'Meter');if(!box?.firstElementChild)return;
 box.hidden=false;box.style.setProperty('--t',color);
 if(pct!=null){box.lastElementChild.value=pct;box.dataset.detail=detail||'';}
 box.firstElementChild.textContent=label+(box.dataset.detail?' · '+box.dataset.detail:'');
}
function meterData(kind,start,done,total,bytes){
 const pct=Math.min(100,Math.floor(100*done/Math.max(1,total)));
 const elapsed=Math.max(1,performance.now()-start)/1000,rate=bytes/elapsed;
 meter(kind,'传输 '+pct+'%',undefined,pct,readKB(done)+' / '+readKB(total)+' KB · '+readKB(rate)+' KB/s · 耗时 '+elapsed.toFixed(2)+' s');
}
function photoStats(...args){
 photoOwner=running;meterData('photo',...args);
 return transferStats(...args);
}
function photoBegin(){
 photoOwner=running;meter('photo','准备传输','#9860ce',0);
}
function photoWait(show){meter('photo',show?'等待刷屏':'写槽校验',show?'#be8827':'#9860ce');}
function galleryOffset(v){return v===6?62:2+8*v;}
function galleryBlocks(id,v){
 if(!id)return 1;
 return Math.ceil(nGeometry(id,v===6?4:v).bytes/(id===108||id===109?8160:32512));
}
function galleryVariant(){
 const v=+el('nativeMode').value||0;
 if(v===4&&deviceVer>=307&&nativeCatalog?.length>=70&&nativeCatalog[0]===reportedPanel&&reportedPanel)return 6;
 return v===4?(ownTrial(reportedPanel)?1:0):v;
}
function transferStats(start,done,total,bytes,packets,planned){
 return Math.floor(100*done/Math.max(1,total))+'% · '+packets+(planned?' / '+planned:'')+' 包 · '+transferPace(start,bytes);
}
// A progress line belongs to one operation, even when other messages interleave.
let logGeneration=0;
function progressLog(){
  let row;const generation=logGeneration;
  return message=>{
    checkAction();if(generation!==logGeneration)return;
    if(!el('logDebug')?.checked&&/^(传输 |BLE |原生图写入 |阶段 )/.test(message))return;
    if(!row){row=addLog(message,'传输');return;}
    if(!row.isConnected){row=addLog(message,'传输');return;}
    const log=el('log'),follow=log.scrollHeight-log.clientHeight-log.scrollTop<=4;
    const stamp=row.querySelector('.time');
    if(stamp)stamp.textContent=new Date().toTimeString().slice(0,8)+' ';
    row.lastChild.textContent=message;
    if(follow)log.scrollTop=log.scrollHeight;
    el('inkStatus').textContent=message;
  };
}


function clearLog(){logGeneration++;el('log').replaceChildren();}
async function copyInkLog(){try{await navigator.clipboard.writeText(Array.from(el('log').children,n=>n.textContent).join('\n'));el('inkStatus').textContent='日志已复制';}catch(e){addLog('复制失败：'+e.message);}}
let slotPage=0, slotMap=null, slotChar=null, diagChar=null;
const PAGE=8;
function changeInkPage(by){slotPage+=by;renderInkSlots();}
function nativeCacheKey(id,v,k){return 'om-native-preview:'+dev?.id+':'+(id===109?108:id)+':'+v+':'+k;}
function renderInkSlots(){
 hideSlotZoom();const grid=el('slotGrid');grid.replaceChildren();const phys=slotMap?.[1]??caps?.[3]??0,id=reportedPanel,v=galleryVariant(),direct=v!==6&&el('nativeMode').value==='4',blocks=galleryBlocks(id,v),n=Math.floor(phys/blocks);
 for(const k of ['startSequentialSlideButton','startRandomSlideButton'])el(k).disabled=!n||(id&&deviceVer<209)||protectedAction||!tx||!(caps?.[2]&128);
 let occupied=0;for(let k=0;k<n;k++){const map=id?(nativeCatalog?.[0]===id?nativeCatalog:null):slotMap;const bits=map?map[(id?galleryOffset(v):2)+(k>>3)]:!id&&k<8?caps?.[4]:0;if(bits&(1<<(k&7)))occupied++;}
 el('eraseInkSlots').textContent=connectedBoard===420&&deviceVer>=287?'擦除全部图库':id?'清空当前图库':'清空图库';
 const disabled=protectedAction||!tx;slotPage=Math.max(0,Math.min(slotPage,Math.ceil(n/PAGE)-1));
 for(let slot=slotPage*PAGE;slot<Math.min(n,(slotPage+1)*PAGE);slot++){
 const bit=1<<(slot%8),i=slot>>3;let used=!!((slotMap?slotMap[2+i]:caps[4])&bit),reserved=!!((slotMap?slotMap[10+i]:caps[5])&bit),owned=slotMap?!!(slotMap[18+i]&bit):used;
    if(id){used=owned=nativeCatalog?.[0]===id&&!!(nativeCatalog[galleryOffset(v)+i]&bit);reserved=false;
     if(v!==6)for(let j=0;j<blocks;j++){const p=phys-1-slot*blocks-j;if(slotMap?.[10+(p>>3)]&(1<<(p%8)))reserved=true;}}
    const item = document.createElement('div');
    item.dataset.slotKey=String(slot);item.className = `slot-item${+el('slotInk').value === slot ? ' selected' : ''}`;
    const preview=document.createElement('div');preview.className='slot-preview slot-thumb empty';
    preview.textContent=used?'有图':reserved?'占用':'空';
    const sending=pendingSlot?.slot===slot&&pendingSlot.session===tx;
    let url=sending?pendingSlot.url:(used&&!id&&slotImages.get(slot));if(id&&used)try{url=localStorage.getItem(nativeCacheKey(id,v,slot));}catch{}
    if(url){const img=new Image();
     preview.title='本机缓存预览 · 其他设备改写后请重新回读';
     if(used&&!sending&&previewChar&&(!id||v===6||([108,109].includes(id)&&v===0&&deviceVer>=234))){
      const retry=document.createElement('button');retry.type='button';retry.className='btn sm secondary';
      retry.textContent='更新预览';retry.disabled=disabled;retry.onclick=()=>id?readNativeSlotPreview(slot,id,v):readSlotPreview(slot);
      preview.refreshButton=retry;
     }img.alt='槽 '+(slot+1)+' 图片预览';img.src=url;
     preview.replaceChildren(img);preview.tabIndex=0;preview.setAttribute('aria-label',img.alt+'，放大查看');
     preview.onpointerenter=preview.onfocus=()=>showSlotZoom(preview,url);
     preview.onpointerleave=preview.onblur=hideSlotZoom;
     preview.onclick=()=>showSlotZoom(preview,url);
    }
    const content = document.createElement('div');
    content.className = 'si-top';
    const label = document.createElement('div');
    label.className = 'si-name';
    const title = document.createElement('strong');
    title.textContent = `槽位 ${slot + 1}`;
    const state = document.createElement('span');
    state.className = 'slot-state si-status';
    const protectedLabel=!id&&nativeCatalog?.[1]===slot?'时钟字库保留':'非空或读取异常，已保护';
    if(reserved&&!owned)item.title='此区域不是可擦除的本机图片：'+protectedLabel;
    state.textContent = `${sending ? '正在存入' : used ? '已存图片' : reserved ? protectedLabel : '空闲'}${+el('slotInk').value === slot ? ' · 当前' : ''}`;
    label.append(title);
    const actions = document.createElement('div');
    actions.className = 'slot-actions si-acts';
    const select = f=>()=>{el('slotInk').value=slot;return f();};
    const group=action=>select(()=>nativeAction(action,slot));
    const specs=id?[
      ['存入','primary',select(()=>sendimg(true)),direct||!!reserved&&!owned],
      ['显示','secondary',group('show'),!used&&(!reserved||!!nativeCatalog)],
      ['删除','danger',group('delete'),!owned&&(!reserved||!!nativeCatalog)]
    ]:[
      ['存入','primary',select(()=>sendimg(true)),direct||reserved],
      ['显示','secondary',select(()=>slotOp(0x62)),!used],
      ['删除','danger',select(()=>slotOp(0x63)),!owned]
    ];
    if(used&&!url&&previewChar&&(!id||v===6||([108,109].includes(id)&&v===0&&deviceVer>=234)))specs.push(['回读预览','secondary',select(()=>id?readNativeSlotPreview(slot,id,v):readSlotPreview(slot)),false]);
    for (const [text, className, action, unavailable] of specs) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'btn sm '+className; button.textContent = text;
      button.disabled = disabled || unavailable;
      button.addEventListener('click', action);
      actions.appendChild(button);
    }
    if(preview.refreshButton)actions.appendChild(preview.refreshButton);
    content.append(preview, label, state);
    item.append(content, actions);
    grid.appendChild(item);if(typeof applyOne==="function"){applyOne(item);item.querySelectorAll("*").forEach(applyOne);}
  }

 if(typeof scheduleLayoutFit==='function')scheduleLayoutFit();
 el('slotSummary').textContent=(n?occupied+' / '+n:'—')+(v===6?' · 22 色动态图库':direct?(v?' · 七色图库':' · 常规图库')+'（22 色仅直传）':'');
 el('slotPagination').hidden=n<=PAGE;el('slotPrevPage').disabled=disabled||!slotPage;
 el('slotNextPage').disabled=disabled||(slotPage+1)*PAGE>=n;
 el('slotPageStatus').textContent=(slotPage+1)+' / '+Math.max(1,Math.ceil(n/PAGE));
 el('slotReadStatus').textContent=v===6?'每图动态分配 '+blocks+' 个空闲块':direct?'存入请先切换到图库对应颜色模式':([108,109].includes(id)&&phys>0&&!caps?.[3])?'内置 Flash · '+phys+' 槽 · 每槽 8.192 KB':id?('每图 '+blocks+' 个 32.768 KB 块 · '+phys+' 个物理块'):n?'每槽 32.768 KB · 已占用的非本机数据保留':'等待设备报告';
}
function resetJD213(){
 const link=el('jdProbeSave');
 if(link.hasAttribute('href'))URL.revokeObjectURL(link.href);
 link.hidden=true;link.removeAttribute('href');
 el('jdProbeStatus').textContent='只读尝试 · 不刷屏，不写入波形';
}
function readJD213(){
 if(!tx||reportedPanel!==108||deviceVer!==333||!previewChar||locked||protectedAction)return;
 resetJD213();
 const info=el('jdProbeStatus'),source=previewChar,target=tx;
 return exclusive(async()=>{
  try{
   info.textContent='正在读取两组样本…';
   const state=await statusInk();checkAction();
   if(state.getUint8(4)||state.getUint8(6))throw Error('设备忙，请空闲后重试');
   const step=Math.min(236,state.getUint16(12,true)-8);
   if(step<8)throw Error('MTU 太小');
   await writeInk([0x82,0xa1,step]);checkAction();await waitPanel(false,100,8000);
   const data=new Uint8Array(1088);let off=0,sum;
   while(off<data.length){
    checkAction();
    if(tx!==target||source!==previewChar||reportedPanel!==108)throw Error('连接变化');
    const d=await source.readValue();checkAction();
    const n=Math.min(step,data.length-off);
    if(d.byteLength!==8+n||d.getUint16(0,true)!==off||d.getUint16(2,true)!==0x02a1)throw Error('分包不匹配');
    if(!off)sum=d.getUint32(4,true);
    if(d.getUint32(4,true)!==sum)throw Error('样本变化');
    data.set(new Uint8Array(d.buffer,d.byteOffset+8,n),off);off+=n;
   }
   if(crc32(data)!==sum)throw Error('CRC 校验失败');
   const a=data.subarray(0,544),b=data.subarray(544);
   const status=new Set(a).size<3||new Set(b).size<3?'疑似空读或无响应':
     a.every((v,i)=>v===b[i])?'两次一致，波形格式待核实':'两次不一致，不能用作波形';
   const link=el('jdProbeSave');
   link.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));link.hidden=false;
   info.textContent=status+' · 1088 字节，请保存诊断文件';
   addLog('JD79651：'+info.textContent);
  }catch(e){info.textContent='读取失败：'+e.message;throw e;}
 },{prepare:false});
}
function fillClockDebug(preset){
 const now=new Date(),local=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString();
 if(!el('debugDate').value)el('debugDate').value=local.slice(0,10);
 if(preset||!el('debugTime').value)el('debugTime').value=preset||local.slice(11,19);
}
function jumpClock(reset=false){
 if(reset)return switchInk(2);
 const date=el('debugDate'),time=el('debugTime');
 if(!date.reportValidity()||!time.reportValidity())return;
 // Firmware stores local wall time as unsigned seconds, without timezone conversion.
 const seconds=(date.valueAsNumber+time.valueAsNumber)/1000;
 if(!Number.isInteger(seconds)||seconds<1577836800||seconds>=4102444800)return addLog('调试时间超出范围');
 return switchInk(2,undefined,[seconds&255,(seconds>>>8)&255,(seconds>>>16)&255,seconds>>>24]);
}
function switchInk(mode,theme,debugBytes){
 const dateInput=el('calendarDate');
 if(mode===1&&theme!=null&&dateInput?.value&&deviceVer>=306)return setCalendarDate(dateInput.value,theme);
 if(!tx||protectedAction||![1,2].includes(mode))return;
 theme=Number(theme??el('inkTheme').value);if(!theme&&!(([108,109].includes(reportedPanel)&&deviceVer>=226||reportedPanel===112&&deviceVer>=245))&&(mode!==1||deviceVer<211||!xlPanel(reportedPanel)))theme=1;
 if(mode===2&&confirmedView[0]!==2&&
    !confirm('切换到时钟模式？\n\n时钟每分钟刷新一次，长期使用可能加速墨水屏老化、产生残影并增加耗电。建议避免长时间连续使用。\n\n确认后将切换并校时。')){
  el('clockFace').value=el('clockFace').dataset.accepted||'0';
  return;
 }
 const pick=el('clockFace'),face=mode===2&&deviceVer>=309&&pick&&!pick.disabled?Number(pick.value):0;
 const label=mode===2?(face?'时钟 · '+pick.selectedOptions[0].textContent:'时钟'):'日历 · '+(document.querySelector('[data-theme="'+theme+'"]')?.dataset.calendarName||document.querySelector('[data-theme="'+theme+'"]')?.textContent||theme);
 return exclusive(async replacing=>{
  const started=performance.now(),packet=[0x51,mode,theme,1+face,...(debugBytes??timeBytes())];
  const stamp=new Date(new DataView(Uint8Array.from(packet.slice(4)).buffer).getUint32(0,true)*1000).toISOString().slice(0,19).replace('T',' ');
  const accepted=()=>{if(mode===2)pick.dataset.accepted=String(face);if(dateInput)dateInput.value='';acceptDisplay(mode,theme,label,' · 随模式校时 '+stamp);};
  const finished=()=>addLog(label+'：刷新完成 · 总耗时 '+((performance.now()-started)/1000).toFixed(1)+' s','显示');
  if(deviceVer>=208){
   await writeInk(packet);accepted();el('slideState').textContent='轮播已停止';
   await waitPanel();finished();return;
  }
  let state=await statusInk();checkAction();
  const busy=s=>s.getUint8(4)||s.getUint8(6);
  if(replacing||busy(state)){
   if(caps?.[2]&128)await writeInk([0x67]);
   else if(state.getUint8(6)||(!state.getUint8(4)&&replacing))await writeInk([0x44]);
  }
  // Try the requested view immediately. Retry a busy rejection only until release.
  let grace=!!busy(state);
  const until=performance.now()+(reportedPanel?300000:80000);
  for(;;){
   try{await writeInk(packet);break;}catch(e){
    checkAction();if(!dev?.gatt.connected)throw e;
    state=await statusInk();checkAction();
    if(!busy(state)&&!grace)throw e;
    while(busy(state)){
     if(performance.now()>=until)throw Error(label+'：设备仍忙，切换超时');
     await actionDelay(40);checkAction();state=await statusInk();checkAction();
    }
    grace=false;
   }
  }
  accepted();el('slideState').textContent='轮播已停止';
  await waitPanel();finished();
 },{prepare:false,view:[mode,theme,label]});
}
let pendingCalendarJump=null;
function setCalendarDate(value,requestedTheme){
 if(!value||protectedAction)return;
 const ms=Date.parse(value+'T00:00:00Z');
 if(!Number.isFinite(ms)||value<'2000-01-01'||value>'2099-12-31'||new Date(ms).toISOString().slice(0,10)!==value){
  addLog('请选择 2000–2099 年内的有效日期','显示');return;
 }
 if(!tx){addLog('离线选择 '+value+'，未发送；连接后可点确定','显示');return;}
 if(deviceVer<233){addLog('日期跳转需要 V233 或更新固件，未发送','显示');return;}
 const t=ms/1000,theme=Number(requestedTheme??(el('inkTheme').value||1)),label='日历 · '+value;
 if(pendingCalendarJump?.value===value&&pendingCalendarJump.theme===theme&&pendingCalendarJump.peer===tx&&pendingCalendarJump.seq===sequence)return;
 const token={value,theme,peer:tx,seq:sequence+1};pendingCalendarJump=token;
 return exclusive(async()=>{
  await writeInk([0x56,t&255,t>>>8&255,t>>>16&255,t>>>24,...(deviceVer>=306?[theme]:[])]);checkAction();
  acceptDisplay(1,theme,label,' · 日期已发送，设备时钟不变');
  await waitPanel();checkAction();addLog(label+'：刷新完成','显示');
 },{prepare:false,view:[1,theme,label]}).finally(()=>{if(pendingCalendarJump===token)pendingCalendarJump=null;});
}
function clearInkScreen(){
 if(deviceVer<206)return sendimg(false,true);
 return exclusive(async()=>{await writeInk([0x5e]);acceptPicture('清屏');await waitPanel();addLog('清屏完成');},pictureView('清屏'));
}

let previewChar=null;
const slotImages=new Map();
let pendingSlot=null;
function hideSlotZoom(){el('slotZoom')?.remove();}
function showSlotZoom(anchor,url){
 if(document.body.classList.contains('layout-editing'))return;
 hideSlotZoom();const box=document.createElement('div'),img=new Image(),r=anchor.getBoundingClientRect();
 const w=Math.min(410,innerWidth-16),h=Math.min(310,innerHeight-16);
 box.id='slotZoom';box.setAttribute('aria-hidden','true');img.alt='';img.src=url;box.append(img);
 const clamp=(v,limit)=>Math.max(8,Math.min(v,limit-8));
 box.style.width=w+'px';box.style.height=h+'px';
 box.style.left=clamp(r.right+w+8<=innerWidth?r.right+6:r.left-w-6,innerWidth-w)+'px';
 box.style.top=clamp(r.top,innerHeight-h)+'px';document.body.append(box);
}
window.addEventListener('scroll',hideSlotZoom);window.addEventListener('resize',hideSlotZoom);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideSlotZoom();});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.slot-preview'))hideSlotZoom();},true);
// Original colour preview only; the BLE frame still uses the four-colour encoder.
function uploadSlotPreview(){
 const c=document.createElement('canvas'),original=!paintManager.currentTool&&cropManager.originalImage;
 if(original){const k=Math.min(1,480/original.naturalWidth,480/original.naturalHeight);
  c.width=Math.max(1,Math.round(original.naturalWidth*k));c.height=Math.max(1,Math.round(original.naturalHeight*k));
  c.getContext('2d').drawImage(original,0,0,c.width,c.height);
 }else{c.width=canvas.width;c.height=canvas.height;
  if(canvas.dataset.collageEditing==='1'&&ditherSourceImageData)c.getContext('2d').putImageData(ditherSourceImageData,0,0);
  else c.getContext('2d').drawImage(canvas,0,0);}
 return c.toDataURL('image/webp',0.84);
}
function clearSlotPreviews(){slotImages.clear();pendingSlot=null;hideSlotZoom();}
function slotCacheKey(id){return dev?.id?'om-slot:v1:'+dev.id+':'+id:null;}
function cacheSlotImage(id,url){
 slotImages.set(id,url);const key=slotCacheKey(id);
 try{if(key)localStorage.setItem(key,url);}catch{try{if(key)localStorage.removeItem(key);}catch{} /* Retain current preview in memory only. */}
}
function forgetSlotImage(id){
 slotImages.delete(id);const key=slotCacheKey(id);try{if(key)localStorage.removeItem(key);}catch{}
}
function reconcileSlotCache(){
 const n=slotMap?.[1]??caps?.[3];if(n==null)return;
 for(let i=0;i<n;i++){
  const used=(slotMap?slotMap[2+(i>>3)]:caps[4])&(1<<(i%8));
  if(!used){forgetSlotImage(i);continue;}
  if(!slotImages.has(i)){const key=slotCacheKey(i);
   try{const url=key&&localStorage.getItem(key);if(url&&/^data:image\/(?:png|webp);base64,/.test(url))slotImages.set(i,url);}catch{}}
 }
}
// Match device thumbnail sampling; always use the transmitted four-colour bytes.
function previewTile(frame){
 const out=new Uint8Array(1200);
 for(let y=0;y<60;y++)for(let x=0;x<80;x++){
  const px=x*5+2,v=frame[(y*5+2)*100+(px>>2)]>>(6-2*(px%4))&3;
  out[y*20+(x>>2)]|=v<<(6-2*(x%4));
 }
 return previewURL(out,80,60);
}
function previewURL(bytes,w=400,h=300){const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d'),im=ctx.createImageData(w,h),pal=[[0,0,0,255],[255,255,255,255],[255,255,0,255],[255,0,0,255]];
 let at=0;for(const b of bytes){for(let shift=6;shift>=0;shift-=2){im.data.set(pal[(b>>shift)&3],at);at+=4;}}ctx.putImageData(im,0,0);return c.toDataURL('image/png');}
function readKB(bytes){return (bytes/1000).toFixed(2);}
function readPace(start,bytes){const sec=Math.max(0.001,(performance.now()-start)/1000);return readKB(bytes/sec)+' KB/s · '+sec.toFixed(2)+' s';}
function readSlotPreview(slot){return exclusive(async()=>{
 forgetSlotImage(slot);renderInkSlots();
 const source=previewChar,target=tx;if(!source||!target)throw Error('请使用支持读槽的固件');
 const small=deviceVer>=180, total=small?1200:30000, start=performance.now(),name='槽 '+(slot+1)+' 回读';
 const progress=progressLog();const log=(t,update=false)=>{checkAction();(update?progress:addLog)(name+' · '+t);el('slotReadStatus').textContent=t;};
 log('0% · '+(small?'生成 80×60 缩略图':'旧固件，兼容模式回读全图'));
 try{
 const data=new Uint8Array(total),st=await statusInk(),step=Math.min(deviceVer>=234?236:232,st.getUint16(12,true)-8);
 if(step<1)throw Error('读取 MTU 无效');
 if(small){await writeInk([0x6a,slot]);for(let i=0;;i++){
  checkAction();const s=await statusInk();if(!s.getUint8(4)){if(s.getUint8(5))throw Error('设备读槽/校验失败 '+s.getUint8(5));break;}
  if(i>=120)throw Error('等待生成缩略图超时');await actionDelay(10);
 }}
 let crc=null,last=0,packets=0;
 for(let off=0;off<total;){checkAction();const n=Math.min(step,total-off);
  if(target!==tx||source!==previewChar)throw Error('设备连接已改变');
  await writeInk([small?0x6b:0x65,slot,off&255,off>>8,n]);const d=await source.readValue();
  if(d.byteLength!==8+n||d.getUint8(0)!==(small?2:1)||d.getUint8(1)!==slot||d.getUint16(2,true)!==off)throw Error('槽回读偏移或长度不匹配');
  const c=d.getUint32(4,true);if(crc!==null&&crc!==c)throw Error('读取期间槽内容已更改');crc=c;
  data.set(new Uint8Array(d.buffer,d.byteOffset+8,n),off);off+=n;packets++;
  const pct=Math.floor(100*off/total);if(pct<100&&pct>=last+15){log(pct+'% · '+readKB(off)+' / '+readKB(total)+' KB · '+packets+' / '+Math.ceil(total/step)+' 包 · '+readPace(start,off),true);last=pct;}
 }
 checkAction();if(crc32(data)!==crc||target!==tx||source!==previewChar)throw Error('槽回读 CRC 或连接校验失败');
 cacheSlotImage(slot,small?previewURL(data,80,60):previewTile(data));renderInkSlots();
 log('100% · '+readKB(total)+' KB / '+packets+' 包 · '+readPace(start,total)+' · CRC 正确');
 }catch(e){checkAction();throw Error(name+'已停止：'+e.message);}
});}
function readNativeSlotPreview(slot,id,v){return exclusive(async()=>{
 const source=previewChar,target=tx,g=nGeometry(id,v===6?4:v);
 if(!source||!target)throw Error('请使用支持原生槽回读的固件');
 const total=g.bytes,start=performance.now(),name='槽 '+(slot+1)+' 回读';
 const progress=progressLog(),log=(s,update=false)=>{checkAction();(update?progress:addLog)(name+' · '+s);};
 const status=await statusInk(),step=Math.min(236,status.getUint16(12,true)-8);
 if(step<8)throw Error('读取 MTU 无效');
 log('0% · '+readKB(total)+' KB 原生图像');
 try{
  const data=new Uint8Array(total);let off=0,expectedCrc=null,last=0,packets=0;
  await writeInk([0x6d,slot,v,step]);
  while(off<total){
   checkAction();if(target!==tx||source!==previewChar||id!==reportedPanel||v!==galleryVariant())throw Error('设备连接或驱动已改变');
   const d=await source.readValue();if(d.byteLength<9||d.getUint8(0)!==off%256||d.getUint8(1)!==(off>>>8)%256||d.getUint8(2)!==(off>>>16)%256)throw Error('原生槽回读偏移不匹配');
   const crc=d.getUint32(4,true);if(expectedCrc!==null&&crc!==expectedCrc)throw Error('读取期间槽内容已更改');expectedCrc=crc;
   let n;if(d.getUint8(3)){if(d.byteLength!==11)throw Error('原生槽压缩块长度错误');n=d.getUint16(9,true);if(!n||n>total-off)throw Error('原生槽压缩块越界');data.fill(d.getUint8(8),off,off+n);}
   else{n=d.byteLength-8;if(!n||n>total-off)throw Error('原生槽数据块长度错误');data.set(new Uint8Array(d.buffer,d.byteOffset+8,n),off);}
   off+=n;packets++;const pct=Math.floor(100*off/total);
   if(pct<100&&pct>=last+15){log(pct+'% · '+readKB(off)+' / '+readKB(total)+' KB · '+packets+' 包 · '+readPace(start,off),true);last=pct;}
  }
  checkAction();if(target!==tx||source!==previewChar||crc32(data)!==expectedCrc)throw Error('原生槽回读 CRC 或连接校验失败');
  const stride=Math.ceil(g.pw*g.b/8),pal=[[0,0,0,255],[255,255,255,255],[255,255,0,255],[255,0,0,255]],c=document.createElement('canvas');
  c.width=g.w;c.height=g.h;const ctx=c.getContext('2d'),im=ctx.createImageData(g.w,g.h);im.data.fill(255);
  if(v===6){
   const inks=omInk22.palette(id),colors=data.slice(0,32);
   const lut=Array.from(colors,code=>inks.find(row=>parseInt(row[0],4)===code));
   for(let y=0;y<g.ph;y++)for(let x=0;x<g.pw;x++){
    if(id===108&&x>=122)continue;
    const bit=5*(y*g.pw+x),i=32+(bit>>3),index=((data[i]|data[i+1]<<8)>>(bit&7))&31;
    const j=id===108?x*g.w+g.w-1-y:id===94?(g.h-1-x)*g.w+y:id===102?g.w*g.h-1-(y*g.w+x):y*g.w+x;
    const color=lut[index];if(!color)throw Error('图库色码与当前色表不匹配');
    im.data[4*j]=color[1];im.data[4*j+1]=color[2];im.data[4*j+2]=color[3];
   }
  }else for(let y=0;y<g.ph;y++)for(let x=0;x<g.pw;x++){
   const bit=x*g.b,raw=data[y*stride+(bit>>3)],code=raw>>(8-g.b-(bit&7))&((1<<g.b)-1);let a=x,b=y;
   if(id===13){a=y;b=g.h-1-x;}else if(g.pw<g.ph){a=g.w-1-y;b=x;}else if((id===39&&!v)||id===35){a=g.w-1-x;b=g.h-1-y;}
   if(a<0||a>=g.w||b<0||b>=g.h)continue;im.data.set(pal[code]||pal[1],(b*g.w+a)*4);
  }
  ctx.putImageData(im,0,0);const url=c.toDataURL('image/webp',0.9);
  try{localStorage.setItem(nativeCacheKey(id,v,slot),url);}catch{}
  renderInkSlots();log('100% · '+readKB(total)+' KB / '+packets+' 包 · '+readPace(start,total)+' · CRC 正确');
 }catch(e){checkAction();throw Error(name+'已停止：'+e.message);}
});}
async function slideStatus(){if(!diagChar||!(caps?.[2]&128))return;const d=await diagChar.readValue();
 el('slideState').textContent=['轮播已停止','顺序轮播中','随机轮播中'][d.getUint8(7)]||'未知';}
function startSlotSlide(random){const n=Number(el('slotSlideMinutes').value);
 if(!Number.isInteger(n)||n<1||n>65535){addLog('轮播间隔须为 1–65535 分钟');return;}
 return exclusive(async()=>{await writeInk(reportedPanel?[0x7b,random?2:1,n&255,n>>>8,galleryVariant()]:[0x68,random?2:1,n&255,n>>>8]);await waitPanel();await slideStatus();});}
function stopSlotSlide(){return exclusive(async()=>{await writeInk([0x68,0,0,0]);await slideStatus();});}
function eraseInkSlots(){
 if(connectedBoard===420&&deviceVer>=287){
  const peer=tx,key=dev?.id;
  if(!peer||!key||!slotMap?.[1]){addLog('请先连接设备并读取外置 Flash 槽位');return;}
  if(!confirm('清空这台设备外置 Flash 的全部非资源区？所有驱动、颜色模式的图片、未完成数据和未知数据都会永久删除。保留时钟字体和日历上下图。此操作不可撤销。'))return;
  return exclusive(async()=>{
   checkAction();
   if(tx!==peer||dev?.id!==key||connectedBoard!==420||deviceVer<287)throw Error('设备已改变，请重新确认');
   await writeInk([0x69,0xa5,0x5a]);
   clearSlotPreviews();
   try{
    const prefixes=['om-native-preview:'+key+':','om-slot:v1:'+key+':'];
    for(let i=localStorage.length-1;i>=0;i--){
     const k=localStorage.key(i);if(k&&prefixes.some(p=>k.startsWith(p)))localStorage.removeItem(k);
    }
   }catch{}
   addLog('正在清空所有驱动的图片槽，请等待设备完成');
   try{await waitPanel(false,350,300000);checkAction();addLog('全部非资源区已擦除，字体和日历上下图已保留');}
   finally{if(running===sequence&&tx===peer){await refreshExtra();await slideStatus();}}
  });
 }
 if(reportedPanel){
 const id=reportedPanel,v=galleryVariant();if(!confirm('仅擦除当前驱动及颜色模式下的已提交图片槽？'))return;
 return exclusive(async()=>{await refreshCatalog();if(nativeCatalog?.[0]!==id)throw Error('请重新读取槽位');
 try{for(let k=0;k<64;k++)if(nativeCatalog[galleryOffset(v)+(k>>3)]&(1<<(k&7))){await writeInk([0x5d,v,k]);await waitPanel();try{localStorage.removeItem(nativeCacheKey(id,v,k));}catch{}}}
 finally{if(running===sequence)await refreshExtra();}addLog('当前驱动的图片槽已擦除');});
 }if(!confirm('擦除全部由本固件写入的图片槽？不可撤销。外来数据不会擦除。'))return;
 return exclusive(async()=>{try{await writeInk([0x69]);await waitPanel();checkAction();addLog('本机拥有的图片已擦除，保留区不受影响');}
 finally{if(running===sequence){await refreshExtra();await slideStatus();}}});}
document.addEventListener('click',e=>{if(locked&&!protectedAction&&e.target.closest('#image-panel .tool-button,.om-import button'))void interruptInk();},true);
