// 52811 CF2 preview / packer: 10 x 40x80 digits plus an 8x80 colon.
const CLOCK_FONT_GLYPHS='0123456789:',CLOCK_FONT_GLYPH_WIDTH=40,CLOCK_FONT_GLYPH_HEIGHT=80,
 CLOCK_FONT_V2_COLON_WIDTH=8,CLOCK_FONT_GLYPH_BYTES=400,CLOCK_FONT_DATA_SIZE=4080,clockFontVersion=2;
let clockFontSourceCanvas;
function initClockFontCanvas() {
  const canvas = document.getElementById('clockFontCanvas');
  clockFontSourceCanvas = document.createElement('canvas');
  clockFontSourceCanvas.width = canvas.width;
  clockFontSourceCanvas.height = canvas.height;
  const source = clockFontSourceCanvas.getContext('2d', { willReadFrequently: true });
  source.fillStyle = '#fff';
  source.fillRect(0, 0, canvas.width, canvas.height);
  source.fillStyle = '#000';
  source.textAlign = 'center';
  source.textBaseline = 'middle';
  source.font = 'bold 68px sans-serif';
  for (let index = 0; index < CLOCK_FONT_GLYPHS.length; index++)
    source.fillText(CLOCK_FONT_GLYPHS[index], index * CLOCK_FONT_GLYPH_WIDTH + CLOCK_FONT_GLYPH_WIDTH / 2,
      CLOCK_FONT_GLYPH_HEIGHT / 2 + 2);
  renderClockFontPreview();
}

function renderClockFontPreview() {
  if (!clockFontSourceCanvas) return;
  const canvas = document.getElementById('clockFontCanvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const source = clockFontSourceCanvas.getContext('2d', { willReadFrequently: true })
    .getImageData(0, 0, canvas.width, canvas.height);
  const threshold = parseInt(document.getElementById('clockFontThreshold').value, 10);
  for (let offset = 0; offset < source.data.length; offset += 4) {
    const luminance = source.data[offset] * 0.299 + source.data[offset + 1] * 0.587 + source.data[offset + 2] * 0.114;
    const value = luminance < threshold ? 0 : 255;
    source.data[offset] = source.data[offset + 1] = source.data[offset + 2] = value;
    source.data[offset + 3] = 255;
  }
  context.putImageData(source, 0, 0);
  document.getElementById('clockFontThresholdValue').textContent = threshold;
}

async function loadClockFontImage() {
  const file = document.getElementById('clockFontFile').files?.[0];
  if (!file || !clockFontSourceCanvas) return;
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    const context = clockFontSourceCanvas.getContext('2d', { willReadFrequently: true });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, clockFontSourceCanvas.width, clockFontSourceCanvas.height);
    context.drawImage(image, 0, 0, clockFontSourceCanvas.width, clockFontSourceCanvas.height);
    renderClockFontPreview();
    addLog(`时钟字库图片已加载：${file.name}`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function packClockFontImageData(imageData) {
  const packed = new Uint8Array(CLOCK_FONT_DATA_SIZE);
  for (let glyph = 0; glyph < CLOCK_FONT_GLYPHS.length; glyph++) {
    const glyphWidth = clockFontVersion >= 2 && glyph === 10 ? CLOCK_FONT_V2_COLON_WIDTH : CLOCK_FONT_GLYPH_WIDTH;
    const sourceX = glyph * CLOCK_FONT_GLYPH_WIDTH;
    const glyphOffset = glyph === 10 ? 10 * CLOCK_FONT_GLYPH_BYTES : glyph * CLOCK_FONT_GLYPH_BYTES;
    for (let y = 0; y < CLOCK_FONT_GLYPH_HEIGHT; y++) {
      for (let x = 0; x < glyphWidth; x++) {
        const sampleX = glyphWidth === CLOCK_FONT_GLYPH_WIDTH
          ? x : Math.floor((x + 0.5) * CLOCK_FONT_GLYPH_WIDTH / glyphWidth);
        const pixel = (y * imageData.width + sourceX + sampleX) * 4;
        if (imageData.data[pixel] < 128)
          packed[glyphOffset + y * (glyphWidth / 8) + (x >> 3)] |=
            0x80 >> (x & 7);
      }
    }
  }
  return packed;
}


document.addEventListener('DOMContentLoaded',initClockFontCanvas);
function fontControls(){
 const ok=tx&&deviceVer>=209&&slotMap?.[1]&&!protectedAction;
 el('clockFontUploadButton').disabled=!ok;el('clockFontEraseButton').disabled=!ok||!nativeCatalog||nativeCatalog[1]===255;
 el('clockFontStatus').textContent=!ok?'需连接 V2.0.9 及外置 Flash':nativeCatalog?.[1]<255?'设备已有自定义字体':'设备使用默认字体';
}
function eraseClockFont(){return exclusive(async()=>{await writeInk([0x79]);await waitPanel();await refreshExtra();addLog('已恢复默认时钟字体');});}
function uploadClockFont(){
 const c=el('clockFontCanvas'),data=packClockFontImageData(c.getContext('2d').getImageData(0,0,c.width,c.height)),crc=crc32(data);
 return exclusive(async()=>{const s=await statusInk(),step=Math.max(1,Math.min(241,s.getUint16(12,true)-3));
  await writeInk([0x76,crc,crc>>>8,crc>>>16,crc>>>24]);const log=progressLog(),begin=performance.now();
  try{for(let off=0,n=0;off<data.length;off+=step){const b=data.subarray(off,off+step);await writeInk([0x77,off,off>>>8,...b]);log('字库 '+transferStats(begin,off+b.length,data.length,off+b.length,++n));}
  await writeInk([0x78]);await waitPanel();await refreshExtra();addLog('设备已保存时钟字体，下次时钟刷新生效');}
  catch(e){try{await writeInk([0x44]);}catch{}throw e;}
 });
}
