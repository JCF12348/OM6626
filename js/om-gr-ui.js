function addLog(logTXT, action = '') {
  const log = document.getElementById("log");
  el("inkStatus").textContent=logTXT;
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

  if (action !== '') {
    const actionSpan = document.createElement('span');
    actionSpan.className = 'action';
    actionSpan.textContent = action;
    logEntry.appendChild(actionSpan);
  }
  logEntry.appendChild(document.createTextNode(logTXT));

  log.appendChild(logEntry);
  log.scrollTop = log.scrollHeight;

  while (log.childNodes.length > 1000) {
    log.removeChild(log.firstChild);
  }
}


function clearLog(){el('log').replaceChildren();}
async function copyInkLog(){try{await navigator.clipboard.writeText(Array.from(el('log').children,n=>n.textContent).join('\n'));el('inkStatus').textContent='日志已复制';}catch(e){addLog('复制失败：'+e.message);}}
let slotPage=0, slotMap=null, slotChar=null, diagChar=null;
const PAGE=8;
function changeInkPage(by){slotPage+=by;renderInkSlots();}
function renderInkSlots(){
 hideSlotZoom();const grid=el('slotGrid');grid.replaceChildren();const n=slotMap?.[1]??caps?.[3]??0;
 const disabled=protectedAction||!tx;slotPage=Math.max(0,Math.min(slotPage,Math.ceil(n/PAGE)-1));
 for(let slot=slotPage*PAGE;slot<Math.min(n,(slotPage+1)*PAGE);slot++){
 const bit=1<<(slot%8),i=slot>>3,used=!!((slotMap?slotMap[2+i]:caps[4])&bit),reserved=!!((slotMap?slotMap[10+i]:caps[5])&bit),owned=slotMap?!!(slotMap[18+i]&bit):used;
    const item = document.createElement('div');
    item.dataset.slotKey=String(slot);item.className = `slot-item${+el('slotInk').value === slot ? ' selected' : ''}`;
    const preview=document.createElement('div');preview.className='slot-preview empty';
    preview.textContent=used?'有图':reserved?'占用':'空';
    const sending=pendingSlot?.slot===slot&&pendingSlot.session===tx;
    const url=sending?pendingSlot.url:(used&&slotImages.get(slot));
    if(url){const img=new Image();img.alt='槽 '+(slot+1)+' 图片预览';img.src=url;
     preview.replaceChildren(img);preview.tabIndex=0;preview.setAttribute('aria-label',img.alt+'，放大查看');
     preview.onpointerenter=preview.onfocus=()=>showSlotZoom(preview,url);
     preview.onpointerleave=preview.onblur=hideSlotZoom;
     preview.onclick=()=>showSlotZoom(preview,url);
    }
    const content = document.createElement('div');
    content.className = 'slot-content';
    const label = document.createElement('div');
    label.className = 'slot-label';
    const title = document.createElement('strong');
    title.textContent = `槽位 ${slot + 1}`;
    const state = document.createElement('span');
    state.className = 'slot-state';
    state.textContent = `${sending ? '正在存入' : used ? '已存图片' : reserved ? '占用' : '空闲'}${+el('slotInk').value === slot ? ' · 当前' : ''}`;
    label.append(title, state);
    const actions = document.createElement('div');
    actions.className = 'slot-actions';
    const select = f=>()=>{el('slotInk').value=slot;return f();};
    const specs=[
      ['存入','primary',select(()=>sendimg(true)),reserved],
      ['显示','secondary',select(()=>slotOp(0x62)),!used],
      ['删除','danger',select(()=>slotOp(0x63)),!owned]
    ];
    if(used&&!url&&previewChar)specs.push(['回读预览','secondary',select(()=>readSlotPreview(slot)),false]);
    for (const [text, className, action, unavailable] of specs) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = className; button.textContent = text;
      button.disabled = disabled || unavailable;
      button.addEventListener('click', action);
      actions.appendChild(button);
    }
    content.append(label, actions);
    item.append(preview, content);
    grid.appendChild(item);if(typeof applyOne==="function"){applyOne(item);item.querySelectorAll("*").forEach(applyOne);}
  }

 if(typeof scheduleLayoutFit==='function')scheduleLayoutFit();
 el('slotSummary').textContent=n?n+' 个图片槽':'无槽位信息';
 el('slotPagination').hidden=n<=PAGE;el('slotPrevPage').disabled=disabled||!slotPage;
 el('slotNextPage').disabled=disabled||(slotPage+1)*PAGE>=n;
 el('slotPageStatus').textContent=(slotPage+1)+' / '+Math.max(1,Math.ceil(n/PAGE));
 el('slotReadStatus').textContent=n?'每槽 32 KiB · 已占用的非本机数据保留':'等待设备报告';
}
function switchInk(mode,theme){if(!tx||protectedAction)return;el('inkMode').value=mode;if(theme)el('inkTheme').value=theme;return showInk(0x51);}
function clearInkScreen(){return sendimg(false,true);}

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
function readSlotPreview(slot){return exclusive(async()=>{
 forgetSlotImage(slot);renderInkSlots();
 const source=previewChar,target=tx;if(!source||!target)throw Error('请使用支持读槽的固件');
 const small=deviceVer>=180, total=small?1200:30000, start=performance.now(),name='槽 '+(slot+1)+' 回读';
 const log=t=>{addLog(name+' · '+t);el('slotReadStatus').textContent=t;};
 log('0% · '+(small?'生成 80×60 缩略图':'旧固件，兼容模式回读全图'));
 try{
 const data=new Uint8Array(total),st=await statusInk(),step=Math.min(232,st.getUint16(12,true)-8);
 if(step<1)throw Error('读取 MTU 无效');
 if(small){await writeInk([0x6a,slot]);for(let i=0;;i++){
  checkAction();const s=await statusInk();if(!s.getUint8(4)){if(s.getUint8(5))throw Error('设备读槽/校验失败 '+s.getUint8(5));break;}
  if(i>=120)throw Error('等待生成缩略图超时');await actionDelay(40);
 }}
 let crc=null,last=0,packets=0;
 for(let off=0;off<total;){checkAction();const n=Math.min(step,total-off);
  if(target!==tx||source!==previewChar)throw Error('设备连接已改变');
  await writeInk([small?0x6b:0x65,slot,off&255,off>>8,n]);const d=await source.readValue();
  if(d.byteLength!==8+n||d.getUint8(0)!==(small?2:1)||d.getUint8(1)!==slot||d.getUint16(2,true)!==off)throw Error('槽回读偏移或长度不匹配');
  const c=d.getUint32(4,true);if(crc!==null&&crc!==c)throw Error('读取期间槽内容已更改');crc=c;
  data.set(new Uint8Array(d.buffer,d.byteOffset+8,n),off);off+=n;packets++;
  const pct=Math.floor(100*off/total);if(pct<100&&pct>=last+15){log(pct+'% · '+off+' / '+total+' B');last=pct;}
 }
 checkAction();if(crc32(data)!==crc||target!==tx||source!==previewChar)throw Error('槽回读 CRC 或连接校验失败');
 cacheSlotImage(slot,small?previewURL(data,80,60):previewTile(data));renderInkSlots();
 log('100% · '+total+' B / '+packets+' 包 · '+((performance.now()-start)/1000).toFixed(2)+' s · CRC 正确');
 }catch(e){log('已停止：'+e.message);throw e;}
});}
async function slideStatus(){if(!diagChar||!(caps?.[2]&128))return;const d=await diagChar.readValue();
 el('slideState').textContent=['轮播已停止','顺序轮播中','随机轮播中'][d.getUint8(7)]||'未知';}
function startSlotSlide(random){const n=Number(el('slotSlideMinutes').value);
 if(!Number.isInteger(n)||n<1||n>65535){addLog('轮播间隔须为 1–65535 分钟');return;}
 return exclusive(async()=>{await writeInk([0x68,random?2:1,n&255,n>>>8]);await waitPanel();await slideStatus();});}
function stopSlotSlide(){return exclusive(async()=>{await writeInk([0x68,0,0,0]);await slideStatus();});}
function eraseInkSlots(){if(!confirm('擦除全部由本固件写入的图片槽？不可撤销。外来数据不会擦除。'))return;
 return exclusive(async()=>{try{await writeInk([0x69]);await waitPanel();checkAction();addLog('全部本机图片槽已擦除');}
 finally{if(running===sequence){await refreshExtra();await slideStatus();}}});}
document.addEventListener('click',e=>{if(locked&&!protectedAction&&e.target.closest('#image-panel .tool-button,.om-import button,.app-top-nav a'))void interruptInk();},true);
