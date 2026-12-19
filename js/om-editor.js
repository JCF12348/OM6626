let canvas,ctx,paintManager,cropManager,ditherSourceImageData=null,ditherPreviewActive=false,ditherPreviewTimer=0;
function ensureEditorCompatibilityControls() {
  const ids = ['add-todo-btn','brush-size-range','font-size-range','create-schedule-btn','matter-add-limit-btn','matter-add-schedule-btn','matter-add-todo-btn','matter-clear-btn','matter-mode','matter-render-btn','schedule-classes','schedule-color','schedule-days','schedule-font-decrease-btn','schedule-font-increase-btn','schedule-font-size','schedule-input','schedule-input-cancel-btn','schedule-input-confirm-btn','schedule-mode','schedule-move-down-btn','schedule-move-left-btn','schedule-move-right-btn','schedule-move-up-btn','schedule-zoom-in-btn','schedule-zoom-out-btn','todo-bold','todo-color','todo-font-size','todo-font-size-range','todo-input','todo-italic','todo-mode','toggle-schedule-cell-indicator-btn','toggle-todo-delete-btn'];
  const selectIds = new Set(['schedule-color']);
  for (const id of ids) {
    if (document.getElementById(id)) continue;
    const el = document.createElement(selectIds.has(id) ? 'select' : (id.endsWith('-btn') || id.endsWith('-mode') ? 'button' : 'input'));
    el.id = id;
    if (el.tagName === 'INPUT') { el.type = 'text'; el.value = '12'; }
    el.hidden = true;
    document.body.appendChild(el);
  }
}
// PaintManager uses this callback when leaving a tool, including on image import.
function setCanvasTitle(title) {
  const label = document.querySelector('.canvas-title');
  if (!label) return;
  label.textContent = title || '';
  label.style.display = title ? 'block' : 'none';
}
function fillCanvas(style) {
  ctx.fillStyle = style;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
function clearCanvas() {
  if (confirm('清除画布内容?')) {
    clearInkChartLabel();
    if (typeof window.resetCollage === 'function') window.resetCollage();
    resetDitherPreviewSource();fillCanvas('white');
    paintManager.clearElements(); // Clear stored text positions and line segments
    if (cropManager && cropManager.clearImage) cropManager.clearImage();
    const imageFile = document.getElementById('imageFile');
    if (imageFile) imageFile.value = '';
    if (paintManager.setBaseImageData) paintManager.setBaseImageData();
    paintManager.saveToHistory(); // Save cleared canvas to history
    return true;
  }
  return false;
}
let imageDecoding=0, imageTicket=0;
function updateImage() {
  clearInkChartLabel();const ticket=++imageTicket;imageDecoding=0;
  const imageFile = document.getElementById('imageFile');
  // A normal single-image upload must never inherit the previous collage's
  // pointer handlers, transforms, or image list on the shared canvas.
  if (typeof window.resetCollage === 'function') window.resetCollage();
  resetDitherPreviewSource();
  if (imageFile.files.length == 0) {
    if (cropManager && cropManager.clearImage) cropManager.clearImage();
    fillCanvas('white');
    return;
  }
  const file = imageFile.files[0];
  resetPaintForImageLoad();
  imageDecoding=ticket;
  cropManager.loadFile(file).then(loaded => {if(loaded===false)return;
    paintManager.setActiveTool(null, '');
  }).catch((error) => {
    cropManager.clearImage();
    addLog(`图片加载失败: ${error.message || error}`);
    fillCanvas('white');
  }).finally(()=>{if(imageDecoding===ticket)imageDecoding=0;});
}
function resetPaintForImageLoad() {
  if (!paintManager) return;
  paintManager.setActiveTool(null, '');
  paintManager.clearElements();
  paintManager.clearHistory();
}
function getDitherSettings() {
  return {
    contrast: parseFloat(document.getElementById('ditherContrast').value),
    brightness: parseFloat(document.getElementById('ditherBrightness').value),
    saturation: parseFloat(document.getElementById('ditherSaturation').value),
    studio: globalThis.omStudio?.values(),
    inkTune: globalThis.omTune?.current(),
    alg: document.getElementById('ditherAlg').value,
    strength: parseFloat(document.getElementById('ditherStrength').value),
    mode: document.getElementById('ditherMode').value,
    filter: document.getElementById('tgzFilter')?.value || 'none'
  };
}
// Keep the file picker in the original user gesture. Never wait for a preview.
function openImagePicker(input){
 if(typeof input.showPicker==='function'){
  try{input.showPicker();return;}catch{}
 }
 input.click();
}
function resetDitherPreviewSource() {
  cancelInkJob();
  clearTimeout(ditherPreviewTimer);ditherPreviewTimer=0;
  ditherSourceImageData = null;lastInk22=null;
  ditherPreviewActive = false;
}
// Local luminance contrast from the original (before channel clipping).
// Keep solid fills stable. A narrow dark stroke gets more gain than a
// bright edge, avoiding bright ringing on silhouettes.
function multiDetail(source,img){
 const large=source.width===400&&source.height===300;
 const {width:w,height:h,data:a}=source,d=img.data;
 const y=new Float32Array(w*h);
 for(let p=0,i=0;p<y.length;p++,i+=4)
  y[p]=255+(a[i]*.299+a[i+1]*.587+a[i+2]*.114-255)*a[i+3]/255;
 for(let p=0,i=0;p<y.length;p++,i+=4){
  if(a[i+3]!==255)continue;
  const x=p%w,l=y[p],left=x?p-1:p,right=x+1<w?p+1:p;
  const up=p>=w?-w:0,down=p+w<y.length?w:0;
  const mean=(2*(y[left]+y[right]+y[p+up]+y[p+down])+
   y[left+up]+y[right+up]+y[left+down]+y[right+down])/12;
  const delta=l-mean,amount=Math.min(1,Math.abs(delta)/12);
  const dark=Math.max(0,1-Math.abs(l-96)/65);
  const sharp=Math.max(-46,Math.min(22,delta*(delta<0?.83:.45)))*amount;
  const light=Math.max(0,Math.min(1,(l-205)/32,(a[i+2]-112)/65));
  const shade=sharp*(large?.16:1)+dark*(large?6:13)+light*(large?12:22);
  if(Math.abs(delta)<.01)continue;
  const lift=light*.45;
  for(let k=i;k<i+3;k++)d[k]+=shade+(255-d[k])*lift;
  if(!large&&l<40&&Math.max(a[i],a[i+1],a[i+2])<70&&delta<0){
   const v=Math.min(l*.55,d[i]*.3+d[i+1]*.59+d[i+2]*.11);
   d[i]=d[i+1]=d[i+2]=v;
  }
 }
}
function prepareDitherImageData(sourceImageData, settings) {
  const imageData = new ImageData(
    new Uint8ClampedArray(sourceImageData.data),
    sourceImageData.width,
    sourceImageData.height
  );

  // Match the V1.7 editor: brightness is an additive offset (-80..80),
  // saturation is a multiplier, and every preview starts from the source.
  adjustBrightnessSaturation(imageData, settings.brightness, settings.saturation);
  adjustContrast(imageData, settings.contrast);
  if(settings.studio)globalThis.omStudio.process(sourceImageData,imageData,settings);
  // Recover warm gradients lost when red clips under high saturation or
  // brightness. Work from the untouched source, before dithering/filtering.
  if ((settings.mode==='ink22'||settings.mode==='factory7')&&settings.alg!=='grayInkNone'&&settings.saturation>0) {
    const src=sourceImageData.data,dst=imageData.data;
    for(let i=0;i<src.length;i+=4){
      const r=src[i],g=src[i+1],b=src[i+2];
      if(r<=g||g<=b||r<140||b<48)continue;
      const warm=Math.min(1,(r-g)/35,(g-b)/16,(r-140)/60,(b-48)/65);
      const y=.299*r+.587*g+.114*b;
      const peak=((r-y)*settings.saturation+y+settings.brightness-128)*settings.contrast+128;
      if(peak<=255)continue;
      // Do not push amber skies toward red when saturation clips.
      const skinWeight=sourceImageData.width===400&&sourceImageData.height===300?
        Math.min(1,Math.max(0,((r-g)-.52*(g-b))/25)):1;
      const lift=Math.min(80,(peak-255)*.62)*warm*skinWeight;
      dst[i+1]-=lift*.60;
      dst[i+2]+=lift*.24;
    }
  }
  if((settings.mode==='ink22'||settings.mode==='factory7')&&
     (settings.alg==='inkAdaptive'||settings.alg==='none'))multiDetail(sourceImageData,imageData);
  return imageData;
}
function processCanvasImageData() {
  const settings = getDitherSettings();
  if (!ditherPreviewActive || !ditherSourceImageData ||
      ditherSourceImageData.width !== canvas.width ||
      ditherSourceImageData.height !== canvas.height) {
    ditherSourceImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  }

  const imageData = prepareDitherImageData(ditherSourceImageData, settings);
  const filteredImageData = typeof applyTgzFilter === 'function'
    ? applyTgzFilter(imageData, settings.filter)
    : imageData;
  return processImageData(
    ditherImage(
      filteredImageData,
      settings.alg,
      settings.strength,
      settings.mode,
      settings.alg === 'tgzAuto' ? { filter: settings.filter } : {}
    ),
    settings.mode
  );
}
function editorPreviewPixels(settings){
 const mode=settings.mode;
 if(mode==='ink22'){
  if(!ditherSourceImageData||ditherSourceImageData.width!==canvas.width||ditherSourceImageData.height!==canvas.height)
   ditherSourceImageData=ctx.getImageData(0,0,canvas.width,canvas.height);
  let img=prepareDitherImageData(ditherSourceImageData,settings);
  if(typeof applyTgzFilter==='function')img=applyTgzFilter(img,settings.filter);
  return previewInk22(img.data,img.width,img.height,tx?reportedPanel:offlinePanel,
    {...settings,original:ditherSourceImageData.data});
 }
 if(lutImagePanel(tx?reportedPanel:offlinePanel)&&['factory7','fourColor'].includes(mode)){
  if(!ditherSourceImageData||ditherSourceImageData.width!==canvas.width||ditherSourceImageData.height!==canvas.height)ditherSourceImageData=ctx.getImageData(0,0,canvas.width,canvas.height);
  return omXLPreview(ditherSourceImageData,settings,mode==='factory7'?'tlsrSevenColor':'fourColor');
 }
 if(!['yellow3','gray4','factory7'].includes(mode)){
  return decodeProcessedData(processCanvasImageData(),canvas.width,canvas.height,mode);
 }
 if(!ditherSourceImageData||ditherSourceImageData.width!==canvas.width||ditherSourceImageData.height!==canvas.height)
  ditherSourceImageData=ctx.getImageData(0,0,canvas.width,canvas.height);
 const source=ditherSourceImageData;
 let img=prepareDitherImageData(source,settings);
 if(typeof applyTgzFilter==='function')img=applyTgzFilter(img,settings.filter);
 const keys=mode==='yellow3'?['black','white','yellow']:mode==='gray4'?['black','dark','light','white']:['black','white','dark','light','red','yellow','orange'];
 const pal=keys.map(k=>nativeRGB[k]),a=img.data,w=img.width,h=img.height;
 // Diffuse in image order (upright), pack/rotate only after the preview is final.
 const taps={floydSteinberg:[[1,0,7/16],[-1,1,3/16],[0,1,5/16],[1,1,1/16]],
 atkinson:[[1,0,1/8],[2,0,1/8],[-1,1,1/8],[0,1,1/8],[1,1,1/8],[0,2,1/8]],
 stucki:[[1,0,8],[2,0,4],[-2,1,2],[-1,1,4],[0,1,8],[1,1,4],[2,1,2],[-2,2,1],[-1,2,2],[0,2,4],[1,2,2],[2,2,1]].map(([x,y,k])=>[x,y,k/42]),
 jarvis:[[1,0,7],[2,0,5],[-2,1,3],[-1,1,5],[0,1,7],[1,1,5],[2,1,3],[-2,2,1],[-1,2,3],[0,2,5],[1,2,3],[2,2,1]].map(([x,y,k])=>[x,y,k/48])};
 const kernel=taps[settings.alg]||[],strength=settings.strength;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x),bias=settings.alg==='bayer'?([0,2,3,1][(x%2)+2*(y%2)]-1.5)*22*strength:0;
  let best=pal[0],dist=Infinity;
  for(const rgb of pal){const d=(a[i]+bias-rgb[0])**2+(a[i+1]+bias-rgb[1])**2+(a[i+2]+bias-rgb[2])**2;if(d<dist){best=rgb;dist=d;}}
  for(let c=0;c<3;c++){const err=(a[i+c]-best[c])*strength;a[i+c]=best[c];
   for(const [dx,dy,k] of kernel)if(x+dx>=0&&x+dx<w&&y+dy<h)a[4*((y+dy)*w+x+dx)+c]+=err*k;}
 }return img;
}
function convertDithering(saveHistory = true) {
  paintManager.redrawTextElements();
  paintManager.redrawLineSegments();
  const settings = getDitherSettings();
  const finalImageData=editorPreviewPixels(settings);
  ctx.putImageData(finalImageData, 0, 0);
  globalThis.omTune?.paint();globalThis.omStudio?.paint();
  ditherPreviewActive = true;

  if (saveHistory) paintManager.saveToHistory(); // Save only committed changes
}
function renderTransformedImagePreview(sourceImageData, commitHistory = false) {
  cancelInkJob();
  clearTimeout(ditherPreviewTimer);ditherPreviewTimer=0;
  ditherSourceImageData = sourceImageData; // Owned getImageData snapshot.
  ditherPreviewActive = true;

  const settings = getDitherSettings();
  if(settings.mode==='ink22'&&!commitHistory){
   ctx.putImageData(sourceImageData,0,0);lastInk22=null;
   ditherPreviewTimer=setTimeout(()=>renderTransformedImagePreview(sourceImageData,true),120);return;
  }
  const finalImageData=editorPreviewPixels(settings);
  ctx.putImageData(finalImageData, 0, 0);
  globalThis.omTune?.paint();globalThis.omStudio?.paint();

  if (paintManager && paintManager.setBaseImageData) paintManager.setBaseImageData();
  if (commitHistory && paintManager) {
    paintManager.clearHistory();
    paintManager.saveToHistory();
  }
}
// Local file:// pages cannot import sibling worker scripts reliably.
 // Use the exact same codec factory, with synchronous fallback on error.
let inkWorker=null,inkJob=null,workerDisabled=false;
function cancelInkJob(){
 if(!inkJob)return;
 inkJob=null;inkWorker?.terminate();inkWorker=null;
}
function previewInBackground(){
 if(workerDisabled||typeof Worker==='undefined'||!ditherSourceImageData||
    el('ditherMode').value!=='ink22'||paintManager?.currentTool||
    !cropManager?.hasImage()||canvas.dataset.collageEditing==='1')return false;
 if(cropManager.commitPendingTransform(false))return true;
 const source=ditherSourceImageData,w=source.width,h=source.height;
 if(w!==canvas.width||h!==canvas.height)return false;
 const id=tx?reportedPanel:offlinePanel,settings=getDitherSettings();
 const palette=omInk22.palette(id),key=JSON.stringify(settings);
 // Include dynamically registered panel geometry when running off-thread.
 const panel=typeof inkPanels==='undefined'?null:inkPanels[id]?.slice?.(0,4);
 try{
  if(!inkWorker){
   const code="'use strict';let tx=false,deviceVer,inkPanels={};const codec=("+createInk22.toString()+")();"+
    'onmessage=({data:q})=>{tx=q.online;deviceVer=q.version;inkPanels={[q.id]:q.panel};const p=codec.native(q.rgb,q.w,q.h,q.id,q.settings);postMessage(p,[p.data.buffer,p.preview.buffer,p.indices.buffer])}';
   const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
   try{inkWorker=new Worker(url);}finally{URL.revokeObjectURL(url);}
  }
  let img=prepareDitherImageData(source,settings);
  if(typeof applyTgzFilter==='function')img=applyTgzFilter(img,settings.filter);
  const ticket=inkJob={};
  inkWorker.onerror=e=>{
   if(inkJob!==ticket)return;
   e.preventDefault();cancelInkJob();workerDisabled=true;applyDither();
  };
  inkWorker.onmessage=({data:p})=>{
   if(inkJob!==ticket)return;
   inkJob=null;
   if(ditherPreviewTimer)return;
   if(source!==ditherSourceImageData||paintManager.currentTool)return;
   if(id!==(tx?reportedPanel:offlinePanel)||palette!==omInk22.palette(id)||
      key!==JSON.stringify(getDitherSettings())){applyDither();return;}
   p.inks=palette;
   ctx.putImageData(displayInk22(p,w,h),0,0);
   globalThis.omTune?.paint();globalThis.omStudio?.paint();
   ditherPreviewActive=true;paintManager.saveToHistory();
  };
  inkWorker.postMessage({rgb:img.data,w,h,id,panel,online:!!tx,version:tx?deviceVer:0,
    settings:{...settings,original:source.data}},[img.data.buffer]);
  return true;
 }catch{inkWorker?.terminate();inkJob=inkWorker=null;workerDisabled=true;return false;}
}
function scheduleDitherPreview() {
  // Let the active computation finish during debounce. Only start the latest preview.
  clearTimeout(ditherPreviewTimer);
  ditherPreviewTimer = setTimeout(() => {
    ditherPreviewTimer = 0;
    cancelInkJob();
    if(!previewInBackground())applyDither();
  }, 90);
}
function resetImageAdjustments() {
  if(globalThis.omStudio)return globalThis.omStudio.reset();
  const defaults = { ditherStrength: 1, ditherContrast: 1.2, ditherBrightness: 0, ditherSaturation: 1.2 };
  for (const [id, value] of Object.entries(defaults)) {
    const control = document.getElementById(id);
    if (!control) continue;
    control.value = value;
    const output = document.getElementById(`${id}Value`);
    if (output) output.textContent = id === 'ditherBrightness' ? '0' : Number(value).toFixed(1);
  }
  const filter = document.getElementById('tgzFilter');
  if (filter) filter.value = 'none';
  applyDither();
}
function initEventHandlers() {
  for(const tool of ['brush','text','schedule','todo','matter']){
    document.getElementById(tool+'-mode').addEventListener('click',e=>{
      if(paintManager.currentTool===tool || (tool==='brush'&&paintManager.currentTool==='eraser')){e.stopImmediatePropagation();return;}
      clearInkChartLabel();if(xlEdit){flushEditorPreview();cropManager.clearImage();resetDitherPreviewSource();paintManager.setBaseImageData();return;}
      window.resetCollage?.();cropManager.clearImage();
      resetDitherPreviewSource();
      for(const id of ['imageFile','collageFiles','text-input','todo-input','schedule-input'])document.getElementById(id).value='';
      paintManager.setActiveTool(null,'');paintManager.clearElements();paintManager.clearHistory();
      paintManager.isTextPlacementMode=paintManager.isTodoPlacementMode=false;
      fillCanvas('white');paintManager.setBaseImageData();paintManager.saveToHistory();
    },true);
  }
  const dropTarget = document.querySelector('.canvas-container');
  const imageFile = document.getElementById('imageFile');
  if (dropTarget && imageFile) {
    ['dragenter', 'dragover'].forEach(type => dropTarget.addEventListener(type, e => { e.preventDefault(); dropTarget.classList.add('drag-over'); }));
    ['dragleave', 'drop'].forEach(type => dropTarget.addEventListener(type, e => { e.preventDefault(); dropTarget.classList.remove('drag-over'); }));
    dropTarget.addEventListener('drop', e => {
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file || !file.type.startsWith('image/')) return;
      const transfer = new DataTransfer(); transfer.items.add(file); imageFile.files = transfer.files; updateImage();
    });
  }
  document.getElementById("ditherStrength").addEventListener("input", (e) => {
    document.getElementById("ditherStrengthValue").innerText = parseFloat(e.target.value).toFixed(1);
    scheduleDitherPreview();
  });
  document.getElementById("ditherContrast").addEventListener("input", (e) => {
    document.getElementById("ditherContrastValue").innerText = parseFloat(e.target.value).toFixed(1);
    scheduleDitherPreview();
  });
  for (const id of ['ditherBrightness', 'ditherSaturation']) {
    document.getElementById(id).addEventListener('input', (e) => {
      document.getElementById(`${id}Value`).innerText = id === 'ditherBrightness'
        ? String(Math.round(parseFloat(e.target.value)) )
        : parseFloat(e.target.value).toFixed(1);
      scheduleDitherPreview();
    });
  }
}
function applyDither() {
  cancelInkJob();
  if(paintManager?.currentTool || (!cropManager?.hasImage() && canvas?.dataset.collageEditing!=='1'))return;
  clearTimeout(ditherPreviewTimer);ditherPreviewTimer=0;
  if(window.flushCollagePreview?.() || cropManager?.commitPendingTransform(false))return;
  convertDithering();
}
function flushEditorPreview(){
  if(inkJob)applyDither();
  if(window.flushCollagePreview?.() || cropManager?.commitPendingTransform(true))return;
  if(ditherPreviewTimer){
   applyDither();
   if(ditherPreviewTimer&&el('ditherMode').value==='ink22'&&ditherSourceImageData)renderTransformedImagePreview(ditherSourceImageData,true);
  }
}
function downloadDataArray() {
  if(el('nativeMode').value==='4')return addLog('整屏多色需要色码表，请直接发送图片');
  flushEditorPreview();

  if((tx?reportedPanel:offlinePanel)&&canvas.width===editorProfile(tx?reportedPanel:offlinePanel,+el('nativeMode').value).w&&canvas.height===editorProfile(tx?reportedPanel:offlinePanel,+el('nativeMode').value).h){
   const id=tx?reportedPanel:offlinePanel,v=+el('nativeMode').value,g=nGeometry(id,v);
   const bytes=nPack(id,v,ctx.getImageData(0,0,g.w,g.h).data);
   const url=URL.createObjectURL(new Blob(['const unsigned char imageData[] = {',bytes.join(','),'};'],{type:'text/plain'}));
   const a=document.createElement('a');a.href=url;a.download='EPD-'+id+'-'+g.w+'x'+g.h+'.h';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
  }
  const mode = document.getElementById('ditherMode').value;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const processedData = processImageData(imageData, mode);

  if (mode === 'sixColor' && processedData.length !== canvas.width * canvas.height) {
    console.log(`错误：预期${(canvas.width * canvas.height / 1000).toFixed(3)} KB，但得到${(processedData.length / 1000).toFixed(3)} KB`);
    addLog('数组大小不匹配。请检查图像尺寸和模式。');
    return;
  }

  const dataLines = [];
  for (let i = 0; i < processedData.length; i++) {
    const hexValue = (processedData[i] & 0xff).toString(16).padStart(2, '0');
    dataLines.push(`0x${hexValue}`);
  }

  const formattedData = [];
  for (let i = 0; i < dataLines.length; i += 16) {
    formattedData.push(dataLines.slice(i, i + 16).join(', '));
  }

  const colorModeValue = mode === 'sixColor' ? 0 : mode === 'fourColor' ? 1 : mode === 'blackWhiteColor' ? 2 : 3;
  const arrayContent = [
    'const uint8_t imageData[] PROGMEM = {',
    formattedData.join(',\n'),
    '};',
    `const uint16_t imageWidth = ${canvas.width};`,
    `const uint16_t imageHeight = ${canvas.height};`,
    `const uint8_t colorMode = ${colorModeValue};`
  ].join('\n');

  const blob = new Blob([arrayContent], { type: 'text/plain' });
  const link = document.createElement('a');
  link.download = 'imagedata.h';
  link.href = URL.createObjectURL(blob);
  link.click();
  URL.revokeObjectURL(link.href);
}
window.resetDitherPreviewState=resetDitherPreviewSource;
document.addEventListener('DOMContentLoaded',()=>{
 canvas=document.getElementById('canvas');ctx=canvas.getContext('2d');fillCanvas('white');
 ensureEditorCompatibilityControls();paintManager=new PaintManager(canvas,ctx);cropManager=new CropManager(canvas,ctx,paintManager);
 cropManager.setRenderCallback(renderTransformedImagePreview);paintManager.initPaintTools();cropManager.initCropTools();initEventHandlers();controls();
});
// Generate reference pixels locally. No JPEG, interpolation, dithering or GATT writes.
function clearInkChartLabel(){
 const picker=el('inkTestChart');if(picker){picker.value='';el('inkChartNote').textContent='';}
}
function showInk22Chart(all=false){
 if(xlEdit||protectedAction||el('nativeMode').value!=='4')return;
 ++imageTicket;imageDecoding=0;window.resetCollage?.();cropManager.clearImage();clearInkChartLabel();
 resetPaintForImageLoad();resetDitherPreviewSource();el('imageFile').value='';el('collageFiles').value='';
 const {width:w,height:h}=canvas;
 const inks=omInk22.palette(tx?reportedPanel:offlinePanel),a=all?null:new Uint8ClampedArray(w*h*4);
 if(a)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=Math.floor(y*4/h)*6+Math.floor(x*6/w),c=inks[k%22],i=(y*w+x)*4;
  a[i]=c[1];a[i+1]=c[2];a[i+2]=c[3];a[i+3]=255;
 }
 ctx.putImageData(previewInk22(a,w,h,tx?reportedPanel:offlinePanel,{alg:'none'}),0,0);
 paintManager.setBaseImageData();paintManager.saveToHistory();
}
function showInkChart(kind){
 if(!['vertical','horizontal','diagonal','mirror','fine'].includes(kind))return;
 const id=tx?reportedPanel:offlinePanel;
 const factory=!xlEdit&&lutImagePanel(id),acep=!xlEdit&&inkPanels[id]?.[3]==='ACEP7';
 if(factory&&!protectedAction){
  el('nativeMode').value='1';el('ditherMode').value='factory7';
  syncPanelEditor(id,1,true);panelUI();
 }
 ++imageTicket;imageDecoding=0;window.resetCollage?.();cropManager.clearImage();
 resetPaintForImageLoad();resetDitherPreviewSource();el('imageFile').value='';el('collageFiles').value='';
 const width=canvas.width,height=canvas.height,img=ctx.createImageData(width,height);
 const native=[[0,0,0],[255,255,255],[0,180,0],[0,0,255],[255,0,0],[255,255,0],[255,128,0]];
 const ramp=omXLCodec.decode(Uint8Array.of(0x01,0x23,0x45,0x61),8,1,'tlsrSevenColor').data;
 const palette=acep?native:native.map((_,i)=>ramp.subarray(i*4,i*4+3));
 for(let y=0,pos=0;y<height;y++){
  const row=Math.floor(7*y/height),frequency=[1,2,4,8][Math.floor(4*y/height)];
  for(let x=0;x<width;x++,pos+=4){
   const col=Math.floor(7*x/width);
   const k=kind==='vertical'?col:kind==='horizontal'?row:kind==='diagonal'?Math.floor(7*(x/width+y/height))%7:
    kind==='mirror'?(2*y<height?col:6-col):Math.floor(7*frequency*x/width)%7;
   const rgb=palette[k];img.data[pos]=rgb[0];img.data[pos+1]=rgb[1];img.data[pos+2]=rgb[2];img.data[pos+3]=255;
  }
 }
 ctx.putImageData(img,0,0);paintManager.setBaseImageData();paintManager.saveToHistory();el('inkTestChart').value=kind;
 el('inkChartNote').textContent=(factory?'双阶段七色':acep?'原生七色':'七色参考图；发送时按当前屏型转换')+' · '+width+'×'+height+' · 仅预览';
}
