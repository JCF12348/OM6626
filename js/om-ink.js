// OM Ink v1. New 128-bit service; control writes use ATT Write Request; optional image data uses Write Command.
const inkUuid=n=>'97584d0'+n.toString(16)+'-770f-40fa-a4f2-5cf034665a81';
const el=id=>document.getElementById(id);
let dev,tx,st,identity,locked=false;
const pause=ms=>new Promise(r=>setTimeout(r,ms));

let linking=false;
async function restoreInkDevice(){
 if(dev||!navigator.bluetooth?.getDevices)return;
 try{
  const id=localStorage.getItem('om-last-device');if(!id)return;
  const devices=await navigator.bluetooth.getDevices();
  if(!dev&&!linking){dev=devices.find(d=>d.id===id);controls();}
 }catch{/* Browser does not expose previously granted devices. */}
}
document.addEventListener('DOMContentLoaded',restoreInkDevice);
function controls(){el('reconnectInk').disabled=linking||!dev||protectedAction;
 el('connectInk').disabled=linking||(protectedAction&&!awaitingReboot); for(const id of ['sendimgbutton','calendarmodebutton','clockmodebutton','clearscreenbutton','batteryStatus','refreshSlotsButton','syncInk','refreshInk','readInk'])el(id).disabled=protectedAction||!tx;document.querySelectorAll('[data-theme]').forEach(b=>{b.disabled=protectedAction||!tx;b.setAttribute('aria-pressed',String(b.dataset.theme===el('inkTheme').value));});el('weekStart').disabled=protectedAction||!tx||!(caps?.[2]&32);for(const b of document.querySelectorAll('[data-rgb]'))b.disabled=protectedAction||!infoInk;extraControls();panelUI();}
// Only one Web Bluetooth transaction at a time. Replace pending actions instead of
// racing writes on the same GATT bearer. V1.9.2 releases the job independently of panel BUSY.
let sequence=0, running=0, chain=Promise.resolve(), protectedAction=false, awaitingReboot=false;
let wakeAction=null;
function actionDelay(ms){checkAction();return new Promise(resolve=>{
 const finish=()=>{clearTimeout(timer);if(wakeAction===finish)wakeAction=null;resolve();};
 const timer=setTimeout(finish,ms);wakeAction=finish;
});}
function checkAction(){if(running && running!==sequence)throw Error('已被新操作替换');}
function exclusive(f,opts={}){
 if(protectedAction){addLog('OTA 已提交，等待设备重启');return Promise.resolve();}
 const replacing=locked, mine=++sequence, session=tx;
 if(replacing)wakeAction?.();
 const next=chain.then(async()=>{
  if(mine!==sequence||session!==tx)return;
  running=mine;locked=true;controls();
  try{
   if(tx&&opts.prepare!==false){
    const state=await statusInk();checkAction();
    if(replacing||state.getUint8(4)||state.getUint8(6)){
     if(caps?.[2]&128){await writeInk([0x67]);el('slideState').textContent='轮播已停止';}else if(state.getUint8(6))await writeInk([0x44]);
     if(state.getUint8(4)){addLog('已取消旧任务，切换到最新操作');await waitPanel(true);}
    }
   }
   checkAction();await f();
  }catch(e){if(mine===sequence)addLog('未完成：'+(e.message||e));}
  finally{running=0;locked=false;protectedAction=awaitingReboot;controls();}
 });
 chain=next.catch(()=>{});return next;
}
function interruptInk(){return exclusive(async()=>{if(caps?.[2]&128)await writeInk([0x67]);addLog('已停止当前操作');});}
function crc32(a){let c=-1;for(const b of a){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^-1)>>>0;}
function timeBytes(){let d=new Date(),t=Math.floor(d.getTime()/1000)-d.getTimezoneOffset()*60;return [t&255,(t>>>8)&255,(t>>>16)&255,t>>>24];}
const writeInk=a=>{checkAction();return tx.writeValueWithResponse(Uint8Array.from(a));};
async function statusInk(){const s=await st.readValue();if(s.byteLength!==17||s.getUint8(0)!==1)throw Error('设备不是 OM Ink v1');const mv=s.getUint16(14,true);el("batteryStatus").textContent=mv?"电量 "+s.getUint8(16)+"%":"电量 --";el("vbatInk").textContent=mv?((mv/1000).toFixed(3)+" V · 估算电量 "+s.getUint8(16)+"%"):"电压 / 电量未知";return s;}
async function waitPanel(draining=false){for(const end=performance.now()+(reportedPanel?300000:80000);performance.now()<end;){checkAction();let s=await statusInk();checkAction();if(!s.getUint8(4)){if(!draining&&s.getUint8(5))throw Error('面板错误 '+s.getUint8(5));if(!draining)addLog('设备报告：本次刷新已完成');return;}await actionDelay(draining?15:160);}throw Error('等待刷新超时，请检查面板 BUSY');}
async function connectInk(reuse=false){
 if(linking||(protectedAction&&(!awaitingReboot||reuse)))return;
 linking=true;controls();
 try{
  if(dev?.gatt.connected&&tx&&(ledPending||ledWrite))await flushLed();
  if(!reuse&&dev?.gatt.connected&&tx){sequence++;dev.gatt.disconnect();return;}
  if(!navigator.bluetooth)throw Error('请用支持 Web Bluetooth 的 Chrome / Edge，从 localhost 或 HTTPS 打开');
  const current=reuse?dev:await navigator.bluetooth.requestDevice({filters:[{services:[inkUuid(1)]}]});
  if(!current)throw Error('请先连接一次设备');
  if(reuse&&current.gatt.connected){
   await new Promise((resolve,reject)=>{
    const done=()=>{clearTimeout(timer);resolve();};
    const timer=setTimeout(()=>{current.removeEventListener('gattserverdisconnected',done);reject(Error('等待断开超时，请再点重连'));},5000);
    current.addEventListener('gattserverdisconnected',done,{once:true});sequence++;current.gatt.disconnect();
   });
  }
  dev=current;await exclusive(()=>openInkDevice(current),{prepare:false});
 }catch(e){addLog((reuse?'重连':'连接')+'未完成：'+(e.message||e));}
 finally{linking=false;controls();}
}
async function openInkDevice(current){
 const disconnected=()=>{if(dev!==current)return;sequence++;awaitingReboot=protectedAction=false;resetExtras();tx=st=capChar=caps=null;slotMap=slotChar=diagChar=null;slotPage=0;el('extraInfo').textContent='未连接';el('vbatInk').textContent='未连接';el('batteryStatus').textContent='电量 --';el('idInk').textContent='—';el('connectInk').textContent='连接设备';controls();addLog('已断开');};
 current.addEventListener('gattserverdisconnected',disconnected,{once:true});
 try{const server=await dev.gatt.connect(),svc=await server.getPrimaryService(inkUuid(1));tx=await svc.getCharacteristic(inkUuid(2));st=await svc.getCharacteristic(inkUuid(3));
 capChar=caps=null;try{capChar=await svc.getCharacteristic(inkUuid(5));}catch(e){if(e.name!=='NotFoundError')throw e;}await refreshExtra();await readV12(svc);el('otaStatus').textContent=deviceVer?'当前固件版本 '+deviceVer:'此固件不支持 OTA';
 identity=await svc.getCharacteristic(inkUuid(4));const deviceName=new TextDecoder().decode(await identity.readValue());el('idInk').textContent=deviceName;verifyReconnectedOTA(deviceName);const s=await statusInk();el('inkMode').value=s.getUint8(1)===2?'2':'1';el('inkTheme').value=s.getUint8(2);if(caps?.[2]&32)await readLayoutInk();
 if(current.id)try{localStorage.setItem('om-last-device',current.id);}catch{}
 el('connectInk').textContent='断开连接';addLog('已连接 '+deviceName+' · '+(s.getUint8(7)?'设备已校时':'请校时')+(s.getUint8(4)?' · 面板刷新中':''));}
 catch(e){if(current.gatt.connected)current.gatt.disconnect();else{current.removeEventListener('gattserverdisconnected',disconnected);disconnected();}addLog('设备连接失败：'+e.message);throw e;}
}
function showInk(op){return exclusive(async()=>{
 let a=op===0x51?[op,+el('inkMode').value,+el('inkTheme').value,1,...timeBytes()]:op===0x53?[op,...timeBytes()]:[op];
 await writeInk(a);if(op===0x51)el('slideState').textContent='轮播已停止';addLog('设备已接受，等待面板…');await waitPanel();
});}
let capChar=null, caps=null;
async function refreshExtra(){
 caps=null;
 if(capChar){const v=await capChar.readValue();if(v.byteLength===7&&v.getUint8(0)===0x49&&v.getUint8(1)===1)caps=new Uint8Array(v.buffer,v.byteOffset,v.byteLength).slice();}
 if(slotChar){const v=await slotChar.readValue();if(v.byteLength!==26||v.getUint8(0)!==1||v.getUint8(1)>64)throw Error('图片槽信息无效');slotMap=new Uint8Array(v.buffer,v.byteOffset,v.byteLength).slice();}
 reconcileSlotCache();
 if(caps&&!infoInk){el('ledOn').checked=!!caps[6];el('ledInk').value=caps[6]||30;el('ledPct').textContent=el('ledInk').value+'%';}
 el('extraInfo').textContent=!caps?'需扩展版固件；仍可原始传图':caps[3]?'外置 SPI Flash · '+(slotMap?.[1]??caps[3])+' 个槽':'未检测到支持的外置 Flash';
 controls();
}
function extraControls(){
 renderInkSlots();for(const b of document.querySelectorAll("[data-slot-batch]"))b.disabled=protectedAction||!tx||!(caps?.[2]&128);
 el('ledOn').disabled=el('ledInk').disabled=protectedAction||!tx||!caps;el('ledColor').disabled=protectedAction||!tx||!infoInk;el('otaStart').disabled=protectedAction||!infoInk||!tx;
}
function slotOp(op){return exclusive(async()=>{const i=+el('slotInk').value;
 if(op===0x63&&!confirm('删除槽 '+(i+1)+' 中本固件写入的图片？'))return;
 await writeInk([op,i]);try{await waitPanel();}finally{if(running===sequence)await refreshExtra();}addLog(op===0x62?'槽位图片已显示':'槽位已删除');
});}
// JD79668: one 2-bit index per pixel, left pixel occupies bits 7:6.
// Dithered pixels already belong to the panel palette. Only brush/antialias
// pixels outside the palette need the reference editor's colour matcher.
function packInk420(image,documentInk=false){
 if(image.width!==400||image.height!==300)throw Error('画布必须为 400 × 300');
 const a=image.data,out=new Uint8Array(30000);
 for(let i=0,o=0;o<out.length;o++){let v=0;
 for(let j=0;j<4;j++,i+=4){const r=a[i],g=a[i+1],b=a[i+2];
 const c=documentInk && Math.max(r,g,b)-Math.min(r,g,b)<=4 && Math.max(r,g,b)<211 ? 0 : (r===0&&g===0&&b===0)?0:(r===255&&g===255&&b===255)?1:
 (r===255&&g===255&&b===0)?2:(r===255&&g===0&&b===0)?3:findClosestColor(r,g,b,'fourColor').value;
 v=(v<<2)|c;}out[o]=v;}return out;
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
function sendimg(toSlot=false,white=false){
 if(protectedAction)return;
 if(!white&&(imageDecoding||window.collageLoading?.())){addLog('图片解码中，请等预览出现后发送');return;}
 const slot=+el('slotInk').value;
 const hasSource=cropManager?.hasImage()||canvas?.dataset.collageEditing==='1';
 const pick=()=>{addLog('请先选择图片；预览后再点击'+(toSlot?'存入':'发送图片'));el('imageFile').click();};

 const encStart=performance.now();if(!white){window.flushCollagePreview?.();cropManager.commitPendingTransform(true);}
 const a=white?new Uint8Array(30000).fill(0x55):packInk420(ctx.getImageData(0,0,400,300),!!paintManager.currentTool),packMs=performance.now()-encStart,slotSession=tx;
 if(!white&&!hasSource&&a.every(v=>v===0x55)){pick();return;}
 const originalPreview=toSlot?uploadSlotPreview():null;
 return exclusive(async()=>{
 if(tx!==slotSession)return;
 const s=await statusInk(),planStart=performance.now(),step=Math.min(241,Math.max(17,s.getUint16(12,true)-3));
 if(a.length!==30000)throw Error('帧尺寸错误');const crc=crc32(a),plan=planPackets(a,step,caps?.[2]&1);
 const label='MTU '+(s.getUint16(12,true)+3)+' · 编码 '+Math.round(packMs+performance.now()-planStart)+' ms · '+(plan.op===0x45?'RLE':'原始')+' '+plan.bytes+' / '+a.length+' B · '+plan.packets.length+' 个数据包';let started=false;
 const start=performance.now();let fast=!!fastInk&&typeof fastInk.writeValueWithoutResponse==='function',replayed=false,writes=0,airBytes=0,resume=0;
 if(toSlot){pendingSlot={slot,session:slotSession,url:originalPreview};renderInkSlots();}
 try{for(;;){
 if(!resume)await writeInk([0x41,0x30,0x75,crc&255,(crc>>>8)&255,(crc>>>16)&255,crc>>>24]);started=true;
 try{let i=0;for(const {off,b} of plan.packets){checkAction();if(off<resume)continue;const packet=Uint8Array.from([plan.op,off&255,off>>>8,...b]);
 // Every 48th packet uses the original acknowledged characteristic as an ordering/error checkpoint.
 writes++;airBytes+=packet.length;if(fast&&((i+1)%48)!==0)await fastInk.writeValueWithoutResponse(packet);else await writeInk(packet);
 if(++i%48===0)addLog(label+' · '+i+' 包已发');}
 await writeInk(toSlot?[0x61,slot]:[0x43]);started=false;break;
 }catch(e){checkAction();if(!fast||!dev?.gatt.connected)throw e;resume=0;if(diagChar){const d=await diagChar.readValue();const o=d.getUint16(4,true);if(d.getUint8(3)&&plan.packets.some(p=>p.off===o))resume=o;}
 if(!resume)await writeInk([0x44]);fast=false;replayed=true;}}
 const transfer=((performance.now()-start)/1000).toFixed(2),since=performance.now();addLog(label+' · 传输 '+transfer+' s · 等待设备完成');
 try{await waitPanel();checkAction();if(toSlot&&tx===slotSession)cacheSlotImage(slot,originalPreview);}
 finally{if(toSlot&&running===sequence)await refreshExtra();}
 addLog(label+' · '+(replayed?'已可靠重传 1 次':fast?'快速 · 重试 0':'可靠 · 重试 0')+' · 实发 '+airBytes+' B / '+writes+' 数据包'+' · 传输 '+transfer+' s · '+(toSlot?'写槽':'刷屏')+' '+((performance.now()-since)/1000).toFixed(2)+' s');}
 catch(e){if(started&&dev?.gatt.connected)try{await writeInk([0x44]);}catch{}throw e;}
 finally{if(toSlot&&pendingSlot?.session===slotSession){pendingSlot=null;renderInkSlots();}}
});}
