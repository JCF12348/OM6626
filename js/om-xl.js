function omXLPreview(source,settings,mode){
 let img=prepareDitherImageData(source,settings);
 if(typeof applyTgzFilter==='function')img=applyTgzFilter(img,settings.filter);
 // The renderer emits exact transfer-palette RGBs: preview and nPack agree.
 if(mode==='tlsrSevenColor'&&(settings.alg==='inkAdaptive'||(settings.studioMap&&['floydSteinberg','atkinson','stucki','jarvis','bayer'].includes(settings.alg)))){
   const ramp=omXLCodec.decode(Uint8Array.of(0x01,0x23,0x45,0x61),8,1,mode).data;
   const inks=Array.from({length:7},(_,k)=>[k,...ramp.subarray(4*k,4*k+3)]);
   const p=omInk22.quantize(img.data,img.width,img.height,settings,inks);
   return new ImageData(p.preview,img.width,img.height);
 }
 if(mode==='tlsrSevenColor'&&['floydSteinberg','floyd-steinberg'].includes(settings.alg))
   return omXLCodec.photoFloyd(img,settings.strength);
 if(mode==='tlsrSevenColor'&&settings.alg==='none'){
   // As manual edits move away from the normal photo preset, follow the
   // adjusted colors continuously. A deliberate filter uses its own colors.
   const delta=Math.max(Math.abs((settings.brightness??0)/40),
     Math.abs(((settings.contrast??1.2)-1.2)/.5),Math.abs(((settings.saturation??1.2)-1.2)/.8));
   const weight=settings.studio||settings.filter&&settings.filter!=='none'?0:Math.max(0,1-delta);
   return omXLCodec.solidSeven(img,source,weight,settings.inkTune);
 }
 if(mode==='tlsrSevenColor'&&settings.alg==='grayInkNone')return omXLCodec.solidGray(img);
 // Four-color calendar artwork may inherit the main editor settings.
 const alg=settings.alg==='grayInkNone'?'none':settings.alg;
 const packed=omXLCodec.pack(omXLCodec.dither(img,alg,settings.strength,mode),mode);
 return omXLCodec.decode(packed,img.width,img.height,mode);
}
// Each side owns its source, transform, and final four-color pixels.
const xlDrafts=[null,null],xlLoads=[0,0],xlFrames=[0,0];
const xlSide=k=>k?'下图':'上图';
const xlCanvas=k=>el('xlPreview'+k);
function xlSurface(){const c=document.createElement('canvas');c.width=384;c.height=272;return c;}
function xlDraw(k){
 if(xlFrames[k])cancelAnimationFrame(xlFrames[k]);xlFrames[k]=0;
 const d=xlDrafts[k],ctx=xlCanvas(k).getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,384,272);
 if(!d){ctx.fillStyle='#59606a';ctx.font='18px sans-serif';ctx.textAlign='center';ctx.fillText('选择'+xlSide(k)+'后预览',192,142);return;}
 const z=Math.min(384/d.img.width,272/d.img.height)*d.zoom;
 ctx.drawImage(d.img,d.x-d.img.width*z/2,d.y-d.img.height*z/2,d.img.width*z,d.img.height*z);
 const raw=ctx.getImageData(0,0,384,272);
 const pixels=d.final?omXLCodec.decode(omXLCodec.pack(raw,'fourColor'),384,272,'fourColor'):omXLPreview(raw,d.settings,'fourColor');
 ctx.putImageData(pixels,0,0);d.bytes=omXLCodec.pack(pixels,'fourColor');
}
function xlSchedule(k){if(!xlFrames[k])xlFrames[k]=requestAnimationFrame(()=>xlDraw(k));}
async function xlLoad(k){
 const file=el('xlFile'+k).files[0],token=++xlLoads[k];if(!file)return;
 try{const img=await createImageBitmap(file);
 if(token!==xlLoads[k]){img.close();return;}
 xlDrafts[k]?.img.close?.();xlDrafts[k]={img,x:192,y:136,zoom:1,settings:getDitherSettings()};xlDraw(k);
 }catch(e){if(token===xlLoads[k])addLog(xlSide(k)+'解码失败：'+e.message);}
}
function xlPoint(c,e){const r=c.getBoundingClientRect();return [(e.clientX-r.left)*384/r.width,(e.clientY-r.top)*272/r.height];}
let xlEdit=null;
async function xlOpenEdit(k){
 const d=xlDrafts[k];if(!d){el('xlFile'+k).click();return;}
 if(xlEdit)xlCloseEdit(false);
 flushEditorPreview();
 const prev=document.createElement('canvas');prev.width=canvas.width;prev.height=canvas.height;prev.getContext('2d').drawImage(canvas,0,0);
 el('ink22Tools').hidden=true;
 const state=xlEdit={k,prev,restoreGray:el('ditherAlg').value==='grayInkNone',profile:editorProfileKey,mode:el('ditherMode').value,size:el('canvasSize').value,ready:false};
 const src=xlSurface(),sx=src.getContext('2d'),z=Math.min(384/d.img.width,272/d.img.height)*d.zoom;
 sx.fillStyle='white';sx.fillRect(0,0,384,272);sx.drawImage(d.img,d.x-d.img.width*z/2,d.y-d.img.height*z/2,d.img.width*z,d.img.height*z);
 window.resetCollage?.();cropManager.clearImage();resetPaintForImageLoad();resetDitherPreviewSource();
 canvas.width=384;canvas.height=272;ctx.drawImage(src,0,0);el('ditherMode').value='fourColor';syncSolidGrayChoice(false);
 el('canvasSize').disabled=el('ditherMode').disabled=true;
 el('xlEditorBar').hidden=false;el('xlEditWhich').textContent='正在编辑日历'+xlSide(k)+' · 384×272';
 el('image-panel').scrollIntoView({block:'start',behavior:'instant'});
 try{const blob=await new Promise(resolve=>src.toBlob(resolve));if(xlEdit!==state)return;
 if(!blob||!await cropManager.loadFile(blob))throw Error('编辑器未载入图像');if(xlEdit===state)state.ready=true;
 }catch(e){if(xlEdit===state){xlCloseEdit(false);addLog(e.message);}}
}
function xlCloseEdit(apply){
 const e=xlEdit;if(!e||apply&&!e.ready)return;
 if(apply){flushEditorPreview();const img=xlSurface();img.getContext('2d').drawImage(canvas,0,0);
 xlDrafts[e.k]?.img.close?.();xlDrafts[e.k]={img,zoom:1,x:192,y:136,settings:getDitherSettings(),final:true};xlDraw(e.k);}
 xlEdit=null;cropManager.clearImage();resetPaintForImageLoad();resetDitherPreviewSource();
 canvas.width=e.prev.width;canvas.height=e.prev.height;ctx.drawImage(e.prev,0,0);paintManager.setBaseImageData();paintManager.saveToHistory();
 el('ink22Tools').hidden=e.mode!=='ink22';
 el('canvasSize').disabled=e.mode==='ink22';el('ditherMode').disabled=ownTrial(tx?reportedPanel:offlinePanel)&&!canInk22(tx?reportedPanel:offlinePanel);el('canvasSize').value=e.size;el('ditherMode').value=e.mode;
 syncSolidGrayChoice(e.mode==='factory7'&&lutImagePanel(tx?reportedPanel:offlinePanel));
 if(e.restoreGray&&!el('ditherAlg').querySelector('option[value="grayInkNone"]').disabled)el('ditherAlg').value='grayInkNone';
 el('xlEditorBar').hidden=true;el('xlImages').scrollIntoView({block:'start',behavior:'instant'});
}
document.addEventListener('DOMContentLoaded',()=>{
 for(let k=0;k<2;k++){const c=xlCanvas(k);xlDraw(k);let from=null;
 c.onpointerdown=e=>{if(!xlDrafts[k]){el('xlFile'+k).click();return;}from=xlPoint(c,e);c.setPointerCapture(e.pointerId);};
 c.onpointermove=e=>{if(!from||!xlDrafts[k])return;const p=xlPoint(c,e),d=xlDrafts[k];d.x+=p[0]-from[0];d.y+=p[1]-from[1];from=p;xlSchedule(k);};
 c.onlostpointercapture=()=>from=null;
 c.addEventListener('wheel',e=>{const d=xlDrafts[k];if(!d)return;e.preventDefault();const [x,y]=xlPoint(c,e),z=Math.min(16,Math.max(.125,d.zoom*(e.deltaY<0?1.12:1/1.12)));
 d.x=x+(d.x-x)*z/d.zoom;d.y=y+(d.y-y)*z/d.zoom;d.zoom=z;xlSchedule(k);},{passive:false});
 }

});
async function xlSend(k,data){
 const crc=crc32(data),side=xlSide(k),session=tx,s=await statusInk(),step=Math.min(241,s.getUint16(12,true)-3);
 if(step<3||data.length!==26112)throw Error('双图尺寸或 MTU 错误');
 const modern=deviceVer>=212,plan=planPackets(data,step,modern),progress=progressLog();
 let fast=modern&&typeof fastInk?.writeValueWithoutResponse==='function',active=false;
 try{for(;;){
  checkAction();await writeInk([0x7c,k,crc,crc>>>8,crc>>>16,crc>>>24]);active=true;
  const start=performance.now();let bytes=0,last=start;
  try{for(const [i,{off,b}] of plan.packets.entries()){
   checkAction();const packet=Uint8Array.from([modern?plan.op:0x7d,off,off>>>8,...b]);
   if(fast&&(i+1)%48)await fastInk.writeValueWithoutResponse(packet);else await writeInk(packet);
   bytes+=packet.length;const done=plan.packets[i+1]?.off??data.length;
   if(done===data.length||performance.now()-last>=150){last=performance.now();progress(side+' BLE '+transferStats(start,done,data.length,bytes,i+1,plan.packets.length));}
  }
  await writeInk([0x7e]);active=false;
  }catch(e){checkAction();if(!fast||tx!==session||!dev?.gatt.connected)throw e;await writeInk([0x44]);active=false;fast=false;addLog(side+'快传未完整接收，使用可靠写入重传');continue;}
  const sent=performance.now();await waitPanel();checkAction();
  addLog(side+'已保存 · '+(plan.op===0x45?'RLE':'原始')+' · BLE '+((sent-start)/1000).toFixed(2)+' s · Flash '+((performance.now()-sent)/1000).toFixed(2)+' s');break;
 }}catch(e){checkAction();if(active&&tx===session&&dev?.gatt.connected)try{await writeInk([0x44]);}catch{}throw e;}
}
function xlImageAction(k,erase){
 if(!tx||deviceVer<211||!xlPanel(reportedPanel)||protectedAction)return;
 const sides=k===2?[0,1]:[k],payload=[];
 if(!erase){for(const i of sides){if(!xlDrafts[i]){el('xlFile'+i).click();return;}if(xlFrames[i])xlDraw(i);payload[i]=xlDrafts[i].bytes.slice();}}
 else if(!confirm('恢复'+(k===2?'上下图':xlSide(k))+'默认内容？'))return;
 return exclusive(async()=>{for(const i of sides){checkAction();
  if(erase){await writeInk([0x7f,i]);await waitPanel();checkAction();addLog(xlSide(i)+'已恢复默认');}
  else await xlSend(i,payload[i]);await refreshCatalog();panelUI();}
  addLog('点击「标准双图」刷新屏幕');});
}
