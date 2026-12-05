/* OM protocol extension: images are packed at the selected panel's native resolution.
 * Never reinterpret an old device, a legacy slot, or a 400x300 editor buffer as a native frame. */
'use strict';
const inkPanels={"1": ["4.2寸 (黑白, UC8176)", 400, 300, "BW"], "2": ["4.2寸 (三色, SSD1619)", 400, 300, "BWR"], "3": ["4.2寸 (三色, UC8176)", 400, 300, "BWR"], "4": ["4.2寸 (黑白, SSD1619)", 400, 300, "BW"], "5": ["4.2寸 (四色, JCF)", 400, 300, "BWRY"], "6": ["7.5寸 (黑白, UC8179)", 800, 480, "BW"], "7": ["7.5寸 (三色, UC8179)", 800, 480, "BWR"], "8": ["7.5寸低分 (黑白, UC8159)", 640, 384, "BW"], "9": ["7.5寸低分 (三色, UC8159)", 640, 384, "BWR"], "10": ["7.5寸HD (黑白, SSD1677)", 880, 528, "BW"], "11": ["7.5寸HD (三色, SSD1677)", 880, 528, "BWR"], "12": ["7.5寸 (四色, JD79668)", 800, 480, "BWRY"], "13": ["3.7寸 (四色, GDEM037F51)", 416, 240, "BWRY"], "14": ["3.7寸 (三色, GDEY037Z03)", 416, 240, "BWR"], "15": ["3.7寸 (三色, YS4370JS0C3)", 416, 240, "BWR"], "16": ["3.98寸（四色，SE0398NZ07-A0）", 768, 552, "BWRY"], "17": ["3.98寸（四色，SE0398NZ07-A1）", 768, 552, "BWRY"], "18": ["3.7寸 (三色，LG 3.7寸）", 416, 240, "BWR"], "19": ["3.98寸（四色，SE0398NZ07-New-A1）", 768, 552, "BWRY"], "20": ["3.87寸（四色，KEGM038701E01-J665）", 800, 480, "BWRY"], "21": ["9.7寸（四色，JD79665,LUT）", 960, 680, "BWRY"], "22": ["4.2寸 (四色, JD79668)", 400, 300, "BWRY"], "23": ["4.2寸 (黑白, SSD1683)", 400, 300, "BW"], "24": ["2.13寸 (三色, 250*128，SSD1619)", 128, 250, "BWR"], "25": ["2.13寸 低分(三色, 250*122,SSD1619)", 128, 250, "BWR"], "26": ["5.65寸(7色，微雪)", 600, 448, "ACEP7"], "28": ["3.64寸 (6色,图公主相纸)", 760, 568, "E6"], "29": ["5.83寸低分 (黑白, UC8159)", 600, 448, "BW"], "30": ["5.83寸低分 (三色, UC8159)", 600, 448, "BWR"], "31": ["5.83寸 (黑白, UC8179)", 648, 480, "BW"], "32": ["5.83寸 (三色, UC8179)", 648, 480, "BWR"], "33": ["5.83寸 (四色, JD79665)", 648, 480, "BWRY"], "35": ["5.83寸 (黑白黄, UC8159)", 648, 480, "BWR"], "36": ["2.13寸 超低分(黑白, 212*104, SSD1619)", 104, 212, "BW"], "37": ["2.13寸 超低分偏移(黑白, 212*104, SSD1619)", 104, 212, "BW"], "38": ["3.7寸 (黑白, GDEY037T03 / UC8253)", 240, 416, "BW"], "39": ["10.2寸（四色，JD79665）", 960, 640, "BWRY"], "40": ["2.9寸(三色,296*128,SSD1619)", 128, 296, "BWR"], "41": ["9.7寸（四色，SSD2677,LUT）", 960, 672, "BWRY"], "42": ["10.2寸(四色,SSD2677)", 960, 640, "BWRY"], "56": ["9.7寸(四色映射校正，SSD2677)", 960, 672, "BWRY"], "65": ["7.5寸 (四色, JD79665)", 800, 480, "BWRY"]};
let reportedPanel=0;
function nGeometry(id,v){
 const m=inkPanels[id];if(!m)throw Error('请选择屏型');
 const [,w,h,kind]=m,rot=[13,14,15,18].includes(id),pw=rot?h:w,ph=rot?w:h;
 const b=v===1||[8,9,26,28,29,30].includes(id)?4:kind==='BWRY'?2:1;
 const planes=v===2||(b===1&&kind==='BWR')?2:1;
 return {pw,ph,w:pw<ph?ph:pw,h:id===25?122:pw<ph?pw:ph,b,planes,bytes:Math.ceil(pw*b/8)*ph*planes};
}
function panelUI(){
 const box=el('panelTools');if(!box)return;
 box.hidden=!tx||deviceVer<200;
 if(box.hidden)return;
 const select=el('panelSelect');
 if(!select.options.length){
  select.add(new Option('OM 默认 · 4.2 寸四色（已验证配置）','0'));
  for(const [k,m] of Object.entries(inkPanels))select.add(new Option('0x'+(+k).toString(16).toUpperCase().padStart(2,'0')+' · '+m[0],k));
 }
 select.value=String(reportedPanel);select.disabled=protectedAction||locked;
 el('nativeTools').hidden=!reportedPanel;if(!reportedPanel)return;
 const variant=el('nativeMode'),key=String(reportedPanel);
 if(variant.dataset.id!==key){
  variant.replaceChildren(new Option('常规','0'));variant.dataset.id=key;
  if([21,39,41,42,56].includes(reportedPanel))variant.add(new Option('双阶段七色','1'));
  if(reportedPanel===38)variant.add(new Option('四级灰阶','2'));
 }
 const g=nGeometry(reportedPanel,+variant.value),cnt=Math.floor((slotMap?.[1]||0)/Math.ceil(g.bytes/32512));
 el('nativeGroup').max=cnt;el('nativeGroup').value=Math.min(cnt,Math.max(1,+el('nativeGroup').value||1));
 el('nativeMeta').textContent=g.w+'×'+g.h+' · '+g.bytes+' B · 可寻址 '+cnt+' 组（有旧数据的组受保护）';
 for(const e of el('nativeTools').querySelectorAll('button,input,select'))e.disabled=protectedAction||locked||!cnt;
}
function selectPanel(id){const requested=Number(id);return exclusive(async()=>{
 if(deviceVer<200)throw Error('固件不支持选屏');
 await writeInk([0x58,requested]);let s=await infoInk.readValue();reportedPanel=s.getUint8(1);
 if(reportedPanel!==requested)throw Error('设备回读型号不一致');panelUI();addLog('设备已保存屏型：'+(inkPanels[requested]?.[0]||'OM 默认'));
});}
const nativeRGB={black:[0,0,0],white:[255,255,255],red:[255,0,0],yellow:[255,255,0],green:[0,180,0],blue:[0,0,255],orange:[255,128,0],dark:[85,85,85],light:[170,170,170]};
function nPack(id,v,rgba){
 const g=nGeometry(id,v),stride=Math.ceil(g.pw*g.b/8),out=new Uint8Array(g.bytes),kind=inkPanels[id][3];
 const colors=v===2?['black','dark','light','white']:v===1?['black','white','dark','light','red','yellow','orange']:
 id===26?['black','white','green','blue','red','yellow','orange']:id===28?['black','white','yellow','red','blue','green']:
 kind==='BW'?['black','white']:kind==='BWR'?['black','white',id===35?'yellow':'red']:['black','white','yellow','red'];
 if(rgba.length!==g.w*g.h*4)throw Error('原图画布尺寸不符');
 for(let y=0;y<g.ph;y++)for(let x=0;x<g.pw;x++){
  let a=x,b=y;if(id===13){a=y;b=g.h-1-x;}
  else if(g.pw<g.ph){a=g.w-1-y;b=x;}
  else if((id===39&&!v)||id===35){a=g.w-1-x;b=g.h-1-y;}
  let c=1;if(b<g.h){
   let k=4*(b*g.w+a),min=Infinity;
   for(let j=0;j<colors.length;j++){const rgb=nativeRGB[colors[j]],d=(rgba[k]-rgb[0])**2+(rgba[k+1]-rgb[1])**2+(rgba[k+2]-rgb[2])**2;if(d<min){min=d;c=j;}}
  }
  for(let p=0;p<g.planes;p++){
   let code=c;if(g.b===1)code=v===2?(c>>(p?0:1))&1:p?+(c!==2):+(c!==0);
   else if(id===28)code=[0,1,2,3,5,6][c];else if([8,9,29,30].includes(id))code=[0,3,4][c];
   const bit=x*g.b;out[(p*g.ph+y)*stride+(bit>>3)]|=code<<(8-g.b-(bit&7));
  }
 }return out;
}
function nativeAction(action){
 const id=reportedPanel,v=+el('nativeMode').value,k=+el('nativeGroup').value-1,file=el('nativeFile').files[0];
 if(k<0||!id)return;
 if((action==='send'||action==='save')&&!file){el('nativeFile').click();return;}
 if(action==='delete'&&!confirm('仅擦除此屏型的原生图片组 '+(k+1)+'？'))return;
 return exclusive(async()=>{
  if(id!==reportedPanel)throw Error('屏型已切换');
  if(action==='show'||action==='delete'){await writeInk([action==='show'?0x5c:0x5d,v,k]);await waitPanel();return;}
  const g=nGeometry(id,v),cv=document.createElement('canvas');cv.width=g.w;cv.height=g.h;
  const ctx=cv.getContext('2d'),im=await createImageBitmap(file);try{
   ctx.fillStyle='white';ctx.fillRect(0,0,g.w,g.h);const z=Math.min(g.w/im.width,g.h/im.height);
   ctx.drawImage(im,(g.w-im.width*z)/2,(g.h-im.height*z)/2,im.width*z,im.height*z);
  }finally{im.close();}
  checkAction();const data=nPack(id,v,ctx.getImageData(0,0,g.w,g.h).data),crc=crc32(data),status=await statusInk();
  const step=Math.min(240,Math.max(1,status.getUint16(12,true)-4));let active=false;
  try{await writeInk([0x59,v,k,crc&255,crc>>>8&255,crc>>>16&255,crc>>>24]);active=true;await waitPanel();
   for(let off=0,last=0;off<data.length;off+=step){await writeInk([0x5a,off&255,off>>8&255,off>>16,...data.subarray(off,off+step)]);
    const pct=Math.floor(100*Math.min(off+step,data.length)/data.length);if(pct>=last+10){addLog('原生图写入 '+pct+'%');last=pct;}}
   await writeInk([0x5b,action==='send'?1:0]);active=false;await waitPanel();await refreshExtra();addLog('原生图片组 '+(k+1)+' 已保存'+(action==='send'?'并刷新':''));
  }catch(e){if(active&&dev?.gatt.connected)try{await writeInk([0x44]);}catch{}throw e;}
 });
}
