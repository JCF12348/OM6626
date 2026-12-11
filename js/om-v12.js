// V1.2 additions: existing commands and CRC remain the interoperability boundary.
let catalogChar=null,nativeCatalog=null;
let fastInk=null,infoInk=null,ledTimer=0,ledPending=null,ledWrite=null,deviceVer=0;
function resetExtras(){catalogChar=nativeCatalog=null;clearSlotPreviews();previewChar=null;clearTimeout(ledTimer);ledPending=null;ledWrite=null;fastInk=infoInk=null;deviceVer=0;reportedPanel=0;}
async function readV12(svc){
 if(caps?.[2]&64)previewChar=await svc.getCharacteristic(inkUuid(10));
 if(caps?.[2]&16){slotChar=await svc.getCharacteristic(inkUuid(8));diagChar=await svc.getCharacteristic(inkUuid(9));await refreshExtra();}
 if(caps?.[2]&2){try{fastInk=await svc.getCharacteristic(inkUuid(6));}catch(e){if(e.name!=='NotFoundError')throw e;fastInk=null;}}
 if(caps?.[2]&4){infoInk=await svc.getCharacteristic(inkUuid(7));const v=await infoInk.readValue();
 if(v.byteLength!==10||v.getUint8(0)!==12)throw Error('扩展信息长度错误');
 deviceVer=v.getUint16(2,true);if(deviceVer>=209){catalogChar=await svc.getCharacteristic(inkUuid(11));await refreshCatalog();}reportedPanel=deviceVer>=200?v.getUint8(1):0;el('ledOn').checked=!!v.getUint8(4);el('ledInk').value=v.getUint8(5);
 el('ledPct').textContent=el('ledInk').value+'%';el('ledColor').value='#'+[6,7,8].map(i=>v.getUint8(i).toString(16).padStart(2,'0')).join('');}
}
function liveLed(){
 const pct=Number(el('ledInk').value);el('ledPct').textContent=pct+'%';
 const c=parseInt(el('ledColor').value.slice(1),16),on=+el('ledOn').checked;
 ledPending=infoInk?[0x64,on,pct,c>>>16,(c>>>8)&255,c&255]:[0x60,on?pct:0];
 clearTimeout(ledTimer);ledTimer=setTimeout(flushLed,45);
}
async function flushLed(){
 clearTimeout(ledTimer);
 if(!ledPending||!tx)return ledWrite;
 const a=ledPending;ledPending=null;
 const request=exclusive(async()=>{await writeInk(a);});ledWrite=request;
 try{await request;}finally{if(ledWrite===request)ledWrite=null;}
}
async function updateInk(){
 return exclusive(async()=>{
 const f=el('otaFile').files[0];if(!f||!infoInk)throw Error('请选择本板的 .omota 签名包');const b=new Uint8Array(await f.arrayBuffer()),v=new DataView(b.buffer);
 if(b.length<368||new TextDecoder().decode(b.slice(0,8))!=='OMZK420!'||v.getUint32(12,true)!==b.length-112||v.getUint32(8,true)<deviceVer||b.length-112>0x3c000)throw Error('板型、版本或包长不匹配');
 if(caps?.[2]&32){const layout=await readLayoutInk();if(layout.getUint8(8)){el('otaStatus').textContent='分区预检未通过：'+layoutText(layout);throw Error(el('otaStatus').textContent);}}
 const img=b.subarray(112),digest=new Uint8Array(await crypto.subtle.digest('SHA-256',img));
 if(digest.some((x,i)=>x!==b[16+i]))throw Error('文件 SHA-256 不匹配');
 const same=v.getUint32(8,true)===deviceVer;
 if(!confirm((same?'重新刷入相同版本 '+deviceVer+'？':'升级当前 ZKONG 设备？')+'请保持供电，提交后设备会重启。'))return;
 const ready=await statusInk();
 if(ready.getUint8(4)){addLog('OTA 等待正在进行的刷屏/存储任务');await waitPanel();}
 if(ready.getUint8(6))throw Error('设备仍在收图，请完成或取消传图');
 const step=Math.min(244,ready.getUint16(12,true)),ver=v.getUint32(8,true),name=el('idInk').textContent;
 if(step<20)throw Error('MTU 错误');
 let phase='开始 0x70',off=0,began=false;const key='om-ota:'+name;
 try{addLog('OTA '+deviceVer+' → '+ver+' · 包 SHA-256 正确 · ATT MTU '+(step+3)+' B');
 await writeInk([0x70]);began=true;
 // Keep manifest writes inside the default ATT payload, including on older Windows clients.
 phase='包头/设备验签与分区检查 0x71';addLog(phase);
 for(off=0;off<112;off+=18)await writeInk([0x71,off,...b.subarray(off,Math.min(112,off+18))]);
 phase='镜像写入 0x72';addLog('设备已接受签名清单和暂存区');
 // The receiver rejects crossing an erase sector; drv_sf_write splits physical pages.
 const session=tx,lane=fastInk,diag=diagChar;
 const transferStart=performance.now(),progress=progressLog();let writes=0,confirmed=0,air=0,acks=0,lastLog=transferStart;
 let fast=deviceVer>=213&&typeof lane?.writeValueWithoutResponse==='function'&&!!diag;
 addLog(fast?'OTA 快传：镜像包免应答，每个 4.096 KB 扇区确认':'OTA 可靠传输：接收端未启用快传');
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
   el('otaStatus').textContent='传输 '+transferStats(transferStart,off,img.length,air,writes)+' · 设备已确认 '+readKB(confirmed)+' / '+readKB(img.length)+' KB';
   progress('OTA '+el('otaStatus').textContent);}
 }
 addLog('OTA 数据传输完成：'+transferStats(transferStart,img.length,img.length,air,writes)+' · 数据确认包 '+acks+' · 开始整镜像校验');
 checkAction();protectedAction=true;controls();phase='提交/校验 0x73';addLog(phase);sessionStorage.setItem(key,JSON.stringify({from:deviceVer,to:ver}));
 await writeInk([0x73]);awaitingReboot=!!dev?.gatt.connected;el('otaStatus').textContent='已提交，等待重启；重新连接核对版本 '+ver;addLog(el('otaStatus').textContent);
 }catch(e){let detail='';if(diagChar&&dev?.gatt.connected){try{const d=await diagChar.readValue();let code=d.getUint8(1);detail='；设备状态 '+d.getUint8(2)+'，诊断 '+code+' '+(otaReasons[code]||'')+(d.byteLength>=19&&code>=12&&code<=15?'；'+layoutText(d):code===5?'；当前固件未区分 MBR 签名、APP 记录、地址和长度，请读取两份 MBR 核对':'');}catch{}}
 if(began&&tx)try{await tx.writeValueWithResponse(Uint8Array.of(0x75));}catch{}const msg=phase+'，偏移 '+off+'：'+e.message+detail;el('otaStatus').textContent=msg;throw Error(msg);}
 },{ota:true});}
function verifyReconnectedOTA(name){const key='om-ota:'+name,s=sessionStorage.getItem(key);if(!s)return;
 const {from,to}=JSON.parse(s);const msg='重连版本 '+deviceVer+'，目标 '+to+'：'+(deviceVer===to&&from!==to?'升级已确认':deviceVer===to?'同版本，不能据此确认升级':'未切换到目标版本');
 el('otaStatus').textContent=msg;addLog(msg);if(deviceVer===to&&from!==to)sessionStorage.removeItem(key);
}

const otaReasons=['','包头','签名','内部 Flash 容量/类型','暂存边界','MBR/应用地址','分区冲突','暂存区已有未知数据','分区记录保存','Flash 回读','镜像摘要/向量','MBR 提交','未读到有效 MBR','APP 分区记录缺失或读取失败','APP 不在预期地址','APP 长度超出有效范围'];
function layoutText(d){if(d.getUint8(8)===15&&d.getUint32(11,true)===0x4000&&d.getUint32(15,true)>0x3c000&&deviceVer<170)return '旧版暂存区与 APP 记录范围重叠：长度 '+readKB(d.getUint32(15,true))+' KB。请先有线更新 V1.7 User 固件；无需改写 MBR';return (otaReasons[d.getUint8(8)]||'APP 布局正常')+'，SDK rc='+d.getInt16(9,true)+'，APP=0x'+d.getUint32(11,true).toString(16)+'，长度='+readKB(d.getUint32(15,true))+' KB';}
async function readLayoutInk(){const d=await diagChar.readValue();if(d.byteLength<19||d.getUint8(0)!==2)throw Error('扩展诊断不匹配');el('weekStart').value=d.getUint8(6);if(caps?.[2]&128)el('slideState').textContent=['轮播已停止','顺序轮播中','随机轮播中'][d.getUint8(7)];addLog(layoutText(d));return d;}
function setWeekStart(day){return exclusive(async()=>{try{await writeInk([0x54,+day]);await waitPanel();}finally{if(running===sequence)await readLayoutInk();}});}
function pickLed(color){if(protectedAction||!infoInk)return;el('ledColor').value=color;el('ledOn').checked=true;liveLed();}
document.addEventListener('DOMContentLoaded',()=>el('batteryStatus').addEventListener('click',()=>observeInk(statusInk)));
