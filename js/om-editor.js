let canvas,ctx,paintManager,cropManager,ditherSourceImageData=null,ditherPreviewActive=false,ditherPreviewFrame=0;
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
    if (typeof window.resetCollage === 'function') window.resetCollage();
    fillCanvas('white');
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
  const ticket=++imageTicket;imageDecoding=0;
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
    alg: document.getElementById('ditherAlg').value,
    strength: parseFloat(document.getElementById('ditherStrength').value),
    mode: document.getElementById('ditherMode').value,
    filter: document.getElementById('tgzFilter')?.value || 'none'
  };
}
function resetDitherPreviewSource() {
  ditherSourceImageData = null;
  ditherPreviewActive = false;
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
function convertDithering(saveHistory = true) {
  paintManager.redrawTextElements();
  paintManager.redrawLineSegments();
  const settings = getDitherSettings();
  const processedData = processCanvasImageData();
  const finalImageData = decodeProcessedData(processedData, canvas.width, canvas.height, settings.mode);
  ctx.putImageData(finalImageData, 0, 0);
  ditherPreviewActive = true;

  if (saveHistory) paintManager.saveToHistory(); // Save only committed changes
}
function renderTransformedImagePreview(sourceImageData, commitHistory = false) {
  ditherSourceImageData = new ImageData(
    new Uint8ClampedArray(sourceImageData.data),
    sourceImageData.width,
    sourceImageData.height
  );
  ditherPreviewActive = true;

  const settings = getDitherSettings();
  const processedData = processCanvasImageData();
  const finalImageData = decodeProcessedData(
    processedData,
    canvas.width,
    canvas.height,
    settings.mode
  );
  ctx.putImageData(finalImageData, 0, 0);

  if (paintManager && paintManager.setBaseImageData) paintManager.setBaseImageData();
  if (commitHistory && paintManager) {
    paintManager.clearHistory();
    paintManager.saveToHistory();
  }
}
function scheduleDitherPreview() {
  if (ditherPreviewFrame) return;
  ditherPreviewFrame = requestAnimationFrame(() => {
    ditherPreviewFrame = 0;
    applyDither();
  });
}
function resetImageAdjustments() {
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
      window.resetCollage?.();cropManager.clearImage();
      cancelAnimationFrame(ditherPreviewFrame);ditherPreviewFrame=0;resetDitherPreviewSource();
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
  if(paintManager?.currentTool || (!cropManager?.hasImage() && canvas?.dataset.collageEditing!=='1'))return;
  if (cropManager && cropManager.commitPendingTransform) cropManager.commitPendingTransform(false);
  convertDithering();
}
function downloadDataArray() {
  if (cropManager && cropManager.commitPendingTransform) cropManager.commitPendingTransform(true);

  const mode = document.getElementById('ditherMode').value;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const processedData = processImageData(imageData, mode);

  if (mode === 'sixColor' && processedData.length !== canvas.width * canvas.height) {
    console.log(`错误：预期${canvas.width * canvas.height}字节，但得到${processedData.length}字节`);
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