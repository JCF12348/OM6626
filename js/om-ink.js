// OM Ink v1. New 128-bit service; control writes use ATT Write Request; optional image data uses Write Command.
const inkUuid=n=>'97584d0'+n.toString(16)+'-770f-40fa-a4f2-5cf034665a81';
const el=id=>document.getElementById(id);
let dev,tx,st,identity,locked=false;
const pause=ms=>new Promise(r=>setTimeout(r,ms));

let linking=false,closeInkSession;
function timedBLE(p,label,ms=8000){
 let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+'超时，请重连')),ms);})]).finally(()=>clearTimeout(timer));
}
// Serialize individual ATT transactions, not whole application jobs: status reads
// can run between image writes without sending STOP or advancing sequence.
function queuedService(service,current){
 let tail=Promise.resolve(),alive=true;
 const call=(f)=>{const run=tail.then(()=>{if(!alive||current!==dev||!current.gatt.connected)throw Error('连接已改变');
  return timedBLE(f(),'蓝牙事务').catch(e=>{if(e.message.includes('超时')&&alive){alive=false;current.gatt.disconnect();}throw e;});});
  tail=run.catch(()=>{});return run;};
 current.addEventListener('gattserverdisconnected',()=>{alive=false;},{once:true});
 return {getCharacteristic:async id=>{
  const c=await call(()=>service.getCharacteristic(id)),out={};
  for(const m of ['readValue','writeValueWithResponse','writeValueWithoutResponse'])if(typeof c[m]==='function')out[m]=(...a)=>call(()=>c[m](...a));
  return out;
 }};
}
let linkRadio='';
function trackRadio(s){
 if(deviceVer<303){linkRadio='';return;}
 if(s.byteLength!==20||s.getUint8(4)||(s.getUint8(18)&0xb0)!==0x80)return;
 const ticks=s.getUint16(17,true)&4095,rx=s.getUint8(19);
 if(ticks<6||ticks>3200||(rx&&rx<27))return;
 const detail='间隔 '+(ticks*1.25)+' ms'+(s.getUint8(18)&64?' · 有从机延迟':'')+' · 链路接收 '+(rx?rx+' B':'未报告');
 if(el('logDebug')?.checked&&linkRadio&&linkRadio!==detail)addLog(detail,'蓝牙');
 linkRadio=detail;
}
function inkLinkInfo(){
 const mtu=el('mtusize').value,n=Number(el('interleavedcount').value);
 return (mtu?'MTU '+mtu+' B':'MTU 未知')+' · '+(n>1?'每 '+n+' 包确认一次':'逐包确认')+(linkRadio?' · '+linkRadio:'');
}
async function observeInk(f){
 const session=tx;if(!session||protectedAction)return;
 try{const s=await f();if(session===tx&&f===statusInk)addLog('状态：'+(['图片','日历','时钟'][s.getUint8(1)]||'未知')+' · '+(s.getUint8(4)?'设备忙':'空闲')+' · '+el('vbatInk').textContent+' · '+inkLinkInfo(),'状态');}
 catch(e){if(session===tx)addLog('读取失败：'+e.message);}
}
let lastInkId='',lastInkName='';
try{
 lastInkId=localStorage.getItem('om-last-device')||'';
 const hint=JSON.parse(localStorage.getItem('om-last-ink-hint')||'null');
 if(hint&&hint.id===lastInkId)lastInkName=hint.name||'';
}catch{}
async function previousInkDevice(){
 const bt=navigator.bluetooth;
 if(!bt?.getDevices||(!lastInkName&&!lastInkId))return;
 const granted=await bt.getDevices();
 const same=lastInkName?granted.filter(d=>d.name===lastInkName):[];
 // Names can collide. A duplicate must match the saved browser identity.
 if(same.length===1)return same[0];
 return granted.find(d=>d.id===lastInkId);
}
async function restoreInkDevice(){
 if(dev)return;
 try{
  const found=await previousInkDevice();
  if(!dev&&!linking&&found){dev=found;controls();}
 }catch{/* A manual connection remains available. */}
}
// Auto-connect may only use a previously granted BluetoothDevice. Never
// pop up a picker from a timer, or reconnect after a manual disconnect.
let linkIntent=0,otaPeer=null;
function reconnectLater(peer,ota){
 const token=++linkIntent;
 let attempts=0,waits=0;
 const later=ms=>setTimeout(run,ms);
 const run=async()=>{
  if(token!==linkIntent||dev!==peer)return;
  if(linking||protectedAction||tx){
   if(!ota||!awaitingReboot&&tx&&!linking)return;
   if(++waits<35){later(1000);return;}
  }else{
   await connectInk(true,true);
   if(token!==linkIntent||tx||dev!==peer)return;
   if(++attempts<(ota?4:2)){later(2500);return;}
  }
  if(ota){
   const msg='升级结果待确认，请检查供电后点重连';
   meter('ota',msg,'#be8827');el('otaStatus').textContent=msg;addLog(msg,'升级');
  }
 };
 later(ota?2200:250);
}
document.addEventListener('DOMContentLoaded',async()=>{
 const token=linkIntent;
 await restoreInkDevice();
 if(linkIntent!==token||tx||linking||performance.getEntriesByType('navigation')[0]?.type!=='reload')return;
 if(dev&&(dev.id===lastInkId||lastInkName&&dev.name===lastInkName))reconnectLater(dev,false);
 else if(lastInkId)addLog(navigator.bluetooth?.getDevices?'上次设备未授权，请点「连接设备」':'请用自动重连启动器打开控制台，首次连接后即可直连','蓝牙');
});
let confirmedView=[null,1], requestedView=null;
function paintDisplay(){
 const [mode,theme]=requestedView?.view||confirmedView;
 el('inkMode').value=mode??'';el('inkTheme').value=theme??1;
 for(const [i,id] of ['calendarmodebutton','clockmodebutton'].entries())
  el(id).setAttribute('aria-pressed',String(!!tx&&mode===i+1));
 document.querySelectorAll('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',String(!!tx&&mode===1&&Number(b.dataset.theme)===theme)));
 if(el("themeTools").dataset.clockSupport)syncClockGallery();
}
function acceptDisplay(mode,theme,label,detail=""){
 checkAction();confirmedView=[mode,theme];paintDisplay();addLog(label+'：设备已接受'+detail);
}
function pictureView(label='图片'){return {view:[0,Number(el('inkTheme').value||1),label]};}
function acceptPicture(label='图片'){if(el('calendarDate'))el('calendarDate').value='';acceptDisplay(0,confirmedView[1],label);}
function controls(){syncPhotoStop();holidayUI();paintDisplay();el('reconnectInk').disabled=linking||(!dev&&!lastInkId)||(protectedAction&&!awaitingReboot);
 el('reconnectInk').title=dev?.name||lastInkName||'上次连接的设备';
 el('connectInk').disabled=linking||(protectedAction&&!awaitingReboot); for(const id of ['sendimgbutton','calendarmodebutton','clockmodebutton','clearscreenbutton','batteryStatus','refreshSlotsButton','readInk'])el(id).disabled=protectedAction||!tx;document.querySelectorAll('[data-theme]').forEach(b=>{b.disabled=protectedAction||!tx;});el('weekStart').disabled=protectedAction||!tx||!(caps?.[2]&32); const calendarDate=el('calendarDate');if(calendarDate)calendarDate.disabled=protectedAction;if(el('calendarToday'))el('calendarToday').disabled=protectedAction||!tx;el('calendarDateConfirm').disabled=protectedAction;for(const b of document.querySelectorAll('[data-rgb]'))b.disabled=protectedAction||!infoInk;extraControls();panelUI();}
// Only one Web Bluetooth transaction at a time. Replace pending actions instead of
// racing writes on the same GATT bearer. V1.9.2 releases the job independently of panel BUSY.
let sequence=0, running=0, chain=Promise.resolve(), protectedAction=false, awaitingReboot=false;
let otaOwner=0;
function otaUiLock(active){
 const app=document.querySelector('.app');
 if(app)app.inert=active;
}
let wakeAction=null;
function actionDelay(ms){checkAction();return new Promise(resolve=>{
 const finish=()=>{clearTimeout(timer);if(wakeAction===finish)wakeAction=null;resolve();};
 const timer=setTimeout(finish,ms);wakeAction=finish;
});}
function checkAction(){if(running && running!==sequence)throw Error('已被新操作替换');}
function exclusive(f,opts={}){
 if(protectedAction){addLog(awaitingReboot?'OTA 已提交，等待设备重启':'OTA 进行中，其他操作已锁定');return Promise.resolve();}
 const replacing=locked, mine=++sequence, session=tx;
 if(opts.ota){otaOwner=mine;protectedAction=true;otaUiLock(true);controls();}
 requestedView=opts.view?{view:opts.view,mine}:null;paintDisplay();
 if(opts.view)addLog('已请求：'+opts.view[2]);
 if(replacing)wakeAction?.();
 const next=chain.then(async()=>{
  if(mine!==sequence||session!==tx)return;
  running=mine;locked=true;controls();
  try{
   if(tx&&opts.prepare!==false){
    const state=await statusInk();checkAction();
    if(replacing||state.getUint8(4)||state.getUint8(6)){
     if(caps?.[2]&128){await writeInk([0x67]);el('slideState').textContent='轮播已停止';}else if(state.getUint8(6))await writeInk([0x44]);
     if(state.getUint8(4)){addLog((caps?.[2]&128)?'已请求停止，正在等设备释放旧任务':'设备仍在执行旧任务，正在等待');await waitPanel(true);}
    }
   }
   checkAction();await f(replacing);
   if(photoOwner===mine&&mine===sequence)meter('photo','已完成','#159564');
  }catch(e){if(mine===sequence){
    if(photoOwner===mine)meter('photo','传输或刷新失败','#d44');
    if(opts.ota)meter('ota','升级未完成','#d44');
   }
   if(mine===sequence)addLog((opts.view?opts.view[2]:'操作')+'未完成：'+(e.message||e));}
  finally{if(requestedView?.mine===mine)requestedView=null;running=0;locked=false;protectedAction=!!otaOwner||awaitingReboot;controls();}
 });
 const done=opts.ota?next.finally(()=>{if(otaOwner===mine){otaOwner=0;protectedAction=awaitingReboot;otaUiLock(false);controls();}}):next;
 chain=done.catch(()=>{});return done;
}
function interruptInk(photo=false){
 let stopped=false;
 return exclusive(async()=>{stopped=true;addLog('已停止当前操作');}).finally(()=>{
  if(photo&&!locked&&!protectedAction)meter('photo',stopped?'已取消传图':'未确认停止，请读取设备状态','#be8827');
 });
}
function crc32(a){let c=-1;for(const b of a){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^-1)>>>0;}
function timeBytes(){let d=new Date(),t=Math.floor(d.getTime()/1000)-d.getTimezoneOffset()*60;return [t&255,(t>>>8)&255,(t>>>16)&255,t>>>24];}
const writeInk=a=>{checkAction();return tx.writeValueWithResponse(Uint8Array.from(a));};
async function statusInk(){const source=st,s=await source.readValue();if(source!==st)throw Error('状态连接已改变');if((s.byteLength!==17&&s.byteLength!==20)||s.getUint8(0)!==1)throw Error('设备不是 OM Ink v1');trackRadio(s);el('mtusize').value=s.getUint16(12,true)+3;el('interleavedcount').value=!fastInk||(reportedPanel&&deviceVer<207)?1:48;const mv=s.getUint16(14,true);el("batteryStatus").textContent=mv?"电量 "+s.getUint8(16)+"%":"电量 --";el("vbatInk").textContent=mv?((mv/1000).toFixed(3)+" V · 估算电量 "+s.getUint8(16)+"%"):"电压 / 电量未知";return s;}
async function panelError(code){
 if(code===19)return '任务已取消，未确认完成';
 if(code===17)return '接收超时，设备已释放，重新发送即可';
 if(code===18)return '图片编码或压缩图块无效';
 if(code!==3)return '面板错误 '+code;
 let stage='';
 if(deviceVer>=204&&[41,42,56].includes(reportedPanel)&&diagChar){
  try{const d=await diagChar.readValue();if(d.byteLength>=20&&d.getUint8(0)===2)stage=['','复位','上电','刷新波形','关电'][d.getUint8(19)]||'';}catch{}
 }
 return (inkPanels[reportedPanel]?.[0]||'OM 默认')+'：'+stage+' BUSY 超时（错误 3）';
}
async function waitPanel(draining=false,interval=160,timeout=reportedPanel?300000:80000){for(const end=performance.now()+timeout;performance.now()<end;){checkAction();let s=await statusInk();checkAction();if(!s.getUint8(4)){if(!draining&&s.getUint8(5))throw Error(await panelError(s.getUint8(5)));return s;}await actionDelay(draining?15:interval);}throw Error('等待刷新超时，请检查面板 BUSY');}
// RSSI is only available from advertisements, not from the system chooser.
function chooseInkDevice(bt){
 const service=inkUuid(1);
 const system=name=>bt.requestDevice({filters:[{services:[service],...(name?{name}:{})}]});
 if(typeof bt.requestLEScan!=='function'||typeof HTMLDialogElement==='undefined')return system();
 return new Promise((resolve,reject)=>{
  const picker=document.createElement('dialog');
  picker.id='inkNearby';picker.setAttribute('aria-labelledby','nearbyTitle');
  picker.innerHTML='<strong id="nearbyTitle">附近设备 · 信号从强到弱</strong><p role="status">正在扫描…</p><div></div><footer><button type="button">系统选择器</button><button type="button">取消</button></footer>';
  const list=picker.querySelector('div'),info=picker.querySelector('p'),[manual,cancel]=picker.querySelectorAll('footer button');
  const devices=new Map(),known=new Map();
  let scan,timer,done=false;
  function stop(){
   clearTimeout(timer);bt.removeEventListener('advertisementreceived',receive);
   if(scan?.active)scan.stop();
  }
  function finish(row,abort=false){
   if(done)return;done=true;stop();window.removeEventListener('pagehide',leave);
   picker.close();picker.remove();
   if(abort){reject(new DOMException('已取消选择','AbortError'));return;}
   // A scan does not grant GATT permission. Keep the chooser inside the click.
   try{resolve(known.get(row?.id)||system(row?.name));}catch(e){reject(e);}
  }
  function leave(){finish(null,true);}
  function receive(e){
   if(done||!e.device?.id||!Number.isFinite(e.rssi)||e.rssi===127)return;
   if(e.uuids?.length&&!e.uuids.includes(service))return;
   const id=e.device.id;
   let row=devices.get(id);
   if(!row){
    const button=document.createElement('button');button.type='button';
    row={id,button};devices.set(id,row);button.onclick=()=>finish(row);
   }
   row.name=e.device.name||e.name||row.name;row.rssi=e.rssi;
   row.button.textContent=(row.name||'未命名设备')+'   '+row.rssi+' dBm';
   const sorted=[...devices.values()].sort((a,b)=>b.rssi-a.rssi||a.id.localeCompare(b.id));
   sorted.forEach(({button},i)=>{if(list.children[i]!==button)list.insertBefore(button,list.children[i]||null);});
   info.textContent='已发现 '+devices.size+' 台 · 新设备需系统授权';
  }
  picker.oncancel=e=>{e.preventDefault();leave();};cancel.onclick=leave;manual.onclick=()=>finish(null);
  document.body.append(picker);picker.showModal();window.addEventListener('pagehide',leave);
  bt.addEventListener('advertisementreceived',receive);
  (async()=>{
   try{
    const handle=await bt.requestLEScan({filters:[{services:[service]}],keepRepeatedDevices:true});
    if(done){handle.stop();return;}
    scan=handle;
    timer=setTimeout(()=>{stop();info.textContent=devices.size?'扫描结束 · 请选择设备':'未收到信号，可使用系统选择器';},12000);
   }catch{
    stop();info.textContent='浏览器未开放扫描，请使用系统选择器';return;
   }
   try{for(const d of await bt.getDevices())known.set(d.id,d);}catch{}
  })();
 });
}
async function connectInk(reuse=false,automatic=false){
 if(!automatic){linkIntent++;otaPeer=null;}
 if(automatic&&(!reuse||!dev||dev.id!==lastInkId&&(!lastInkName||dev.name!==lastInkName)))return;
 if(linking||(protectedAction&&!awaitingReboot))return;
 linking=true;controls();
 try{
  if(dev?.gatt.connected&&tx&&(ledPending||ledWrite))await flushLed();
  if(!reuse&&dev?.gatt.connected&&tx){sequence++;dev.gatt.disconnect();return;}
  if(!navigator.bluetooth)throw Error('请用支持 Web Bluetooth 的 Chrome / Edge，从 localhost 或 HTTPS 打开');
  let current=reuse?dev:await chooseInkDevice(navigator.bluetooth);
  if(reuse&&!current)current=await previousInkDevice();
  if(reuse&&!current)throw Error('没有可用的上次授权，请点击「连接设备」重新授权');
  const started=performance.now();
  if(!current)throw Error('请先连接一次设备');
  addLog((automatic?'正在自动重连':reuse?'正在重连':'正在连接')+' · '+(current.name||'蓝牙设备'),'蓝牙');
  if(reuse&&current.gatt.connected){
   await new Promise((resolve,reject)=>{
    const done=()=>{clearTimeout(timer);resolve();};
    const timer=setTimeout(()=>{current.removeEventListener('gattserverdisconnected',done);reject(Error('等待断开超时，请再点重连'));},5000);
    current.addEventListener('gattserverdisconnected',done,{once:true});sequence++;current.gatt.disconnect();
   });
  }
  dev=current;if(awaitingReboot&&!current.gatt.connected){protectedAction=awaitingReboot=false;}await exclusive(async()=>{
   for(let attempt=0;attempt<=3;attempt++){
    if(attempt){
     addLog('连接中断，自动重试 '+attempt+'/3','蓝牙');
     await actionDelay(700*attempt);
    }
    checkAction();
    if(dev!==current)return;
    try{await openInkDevice(current,started);return;}
    catch(e){
     if(attempt===3||!e.retryLink||dev!==current)throw e;
    }
   }
  },{prepare:false});
 }catch(e){addLog((reuse?'重连':'连接')+'未完成：'+(e.message||e));}
 finally{linking=false;controls();}
}
async function openInkDevice(current,started=performance.now()){
 closeInkSession?.();
 let closed=false,opening=true,serviceReady=false;
 const disconnected=()=>{
  if(closed||dev!==current)return;
  if(el('calendarDate'))el('calendarDate').value='';
  el('liveFirmware').textContent='';
  if(el('photoMeter'))el('photoMeter').hidden=true;
  if(el('otaMeter')&&!awaitingReboot&&otaPeer!==current)el('otaMeter').hidden=true;
  closed=true;current.removeEventListener('gattserverdisconnected',disconnected);
  if(closeInkSession===disconnected)closeInkSession=null;
  if(!opening){sequence++;wakeAction?.();}requestedView=null;confirmedView=[null,1];otaOwner=0;otaUiLock(false);awaitingReboot=protectedAction=false;resetExtras();tx=st=capChar=caps=null;slotMap=slotChar=diagChar=null;slotPage=0;el('extraInfo').textContent='未连接';linkRadio='';el('mtusize').value=el('interleavedcount').value='';el('vbatInk').textContent='未连接';el('batteryStatus').textContent='电量 --';el('idInk').textContent='—';el('connectInk').textContent='连接设备';controls();if(!opening)addLog(otaPeer===current?'设备重启中，等待自动重连':'蓝牙已断开');};
 closeInkSession=disconnected;
 current.addEventListener('gattserverdisconnected',disconnected,{once:true});
 try{const server=await timedBLE(current.gatt.connect(),'连接设备',12000);
 const ensure=()=>{if(closed||current!==dev||!current.gatt.connected)throw Error('GATT 连接已断开');};
 ensure();
 const service=await timedBLE(server.getPrimaryService(inkUuid(1)),'发现服务');
 ensure();
 const svc=queuedService(service,current);tx=await svc.getCharacteristic(inkUuid(2));st=await svc.getCharacteristic(inkUuid(3));
 capChar=caps=null;try{capChar=await svc.getCharacteristic(inkUuid(5));}catch(e){if(e.name!=='NotFoundError')throw e;}await readCapabilities();await readV12(svc);ensure();showStorage();serviceReady=true;if(deviceVer>=234)await writeInk([0x6c,+el("imageNameStamp").checked]);el('otaStatus').textContent=deviceVer?(connectedBoard?'GWYY-'+connectedBoard+' · ':'')+'当前固件版本 '+deviceVer:'此固件不支持 OTA';
 identity=await svc.getCharacteristic(inkUuid(4));const deviceName=new TextDecoder().decode(await identity.readValue());el('idInk').textContent=deviceName;const s=await statusInk();confirmedView=[s.getUint8(1),s.getUint8(2)];paintDisplay();if(caps?.[2]&32)await readLayoutInk();
 ensure();
 if(current.id){
  lastInkId=current.id;lastInkName=current.name||deviceName||'';
  try{localStorage.setItem('om-last-device',lastInkId);
   localStorage.setItem('om-last-ink-hint',JSON.stringify({id:lastInkId,name:lastInkName}));}catch{}
 }
 const mode=s.getUint8(1),theme=s.getUint8(2);
 const view=['图片','日历','时钟'][mode]||'未知模式';
 const themeName=mode===1?(document.querySelector('[data-theme="'+theme+'"]')?.textContent||'主题 '+theme):'';
 addLog('当前显示：'+view+(themeName?' / '+themeName:'')+' · '+el('vbatInk').textContent,'状态');
 if(el('logDebug')?.checked)addLog(inkLinkInfo(),'蓝牙');
 const screen=reportedPanel?inkPanels[reportedPanel]:omDefault;
 if(screen)addLog(screen[0]+' · '+screen[1]+'×'+screen[2],'屏幕');
 if(s.getUint16(14,true)&&s.getUint8(16)<=15)addLog('电量不足，请尽快更换电池','提醒');
 const rawTemp=nativeCatalog?.[29],temp=rawTemp>127?rawTemp-256:rawTemp;
 if(rawTemp!=null&&rawTemp!==128&&temp<5)addLog('屏温 '+temp+'℃，低温可能影响刷新','提醒');
 const count=slotMap?.[1];
 if(count){
  let free=0;
  for(let i=0;i<count;i++)if(!((slotMap[2+(i>>3)]|slotMap[10+(i>>3)])&(1<<(i&7))))free++;
  const blocks=galleryBlocks(reportedPanel,galleryVariant());
  addLog('空闲 '+free+' / '+count+' 块'+(galleryVariant()===6?' · 最多可新增 '+Math.floor(free/blocks)+' 张 22 色图片':'')+(free<blocks?' · 空间不足':''),'图库');
 }
 ensure();opening=false;
 el('liveFirmware').textContent=deviceVer?' · V'+deviceVer:'';
 verifyReconnectedOTA(deviceName);otaPeer=null;
 el('connectInk').textContent='断开连接';addLog('已连接 '+deviceName+' · 耗时 '+((performance.now()-started)/1000).toFixed(2)+' s · 固件 V'+(deviceVer||'未知')+' · '+(s.getUint8(7)?'设备已校时':'请校时')+(s.getUint8(4)?' · 面板刷新中':''));}
 catch(e){
  const retryLink=!serviceReady&&e.name!=='SecurityError'&&e.name!=='NotAllowedError';
  disconnected();
  if(current===dev&&current.gatt.connected)try{current.gatt.disconnect();}catch{}
  const failure=Error('设备连接失败：'+(e.message||e));failure.retryLink=retryLink;throw failure;
 }
}
function showInk(op){
 if(op===0x52){const d=el('calendarDate');if(d)d.value='';}return exclusive(async()=>{
 let a=op===0x53?[op,...timeBytes()]:[op];
 await writeInk(a);checkAction();addLog('设备已接受'+(op===0x53?'校时':'刷新请求'));await waitPanel();addLog(op===0x53?'校时完成':'刷新完成');
});}
let capChar=null, caps=null;
async function refreshCatalog(){const source=catalogChar;if(!source)return;
 const v=await source.readValue();if(catalogChar!==source)return;
 if(v.byteLength>=26){nativeCatalog=new Uint8Array(v.buffer,v.byteOffset,v.byteLength).slice();el('partialClock').value=String(nativeCatalog[0]===109?1:nativeCatalog[26]||0);el('clockFace').dataset.accepted=el('clockFace').value=String(nativeCatalog[70]<=10?nativeCatalog[70]:0);syncClockGallery();}
}
async function readCapabilities(){
 if(capChar){const source=capChar,v=await source.readValue();if(source!==capChar)return;if(v.byteLength===7&&v.getUint8(0)===0x49&&v.getUint8(1)===1)caps=new Uint8Array(v.buffer,v.byteOffset,v.byteLength).slice();}
}
async function readSlots(){
 if(slotChar){const source=slotChar,v=await source.readValue();if(source!==slotChar)return;if(v.byteLength!==26||v.getUint8(0)!==1||v.getUint8(1)>64)throw Error('图片槽信息无效');slotMap=new Uint8Array(v.buffer,v.byteOffset,v.byteLength).slice();}
 reconcileSlotCache();
}
async function refreshExtra(){
 await refreshCatalog();await readCapabilities();await readSlots();showStorage();controls();
}
function showStorage(){
 if(caps&&!infoInk){el('ledOn').checked=!!caps[6];el('ledInk').value=caps[6]||30;el('ledPct').textContent=el('ledInk').value+'%';}
 el('extraInfo').textContent=!caps?'需扩展版固件；仍可原始传图':([108,109].includes(reportedPanel)&&slotMap?.[1]>0&&!caps[3])?'内置 Flash · '+slotMap[1]+' 个图片槽':caps[3]?'外置 SPI Flash · '+(slotMap?.[1]??caps[3])+' 个槽':'未检测到支持的外置 Flash';
}
function extraControls(){fontControls();
 renderInkSlots();for(const b of document.querySelectorAll("[data-slot-batch]"))b.disabled=(reportedPanel&&deviceVer<209)||protectedAction||!tx||!(caps?.[2]&128);
 el('ledOn').disabled=el('ledInk').disabled=protectedAction||!tx||!caps;el('ledMode').disabled=deviceVer<300||protectedAction||!tx||!infoInk;el('ledColor').disabled=protectedAction||!tx||!infoInk;el('otaStart').disabled=protectedAction||!infoInk||!tx;
}
function slotOp(op){const i=+el('slotInk').value,label='槽位 '+(i+1)+' 图片';return exclusive(async()=>{
 if(op===0x63&&!confirm('删除槽 '+(i+1)+' 中本固件写入的图片？'))return;
 await writeInk([op,i]);if(op===0x62)acceptPicture(label);try{await waitPanel();}finally{if(running===sequence)await refreshExtra();}checkAction();addLog('槽位 '+(i+1)+(op===0x62?'：图片已显示':'：图片已删除'),'图库');
},op===0x62?pictureView(label):{});}
// JD79668: one 2-bit index per pixel, left pixel occupies bits 7:6.
// Dithered pixels already belong to the panel palette. Only brush/antialias
// pixels outside the palette need the reference editor's colour matcher.
// Logical pixel masks from the ID108 calendar footer font (wqy9_t_lunar).
const inkNameGlyphs={"-":[7,0,-5,63],"0":[7,0,-8,30,51,51,51,51,51,51,30],"1":[7,0,-8,12,15,12,12,12,12,12,63],"2":[7,0,-8,30,51,48,48,24,12,6,63],"3":[7,0,-8,30,51,48,28,48,48,51,30],"4":[7,0,-8,24,28,30,30,27,63,24,24],"5":[7,0,-8,63,3,3,31,48,48,51,30],"6":[7,0,-8,30,51,3,31,51,51,51,30],"7":[7,0,-8,63,48,48,24,24,12,12,12],"8":[7,0,-8,30,51,51,30,51,51,51,30],"9":[7,0,-8,30,51,51,51,62,48,51,30],"A":[9,0,-8,24,24,60,60,102,126,195,195],"B":[8,0,-8,63,99,99,63,99,99,99,63],"C":[8,0,-8,124,6,3,3,3,3,6,124],"D":[9,0,-8,63,99,195,195,195,195,99,63],"E":[7,0,-8,63,3,3,63,3,3,3,63],"F":[7,0,-8,63,3,3,31,3,3,3,3],"G":[8,0,-8,124,6,3,3,115,99,102,124],"M":[9,0,-8,231,231,255,255,219,219,195,195],"O":[9,0,-8,60,102,195,195,195,195,102,60],"W":[11,0,-8,819,819,819,510,510,510,204,204],"Y":[7,0,-8,51,51,30,30,12,12,12,12]};
function stampInkName(rgba,w,h){
 if(!el('imageNameStamp').checked)return false;
 const name=tx&&el('idInk').textContent.trim();
 if(!/^GWYY-OM-[0-9A-F]{4}$/i.test(name||'')){addLog('未取得当前设备 SSID，未发送图片');throw Error('缺少设备 SSID');}
 let pen=0,xmin=Infinity,ymax=-Infinity;const dots=[];
 for(const ch of name.toUpperCase()){
  const [advance,dx,dy,...rows]=inkNameGlyphs[ch];
  rows.forEach((mask,i)=>{for(let j=0;mask;mask>>>=1,j++)if(mask&1){
   const x=pen+dx+j,y=dy+i;dots.push([x,y]);xmin=Math.min(xmin,x);ymax=Math.max(ymax,y);
  }});pen+=advance;
 }
 function pixel(x,y,color){const k=4*((y+h-2-ymax)*w+x+1-xmin);rgba[k]=rgba[k+1]=rgba[k+2]=color;rgba[k+3]=255;}
 for(const [x,y] of dots)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)pixel(x+i,y+j,255);
 for(const [x,y] of dots)pixel(x,y,0);return true;
}
document.addEventListener('DOMContentLoaded',()=>{
 const b=el('imageNameStamp');try{b.checked=localStorage.getItem('om-image-name')==='1';}catch{}
 b.addEventListener('change',()=>{try{localStorage.setItem('om-image-name',b.checked?'1':'0');}catch{}if(tx&&deviceVer>=234&&!protectedAction)writeInk([0x6c,+b.checked]).catch(e=>addLog('槽位 SSID 同步失败：'+e.message));});
});
function packInk420(image,documentInk=false){
 if(image.width!==400||image.height!==300)throw Error('画布必须为 400 × 300');
 const a=image.data,out=new Uint8Array(30000);
 for(let i=0,o=0;o<out.length;o++){let v=0;
 for(let j=0;j<4;j++,i+=4){const r=a[i],g=a[i+1],b=a[i+2];
 const c=documentInk && Math.max(r,g,b)-Math.min(r,g,b)<=4 && Math.max(r,g,b)<211 ? 0 : (r===0&&g===0&&b===0)?0:(r===255&&g===255&&b===255)?1:
 (r===255&&g===255&&b===0)?2:(r===255&&g===0&&b===0)?3:findClosestColor(r,g,b,'fourColor').value;
 v=(v<<2)|c;}out[o]=v;}return out;
}
// Time browser GATT promises, not RF airtime. No extra reads or writes.
function imageWriteTiming(){
 let quick=0,ack=0,quickMs=0,ackMs=0,max=0;
 return {
  record(fast,start){
   const ms=performance.now()-start;
   if(fast){quick++;quickMs+=ms;}else{ack++;ackMs+=ms;}
   max=Math.max(max,ms);
  },
  report(){
   if(el('logDebug')?.checked)addLog('传图写入耗时 · 快写 '+quick+' 包 / '+(quickMs/1000).toFixed(2)+' s · 确认写 '+ack+' 包 / '+(ackMs/1000).toFixed(2)+' s · 单包最长 '+Math.round(max)+' ms'+(linkRadio?' · '+linkRadio:''));
  }
 };
}
function planPackets(a,step,allowRle){
 const rawCount=Math.ceil(a.length/step);
 if(allowRle){const chunks=rleCompressMTU(a,step),bytes=chunks.reduce((n,b)=>n+b.length,0);
 if(bytes+chunks.length*3<a.length+rawCount*3&&chunks.length<=rawCount){
 let off=0;const packets=chunks.map(b=>{const p={off,b};for(let i=0;i<b.length;){const c=b[i++];off+=c&128?(c&127)+3:c+1;i+=c&128?1:c+1;}return p;});
 if(off!==a.length)throw Error('RLE 长度校验失败');return {op:0x45,bytes,packets};}}
 const packets=[];for(let off=0;off<a.length;off+=step)packets.push({off,b:a.subarray(off,off+step)});
 return {op:0x42,bytes:a.length,packets};
}
function fitEditor(w,h){if(canvas.width===w&&canvas.height===h)return ctx;const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),s=Math.min(w/canvas.width,h/canvas.height);
 x.fillStyle='white';x.fillRect(0,0,w,h);x.drawImage(canvas,(w-s*canvas.width)/2,(h-s*canvas.height)/2,s*canvas.width,s*canvas.height);return x;}
async function sendPanelImage(id,v,data){
   const g=nGeometry(id,v);
   if(await sendNativeDirect(v,data))return;
   await refreshExtra();
   const n=slotMap?.length===26?slotMap[1]:0,blocks=Math.ceil(data.length/32512);
   let k=0;for(;k<Math.floor(n/blocks);k++){
    let free=true;for(let j=0;j<blocks;j++){const s=n-1-k*blocks-j,b=1<<(s%8),i=s>>3;
     if((slotMap[2+i]|slotMap[10+i]|slotMap[18+i])&b){free=false;break;}}
    if(free)break;
   }
   const streamXL=deviceVer>=287&&(id===56||id===105)&&(v===0||v===1);
   if(k>=Math.floor(n/blocks)&&(streamXL||(deviceVer>=219&&id>=95&&id<=97&&v===1))){
    await streamPanelBands(id,v,data);return;
   }
   if(k>=Math.floor(n/blocks))throw Error((deviceVer<217?'当前固件不支持大图压缩 RAM 直传':'当前图超过无损 RAM 暂存容量')+'；'+(!slotMap?'未读到图片槽状态':!n?'未检测到外置 Flash':'外置 Flash 无完整空闲组（每组需 '+blocks+' 块）')+'；已有图片槽未改动');
   addLog('发送 '+g.w+'×'+g.h+' · '+modeLabels[editorProfile(id,v).mode]+' · '+readKB(data.length)+' KB · 临时图片组 '+(k+1));
   await nativeTransfer('send',v,k,data);
   await writeInk([0x5d,v,k]);await waitPanel();await refreshExtra();addLog('已释放临时图片组 '+(k+1));
}
function sendimg(toSlot=false,white=false){
 if(xlEdit){if(!toSlot&&!white)xlCloseEdit(true);return;}
 if(protectedAction)return;
 if(!white&&(imageDecoding||window.collageLoading?.())){addLog('图片解码中，请等预览出现后发送');return;}
 const slot=+el('slotInk').value;
 const hasSource=cropManager?.hasImage()||canvas?.dataset.collageEditing==='1';
 const pick=()=>{addLog('请先选择图片；预览后再点击'+(toSlot?'存入':'发送图片'));el('imageFile').click();};

 const encStart=performance.now();if(!white)flushEditorPreview();
 if(!white&&hasSource){
  const choices=['ditherMode','scenePick','ditherAlg'].map(id=>el(id)?.selectedOptions?.[0]?.text).filter(Boolean);
  if(choices.length)addLog(choices.join(' · '),'图像');
 }
 if(reportedPanel){
  const id=reportedPanel,v=+el('nativeMode').value,g=nGeometry(id,v);
  const pixels=fitEditor(g.w,g.h).getImageData(0,0,g.w,g.h).data;
  if(!white&&!hasSource&&!pixels.some((x,i)=>(i%4!==3)&&x<248)){pick();return;}
  if(v===4){
   if(white)return addLog('请使用清屏按钮');
   if(toSlot&&galleryVariant()!==6)return addLog('22 色存图需要 V307 和有效图库目录');
   if(toSlot&&nativeCatalog[62+(slot>>3)]&(1<<(slot&7))&&!confirm('覆盖 22 色槽位 '+(slot+1)+'？写入中断可能丢失原图，建议优先使用空槽。'))return;
   return sendInk22Canvas(pixels,g.w,g.h,id,toSlot?slot:null);
  }
  if(white)pixels.fill(255);else if(!toSlot)stampInkName(pixels,g.w,g.h);
  if(toSlot&&nativeCatalog?.[0]===id&&(nativeCatalog[galleryOffset(v)+(slot>>3)]&(1<<(slot&7)))&&
     !confirm('覆盖槽位 '+(slot+1)+'？写入中断可能丢失原图，建议优先使用空槽。'))return;
  const data=nPack(id,v,pixels);
  return exclusive(async()=>{
   if(reportedPanel!==id)throw Error('驱动已切换');
   if(toSlot){await nativeTransfer('save',v,slot,data);try{localStorage.setItem(nativeCacheKey(id,v,slot),uploadSlotPreview());}catch{}renderInkSlots();return;}
   await sendPanelImage(id,v,data);
  },toSlot?{}:pictureView());
 }
 // Legacy slots are explicitly 400x300; fit the whole editor, never crop its top-left.
 let legacyCtx=ctx;
 if(!white&&(canvas.width!==400||canvas.height!==300)){
  const tmp=document.createElement('canvas');tmp.width=400;tmp.height=300;legacyCtx=tmp.getContext('2d');
  legacyCtx.fillStyle='white';legacyCtx.fillRect(0,0,400,300);const z=Math.min(400/canvas.width,300/canvas.height);
  legacyCtx.drawImage(canvas,(400-canvas.width*z)/2,(300-canvas.height*z)/2,canvas.width*z,canvas.height*z);
  addLog('存入兼容图片槽：整张适配到 400×300');
 }
 const legacyImage=white?null:legacyCtx.getImageData(0,0,400,300);
 let a=white?new Uint8Array(30000).fill(0x55):packInk420(legacyImage,!!paintManager.currentTool),packMs=performance.now()-encStart,slotSession=tx;
 if(!white&&!hasSource&&a.every(v=>v===0x55)){pick();return;}
 if(!white&&!toSlot&&stampInkName(legacyImage.data,400,300))a=packInk420(legacyImage,!!paintManager.currentTool);
 const originalPreview=toSlot?uploadSlotPreview():null;
 return exclusive(async()=>{
 if(tx!==slotSession)return;
 const s=await statusInk(),planStart=performance.now(),step=Math.min(241,Math.max(17,s.getUint16(12,true)-3));
 if(a.length!==30000)throw Error('帧尺寸错误');const crc=crc32(a),plan=planPackets(a,step,caps?.[2]&1);
 const label='MTU '+(s.getUint16(12,true)+3)+' B · 编码 '+Math.round(packMs+performance.now()-planStart)+' ms · '+(plan.op===0x45?'RLE':'原始')+' '+readKB(plan.bytes)+' / '+readKB(a.length)+' KB · '+plan.packets.length+' 个数据包';let started=false;
 photoBegin();addLog((toSlot?'开始存入槽位 '+(slot+1):'开始传图')+' · '+label);const progress=progressLog();
 const start=performance.now();const timing=imageWriteTiming();let fast=!!fastInk&&typeof fastInk.writeValueWithoutResponse==='function',replayed=false,writes=0,airBytes=0,payloadBytes=0,resume=0,lastLog=start;
 if(toSlot){pendingSlot={slot,session:slotSession,url:originalPreview};renderInkSlots();}
 try{for(;;){
 if(!resume)await writeInk([0x41,0x30,0x75,crc&255,(crc>>>8)&255,(crc>>>16)&255,crc>>>24]);started=true;
 try{let i=0;for(const {off,b} of plan.packets){checkAction();if(off<resume){i++;continue;}const packet=Uint8Array.from([plan.op,off&255,off>>>8,...b]);
 // Every 48th packet uses the original acknowledged characteristic as an ordering/error checkpoint.
 writes++;airBytes+=packet.length;const quick=fast&&((i+1)%48)!==0,at=performance.now();
 if(quick)await fastInk.writeValueWithoutResponse(packet);else await writeInk(packet);
 timing.record(quick,at);
 payloadBytes+=b.length;i++;
 if(performance.now()-lastLog>=150||i===plan.packets.length){lastLog=performance.now();
  progress('传输 '+photoStats(start,plan.packets[i]?.off??a.length,a.length,payloadBytes,writes));}}
 await writeInk(toSlot?[0x61,slot]:[0x43]);started=false;if(!toSlot)acceptPicture();break;
 }catch(e){checkAction();if(!fast||!dev?.gatt.connected)throw e;resume=0;if(diagChar){const d=await diagChar.readValue();const o=d.getUint16(4,true);if(d.getUint8(3)&&plan.packets.some(p=>p.off===o))resume=o;}
 if(!resume)await writeInk([0x44]);fast=false;replayed=true;}}
 photoWait(!toSlot);const since=performance.now();timing.report();const summary=transferStats(start,a.length,a.length,payloadBytes,writes);progress('传输完成 · '+summary+' · 等待'+(toSlot?'写槽':'刷屏'));
 let elapsed;try{await waitPanel();checkAction();elapsed=((performance.now()-since)/1000).toFixed(2);if(toSlot&&tx===slotSession)cacheSlotImage(slot,originalPreview);}
 finally{if(toSlot&&running===sequence)await refreshExtra();}
 checkAction();addLog((toSlot?'写槽完成':'图片刷新完成')+' · '+label+' · '+(replayed?'已可靠重传 1 次':fast?'快速 · 重试 0':'可靠 · 重试 0')+' · 实发 '+readKB(airBytes)+' KB / '+writes+' 数据包'+' · 传输 '+summary+' · '+(toSlot?'写槽':'刷屏')+' '+elapsed+' s');}
 catch(e){if(started&&dev?.gatt.connected)try{await writeInk([0x44]);}catch{}throw e;}
 finally{if(toSlot&&pendingSlot?.session===slotSession){pendingSlot=null;renderInkSlots();}}
},toSlot?{}:pictureView());}
