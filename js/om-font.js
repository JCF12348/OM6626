// 52811 CF2 preview / packer: 10 x 40x80 digits plus an 8x80 colon.
const CLOCK_FONT_GLYPHS='0123456789:',CLOCK_FONT_GLYPH_WIDTH=40,CLOCK_FONT_GLYPH_HEIGHT=80,
 CLOCK_FONT_V2_COLON_WIDTH=8,CLOCK_FONT_GLYPH_BYTES=400,CLOCK_FONT_DATA_SIZE=4080,clockFontVersion=2;
let clockFontSourceCanvas;
function initClockFontCanvas() {
  const canvas = document.getElementById('clockFontCanvas');
  clockFontSourceCanvas = document.createElement('canvas');
  clockFontSourceCanvas.width = canvas.width;
  clockFontSourceCanvas.height = canvas.height;
  selectClockPreset();
}
function selectClockPreset(){
 const style=el('clockFontPreset').value;
 if(!style||!clockFontSourceCanvas)return;
 el('clockFontFile').value='';
 const ctx=clockFontSourceCanvas.getContext('2d');
 ctx.fillStyle='white';ctx.fillRect(0,0,440,80);
 ctx.fillStyle=ctx.strokeStyle='black';
 const curves=[
 [[32,9],[12,9,10,21,10,50],[10,79,12,91,32,91],[52,91,54,79,54,50],[54,21,52,9,32,9]],
 [[16,25],[23,23,32,15,36,9],[36,92]],
 [[10,28],[14,0,55,2,54,29],[54,50,11,68,10,90],[55,90]],
 [[11,21],[20,0,53,7,52,28],[52,41,42,48,28,48],[42,48,55,53,55,70],[55,94,20,99,9,80]],
 [[45,92],[45,9],[8,65],[56,65]],
 [[52,10],[15,10],[12,48],[26,34,55,39,55,66],[55,97,20,97,10,81]],
 [[51,16],[29,-3,10,18,10,55],[10,82,17,91,33,91],[63,91,62,43,34,43],[21,43,12,52,10,63]],
 [[9,10],[55,10],[35,44,25,67,23,92]],
 [[32,47],[3,47,5,9,32,9],[59,9,61,47,32,47],[1,47,1,91,32,91],[63,91,63,47,32,47]],
 [[13,84],[37,104,54,81,54,45],[54,16,47,9,31,9],[1,9,2,57,30,57],[43,57,52,48,54,37]]];
 const dots=[[14,17,19,21,25,17,14],[4,12,4,4,4,4,14],[14,17,1,2,4,8,31],[30,1,1,14,1,1,30],[2,6,10,18,31,2,2],[31,16,16,30,1,1,30],[14,16,16,30,17,17,14],[31,1,2,4,8,8,8],[14,17,17,14,17,17,14],[14,17,17,15,1,1,14]];
 for(let digit=0;digit<10;digit++){
  ctx.save();ctx.translate(40*digit,0);
  if(style==='led'){
   const mask=[63,6,91,79,102,109,125,7,127,111][digit];
   [[7,6,26,0],[34,10,26,1],[34,44,26,1],[7,74,26,0],[6,44,26,1],[6,10,26,1],[7,40,26,0]].forEach(([x,y,len,vertical],bit)=>{
    if(!(mask&(1<<bit)))return;
    ctx.save();ctx.translate(x,y);if(vertical)ctx.rotate(Math.PI/2);
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(3,-3);ctx.lineTo(len-3,-3);ctx.lineTo(len,0);ctx.lineTo(len-3,3);ctx.lineTo(3,3);ctx.fill();ctx.restore();
   });
  }else if(style==='dot'){
   dots[digit].forEach((row,y)=>{for(let x=0;x<5;x++)if(row&(16>>x))ctx.fillRect(3+7*x,6+10*y,6,8);});
  }else if(style==='serif'){
   ctx.font='bold 80px Georgia,serif';ctx.textAlign='left';ctx.textBaseline='alphabetic';
   const m=ctx.measureText(String(digit));
   ctx.translate(3,5);ctx.scale(34/(m.actualBoundingBoxRight+m.actualBoundingBoxLeft),70/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent));
   ctx.fillText(String(digit),m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);
  }else{
   ctx.translate(20,40);ctx.scale(.51,.73);ctx.translate(-32,-50);
   ctx.lineWidth={ink:12,round:9,din:10,light:5,heavy:18}[style];
   ctx.lineCap=style==='ink'||style==='din'?'butt':'round';
   ctx.lineJoin=style==='din'?'bevel':'round';
   ctx.beginPath();
   curves[digit].forEach((v,j)=>{if(!j)ctx.moveTo(...v);else if(v.length===6)ctx.bezierCurveTo(...v);else ctx.lineTo(...v);});
   ctx.stroke();
  }
  ctx.restore();
 }
 for(const y of [24,56])ctx.fillRect(405,y-4,30,8);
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
    if(el("clockFontFile").files?.[0]!==file)return;
    el("clockFontPreset").value="";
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
  await writeInk([0x78]);await waitPanel();await refreshExtra();addLog('设备已保存字库，选择原版时钟后生效');}
  catch(e){try{await writeInk([0x44]);}catch{}throw e;}
 });
}
