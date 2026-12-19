// V1.2 additions: existing commands and CRC remain the interoperability boundary.
let catalogChar=null,nativeCatalog=null;
let fastInk=null,infoInk=null,ledTimer=0,ledPending=null,ledWrite=null,deviceVer=0;
function resetExtras(){el('holidayResult').textContent='';catalogChar=nativeCatalog=null;clearSlotPreviews();previewChar=null;clearTimeout(ledTimer);ledPending=null;ledWrite=null;fastInk=infoInk=null;deviceVer=0;reportedPanel=connectedBoard=0;}
async function readV12(svc){
 if(caps?.[2]&64)previewChar=await svc.getCharacteristic(inkUuid(10));
 if(caps?.[2]&16){slotChar=await svc.getCharacteristic(inkUuid(8));diagChar=await svc.getCharacteristic(inkUuid(9));}
 await readSlots();
 if(caps?.[2]&2){try{fastInk=await svc.getCharacteristic(inkUuid(6));}catch(e){if(e.name!=='NotFoundError')throw e;fastInk=null;}}
 if(caps?.[2]&4){infoInk=await svc.getCharacteristic(inkUuid(7));const v=await infoInk.readValue();
 if(![10,11].includes(v.byteLength)||v.getUint8(0)!==12)throw Error('扩展信息长度错误');
 connectedBoard=readBoardInfo(v);deviceVer=v.getUint16(2,true);
 if(connectedBoard){
  if(connectedBoard===420&&deviceVer===304)addLog('当前是扩容过渡固件，请继续安装对应的 420 V308 或更新版完整 OTA。','升级');
  offlineBoard=connectedBoard;offlinePanel=v.getUint8(1);
  addLog('已识别 GWYY-'+connectedBoard+(connectedBoard===213?' · 2.13 / 2.9 寸':' · 中大屏'));
 }if(deviceVer>=209){catalogChar=await svc.getCharacteristic(inkUuid(11));await refreshCatalog();}reportedPanel=deviceVer>=200?v.getUint8(1):0;el('ledOn').checked=!!v.getUint8(4);
 el('ledMode').value=deviceVer>=300&&v.getUint8(4)!==1?'2':'1';el('ledInk').value=v.getUint8(5);
 el('ledPct').textContent=el('ledInk').value+'%';el('ledColor').value='#'+[6,7,8].map(i=>v.getUint8(i).toString(16).padStart(2,'0')).join('');}
}
function liveLed(){
 const pct=Number(el('ledInk').value);el('ledPct').textContent=pct+'%';
 const c=parseInt(el('ledColor').value.slice(1),16),on=+el('ledOn').checked;
 ledPending=infoInk?[0x64,on&&deviceVer>=300?Number(el("ledMode").value):on,pct,c>>>16,(c>>>8)&255,c&255]:[0x60,on?pct:0];
 clearTimeout(ledTimer);ledTimer=setTimeout(flushLed,280);
}
async function flushLed(){
 clearTimeout(ledTimer);
 if(!ledPending||!tx)return ledWrite;
 // A preference change must never replace an image job, issue STOP or stop slides.
 if(protectedAction||locked||ledWrite){
  ledTimer=setTimeout(flushLed,300);return ledWrite;
 }
 const a=ledPending,session=tx;ledPending=null;
 const request=(async()=>{
  try{
   const state=await statusInk();
   if(session!==tx)return;
   if(locked||protectedAction||state.getUint8(4)||state.getUint8(6)){
    ledPending??=a;clearTimeout(ledTimer);ledTimer=setTimeout(flushLed,500);return;
   }
   await session.writeValueWithResponse(Uint8Array.from(a));
  }catch(e){if(session===tx)addLog('LED 保存失败：'+e.message);}
 })();
 ledWrite=request;
 try{await request;}finally{if(ledWrite===request)ledWrite=null;}
}
// Tag is inside the signed payload, not inferred from a filename or currently selected panel.
function otaTarget(img,version){
 if(version<279)return 0;
 const view=new DataView(img.buffer,img.byteOffset,img.byteLength),prefix='OMINK-ZK12';
 let target=0;
 for(let i=0;i+22<=img.length;i++){
  if(img[i]!==79||img[i+1]!==77||view.getUint32(i+10,true)!==version)continue;
  if(String.fromCharCode(...img.subarray(i,i+10))!==prefix)continue;
  const mark=String.fromCharCode(...img.subarray(i+14,i+22));
  if(target||!['GWYY-213','GWYY-420'].includes(mark))throw Error('OTA 板型标识异常');
  target=+mark.slice(5);
 }
 if(!target)throw Error('OTA 缺少板型标识');
 return target;
}
function verifyOtaBoard(img,version){
 const target=otaTarget(img,version);
 if(connectedBoard&&target!==connectedBoard)throw Error('请使用 GWYY-'+connectedBoard+' 的 OTA，已阻止跨板升级');
 if(!connectedBoard&&target){
  if(target===213&&caps?.[3])throw Error('已检测到外置 Flash，请核对 420 板型');
  const answer=prompt('旧版固件无法自动识别主板。请根据实物输入板型：213（2.13 / 2.9 寸，无外置 Flash）或 420（中大屏，带外置 Flash）');
  if(answer?.trim()!==String(target))throw Error('板型未确认或与 OTA 不符，未开始升级');
 }
 return target;
}
async function updateInk(){
 return exclusive(async()=>{
 const f=el('otaFile').files[0];if(!f||!infoInk)throw Error('请选择本板的 .omota 签名包');const b=new Uint8Array(await f.arrayBuffer()),v=new DataView(b.buffer);
 if(b.length<368||new TextDecoder().decode(b.slice(0,8))!=='OMZK420!'||v.getUint32(12,true)!==b.length-112||v.getUint32(8,true)<deviceVer||b.length-112>0x5f000)throw Error('板型、版本或包长不匹配');
 if(caps?.[2]&32){const layout=await readLayoutInk();if(layout.getUint8(8)){el('otaStatus').textContent='分区预检未通过：'+layoutText(layout);throw Error(el('otaStatus').textContent);}}
 const img=b.subarray(112),digest=new Uint8Array(await crypto.subtle.digest('SHA-256',img));
 if(digest.some((x,i)=>x!==b[16+i]))throw Error('文件 SHA-256 不匹配');
 const board=verifyOtaBoard(img,v.getUint32(8,true));
 if(img.length>0x3c000&&(board!==420||connectedBoard!==420||deviceVer<304))
  throw Error('超过 240 KiB：仅扩容后的 420 支持，请先安装不超过 240 KiB 的 V304 过渡版');
 const same=v.getUint32(8,true)===deviceVer;
 if(!confirm((board?'GWYY-'+board+' · ':'')+(same?'重新刷入相同版本 '+deviceVer+'？':'升级当前 ZKONG 设备？')+'请保持供电，提交后设备会重启。'))return;
 meter('ota','检查设备','#9860ce',0);const ready=await statusInk();
 if(ready.getUint8(4)){addLog('OTA 等待正在进行的刷屏/存储任务');await waitPanel();}
 if(ready.getUint8(6))throw Error('设备仍在收图，请完成或取消传图');
 const step=Math.min(244,ready.getUint16(12,true)),ver=v.getUint32(8,true),name=el('idInk').textContent;
 if(step<20)throw Error('MTU 错误');
 let phase='开始 0x70',off=0,began=false;const key='om-ota:'+name;
 const upgradeStart=Date.now();
 try{addLog('固件 V'+deviceVer+' → V'+ver+' · '+readKB(img.length)+' KB','升级');
 if(el('logDebug')?.checked)addLog('OTA '+deviceVer+' → '+ver+' · 包 SHA-256 正确 · ATT MTU '+(step+3)+' B');
 await writeInk([0x70]);began=true;
 // Keep manifest writes inside the default ATT payload, including on older Windows clients.
 meter('ota','验签与分区检查','#9860ce',0);phase='包头/设备验签与分区检查 0x71';if(el('logDebug')?.checked)addLog(phase);
 for(off=0;off<112;off+=18)await writeInk([0x71,off,...b.subarray(off,Math.min(112,off+18))]);
 phase='镜像写入 0x72';addLog('设备已接受签名清单和暂存区');
 // The receiver rejects crossing an erase sector; drv_sf_write splits physical pages.
 const session=tx,lane=fastInk,diag=diagChar;
 const transferStart=performance.now(),progress=progressLog();let writes=0,confirmed=0,air=0,acks=0,lastLog=transferStart;
 let fast=deviceVer>=213&&typeof lane?.writeValueWithoutResponse==='function'&&!!diag;
 if(el('logDebug')?.checked)addLog(fast?'OTA 快传：镜像包免应答，每个 4.096 KB 扇区确认':'OTA 可靠传输：接收端未启用快传');
 for(off=0;off<img.length;){
  checkAction();if(tx!==session)throw Error('OTA 连接已改变');
  const k=Math.min(step-5,4096-(off&4095),img.length-off),end=off+k;
  const pkt=Uint8Array.from([0x72,off,off>>>8,off>>>16,off>>>24,...img.subarray(off,end)]);
  // Make each sector tail (and the image tail) a reliable ordering barrier.
  const ack=!fast||end===img.length||(end&4095)===0;
  try{
   writes++;air+=k;if(ack){acks++;await writeInk(pkt);confirmed=end;}else await lane.writeValueWithoutResponse(pkt);
  }catch(e){
   checkAction();if(!fast||tx!==session||!dev?.gatt.connected)throw e;
   const d=await diag.readValue();checkAction();
   if(tx!==session||d.byteLength<24||d.getUint8(0)!==2||d.getUint8(2)!==2||d.getUint8(1)!==0)throw e;
   const next=d.getUint32(20,true);if(next<confirmed||next>end)throw Error('设备确认偏移异常：'+next);
   off=confirmed=next;fast=false;addLog('OTA 快传未完整接收，从已写入并回读的位置 '+readKB(off)+' KB 切换为可靠续传');continue;
  }
  off=end;if(performance.now()-lastLog>=150||off===img.length){lastLog=performance.now();
   meterData('ota',transferStart,off,img.length,air);el('otaStatus').textContent='传输 '+transferStats(transferStart,off,img.length,air,writes)+' · 设备已确认 '+readKB(confirmed)+' / '+readKB(img.length)+' KB';
   if(el('logDebug')?.checked)progress('OTA '+el('otaStatus').textContent);}
 }
 if(el('logDebug')?.checked)addLog('OTA 数据传输完成：'+transferStats(transferStart,img.length,img.length,air,writes)+' · 数据确认包 '+acks+' · 开始整镜像校验');
 checkAction();protectedAction=true;controls();meter('ota','镜像校验','#9860ce');phase='提交/校验 0x73';if(el('logDebug')?.checked)addLog(phase);sessionStorage.setItem(key,JSON.stringify({from:deviceVer,to:ver,board,peer:dev?.id,upgradeStart}));
 otaPeer=dev;
 try{await writeInk([0x73]);}
 catch(e){
  if(otaPeer?.gatt.connected){otaPeer=null;sessionStorage.removeItem(key);throw e;}
  // A reboot can close GATT before the final write response.
 }
 if(otaPeer)reconnectLater(otaPeer,true);
 meter('ota','等待重启与重连','#be8827');awaitingReboot=!!dev?.gatt.connected;el('otaStatus').textContent='等待设备重启，将自动重连核对版本 V'+ver;addLog(el('otaStatus').textContent);
 }catch(e){let detail='';if(diagChar&&dev?.gatt.connected){try{const d=await diagChar.readValue();let code=d.getUint8(1);detail='；设备状态 '+d.getUint8(2)+'，诊断 '+code+' '+(otaReasons[code]||'')+(d.byteLength>=19&&code>=12&&code<=15?'；'+layoutText(d):code===5?'；当前固件未区分 MBR 签名、APP 记录、地址和长度，请读取两份 MBR 核对':'')+otaConflictText(d);}catch{}}
 if(began&&tx)try{await tx.writeValueWithResponse(Uint8Array.of(0x75));}catch{}const msg=phase+'，偏移 '+off+'：'+e.message+detail;el('otaStatus').textContent=msg;throw Error(msg);}
 },{ota:true});}
function verifyReconnectedOTA(name){const key='om-ota:'+name,s=sessionStorage.getItem(key);if(!s)return;
 let record;try{record=JSON.parse(s);}catch{return;}
 if(!record||record.peer&&record.peer!==dev?.id)return;
 const {from,to,board,upgradeStart}=record;if(board&&board!==connectedBoard){addLog('重连板型与升级目标不符，请核对设备');return;}const msg='重连版本 '+deviceVer+'，目标 '+to+'：'+(deviceVer===to&&from!==to?'升级已确认':deviceVer===to?'同版本，不能据此确认升级':'未切换到目标版本')+(upgradeStart?' · 总耗时 '+((Date.now()-upgradeStart)/1000).toFixed(1)+' s':'');
 meter('ota',msg,deviceVer===to&&from!==to?'#159564':'#be8827',deviceVer===to?100:0);el('otaStatus').textContent=msg;addLog(msg);sessionStorage.removeItem(key);
}

const otaReasons=['','包头','签名','内部 Flash 容量/类型','暂存边界','MBR/应用地址','分区冲突','暂存区已有未知数据','分区记录保存','Flash 回读','镜像摘要/向量','MBR 提交','未读到有效 MBR','APP 分区记录缺失或读取失败','APP 不在预期地址','APP 长度超出有效范围','镜像板型或版本不匹配'];
function otaConflictText(d){
 if(d.byteLength<41||d.getUint8(1)!==6||d.getUint8(2)!==0)return '';
 const hex=i=>'0x'+d.getUint32(i,true).toString(16),rc=d.getInt32(25,true);
 return '；分区类型 '+d.getUint8(24)+'，SDK rc='+rc+
  (rc?'（读取失败）':'，地址 '+hex(29)+'，长度 '+d.getUint32(33,true)+' B')+'，拟暂存 '+hex(37);
}
function layoutText(d){if(d.getUint8(8)===15&&d.getUint32(11,true)===0x4000&&d.getUint32(15,true)>0x3c000&&deviceVer<170)return '旧版暂存区与 APP 记录范围重叠：长度 '+readKB(d.getUint32(15,true))+' KB。请先有线更新 V1.7 User 固件；无需改写 MBR';return (otaReasons[d.getUint8(8)]||'APP 布局正常')+'，SDK rc='+d.getInt16(9,true)+'，APP=0x'+d.getUint32(11,true).toString(16)+'，长度='+readKB(d.getUint32(15,true))+' KB';}
async function readLayoutInk(){const d=await diagChar.readValue();if(d.byteLength<19||d.getUint8(0)!==2)throw Error('扩展诊断不匹配');el('weekStart').value=d.getUint8(6);if(caps?.[2]&128)el('slideState').textContent=['轮播已停止','顺序轮播中','随机轮播中'][d.getUint8(7)];if(d.getUint8(1)===6&&d.byteLength>=41)addLog('上次 OTA 诊断 6'+otaConflictText(d),'升级');if(d.getUint8(8))addLog('升级分区异常 · '+(otaReasons[d.getUint8(8)]||'请核对固件'),'升级');return d;}
function setWeekStart(day){return exclusive(async()=>{try{await writeInk([0x54,+day]);await waitPanel();}finally{if(running===sequence)await readLayoutInk();}});}
function pickLed(color){if(protectedAction||!infoInk)return;el('ledMode').value='1';el('ledColor').value=color;el('ledOn').checked=true;liveLed();}
document.addEventListener('DOMContentLoaded',()=>el('batteryStatus').addEventListener('click',()=>observeInk(statusInk)));

// Annual day-off data. Web Bluetooth writes only after an explicit update.
const holidayBuiltins=[{"year":2026,"rest":["01-01~03","02-15~23","04-04~06","05-01~05","06-19~21","09-25~27","10-01~07"],"work":["01-04","02-14","02-28","05-09","09-20","10-10"]},{"year":2027,"rest":["01-01~03","02-05~13","04-03~05","05-01~05","06-09","09-15","10-01~07"],"work":["01-31","02-14","05-08","09-26","10-09"]}];
let holidayLocal=null;
function holidayEncode(plan){
 const y=plan?.year, rows=[];
 if(!Number.isInteger(y)||y<2026||y>2099||!Array.isArray(plan.rest)||!Array.isArray(plan.work)||
    !plan.rest.length||plan.rest.length+plan.work.length>24)throw Error('年份需为 2026–2099，休班区间合计 1–24 段');
 for(const key of ['rest','work'])for(const value of plan[key]){
  const match=typeof value==='string'&&/^(\d{2})-(\d{2})(?:~(\d{2}))?$/.exec(value);
  if(!match)throw Error('日期格式应为 MM-DD 或 MM-DD~DD');
  const m=+match[1],a=+match[2],b=+(match[3]||match[2]);
  if(!m||m>12||!a||a>b||b>new Date(Date.UTC(y,m,0)).getUTCDate())throw Error('无效日期：'+value);
  rows.push([m,a,b,key==='work'?128:0]);
 }
 rows.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const bytes=[y-2000,rows.length];let last=0;
 for(const [m,a,b,flag] of rows){
  if(m*32+a<=last)throw Error('班休日重复或冲突');
  last=m*32+b;bytes.push(m|flag,a,b);
 }
 return Uint8Array.from(bytes);
}
function holidayDirectory(){
 if(!tx||deviceVer<282||nativeCatalog?.length<62||nativeCatalog?.[30]!==1||nativeCatalog[31]!==2)return null;
 const view=new DataView(nativeCatalog.buffer,nativeCatalog.byteOffset,nativeCatalog.byteLength);
 return Array.from({length:6},(_,i)=>({year:nativeCatalog[32+5*i],crc:view.getUint32(33+5*i,true)}));
}
function holidaySelected(){
 const key=el('holidaySource').value;
 return key==='local'?holidayLocal:holidayBuiltins.find(p=>p.year===Number(key));
}
function holidayUI(){
 const select=el('holidaySource');if(!select)return;
 const dir=holidayDirectory(),p=holidaySelected(),disabled=protectedAction||locked;
 const years=dir?[...new Set(dir.filter(a=>a.year).map(a=>a.year+2000))].sort().join('、'):'';
 el('holidayInstalled').textContent=!tx?'未连接设备':deviceVer<282?'请升级至 V282':dir?'设备已安装：'+years:'未读到年度目录';
 el('holidayApply').disabled=disabled||!dir||!p;
 el('holidayImport').disabled=select.disabled=disabled;
 if(p)el('holidaySummary').textContent='休：'+p.rest.join('、')+'　班：'+(p.work.join('、')||'无');
}
async function holidayImportFile(input){
 const file=input.files[0];input.value='';if(!file||protectedAction)return;
 try{
  if(file.size>8192)throw Error('文件不能超过 8 KB');
  const p=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
  if(protectedAction||locked)return;
  holidayEncode(p);holidayLocal=p;
  const s=el('holidaySource');
  s.querySelector('[value="local"]')?.remove();
  s.add(new Option(p.year+' · 本地','local'));s.value='local';holidayUI();
  el('holidayResult').textContent='请核对来源及日期，尚未写入';
 }catch(e){el('holidayResult').textContent='导入失败：'+e.message;addLog(el('holidayResult').textContent);}
}
function holidayApplyYear(){
 const p=holidaySelected(),peer=tx;
 if(locked||protectedAction||!holidayDirectory()||!p)return;
 return exclusive(async()=>{
  const result=el('holidayResult');
  try{
   const data=holidayEncode(p),digest=crc32(data);
   await refreshCatalog();checkAction();
   const dir=holidayDirectory();if(!dir||peer!==tx)throw Error('连接已变化');
   const slots=dir.slice(2),y=data[0];
   let index=slots.findIndex(a=>a.year===y);
   const active=index>=0?slots[index]:dir.slice(0,2).find(a=>a.year===y);
   if(active?.crc===digest){
    result.textContent=p.year+' 年数据已一致，无需写入';addLog(result.textContent);return;
   }
   if(index<0)index=slots.findIndex(a=>!a.year);
   if(index<0)index=slots.findIndex(a=>a.year===Math.min(...slots.map(v=>v.year)));
   const previous=slots[index].year;
   if((p===holidayLocal||previous||active)&&!confirm('写入 '+p.year+' 年'+(p===holidayLocal?'本地':'官方')+'班休表'+
      (previous?'，替换 '+(2000+previous)+' 年扩展记录':'')+'？请确认日期和来源。'))return;
   result.textContent='正在写入并回读…';
   for(let i=0;i<data.length;i+=18){
    checkAction();if(peer!==tx)throw Error('设备已断开');
    await writeInk([0x80,i,...data.slice(i,i+18)]);
   }
   await writeInk([0x81,index,previous,digest,digest>>>8,digest>>>16,digest>>>24]);
   checkAction();await refreshCatalog();checkAction();
   const verify=holidayDirectory()?.[2+index];
   if(tx!==peer||verify?.year!==y||verify.crc!==digest)throw Error('未通过目录回读校验，请重连确认');
   result.textContent=p.year+' 年班休已保存，下次日历刷新生效';
   addLog(result.textContent+' · CRC32 '+digest.toString(16).padStart(8,'0'));
  }catch(e){result.textContent='未确认写入，请在设备空闲后重试：'+e.message;throw e;}
 },{prepare:false});
}
