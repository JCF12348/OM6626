// From 52811 超大杯源码/HTML/js/dithering.js, isolated from other panel palettes.
const omXLCodec=(()=>{
// Ported from: https://e-paper-display.cn/usb2epd.html

// 固定的六色调色板
const rgbPalette = [
  { name: "黄色", r: 255, g: 255, b: 0, value: 0xe2 },
  { name: "绿色", r: 41, g: 204, b: 20, value: 0x96 },
  { name: "蓝色", r: 0, g: 0, b: 255, value: 0x1d },
  { name: "红色", r: 255, g: 0, b: 0, value: 0x4c },
  { name: "黑色", r: 0, g: 0, b: 0, value: 0x00 },
  { name: "白色", r: 255, g: 255, b: 255, value: 0xff }
];

// 四色调色板
const fourColorPalette = [
  { name: "黑色", r: 0, g: 0, b: 0, value: 0x00 },
  { name: "白色", r: 255, g: 255, b: 255, value: 0x01 },
  { name: "红色", r: 255, g: 0, b: 0, value: 0x03 },
  { name: "黄色", r: 255, g: 255, b: 0, value: 0x02 }
];

// 三色调色板
const threeColorPalette = [
  { name: "黑色", r: 0, g: 0, b: 0, value: 0x00 },
  { name: "白色", r: 255, g: 255, b: 255, value: 0x01 },
  { name: "红色", r: 255, g: 0, b: 0, value: 0x02 }
];
let threeColorAccentIsYellow = false;

function setThreeColorAccent(accent) {
  const yellow = accent === 'yellow';
  threeColorAccentIsYellow = yellow;
  Object.assign(threeColorPalette[2], yellow
    ? { name: '黄色', r: 255, g: 255, b: 0 }
    : { name: '红色', r: 255, g: 0, b: 0 });
  paletteLabCache.delete('threeColor');
  const option = document.querySelector('#ditherMode option[value="threeColor"]');
  if (option) option.textContent = yellow ? '三色(黑白黄)' : '三色(黑白红)';
}

const blackWhitePalette = [
  { name: "黑色", r: 0, g: 0, b: 0, value: 0x00 },
  { name: "白色", r: 255, g: 255, b: 255, value: 0x01 }
];

// Readable reconstruction of the automatic four/six-color quantizer used by
// 图公主 App 2.5.0. Palette indexes are mapped back to this project's existing
// native transfer colors after the App-compatible error diffusion completes.
const tgzFourIdealPalette = Object.freeze([
  Object.freeze([0, 0, 0]),
  Object.freeze([255, 255, 255]),
  Object.freeze([255, 255, 0]),
  Object.freeze([255, 0, 0])
]);

const tgzSixIdealPalette = Object.freeze([
  ...tgzFourIdealPalette,
  Object.freeze([0, 255, 0]),
  Object.freeze([0, 0, 255])
]);

const tgzSixCalibratedPalette = Object.freeze([
  Object.freeze([0, 0, 0]),
  Object.freeze([255, 255, 255]),
  Object.freeze([255, 235, 0]),
  Object.freeze([154, 0, 0]),
  Object.freeze([20, 85, 16]),
  Object.freeze([0, 36, 154])
]);

const tgzFourTransferPalette = Object.freeze([
  fourColorPalette[0], fourColorPalette[1], fourColorPalette[3], fourColorPalette[2]
]);

const tgzSixTransferPalette = Object.freeze([
  rgbPalette[4], rgbPalette[5], rgbPalette[0],
  rgbPalette[3], rgbPalette[1], rgbPalette[2]
]);

function tgzClampByte(value) {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

function tgzRgbToLab(r, g, b) {
  const linear = (value) => {
    const normalized = value / 255;
    return normalized > 0.04045
      ? Math.pow((normalized + 0.055) / 1.055, 2.4)
      : normalized / 12.92;
  };
  const red = linear(r);
  const green = linear(g);
  const blue = linear(b);
  const x = (red * 0.4124564 + green * 0.3575761 + blue * 0.1804375) * 100;
  const y = (red * 0.2126729 + green * 0.7151522 + blue * 0.072175) * 100;
  const z = (red * 0.0193339 + green * 0.119192 + blue * 0.9503041) * 100;
  const pivot = (value) => value > 0.008856
    ? Math.cbrt(value)
    : 7.787 * value + 16 / 116;
  const fx = pivot(x / 95.047);
  const fy = pivot(y / 100);
  const fz = pivot(z / 108.883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function tgzNearestRgb(r, g, b, palette) {
  let bestIndex = 0;
  let bestDistance = Infinity;
  for (let index = 0; index < palette.length; index++) {
    const color = palette[index];
    const dr = r - color[0];
    const dg = g - color[1];
    const db = b - color[2];
    const distance = dr * dr + dg * dg + db * db;
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  }
  return bestIndex;
}

function getTgzSixColorLuts() {
  const luts = typeof globalThis !== 'undefined' ? globalThis.TGZ_SIX_COLOR_LUTS : null;
  if (!luts || !(luts.gamutRgb instanceof Uint8Array) ||
      !(luts.paletteIndex instanceof Uint8Array) ||
      luts.gamutRgb.length !== 786432 || luts.paletteIndex.length !== 262144) {
    throw new Error('TGZ 六色 LUT 未正确加载，请刷新上位机页面。');
  }
  return luts;
}

function createTgzSixColorChooser() {
  const luts = getTgzSixColorLuts();
  const paletteLab = tgzSixIdealPalette.map((color) => tgzRgbToLab(color[0], color[1], color[2]));
  return (r, g, b) => {
    const lab = tgzRgbToLab(r, g, b);
    if (lab[1] < -10 || lab[2] < -35) {
      const gamutIndex = (((r & 0xfc) << 10) | ((g & 0xfc) << 4) | (b >> 2)) * 3;
      const correctedR = r - ((r - luts.gamutRgb[gamutIndex]) >> 2);
      const correctedG = g - ((g - luts.gamutRgb[gamutIndex + 1]) >> 2);
      const correctedB = b - ((b - luts.gamutRgb[gamutIndex + 2]) >> 2);
      const index = ((correctedR >> 2) & 0x3f) << 12 |
        ((correctedG >> 2) & 0x3f) << 6 |
        ((correctedB >> 2) & 0x3f);
      const selected = luts.paletteIndex[index];
      return selected < 6 ? selected : 0;
    }

    let bestIndex = 0;
    let bestDistance = Infinity;
    for (let index = 0; index < paletteLab.length; index++) {
      const target = paletteLab[index];
      const dl = lab[0] - target[0];
      const da = lab[1] - target[1];
      const db = lab[2] - target[2];
      const distance = Math.trunc(2 * dl * dl + 0.8 * da * da + db * db);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    }
    return bestIndex;
  };
}

function createTgzAtkinsonRows(width) {
  return Array.from({ length: 9 }, () => new Int32Array(width));
}

function addTgzAtkinsonError(rows, width, x, row, red, green, blue) {
  if (x < 0 || x >= width || row < 0 || row > 2) return;
  const offset = row * 3;
  rows[offset][x] += red;
  rows[offset + 1][x] += green;
  rows[offset + 2][x] += blue;
}

function spreadTgzAtkinsonError(rows, width, x, red, green, blue) {
  addTgzAtkinsonError(rows, width, x + 1, 0, red, green, blue);
  addTgzAtkinsonError(rows, width, x + 2, 0, red, green, blue);
  addTgzAtkinsonError(rows, width, x - 1, 1, red, green, blue);
  addTgzAtkinsonError(rows, width, x, 1, red, green, blue);
  addTgzAtkinsonError(rows, width, x + 1, 1, red, green, blue);
  addTgzAtkinsonError(rows, width, x, 2, red, green, blue);
}

function advanceTgzAtkinsonRows(rows) {
  rows[0] = rows[3]; rows[1] = rows[4]; rows[2] = rows[5];
  rows[3] = rows[6]; rows[4] = rows[7]; rows[5] = rows[8];
  rows[6] = new Int32Array(rows[0].length);
  rows[7] = new Int32Array(rows[0].length);
  rows[8] = new Int32Array(rows[0].length);
}

function tgzAutoDither(imageData, mode) {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  const rows = createTgzAtkinsonRows(width);
  const sixColor = mode === 'sixColor';
  const chooseColor = sixColor
    ? createTgzSixColorChooser()
    : (r, g, b) => tgzNearestRgb(r, g, b, tgzFourIdealPalette);
  const errorPalette = sixColor ? tgzSixCalibratedPalette : tgzFourIdealPalette;
  const transferPalette = sixColor ? tgzSixTransferPalette : tgzFourTransferPalette;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      const offset = pixel * 4;
      // App stores full errors, then consumes one eighth using rounded integer arithmetic.
      const red = tgzClampByte(data[offset] + ((rows[0][x] + 4) >> 3));
      const green = tgzClampByte(data[offset + 1] + ((rows[1][x] + 4) >> 3));
      const blue = tgzClampByte(data[offset + 2] + ((rows[2][x] + 4) >> 3));
      const colorIndex = chooseColor(red, green, blue);
      const errorColor = errorPalette[colorIndex];
      const transferColor = transferPalette[colorIndex];
      data[offset] = transferColor.r;
      data[offset + 1] = transferColor.g;
      data[offset + 2] = transferColor.b;
      spreadTgzAtkinsonError(
        rows, width, x,
        red - errorColor[0], green - errorColor[1], blue - errorColor[2]
      );
    }
    advanceTgzAtkinsonRows(rows);
  }
  return imageData;
}

// ACeP display colors adapted from paperlesspaper/epdoptimize (Apache-2.0).
// Dithering and preview use calibrated RGB. The native nibble remains the
// Waveshare transfer contract and is applied only after quantization.
const sevenColorPalette = [
  { name: "Black",  r: 25,  g: 30,  b: 33,  value: 0x00 },
  { name: "White",  r: 241, g: 241, b: 241, value: 0x01 },
  { name: "Green",  r: 83,  g: 164, b: 40,  value: 0x02 },
  { name: "Blue",   r: 49,  g: 49,  b: 143, value: 0x03 },
  { name: "Red",    r: 210, g: 14,  b: 19,  value: 0x04 },
  { name: "Yellow", r: 243, g: 207, b: 17,  value: 0x05 },
  { name: "Orange", r: 184, g: 94,  b: 28,  value: 0x06 }
];

// This is a black/white/red/yellow panel. TLSR's two-pass waveform adds two
// gray levels and orange. The generated image stores the calibrated on-panel
// RGB for all seven codes so preview, matching and diffusion use one color set.
const tlsrSevenColorPalette = [
  { name: "Black",     r: 24,  g: 27,  b: 27,  value: 0x00 },
  { name: "White",     r: 238, g: 238, b: 231, value: 0x01 },
  { name: "DarkGray",  r: 86,  g: 94,  b: 98,  value: 0x02 },
  { name: "LightGray", r: 165, g: 171, b: 169, value: 0x03 },
  { name: "Red",       r: 151, g: 42,  b: 34,  value: 0x04 },
  { name: "Yellow",    r: 226, g: 164, b: 9,   value: 0x05 },
  { name: "Orange",    r: 181, g: 82,  b: 30,  value: 0x06 }
];

// Display swatches are sRGB editing colors, not measured panel reflectance.
const previewSwatches={1:[255,255,255],4:[232,51,54],5:[255,210,30],6:[244,132,40]};
const tlsrCanvasPalette=tlsrSevenColorPalette.map(p=>{
  const rgb=previewSwatches[p.value];return rgb?{...p,r:rgb[0],g:rgb[1],b:rgb[2]}:p;
});
const tlsrSevenColorEditorPalette = [
  { r: 0,   g: 0,   b: 0,   value: 0x00 },
  { r: 255, g: 255, b: 255, value: 0x01 },
  { r: 85,  g: 85,  b: 85,  value: 0x02 },
  { r: 170, g: 170, b: 170, value: 0x03 },
  { r: 255, g: 0,   b: 0,   value: 0x04 },
  { r: 255, g: 255, b: 0,   value: 0x05 },
  { r: 255, g: 128, b: 0,   value: 0x06 }
];

function isTLSRPaletteMode(mode) {
  return mode === 'tlsrSevenColor';
}

// No-dither chooses one ink from ideal input colors, then previews that ink
// with the calibrated panel color above.
const sevenColorNoDitherPalette = [
  { r: 0,   g: 0,   b: 0,   output: sevenColorPalette[0] },
  { r: 255, g: 255, b: 255, output: sevenColorPalette[1] },
  { r: 0,   g: 255, b: 0,   output: sevenColorPalette[2] },
  { r: 0,   g: 0,   b: 255, output: sevenColorPalette[3] },
  { r: 255, g: 0,   b: 0,   output: sevenColorPalette[4] },
  { r: 255, g: 255, b: 0,   output: sevenColorPalette[5] },
  { r: 255, g: 160, b: 0,   output: sevenColorPalette[6] }
];

const sevenColorNeutralChroma = 14;
const sevenColorCoolNeutralChroma = 22;
const sevenColorGamutMappingStrength = 0.7;

const sevenColorChromaticPalette = sevenColorPalette.slice(2).map(color => ({
  color,
  hue: getSevenColorHue(color.r, color.g, color.b),
  luminance: getSevenColorLuminance(color.r, color.g, color.b)
})).sort((left, right) => left.hue - right.hue);

const paletteLabCache = new Map();

function clampChannel(value) {
  return Math.min(255, Math.max(0, Math.round(value)));
}

function clampDitherError(value) {
  return Math.max(-96, Math.min(96, value));
}

function normalizeDitherStrength(strength) {
  const raw = Math.max(0, Math.min(5, Number(strength) || 0));
  if (raw <= 1) return raw;
  return 1 + 0.45 * (1 - Math.exp(-(raw - 1) / 1.8));
}

function adjustContrast(imageData, factor) {
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = clampChannel((data[i] - 128) * factor + 128);
    data[i + 1] = clampChannel((data[i + 1] - 128) * factor + 128);
    data[i + 2] = clampChannel((data[i + 2] - 128) * factor + 128);
  }
  return imageData;
}

function adjustBrightnessSaturation(imageData, brightness, saturation) {
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;

    data[i] = clampChannel(luminance + (r - luminance) * saturation + brightness);
    data[i + 1] = clampChannel(luminance + (g - luminance) * saturation + brightness);
    data[i + 2] = clampChannel(luminance + (b - luminance) * saturation + brightness);
  }
  return imageData;
}

function rgbToLab(r, g, b) {
  r = r / 255;
  g = g / 255;
  b = b / 255;

  r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
  g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
  b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;

  r *= 100;
  g *= 100;
  b *= 100;

  let x = r * 0.4124 + g * 0.3576 + b * 0.1805;
  let y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  let z = r * 0.0193 + g * 0.1192 + b * 0.9505;

  x /= 95.047;
  y /= 100.0;
  z /= 108.883;

  x = x > 0.008856 ? Math.pow(x, 1 / 3) : (7.787 * x) + (16 / 116);
  y = y > 0.008856 ? Math.pow(y, 1 / 3) : (7.787 * y) + (16 / 116);
  z = z > 0.008856 ? Math.pow(z, 1 / 3) : (7.787 * z) + (16 / 116);

  const l = (116 * y) - 16;
  const a = 500 * (x - y);
  const bLab = 200 * (y - z);

  return { l, a, b: bLab };
}

function labDistance(lab1, lab2) {
  const dl = lab1.l - lab2.l;
  const da = lab1.a - lab2.a;
  const db = lab1.b - lab2.b;
  return Math.sqrt(0.35 * dl * dl + 2.2 * da * da + 2.2 * db * db);
}

function getPalette(mode) {
  if (mode === 'sevenColor') {
    return sevenColorPalette;
  } else if (mode === 'tlsrSevenColor') {
    return tlsrSevenColorPalette;
  } else if (mode === 'fourColor') {
    return fourColorPalette;
  } else if (mode === 'threeColor') {
    return threeColorPalette;
  } else if (mode === 'blackWhiteColor') {
    return blackWhitePalette;
  }
  return rgbPalette;
}

function getPaletteLab(mode) {
  if (!paletteLabCache.has(mode)) {
    paletteLabCache.set(mode, getPalette(mode).map(color => ({ color, lab: rgbToLab(color.r, color.g, color.b) })));
  }
  return paletteLabCache.get(mode);
}

function isSevenColorNeutral(r, g, b) {
  const lab = rgbToLab(r, g, b);
  const chroma = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  if (chroma <= sevenColorNeutralChroma) return true;

  const hue = getSevenColorHue(r, g, b);
  return lab.l >= 45 && chroma <= sevenColorCoolNeutralChroma && hue >= 175 && hue <= 230;
}

function getSevenColorLuminance(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getSevenColorHue(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;

  let hue;
  if (max === r) hue = 60 * (((g - b) / delta) % 6);
  else if (max === g) hue = 60 * ((b - r) / delta + 2);
  else hue = 60 * ((r - g) / delta + 4);
  return hue < 0 ? hue + 360 : hue;
}

function findSevenColorHueNeighbors(targetHue) {
  for (let index = 0; index < sevenColorChromaticPalette.length; index++) {
    const left = sevenColorChromaticPalette[index];
    const right = sevenColorChromaticPalette[(index + 1) % sevenColorChromaticPalette.length];
    const span = (right.hue - left.hue + 360) % 360;
    const offset = (targetHue - left.hue + 360) % 360;
    if (offset <= span) return { left, right, position: span === 0 ? 0 : offset / span };
  }
  return {
    left: sevenColorChromaticPalette[0],
    right: sevenColorChromaticPalette[0],
    position: 0
  };
}

function mapSevenColorToDeviceGamut(r, g, b, sourceR, sourceG, sourceB) {
  if (isSevenColorNeutral(sourceR, sourceG, sourceB)) return { r, g, b };

  const neighbors = findSevenColorHueNeighbors(getSevenColorHue(sourceR, sourceG, sourceB));
  const position = neighbors.position * neighbors.position * (3 - 2 * neighbors.position);
  const inverse = 1 - position;
  const baseR = neighbors.left.color.r * inverse + neighbors.right.color.r * position;
  const baseG = neighbors.left.color.g * inverse + neighbors.right.color.g * position;
  const baseB = neighbors.left.color.b * inverse + neighbors.right.color.b * position;
  const baseLuminance = neighbors.left.luminance * inverse + neighbors.right.luminance * position;
  const targetLuminance = getSevenColorLuminance(r, g, b);
  const neutral = targetLuminance >= baseLuminance ? sevenColorPalette[1] : sevenColorPalette[0];
  const neutralLuminance = getSevenColorLuminance(neutral.r, neutral.g, neutral.b);
  const range = neutralLuminance - baseLuminance;
  const amount = Math.abs(range) > 0.001
    ? Math.min(1, Math.max(0, (targetLuminance - baseLuminance) / range))
    : 0;

  return {
    r: baseR + (neutral.r - baseR) * amount,
    g: baseG + (neutral.g - baseG) * amount,
    b: baseB + (neutral.b - baseB) * amount
  };
}

function findClosestSevenColor(r, g, b, sourceR = r, sourceG = g, sourceB = b) {
  let closest = sevenColorPalette[0];
  let minDistance = Infinity;
  const paletteLength = isSevenColorNeutral(sourceR, sourceG, sourceB)
    ? 2
    : sevenColorPalette.length;
  for (let index = 0; index < paletteLength; index++) {
    const color = sevenColorPalette[index];
    if (color.r === r && color.g === g && color.b === b) return color;
    const dr = r - color.r;
    const dg = g - color.g;
    const db = b - color.b;
    const distance = dr * dr + dg * dg + db * db;
    if (distance < minDistance) {
      minDistance = distance;
      closest = color;
    }
  }
  return closest;
}

function findClosestSevenColorNoDither(r, g, b) {
  for (const color of sevenColorPalette) {
    if (color.r === r && color.g === g && color.b === b) return color;
  }

  let closest = sevenColorNoDitherPalette[0];
  let minDistance = Infinity;
  for (const color of sevenColorNoDitherPalette) {
    const dr = r - color.r;
    const dg = g - color.g;
    const db = b - color.b;
    const distance = dr * dr + dg * dg + db * db;
    if (distance < minDistance) {
      minDistance = distance;
      closest = color;
    }
  }
  return closest.output;
}

function findClosestColor(r, g, b, mode) {
  r = clampChannel(r);
  g = clampChannel(g);
  b = clampChannel(b);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;

  // Seven-color matching uses calibrated ink appearance; transfer RGB stays native.
  if (mode === 'sevenColor') return findClosestSevenColor(r, g, b);
  if (mode !== 'sevenColor' && mode !== 'tlsrSevenColor' && mode !== 'fourColor' && mode !== 'threeColor' &&
      r < 50 && g < 150 && b > 100) {
    return rgbPalette[2]; // 蓝色
  }

  // 三色模式下优先检测红色
  if (mode === 'threeColor') {
    if (r > 125 && r > g * 1.28 && r > b * 1.28 && r - Math.max(g, b) > 32)
      return threeColorPalette[2];
    if (threeColorAccentIsYellow) {
      let closest = threeColorPalette[0];
      let minDistance = Infinity;
      for (const color of threeColorPalette) {
        const dr = r - color.r;
        const dg = g - color.g;
        const db = b - color.b;
        const distance = dr * dr + dg * dg + db * db;
        if (distance < minDistance) {
          minDistance = distance;
          closest = color;
        }
      }
      return closest;
    }
    return luminance < 128 ? threeColorPalette[0] : threeColorPalette[1]; // 黑色或白色
  }

  if (mode === 'fourColor') {
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (r > 135 && r > g * 1.2 && r > b * 1.35 && chroma > 48) return fourColorPalette[2];
    if (r > 145 && g > 120 && b < 105 && Math.abs(r - g) < 95) return fourColorPalette[3];
  }

  if (mode === 'blackWhiteColor') {
    return luminance < 132 ? blackWhitePalette[0] : blackWhitePalette[1];
  }

  const inputLab = rgbToLab(r, g, b);
  let minDistance = Infinity;
  let closestColor = getPalette(mode)[0];

  for (const item of getPaletteLab(mode)) {
    const distance = labDistance(inputLab, item.lab);
    if (distance < minDistance) {
      minDistance = distance;
      closestColor = item.color;
    }
  }

  return closestColor;
}

function addError(tempData, idx, errR, errG, errB, weight) {
  tempData[idx] = clampChannel(tempData[idx] + clampDitherError(errR * weight));
  tempData[idx + 1] = clampChannel(tempData[idx + 1] + clampDitherError(errG * weight));
  tempData[idx + 2] = clampChannel(tempData[idx + 2] + clampDitherError(errB * weight));
}

function floydSteinbergDither(imageData, strength, mode) {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  const tempData = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    const leftToRight = (y % 2) === 0;
    const start = leftToRight ? 0 : width - 1;
    const end = leftToRight ? width : -1;
    const step = leftToRight ? 1 : -1;

    for (let x = start; x !== end; x += step) {
      const idx = (y * width + x) * 4;
      const r = tempData[idx];
      const g = tempData[idx + 1];
      const b = tempData[idx + 2];

      const closest = findClosestColor(r, g, b, mode);

      const errR = clampDitherError((r - closest.r) * strength);
      const errG = clampDitherError((g - closest.g) * strength);
      const errB = clampDitherError((b - closest.b) * strength);

      data[idx] = closest.r;
      data[idx + 1] = closest.g;
      data[idx + 2] = closest.b;

      const nextX = x + step;
      if (nextX >= 0 && nextX < width) {
        addError(tempData, idx + step * 4, errR, errG, errB, 7 / 16);
      }
      if (y + 1 < height) {
        const idxDown = idx + width * 4;
        const downPrevX = x - step;
        if (downPrevX >= 0 && downPrevX < width) {
          addError(tempData, idxDown - step * 4, errR, errG, errB, 3 / 16);
        }
        addError(tempData, idxDown, errR, errG, errB, 5 / 16);
        const downNextX = x + step;
        if (downNextX >= 0 && downNextX < width) {
          addError(tempData, idxDown + step * 4, errR, errG, errB, 1 / 16);
        }
      }
    }
  }

  return imageData;
}

function atkinsonDither(imageData, strength, mode) {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  const tempData = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = tempData[idx];
      const g = tempData[idx + 1];
      const b = tempData[idx + 2];

      const closest = findClosestColor(r, g, b, mode);

      data[idx] = closest.r;
      data[idx + 1] = closest.g;
      data[idx + 2] = closest.b;

      const errR = clampDitherError((r - closest.r) * strength);
      const errG = clampDitherError((g - closest.g) * strength);
      const errB = clampDitherError((b - closest.b) * strength);

      const fraction = 1 / 8;

      if (x + 1 < width) {
        const idxRight = idx + 4;
        tempData[idxRight] = Math.min(255, Math.max(0, tempData[idxRight] + errR * fraction));
        tempData[idxRight + 1] = Math.min(255, Math.max(0, tempData[idxRight + 1] + errG * fraction));
        tempData[idxRight + 2] = Math.min(255, Math.max(0, tempData[idxRight + 2] + errB * fraction));
      }
      if (x + 2 < width) {
        const idxRight2 = idx + 8;
        tempData[idxRight2] = Math.min(255, Math.max(0, tempData[idxRight2] + errR * fraction));
        tempData[idxRight2 + 1] = Math.min(255, Math.max(0, tempData[idxRight2 + 1] + errG * fraction));
        tempData[idxRight2 + 2] = Math.min(255, Math.max(0, tempData[idxRight2 + 2] + errB * fraction));
      }
      if (y + 1 < height) {
        if (x > 0) {
          const idxDownLeft = idx + width * 4 - 4;
          tempData[idxDownLeft] = Math.min(255, Math.max(0, tempData[idxDownLeft] + errR * fraction));
          tempData[idxDownLeft + 1] = Math.min(255, Math.max(0, tempData[idxDownLeft + 1] + errG * fraction));
          tempData[idxDownLeft + 2] = Math.min(255, Math.max(0, tempData[idxDownLeft + 2] + errB * fraction));
        }
        const idxDown = idx + width * 4;
        tempData[idxDown] = Math.min(255, Math.max(0, tempData[idxDown] + errR * fraction));
        tempData[idxDown + 1] = Math.min(255, Math.max(0, tempData[idxDown + 1] + errG * fraction));
        tempData[idxDown + 2] = Math.min(255, Math.max(0, tempData[idxDown + 2] + errB * fraction));
        if (x + 1 < width) {
          const idxDownRight = idx + width * 4 + 4;
          tempData[idxDownRight] = Math.min(255, Math.max(0, tempData[idxDownRight] + errR * fraction));
          tempData[idxDownRight + 1] = Math.min(255, Math.max(0, tempData[idxDownRight + 1] + errG * fraction));
          tempData[idxDownRight + 2] = Math.min(255, Math.max(0, tempData[idxDownRight + 2] + errB * fraction));
        }
      }
      if (y + 2 < height) {
        const idxDown2 = idx + width * 8;
        tempData[idxDown2] = Math.min(255, Math.max(0, tempData[idxDown2] + errR * fraction));
        tempData[idxDown2 + 1] = Math.min(255, Math.max(0, tempData[idxDown2 + 1] + errG * fraction));
        tempData[idxDown2 + 2] = Math.min(255, Math.max(0, tempData[idxDown2 + 2] + errB * fraction));
      }
    }
  }

  return imageData;
}

function stuckiDither(imageData, strength, mode) {
  // 执行Stucki错误扩散算法以处理图像
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  const tempData = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = tempData[idx];
      const g = tempData[idx + 1];
      const b = tempData[idx + 2];

      const closest = findClosestColor(r, g, b, mode);

      const errR = clampDitherError((r - closest.r) * strength);
      const errG = clampDitherError((g - closest.g) * strength);
      const errB = clampDitherError((b - closest.b) * strength);

      const divisor = 42;

      if (x + 1 < width) {
        const idxRight = idx + 4;
        tempData[idxRight] = Math.min(255, Math.max(0, tempData[idxRight] + errR * 8 / divisor));
        tempData[idxRight + 1] = Math.min(255, Math.max(0, tempData[idxRight + 1] + errG * 8 / divisor));
        tempData[idxRight + 2] = Math.min(255, Math.max(0, tempData[idxRight + 2] + errB * 8 / divisor));
      }
      if (x + 2 < width) {
        const idxRight2 = idx + 8;
        tempData[idxRight2] = Math.min(255, Math.max(0, tempData[idxRight2] + errR * 4 / divisor));
        tempData[idxRight2 + 1] = Math.min(255, Math.max(0, tempData[idxRight2 + 1] + errG * 4 / divisor));
        tempData[idxRight2 + 2] = Math.min(255, Math.max(0, tempData[idxRight2 + 2] + errB * 4 / divisor));
      }
      if (y + 1 < height) {
        if (x > 1) {
          const idxDownLeft2 = idx + width * 4 - 8;
          tempData[idxDownLeft2] = Math.min(255, Math.max(0, tempData[idxDownLeft2] + errR * 2 / divisor));
          tempData[idxDownLeft2 + 1] = Math.min(255, Math.max(0, tempData[idxDownLeft2 + 1] + errG * 2 / divisor));
          tempData[idxDownLeft2 + 2] = Math.min(255, Math.max(0, tempData[idxDownLeft2 + 2] + errB * 2 / divisor));
        }
        if (x > 0) {
          const idxDownLeft = idx + width * 4 - 4;
          tempData[idxDownLeft] = Math.min(255, Math.max(0, tempData[idxDownLeft] + errR * 4 / divisor));
          tempData[idxDownLeft + 1] = Math.min(255, Math.max(0, tempData[idxDownLeft + 1] + errG * 4 / divisor));
          tempData[idxDownLeft + 2] = Math.min(255, Math.max(0, tempData[idxDownLeft + 2] + errB * 4 / divisor));
        }
        const idxDown = idx + width * 4;
        tempData[idxDown] = Math.min(255, Math.max(0, tempData[idxDown] + errR * 8 / divisor));
        tempData[idxDown + 1] = Math.min(255, Math.max(0, tempData[idxDown + 1] + errG * 8 / divisor));
        tempData[idxDown + 2] = Math.min(255, Math.max(0, tempData[idxDown + 2] + errB * 8 / divisor));
        if (x + 1 < width) {
          const idxDownRight1 = idx + width * 4 + 4;
          tempData[idxDownRight1] = Math.min(255, Math.max(0, tempData[idxDownRight1] + errR * 4 / divisor));
          tempData[idxDownRight1 + 1] = Math.min(255, Math.max(0, tempData[idxDownRight1 + 1] + errG * 4 / divisor));
          tempData[idxDownRight1 + 2] = Math.min(255, Math.max(0, tempData[idxDownRight1 + 2] + errB * 4 / divisor));
        }
        if (x + 2 < width) {
          const idxDownRight2 = idx + width * 4 + 8;
          tempData[idxDownRight2] = Math.min(255, Math.max(0, tempData[idxDownRight2] + errR * 2 / divisor));
          tempData[idxDownRight2 + 1] = Math.min(255, Math.max(0, tempData[idxDownRight2 + 1] + errG * 2 / divisor));
          tempData[idxDownRight2 + 2] = Math.min(255, Math.max(0, tempData[idxDownRight2 + 2] + errB * 2 / divisor));
        }
      }
      if (y + 2 < height) {
        if (x > 1) {
          const idxDown2Left2 = idx + width * 8 - 8;
          tempData[idxDown2Left2] = Math.min(255, Math.max(0, tempData[idxDown2Left2] + errR * 1 / divisor));
          tempData[idxDown2Left2 + 1] = Math.min(255, Math.max(0, tempData[idxDown2Left2 + 1] + errG * 1 / divisor));
          tempData[idxDown2Left2 + 2] = Math.min(255, Math.max(0, tempData[idxDown2Left2 + 2] + errB * 1 / divisor));
        }
        if (x > 0) {
          const idxDown2Left = idx + width * 8 - 4;
          tempData[idxDown2Left] = Math.min(255, Math.max(0, tempData[idxDown2Left] + errR * 2 / divisor));
          tempData[idxDown2Left + 1] = Math.min(255, Math.max(0, tempData[idxDown2Left + 1] + errG * 2 / divisor));
          tempData[idxDown2Left + 2] = Math.min(255, Math.max(0, tempData[idxDown2Left + 2] + errB * 2 / divisor));
        }
        const idxDown2 = idx + width * 8;
        tempData[idxDown2] = Math.min(255, Math.max(0, tempData[idxDown2] + errR * 4 / divisor));
        tempData[idxDown2 + 1] = Math.min(255, Math.max(0, tempData[idxDown2 + 1] + errG * 4 / divisor));
        tempData[idxDown2 + 2] = Math.min(255, Math.max(0, tempData[idxDown2 + 2] + errB * 4 / divisor));
        if (x + 1 < width) {
          const idxDown2Right = idx + width * 8 + 4;
          tempData[idxDown2Right] = Math.min(255, Math.max(0, tempData[idxDown2Right] + errR * 2 / divisor));
          tempData[idxDown2Right + 1] = Math.min(255, Math.max(0, tempData[idxDown2Right + 1] + errG * 2 / divisor));
          tempData[idxDown2Right + 2] = Math.min(255, Math.max(0, tempData[idxDown2Right + 2] + errB * 2 / divisor));
        }
        if (x + 2 < width) {
          const idxDown2Right2 = idx + width * 8 + 8;
          tempData[idxDown2Right2] = Math.min(255, Math.max(0, tempData[idxDown2Right2] + errR * 1 / divisor));
          tempData[idxDown2Right2 + 1] = Math.min(255, Math.max(0, tempData[idxDown2Right2 + 1] + errG * 1 / divisor));
          tempData[idxDown2Right2 + 2] = Math.min(255, Math.max(0, tempData[idxDown2Right2 + 2] + errB * 1 / divisor));
        }
      }
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = tempData[idx];
      const g = tempData[idx + 1];
      const b = tempData[idx + 2];

      const closest = findClosestColor(r, g, b, mode);
      data[idx] = closest.r;
      data[idx + 1] = closest.g;
      data[idx + 2] = closest.b;
    }
  }

  return imageData;
}

function jarvisDither(imageData, strength, mode) {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  const tempData = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = tempData[idx];
      const g = tempData[idx + 1];
      const b = tempData[idx + 2];

      const closest = findClosestColor(r, g, b, mode);

      data[idx] = closest.r;
      data[idx + 1] = closest.g;
      data[idx + 2] = closest.b;

      const errR = clampDitherError((r - closest.r) * strength);
      const errG = clampDitherError((g - closest.g) * strength);
      const errB = clampDitherError((b - closest.b) * strength);

      const divisor = 48;

      if (x + 1 < width) {
        const idxRight = idx + 4;
        tempData[idxRight] = Math.min(255, Math.max(0, tempData[idxRight] + errR * 7 / divisor));
        tempData[idxRight + 1] = Math.min(255, Math.max(0, tempData[idxRight + 1] + errG * 7 / divisor));
        tempData[idxRight + 2] = Math.min(255, Math.max(0, tempData[idxRight + 2] + errB * 7 / divisor));
      }
      if (x + 2 < width) {
        const idxRight2 = idx + 8;
        tempData[idxRight2] = Math.min(255, Math.max(0, tempData[idxRight2] + errR * 5 / divisor));
        tempData[idxRight2 + 1] = Math.min(255, Math.max(0, tempData[idxRight2 + 1] + errG * 5 / divisor));
        tempData[idxRight2 + 2] = Math.min(255, Math.max(0, tempData[idxRight2 + 2] + errB * 5 / divisor));
      }
      if (y + 1 < height) {
        if (x > 1) {
          const idxDownLeft2 = idx + width * 4 - 8;
          tempData[idxDownLeft2] = Math.min(255, Math.max(0, tempData[idxDownLeft2] + errR * 3 / divisor));
          tempData[idxDownLeft2 + 1] = Math.min(255, Math.max(0, tempData[idxDownLeft2 + 1] + errG * 3 / divisor));
          tempData[idxDownLeft2 + 2] = Math.min(255, Math.max(0, tempData[idxDownLeft2 + 2] + errB * 3 / divisor));
        }
        if (x > 0) {
          const idxDownLeft = idx + width * 4 - 4;
          tempData[idxDownLeft] = Math.min(255, Math.max(0, tempData[idxDownLeft] + errR * 5 / divisor));
          tempData[idxDownLeft + 1] = Math.min(255, Math.max(0, tempData[idxDownLeft + 1] + errG * 5 / divisor));
          tempData[idxDownLeft + 2] = Math.min(255, Math.max(0, tempData[idxDownLeft + 2] + errB * 5 / divisor));
        }
        const idxDown = idx + width * 4;
        tempData[idxDown] = Math.min(255, Math.max(0, tempData[idxDown] + errR * 7 / divisor));
        tempData[idxDown + 1] = Math.min(255, Math.max(0, tempData[idxDown + 1] + errG * 7 / divisor));
        tempData[idxDown + 2] = Math.min(255, Math.max(0, tempData[idxDown + 2] + errB * 7 / divisor));
        if (x + 1 < width) {
          const idxDownRight = idx + width * 4 + 4;
          tempData[idxDownRight] = Math.min(255, Math.max(0, tempData[idxDownRight] + errR * 5 / divisor));
          tempData[idxDownRight + 1] = Math.min(255, Math.max(0, tempData[idxDownRight + 1] + errG * 5 / divisor));
          tempData[idxDownRight + 2] = Math.min(255, Math.max(0, tempData[idxDownRight + 2] + errB * 5 / divisor));
        }
        if (x + 2 < width) {
          const idxDownRight2 = idx + width * 4 + 8;
          tempData[idxDownRight2] = Math.min(255, Math.max(0, tempData[idxDownRight2] + errR * 3 / divisor));
          tempData[idxDownRight2 + 1] = Math.min(255, Math.max(0, tempData[idxDownRight2 + 1] + errG * 3 / divisor));
          tempData[idxDownRight2 + 2] = Math.min(255, Math.max(0, tempData[idxDownRight2 + 2] + errB * 3 / divisor));
        }
      }
      if (y + 2 < height) {
        if (x > 1) {
          const idxDown2Left2 = idx + width * 8 - 8;
          tempData[idxDown2Left2] = Math.min(255, Math.max(0, tempData[idxDown2Left2] + errR * 1 / divisor));
          tempData[idxDown2Left2 + 1] = Math.min(255, Math.max(0, tempData[idxDown2Left2 + 1] + errG * 1 / divisor));
          tempData[idxDown2Left2 + 2] = Math.min(255, Math.max(0, tempData[idxDown2Left2 + 2] + errB * 1 / divisor));
        }
        if (x > 0) {
          const idxDown2Left = idx + width * 8 - 4;
          tempData[idxDown2Left] = Math.min(255, Math.max(0, tempData[idxDown2Left] + errR * 3 / divisor));
          tempData[idxDown2Left + 1] = Math.min(255, Math.max(0, tempData[idxDown2Left + 1] + errG * 3 / divisor));
          tempData[idxDown2Left + 2] = Math.min(255, Math.max(0, tempData[idxDown2Left + 2] + errB * 3 / divisor));
        }
        const idxDown2 = idx + width * 8;
        tempData[idxDown2] = Math.min(255, Math.max(0, tempData[idxDown2] + errR * 5 / divisor));
        tempData[idxDown2 + 1] = Math.min(255, Math.max(0, tempData[idxDown2 + 1] + errG * 5 / divisor));
        tempData[idxDown2 + 2] = Math.min(255, Math.max(0, tempData[idxDown2 + 2] + errB * 5 / divisor));
        if (x + 1 < width) {
          const idxDown2Right = idx + width * 8 + 4;
          tempData[idxDown2Right] = Math.min(255, Math.max(0, tempData[idxDown2Right] + errR * 3 / divisor));
          tempData[idxDown2Right + 1] = Math.min(255, Math.max(0, tempData[idxDown2Right + 1] + errG * 3 / divisor));
          tempData[idxDown2Right + 2] = Math.min(255, Math.max(0, tempData[idxDown2Right + 2] + errB * 3 / divisor));
        }
        if (x + 2 < width) {
          const idxDown2Right2 = idx + width * 8 + 8;
          tempData[idxDown2Right2] = Math.min(255, Math.max(0, tempData[idxDown2Right2] + errR * 1 / divisor));
          tempData[idxDown2Right2 + 1] = Math.min(255, Math.max(0, tempData[idxDown2Right2 + 1] + errG * 1 / divisor));
          tempData[idxDown2Right2 + 2] = Math.min(255, Math.max(0, tempData[idxDown2Right2 + 2] + errB * 1 / divisor));
        }
      }
    }
  }

  return imageData;
}

function bayerDither(imageData, strength, mode) {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;

  // 8x8 Bayer matrix (normalized to 0-1 range)
  const bayerMatrix = [
    [0, 32, 8, 40, 2, 34, 10, 42],
    [48, 16, 56, 24, 50, 18, 58, 26],
    [12, 44, 4, 36, 14, 46, 6, 38],
    [60, 28, 52, 20, 62, 30, 54, 22],
    [3, 35, 11, 43, 1, 33, 9, 41],
    [51, 19, 59, 27, 49, 17, 57, 25],
    [15, 47, 7, 39, 13, 45, 5, 37],
    [63, 31, 55, 23, 61, 29, 53, 21]
  ];

  const matrixSize = 8;
  const maxThreshold = 64;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Get threshold from Bayer matrix
      const matrixX = x % matrixSize;
      const matrixY = y % matrixSize;
      const threshold = (bayerMatrix[matrixY][matrixX] / maxThreshold) * 255;

      const thresholdOffset = clampDitherError((threshold - 127.5) * strength);
      const adjustedR = r + thresholdOffset;
      const adjustedG = g + thresholdOffset;
      const adjustedB = b + thresholdOffset;

      // Clamp values
      const clampedR = Math.min(255, Math.max(0, adjustedR));
      const clampedG = Math.min(255, Math.max(0, adjustedG));
      const clampedB = Math.min(255, Math.max(0, adjustedB));

      // Find closest color in palette
      const closest = findClosestColor(clampedR, clampedG, clampedB, mode);

      data[idx] = closest.r;
      data[idx + 1] = closest.g;
      data[idx + 2] = closest.b;
    }
  }

  return imageData;
}

function luminance709(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function histogramPercentile(histogram, count, percentile) {
  const target = Math.max(0, Math.min(count - 1, Math.round((count - 1) * percentile)));
  let seen = 0;
  for (let value = 0; value < histogram.length; value++) {
    seen += histogram[value];
    if (seen > target) return value;
  }
  return 255;
}

function fitEpdDynamicRange(imageData) {
  const data = imageData.data;
  const histogram = new Uint32Array(256);
  let count = 0;

  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;
    histogram[clampChannel(luminance709(data[index], data[index + 1], data[index + 2]))]++;
    count++;
  }
  if (!count) return imageData;

  const black = histogramPercentile(histogram, count, 0.01);
  const white = histogramPercentile(histogram, count, 0.99);
  const range = white - black;
  if (range < 8) return imageData;

  const strength = range < 160 ? 0.9 : range < 220 ? 0.65 : 0.25;
  for (let index = 0; index < data.length; index += 4) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    const sourceLuma = luminance709(r, g, b);
    const fittedLuma = Math.max(0, Math.min(255, (sourceLuma - black) * 255 / range));
    const delta = (fittedLuma - sourceLuma) * strength;
    data[index] = clampChannel(r + delta);
    data[index + 1] = clampChannel(g + delta);
    data[index + 2] = clampChannel(b + delta);
  }
  return imageData;
}

function epdOptimizeDither(imageData, strength, mode) {
  fitEpdDynamicRange(imageData);
  return floydSteinbergDither(imageData, strength, mode);
}

const esp32DitherMatrices = Object.freeze({
  'floyd-steinberg': [
    [1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]
  ],
  atkinson: [
    [1, 0, 1 / 8], [2, 0, 1 / 8], [-1, 1, 1 / 8],
    [0, 1, 1 / 8], [1, 1, 1 / 8], [0, 2, 1 / 8]
  ],
  stucki: [
    [1, 0, 8 / 42], [2, 0, 4 / 42],
    [-2, 1, 2 / 42], [-1, 1, 4 / 42], [0, 1, 8 / 42], [1, 1, 4 / 42], [2, 1, 2 / 42],
    [-2, 2, 1 / 42], [-1, 2, 2 / 42], [0, 2, 4 / 42], [1, 2, 2 / 42], [2, 2, 1 / 42]
  ],
  'jarvis-judice-ninke': [
    [1, 0, 7 / 48], [2, 0, 5 / 48],
    [-2, 1, 3 / 48], [-1, 1, 5 / 48], [0, 1, 7 / 48], [1, 1, 5 / 48], [2, 1, 3 / 48],
    [-2, 2, 1 / 48], [-1, 2, 3 / 48], [0, 2, 5 / 48], [1, 2, 3 / 48], [2, 2, 1 / 48]
  ]
});

const esp32BayerMatrix = Object.freeze([
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21]
]);

function getEsp32Palette(mode) {
  if (mode === 'sevenColor') {
    return sevenColorPalette;
  }
  if (mode === 'tlsrSevenColor') {
    return tlsrSevenColorPalette;
  }
  if (mode === 'sixColor') {
    return [
      { r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 },
      { r: 255, g: 255, b: 0 }, { r: 255, g: 0, b: 0 },
      { r: 0, g: 0, b: 255 }, { r: 0, g: 255, b: 0 }
    ];
  }
  if (mode === 'fourColor') {
    return [
      { r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 },
      { r: 255, g: 255, b: 0 }, { r: 255, g: 0, b: 0 }
    ];
  }
  if (mode === 'threeColor') {
    return threeColorPalette.map(color => ({ r: color.r, g: color.g, b: color.b }));
  }
  return [{ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }];
}

function findClosestEsp32Color(r, g, b, palette, mode, sourceR = r, sourceG = g, sourceB = b) {
  if (mode === 'sevenColor') return findClosestSevenColor(r, g, b, sourceR, sourceG, sourceB);
  if (mode === 'tlsrSevenColor') {
    const sourceMax = Math.max(sourceR, sourceG, sourceB);
    const sourceMin = Math.min(sourceR, sourceG, sourceB);
    if (sourceMax - sourceMin <= 12 && sourceMin >= 210) return palette[1];
    if (sourceMax - sourceMin <= 12 && sourceMax <= 35) return palette[0];
    if (sourceR >= 245 && sourceG <= 20 && sourceB <= 20) return palette[4];
    if (sourceR >= 245 && sourceG >= 235 && sourceB <= 20) return palette[5];
    if (sourceR >= 245 && sourceG >= 110 && sourceG <= 150 && sourceB <= 20) return palette[6];
    let closestIndex = 0;
    let minDistance = Infinity;
    for (let index = 0; index < tlsrSevenColorPalette.length; index++) {
      const color = tlsrSevenColorPalette[index];
      const dr = r - color.r;
      const dg = g - color.g;
      const db = b - color.b;
      const distance = dr * dr + dg * dg + db * db;
      if (distance < minDistance) {
        minDistance = distance;
        closestIndex = index;
      }
    }
    return palette[closestIndex];
  }
  let closest = palette[0];
  let minDistance = Infinity;
  for (const color of palette) {
    const dr = r - color.r;
    const dg = g - color.g;
    const db = b - color.b;
    const distance = dr * dr + dg * dg + db * db;
    if (distance < minDistance) {
      minDistance = distance;
      closest = color;
    }
  }
  return closest;
}

function adjustEsp32Color(r, g, b, settings) {
  const brightness = Number.isFinite(settings.brightness) ? settings.brightness : 1;
  const contrast = Number.isFinite(settings.contrast) ? settings.contrast : 1;
  const saturation = Number.isFinite(settings.saturation) ? settings.saturation : 1;
  let adjustedR = (r * brightness - 128) * contrast + 128;
  let adjustedG = (g * brightness - 128) * contrast + 128;
  let adjustedB = (b * brightness - 128) * contrast + 128;
  const average = (adjustedR + adjustedG + adjustedB) / 3;
  adjustedR = average + (adjustedR - average) * saturation;
  adjustedG = average + (adjustedG - average) * saturation;
  adjustedB = average + (adjustedB - average) * saturation;
  return {
    r: Math.min(255, Math.max(0, adjustedR)),
    g: Math.min(255, Math.max(0, adjustedG)),
    b: Math.min(255, Math.max(0, adjustedB))
  };
}

function setGDEY1bppPixel(data, width, x, y, value) {
  const byteIndex = y * Math.ceil(width / 8) + Math.floor(x / 8);
  const mask = 0x80 >> (x & 7);
  if (value) data[byteIndex] |= mask;
  else data[byteIndex] &= ~mask;
}

function getGDEY1bppPixel(data, width, x, y) {
  const byteIndex = y * Math.ceil(width / 8) + Math.floor(x / 8);
  return (data[byteIndex] & (0x80 >> (x & 7))) ? 1 : 0;
}

function encodeGDEY037T03Gray4(imageData, settings = {}) {
  const sourceWidth = 416, sourceHeight = 240, nativeWidth = 240, nativeHeight = 416;
  const planeLength = nativeWidth * nativeHeight / 8;
  if (!imageData || imageData.width !== sourceWidth || imageData.height !== sourceHeight)
    throw new Error('GDEY037T03 gray4 encoder requires a 416x240 RGBA image');
  const oldPlane = new Uint8Array(planeLength), newPlane = new Uint8Array(planeLength);
  const preview = new Uint8ClampedArray(imageData.data.length);
  for (let y = 0; y < sourceHeight; y++) for (let x = 0; x < sourceWidth; x++) {
    const i = (y * sourceWidth + x) * 4;
    const c = adjustEsp32Color(imageData.data[i], imageData.data[i + 1], imageData.data[i + 2], settings);
    const value = Math.min(3, Math.floor((0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 64));
    setGDEY1bppPixel(oldPlane, nativeWidth, y, sourceWidth - 1 - x, value >> 1);
    setGDEY1bppPixel(newPlane, nativeWidth, y, sourceWidth - 1 - x, value & 1);
    const gray = value * 85; preview[i] = gray; preview[i + 1] = gray; preview[i + 2] = gray; preview[i + 3] = 255;
  }
  const payload = new Uint8Array(planeLength * 2); payload.set(oldPlane); payload.set(newPlane, planeLength);
  return { oldPlane, newPlane, payload, preview };
}

function decodeGDEY037T03Gray4(payload, width = 240, height = 416) {
  const planeLength = width * height / 8;
  if (!(payload instanceof Uint8Array) || payload.length !== planeLength * 2) throw new Error('invalid GDEY037T03 gray4 payload');
  const data = new Uint8ClampedArray(416 * 240 * 4);
  for (let y = 0; y < 240; y++) for (let x = 0; x < 416; x++) {
    const value = (getGDEY1bppPixel(payload, width, y, 415 - x) << 1) |
                  getGDEY1bppPixel(payload.subarray(planeLength), width, y, 415 - x);
    const i = (y * 416 + x) * 4, gray = value * 85;
    data[i] = gray; data[i + 1] = gray; data[i + 2] = gray; data[i + 3] = 255;
  }
  return { width: 416, height: 240, data };
}

function applyEsp32Adjustments(imageData, settings) {
  const data = imageData.data;
  for (let index = 0; index < data.length; index += 4) {
    const adjusted = adjustEsp32Color(data[index], data[index + 1], data[index + 2], settings);
    data[index] = adjusted.r;
    data[index + 1] = adjusted.g;
    data[index + 2] = adjusted.b;
  }
  return imageData;
}

function esp32DitherImage(
  imageData, algorithm, diffusion, mode, settings,
  adjustmentsApplied = false, sevenColorSourceData = null
) {
  const data = imageData.data;
  const width = imageData.width;
  const height = imageData.height;
  const palette = getEsp32Palette(mode);
  const safeDiffusion = Math.min(1, Math.max(0, Number(diffusion) || 0));
  const useSevenColor = mode === 'sevenColor';
  const preserveTLSRNativeInks = mode === 'tlsrSevenColor';
  const sourceData = useSevenColor || preserveTLSRNativeInks
    ? (sevenColorSourceData || new Uint8ClampedArray(data))
    : null;
  if (useSevenColor && !adjustmentsApplied) applyEsp32Adjustments(imageData, settings);
  const useSevenColorGamutMapping = useSevenColor && algorithm !== 'none';
  const workingData = useSevenColorGamutMapping ? new Float32Array(data) : data;
  if (useSevenColorGamutMapping) {
    for (let index = 0; index < workingData.length; index += 4) {
      const mapped = mapSevenColorToDeviceGamut(
        workingData[index], workingData[index + 1], workingData[index + 2],
        sourceData[index], sourceData[index + 1], sourceData[index + 2]
      );
      workingData[index] += (mapped.r - workingData[index]) * sevenColorGamutMappingStrength;
      workingData[index + 1] += (mapped.g - workingData[index + 1]) * sevenColorGamutMappingStrength;
      workingData[index + 2] += (mapped.b - workingData[index + 2]) * sevenColorGamutMappingStrength;
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const adjusted = adjustmentsApplied || useSevenColor
        ? { r: workingData[index], g: workingData[index + 1], b: workingData[index + 2] }
        : adjustEsp32Color(data[index], data[index + 1], data[index + 2], settings);
      const sourceR = sourceData ? sourceData[index] : adjusted.r;
      const sourceG = sourceData ? sourceData[index + 1] : adjusted.g;
      const sourceB = sourceData ? sourceData[index + 2] : adjusted.b;

      if (algorithm === 'bayer') {
        const threshold = esp32BayerMatrix[y % 8][x % 8] * 255 / 64;
        const gray = 0.299 * adjusted.r + 0.587 * adjusted.g + 0.114 * adjusted.b;
        const offset = (gray - threshold) * safeDiffusion;
        const color = mode === 'blackWhiteColor'
          ? palette[gray >= threshold ? 1 : 0]
          : findClosestEsp32Color(
            adjusted.r + offset, adjusted.g + offset, adjusted.b + offset,
            palette, mode, sourceR, sourceG, sourceB
          );
        data[index] = color.r;
        data[index + 1] = color.g;
        data[index + 2] = color.b;
        continue;
      }

      const color = useSevenColor && algorithm === 'none'
        ? findClosestSevenColorNoDither(adjusted.r, adjusted.g, adjusted.b)
        : findClosestEsp32Color(
          adjusted.r, adjusted.g, adjusted.b, palette, mode, sourceR, sourceG, sourceB
        );
      data[index] = color.r;
      data[index + 1] = color.g;
      data[index + 2] = color.b;
      if (algorithm === 'none') continue;

      const matrix = esp32DitherMatrices[algorithm] || esp32DitherMatrices['floyd-steinberg'];
      const errorR = adjusted.r - color.r;
      const errorG = adjusted.g - color.g;
      const errorB = adjusted.b - color.b;
      for (const [offsetX, offsetY, weight] of matrix) {
        const nextX = x + offsetX;
        const nextY = y + offsetY;
        if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) continue;
        const nextIndex = (nextY * width + nextX) * 4;
        const factor = weight * safeDiffusion;
        workingData[nextIndex] += errorR * factor;
        workingData[nextIndex + 1] += errorG * factor;
        workingData[nextIndex + 2] += errorB * factor;
      }
    }
  }
  return imageData;
}

function ditherImage(imageData, alg, strength, mode, adjustments = {}) {
  if (alg === 'tgzAuto') {
    if (mode === 'fourColor' || mode === 'sixColor') {
      applyEsp32Adjustments(imageData, adjustments);
      return tgzAutoDither(imageData, mode);
    }
    // The recovered App path only defines four/six-color behavior.
    alg = 'atkinson';
  }
  if (alg === 'epdOptimize') {
    const sourceData = mode === 'sevenColor' ? new Uint8ClampedArray(imageData.data) : null;
    applyEsp32Adjustments(imageData, adjustments);
    if (mode === 'sevenColor') {
      fitEpdDynamicRange(imageData);
      return esp32DitherImage(
        imageData, 'floyd-steinberg', normalizeDitherStrength(strength),
        mode, adjustments, true, sourceData
      );
    }
    return epdOptimizeDither(imageData, normalizeDitherStrength(strength), mode);
  }
  const algorithmAliases = {
    floydSteinberg: 'floyd-steinberg',
    jarvis: 'jarvis-judice-ninke'
  };
  return esp32DitherImage(imageData, algorithmAliases[alg] || alg, strength, mode, adjustments);
}

function decodeProcessedData(processedData, width, height, mode, editorColors = false) {
  const imageData = new ImageData(width, height);
  const data = imageData.data;

  if (mode === 'sevenColor' || mode === 'tlsrSevenColor') {
    const palette = mode === 'tlsrSevenColor'
      ? (editorColors ? tlsrSevenColorEditorPalette : tlsrCanvasPalette)
      : sevenColorPalette;
    for (let pixel = 0; pixel < width * height; pixel++) {
      const packed = processedData[pixel >> 1];
      const value = (pixel & 1) === 0 ? packed >> 4 : packed & 0x0F;
      const color = palette.find(item => item.value === value) || palette[1];
      const index = pixel * 4;
      data[index] = color.r;
      data[index + 1] = color.g;
      data[index + 2] = color.b;
      data[index + 3] = 255;
    }
  } else if (mode === 'sixColor') {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const newIndex = (x * height) + (height - 1 - y);
        const value = processedData[newIndex];
        const color = rgbPalette.find(c => c.value === value) || rgbPalette[5]; // 默认白色
        const index = (y * width + x) * 4;
        data[index] = color.r;
        data[index + 1] = color.g;
        data[index + 2] = color.b;
        data[index + 3] = 255; // Alpha 透明度
      }
    }
  } else if (mode === 'fourColor') {
    const fourColorValues = [
      { value: 0x00, r: 0, g: 0, b: 0 },      // 黑色
      { value: 0x01, r: 255, g: 255, b: 255 }, // 白色
      { value: 0x03, r: 255, g: 0, b: 0 },     // 红色
      { value: 0x02, r: 255, g: 255, b: 0 }    // 黄色
    ];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const newIndex = (y * width + x) / 4 | 0;
        const shift = 6 - ((x % 4) * 2);
        const value = (processedData[newIndex] >> shift) & 0x03;
        const color = fourColorValues.find(c => c.value === value) || fourColorValues[1]; // 默认白色
        const index = (y * width + x) * 4;
        data[index] = color.r;
        data[index + 1] = color.g;
        data[index + 2] = color.b;
        data[index + 3] = 255;
      }
    }
  } else if (mode === 'blackWhiteColor') {
    const byteWidth = Math.ceil(width / 8);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const byteIndex = y * byteWidth + Math.floor(x / 8);
        const bitIndex = 7 - (x % 8);
        const bit = (processedData[byteIndex] >> bitIndex) & 1;
        const index = (y * width + x) * 4;
        data[index] = bit ? 255 : 0; // 白或黑
        data[index + 1] = bit ? 255 : 0;
        data[index + 2] = bit ? 255 : 0;
        data[index + 3] = 255;
      }
    }
  } else if (mode === 'threeColor') {
    const byteWidth = Math.ceil(width / 8);
    const blackWhiteData = processedData.slice(0, byteWidth * height);
    const redWhiteData = processedData.slice(byteWidth * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const byteIndex = y * byteWidth + Math.floor(x / 8);
        const bitIndex = 7 - (x % 8);
        const blackWhiteBit = (blackWhiteData[byteIndex] >> bitIndex) & 1;
        const redWhiteBit = (redWhiteData[byteIndex] >> bitIndex) & 1;
        const index = (y * width + x) * 4;
        if (!redWhiteBit) {
          const accent = threeColorPalette[2];
          data[index] = accent.r;
          data[index + 1] = accent.g;
          data[index + 2] = accent.b;
        } else {
          // 黑或白
          data[index] = blackWhiteBit ? 255 : 0;
          data[index + 1] = blackWhiteBit ? 255 : 0;
          data[index + 2] = blackWhiteBit ? 255 : 0;
        }
        data[index + 3] = 255;
      }
    }
  }

  return imageData;
}

function processImageData(imageData, mode) {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;

  let processedData;

  if (mode === 'sevenColor' || mode === 'tlsrSevenColor') {
    processedData = new Uint8Array(Math.ceil(width * height / 2));
    for (let pixel = 0; pixel < width * height; pixel++) {
      const index = pixel * 4;
      const r=data[index],g=data[index+1],b=data[index+2];
      const exact=mode==='tlsrSevenColor'?exactInk.get((r<<16)|(g<<8)|b):undefined;
      const code=exact===undefined?findClosestColor(r,g,b,mode).value:exact;
      processedData[pixel >> 1] |= code << ((pixel & 1) === 0 ? 4 : 0);
    }
  } else if (mode === 'sixColor') {
    processedData = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];

        const closest = findClosestColor(r, g, b, mode);
        const newIndex = (x * height) + (height - 1 - y);
        processedData[newIndex] = closest.value;
      }
    }
  } else if (mode === 'fourColor') {
    processedData = new Uint8Array(Math.ceil((width * height) / 4));
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        const closest = findClosestColor(r, g, b, mode); // 使用 fourColorPalette
        const colorValue = closest.value; // 0x00 (黑), 0x01 (白), 0x02 (红), 0x03 (黄)
        const newIndex = (y * width + x) / 4 | 0;
        const shift = 6 - ((x % 4) * 2);
        processedData[newIndex] |= (colorValue << shift);
      }
    }
  } else if (mode === 'blackWhiteColor') {
    const byteWidth = Math.ceil(width / 8);
    processedData = new Uint8Array(byteWidth * height);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        const closest = findClosestColor(r, g, b, mode);
        const bit = closest.value;
        const byteIndex = y * byteWidth + Math.floor(x / 8);
        const bitIndex = 7 - (x % 8);
        processedData[byteIndex] |= (bit << bitIndex);
      }
    }
  } else if (mode === 'threeColor') {
    const byteWidth = Math.ceil(width / 8);

    const blackWhiteData = new Uint8Array(height * byteWidth);
    const redWhiteData = new Uint8Array(height * byteWidth);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        const closest = findClosestColor(r, g, b, mode);

        const blackWhiteBit = closest.value === 0x00 ? 0 : 1;
        const blackWhiteByteIndex = y * byteWidth + Math.floor(x / 8);
        const blackWhiteBitIndex = 7 - (x % 8);
        if (blackWhiteBit) {
          blackWhiteData[blackWhiteByteIndex] |= (0x01 << blackWhiteBitIndex);
        } else {
          blackWhiteData[blackWhiteByteIndex] &= ~(0x01 << blackWhiteBitIndex);
        }

        const redWhiteBit = closest.value === 0x02 ? 0 : 1;
        const redWhiteByteIndex = y * byteWidth + Math.floor(x / 8);
        const redWhiteBitIndex = 7 - (x % 8);
        if (redWhiteBit) {
          redWhiteData[redWhiteByteIndex] |= (0x01 << redWhiteBitIndex);
        } else {
          redWhiteData[redWhiteByteIndex] &= ~(0x01 << redWhiteBitIndex);
        }
      }
    }

    processedData = new Uint8Array(blackWhiteData.length + redWhiteData.length);
    processedData.set(blackWhiteData, 0);
    processedData.set(redWhiteData, blackWhiteData.length);
  }

  return processedData;
}

// Factory seven-ink photo renderer. Keep the reference codec above for legacy
// algorithms. Channels: linear-light luma (area mixing) and two warm opponents.
// Ink RGBs are the existing preview estimates, not a measurement of this panel.
const inkLinear = Float64Array.from({length:256}, (_,i)=>{
  const s=i/255; return 255*(s<=0.04045?s/12.92:((s+0.055)/1.055)**2.4);
});
const inkY=(r,g,b)=>0.2126*inkLinear[r]+0.7152*inkLinear[g]+0.0722*inkLinear[b];
const inks=tlsrSevenColorPalette.map(({r,g,b},i)=>[inkY(r,g,b),i<4?0:r-g,i<4?0:g-b]);
const exactInk=new Map();
for(const palette of [tlsrSevenColorEditorPalette,tlsrSevenColorPalette,tlsrCanvasPalette])
  palette.forEach(({r,g,b},i)=>exactInk.set((r<<16)|(g<<8)|b,i));

// Source-space anchors describe the intended color of an ink, not a new
// transfer code. Select a continuous segment without feeding back color error.
const warmAnchors=[[16,16,16],[255,255,255],[87,87,87],[169,169,169],
                   [226,42,38],[250,216,32],[235,125,35]];
const warmAxis=([r,g,b])=>[.26*r+.56*g+.18*b,.70*(r-g),.68*(g-b)];
const warmAxes=warmAnchors.map(warmAxis);
const warmSegments=[];
for(const [a,b] of [[4,6],[6,5],...[4,6,5].flatMap(a=>[0,2,3,1].map(b=>[a,b]))]){
  const [x,y,z]=warmAxes[a], dx=warmAxes[b][0]-x,dy=warmAxes[b][1]-y,dz=warmAxes[b][2]-z;
  warmSegments.push({a,b,x,y,z,dx,dy,dz,len:dx*dx+dy*dy+dz*dz});
}

function photoFloyd(image,strength=1){
  const {width:w,height:h,data}=image, scale=Math.max(0,Math.min(1,Number(strength)||0))/16;
  let cur=new Float32Array(3*(w+2)), next=new Float32Array(cur.length);
  // Separate scalar Floyd residuals per ink pair. A yellow/white edge
  // cannot transfer a yellow dot into an adjoining orange/red gradient.
  const pitch=warmSegments.length;
  let mix=new Float32Array((w+2)*pitch), down=new Float32Array(mix.length);
  for(let y=0;y<h;y++){
    const dir=(y&1)?-1:1, step=3*dir;
    for(let x=dir>0?0:w-1; x>=0&&x<w; x+=dir){
      const i=4*(y*w+x), j=3*(x+1), r=data[i],g=data[i+1],b=data[i+2];
      let k=exactInk.get((r<<16)|(g<<8)|b);
      if(k===undefined){
        // Compress to paper black/white. Unsupported cool hues retain luminance
        // rather than accumulating red/yellow residuals across flat regions.
        const yInput=inkY(r,g,b);
        // Preserve separation in low-key violet/brown shading instead of
        // letting the default contrast merge it with the black outlines.
        const lowKey=Math.min(1,Math.max(0,(125-Math.max(r,g,b))/55));
        const tintWeight=Math.min(1,Math.max(0,(b-g+2)/16))*Math.min(1,(Math.max(r,g,b)-Math.min(r,g,b))/18);
        const lift=Math.min(9,yInput*0.48)*lowKey*tintWeight;
        const l=inks[0][0]+yInput*(inks[1][0]-inks[0][0])/255+lift+cur[j];
        // Mauve shadows are not red ink. Compare hue in the source, before
        // diffusion: a red error from an adjacent lip must not tint a strand.
        const hueGuard=Math.max(0,Math.min(1,Math.max((g-b+10)/22,(r-Math.max(g,b)-42)/40)));
        const warm=Math.min(1,Math.max(0,(r-b-8)/24))*Math.min(1,Math.max(0,(r-g+24)/20))*hueGuard;
        const pink=(r-g)>8 && g-b<0.78*(r-g)+7 && r>g && r>b;
        // Paper + one blush ink for light peach/pink. A bright pastel has no
        // close solid ink; diffusing three independent residuals creates
        // alternating gray/yellow/red pinholes. Diffuse only mark coverage.
        const pastel=pink && r>=174 && g>=102 && b>=85;
        if(pastel){
          const tint=(g-b>0.32*(r-g)+5)?6:4;
          const paper=inks[1][0], mark=inks[tint][0];
          const base=yInput/255, coverage=(1-base)*0.60;
          const want=paper-coverage*(paper-mark)+cur[j];
          k=want<(paper+mark)/2?tint:1;
          const e=(want-inks[k][0])*scale;
          cur[j+step]+=7*e;next[j-step]+=3*e;next[j]+=5*e;next[j+step]+=e;
        }else if(warm>.5 && r-b>25){
          const X=.26*r+.56*g+.18*b,Y=.70*(r-g),Z=.68*(g-b);
          let pair=0,portion=0,best=Infinity,runner=0,alt=0,secondCost=Infinity;
          for(let n=0;n<pitch;n++){
            const q=warmSegments[n],x=X-q.x,y=Y-q.y,z=Z-q.z;
            const t=Math.max(0,Math.min(1,(x*q.dx+y*q.dy+z*q.dz)/q.len));
            const ex=x-t*q.dx,ey=y-t*q.dy,ez=z-t*q.dz;
            // Similar color matches prefer the lower-contrast ink pair.
            const cost=ex*ex+ey*ey+ez*ez+.035*t*(1-t)*q.len;
            if(cost<best){
              secondCost=best;runner=pair;alt=portion;best=cost;portion=t;pair=n;
            }else if(cost<secondCost){secondCost=cost;runner=n;alt=t;}
          }
          // Muted browns lie between several segments. Cross-fade close
          // fits instead of drawing a contour where their costs exchange.
          // Saturated hue ramps retain the strict adjacent-ink solution.
          const window=1100*Math.max(0,Math.min(1,(205-r)/40))*Math.min(1,b/45);
          if(window>0 && secondCost-best<window){
            let hash=Math.imul(x+1,0x9e3779b1)^Math.imul(y+1,0x85ebca77);
            hash=Math.imul(hash^(hash>>>16),0x7feb352d);
            if(((hash^(hash>>>15))>>>0)/4294967296 < .5*(1-(secondCost-best)/window)){
              pair=runner;portion=alt;
            }
          }
          const q=warmSegments[pair], pos=(x+1)*pitch+pair, stride=dir*pitch;
          const wanted=portion+mix[pos], second=wanted>=.5;
          k=second?q.b:q.a;
          const e=(wanted-Number(second))*scale;
          mix[pos+stride]+=7*e;down[pos-stride]+=3*e;down[pos]+=5*e;down[pos+stride]+=e;
        }else{
          const u=warm*Math.max(0,Math.min(117,(r-g)*0.70))+cur[j+1]*warm;
          const v=warm*Math.max(0,Math.min(155,(g-b)*0.76))+cur[j+2]*warm;
          const count=warm===0?4:7;let best=Infinity;
          for(let n=0;n<count;n++){
            const a=inks[n], dl=l-a[0],du=u-a[1],dv=v-a[2];
            const score=1.65*dl*dl+0.8*du*du+0.65*dv*dv;
            if(score<best){best=score;k=n;}
          }
          if(scale)for(let c=0;c<3;c++){
            const e=Math.max(-72,Math.min(72,(c===0?l:c===1?u:v)-inks[k][c]))*scale;
            cur[j+step+c]+=7*e;next[j-step+c]+=3*e;next[j+c]+=5*e;next[j+step+c]+=e;
          }
        }
      }
      const p=tlsrCanvasPalette[k];data[i]=p.r;data[i+1]=p.g;data[i+2]=p.b;
    }
    const t=cur;cur=next;next=t;next.fill(0);
    const m=mix;mix=down;down=m;down.fill(0);
  }
  return image;
}
// Cut at perceptual lightness midpoints, normalized to this palette's
// paper black and white. Compare linear Y per pixel; no diffusion, spatial
// pattern, history, or simulated intermediate level is involved.
const grayCodes=[0,2,3,1]; // darkest to lightest, NOT wire-code order
const grayL=grayCodes.map(id=>{
  const y=inks[id][0]/255;return y<=216/24389?y*24389/27:116*Math.cbrt(y)-16;
});
const grayCuts=grayL.slice(1).map((v,i)=>{
  const l=100*((v+grayL[i])/2-grayL[0])/(grayL[3]-grayL[0]);
  return 255*(l<=8?l*27/24389:((l+16)/116)**3);
});
function solidGrayCode(r,g,b){
  const y=inkY(r,g,b);
  return grayCodes[y<grayCuts[0]?0:y<grayCuts[1]?1:y<grayCuts[2]?2:3];
}
function solidGray(image){
  const a=image.data;
  for(let i=0;i<a.length;i+=4){
    const ink=tlsrCanvasPalette[solidGrayCode(a[i],a[i+1],a[i+2])];
    a[i]=ink.r;a[i+1]=ink.g;a[i+2]=ink.b;
  }
  return image;
}
// One source pixel -> one native ink. Neutrals and unsupported cool hues
// share the gray-only tone curve. Warm hues compete with that neutral ink
// in source-color space, never with a neighbor's quantization error.
// Local paper-to-blush separation for pale warm colors only. Build a
// quarter-resolution summed-area table over eligible source pixels so that
// white margins, dark hair and outlines do not set the portrait exposure.
const tuneSpec=[["skinR","肤色","最低红通道",110,225,1,165,"调低会把更暗的暖色也纳入肤色判断。"],["skinRG","肤色","最低红绿差",1,38,1,5,"增大后，接近中性的皮肤高光更少参与分档。"],["deep","肤色","深阴影亮度上限",125,202,1,184,"增大后，更多深阴影使用红或橙墨。"],["peach","肤色","橙色阴影亮度上限",180,241,1,213,"增大后，更多浅肤色由留白变成暖墨。"],["fold","肤色","局部折面亮度上限",185,248,1,222,"增大后，较亮的局部凹处也能留下暖色。"],["foldGap","肤色","折面明暗差",0,14,0.5,3.5,"减小后更容易表现肩部、手指的柔和阴影。"],["redRG","肤色","红晕所需红绿差",12,90,1,42,"减小后偏红的阴影更容易选红而非橙。"],["crease","肤色","腮红细线阈值",2,22,1,7,"减小后更容易留下已有细线，也更容易带出噪声。"],["warmGate","配色","暖色最低红蓝差",4,220,1,18,"增大后更多低饱和颜色留在灰阶。"],["redBias","配色","红墨偏好",-1500,1500,25,0,"正值优先选红，负值减少；纯色色卡不变。"],["yellowBias","配色","黄墨偏好",-1500,1500,25,0,"正值优先选黄，负值减少；纯色色卡不变。"],["orangeBias","配色","橙墨偏好",-1500,1500,25,0,"正值优先选橙，负值减少；纯色色卡不变。"],["darkCut","明暗","黑／深灰分界偏移",-6,8,0.5,0,"增大后更容易保留黑墨，单位为线性亮度。"],["midCut","明暗","深灰／浅灰分界偏移",-14,24,0.5,0,"增大后更多中间色选深灰。"],["whiteCut","明暗","浅灰／白分界偏移",-32,32,1,0,"增大后减少提前变白；纯白始终保留。"],["detail","轮廓与色块","细线增强",0,3,0.1,1.8,"增大后细线明暗对比更强。"],["similar","轮廓与色块","邻域颜色容差",4,56,1,22,"增大后允许更宽的原图色差参与合并。"],["clean","轮廓与色块","清理半径",0,2,1,2,"0 关闭色块整理；1 或 2 像素逐级整理。"],["hold","轮廓与色块","边界保留门槛",0,0.65,0.01,0.17,"增大后不容易改动现有边界；减小更容易合并。"]];
function normalizeTune(raw={}){
 const out={};
 for(const [key,,,min,max,step,def] of tuneSpec){
   const val=raw?.[key]; out[key]=typeof val==='number'&&Number.isFinite(val)?
     +Math.min(max,Math.max(min,min+Math.round((val-min)/step)*step)).toFixed(3):def;
 }
 return out;
}
function skinRelief(a,w,h,t){
  const skin=new Uint8Array(w*h), pitch=Math.ceil(w/4)+1,rows=Math.ceil(h/4)+1;
  const sums=new Uint32Array(rows*pitch),counts=new Uint32Array(sums.length);
  for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p++){
    const i=p*4,r=a[i],g=a[i+1],b=a[i+2],rg=r-g,gb=g-b;
    if(r<t.skinR||g<98||b<76||rg<t.skinRG||rg>116||gb< -20||gb>rg*.9+7||r-b<16)continue;
    const v=Math.round(.04*r+.74*g+.22*b),j=((y>>2)+1)*pitch+(x>>2)+1;
    skin[p]=v;sums[j]+=v;counts[j]++;
  }
  for(let y=1;y<rows;y++){
    let sum=0,count=0;for(let j=y*pitch+1,end=(y+1)*pitch;j<end;j++){
      sum+=sums[j];count+=counts[j];sums[j]=sum+sums[j-pitch];counts[j]=count+counts[j-pitch];
    }
  }
  const rad=Math.max(2,Math.min(9,Math.round(Math.min(w,h)/75)));
  return (p,x,y)=>{
    const v=skin[p];if(!v)return 0;
    let total=v,n=1;
    for(const q of [x?p-1:p,x+1<w?p+1:p,y?p-w:p,y+1<h?p+w:p]){
      if(skin[q]&&Math.abs(v-skin[q])<=9){total+=skin[q];n++;}
    }
    const level=total/n,tx=x>>2,ty=y>>2,left=Math.max(0,tx-rad),right=Math.min(pitch-1,tx+rad+1),
      top=Math.max(0,ty-rad)*pitch,bot=Math.min(rows-1,ty+rad+1)*pitch;
    const count=counts[bot+right]-counts[bot+left]-counts[top+right]+counts[top+left];
    if(!count)return 0;
    const mean=(sums[bot+right]-sums[bot+left]-sums[top+right]+sums[top+left])/count;
    // Code zero means outside the mask; eligible skin always returns a warm
    // native ink or paper. Never synthesize a pink preview absent on the wire.
    // Distinguish a real pencil/blush line from its two flanks. Do not
    // bury these strokes when their surrounding shadow becomes light gray.
    let valley=0,crest=0;
    for(let n=1;n<=3;n++){
      if(x>=n&&x+n<w&&skin[p-n]&&skin[p+n]){
        valley=Math.max(valley,Math.min(skin[p-n],skin[p+n])-v);
        crest=Math.max(crest,v-Math.max(skin[p-n],skin[p+n]));
      }
      const off=n*w;
      if(y>=n&&y+n<h&&skin[p-off]&&skin[p+off]){
        valley=Math.max(valley,Math.min(skin[p-off],skin[p+off])-v);
        crest=Math.max(crest,v-Math.max(skin[p-off],skin[p+off]));
      }
    }
    const shade=level-Math.min(12,Math.max(-10,(mean-level)*1.1));
    const i=p*4,rg=a[i]-a[i+1],gb=a[i+1]-a[i+2];
    // Vivid red is reserved for genuinely rosy shadows/creases. In pale
    // regions leave paper rather than turning a whole cheek solid orange.
    const rosy=rg>=t.redRG && gb<rg*.26 && rg-gb>37;
    if(valley>=t.crease && shade<225)return rosy?4:6;
    if(crest>=3)return 1;
    if(shade<t.deep)return rosy?4:6;
    // An unbroken orange plane is much stronger than a pale skin shadow.
    // Give orange to the deeper fold or the dark side of a local transition.
    return shade<t.peach || (shade<t.fold && mean-level>t.foldGap) ? 6 : 1;
  };
}
// Regularize the native indices, not the RGB preview. Only nearby source
// samples with similar RGB vote; never interpolate inks or generate dots.
function finishSolidRegions(image,labels,locked,warm,tone,guide,originalWeight,t){
  const {data:a,width:w,height:h}=image,N=w*h,votes=new Uint16Array(7);
  if(t.clean===0){for(let p=0;p<N;p++){const k=tlsrCanvasPalette[labels[p]],i=p*4;a[i]=k.r;a[i+1]=k.g;a[i+2]=k.b;}return image;}
  // Low-frequency color mismatch, not pixel error diffusion. Interpolate
  // patch averages so the patch grid never becomes a new contour.
  const tw=Math.ceil(w/8),th=Math.ceil(h/8),size=tw*th;
  const sums=new Float32Array(3*size),areas=new Uint8Array(size);
  for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p++){
    const t=(y>>3)*tw+(x>>3),q=3*t,i=4*p,k=tlsrCanvasPalette[labels[p]];
    areas[t]++;
    sums[q]+=a[i]+originalWeight*(guide[i]-a[i])-k.r;
    sums[q+1]+=a[i+1]+originalWeight*(guide[i+1]-a[i+1])-k.g;
    sums[q+2]+=a[i+2]+originalWeight*(guide[i+2]-a[i+2])-k.b;
  }
  for(let t=0;t<size;t++)for(let c=0;c<3;c++)sums[3*t+c]/=areas[t];
  let from=labels,to=new Uint8Array(N);
  for(let radius=1;radius<=t.clean;radius++){
    to.set(from);
    for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p++){
      if(locked[p])continue;
      const old=from[p];
      if(x>0&&x+1<w&&y>0&&y+1<h &&
        from[p-1]===old&&from[p+1]===old&&from[p-w]===old&&from[p+w]===old)continue;
      // Keep narrow source strokes with matching neighbors along the stroke.
      // Isolated tone noise (no continuing stroke) is not a protected edge.
      if(x>0&&x+1<w&&y>0&&y+1<h){
        const c=tone[p];
        const ridge=(l,r)=>Math.max(Math.min(c-l,c-r),Math.min(l-c,r-c));
        if((ridge(tone[p-1],tone[p+1])>=7&&(from[p-w]===old||from[p+w]===old))||
           (ridge(tone[p-w],tone[p+w])>=7&&(from[p-1]===old||from[p+1]===old)))continue;
      }
      votes.fill(0); const i=4*p;let total=0;
      for(let dy=-radius;dy<=radius;dy++){
        if(y+dy<0||y+dy>=h)continue;
        for(let dx=-radius;dx<=radius;dx++){
          if(x+dx<0||x+dx>=w)continue;
          const q=p+dy*w+dx,j=q*4,ink=from[q];
          if(warm[p]&&ink!==1&&ink!==4&&ink!==6)continue;
          const dist=Math.max(Math.abs(a[i]-a[j]),Math.abs(a[i+1]-a[j+1]),Math.abs(a[i+2]-a[j+2]));
          if(dist>=t.similar)continue;
          const weight=(t.similar-dist)*(1+radius-Math.max(Math.abs(dx),Math.abs(dy)));
          votes[ink]+=weight;total+=weight;
        }
      }
      if(!total || votes[old]===total)continue;
      const gx=Math.max(0,(x-3.5)/8),gy=Math.max(0,(y-3.5)/8),tx=Math.floor(gx),ty=Math.floor(gy);
      const x1=Math.min(tw-1,tx+1),y1=Math.min(th-1,ty+1),fx=gx-tx,fy=gy-ty;
      const A=3*(ty*tw+tx),B=3*(ty*tw+x1),C=3*(y1*tw+tx),D=3*(y1*tw+x1);
      const bias=c=>(1-fy)*((1-fx)*sums[A+c]+fx*sums[B+c])+fy*((1-fx)*sums[C+c]+fx*sums[D+c]);
      const R=bias(0),G=bias(1),Bv=bias(2),orig=tlsrCanvasPalette[old];
      let best=old,merit=0;
      for(let k=0;k<7;k++){
        if(k===old || votes[k]*4<total)continue;
        const dst=tlsrCanvasPalette[k],dr=dst.r-orig.r,dg=dst.g-orig.g,db=dst.b-orig.b;
        const toward=(.23*dr*R+.62*dg*G+.15*db*Bv)/Math.max(40,Math.hypot(.5*dr,.8*dg,.4*db));
        const score=(votes[k]-votes[old])/total+Math.max(-.48,Math.min(.48,toward/43))-t.hold;
        if(score>merit){merit=score;best=k;}
      }
      to[p]=best;
    }
    const swap=from;from=to;to=swap;
  }
  for(let p=0;p<N;p++){
    const ink=tlsrCanvasPalette[from[p]],i=4*p;
    a[i]=ink.r;a[i+1]=ink.g;a[i+2]=ink.b;
  }
  return image;
}
function solidSeven(image,guide=image,originalWeight=1,params){
  const t=normalizeTune(params), cuts=[grayCuts[0]+t.darkCut,grayCuts[1]+t.midCut,grayCuts[2]+t.whiteCut], bias=[0,0,0,0,t.redBias,t.yellowBias,t.orangeBias];
  const a=image.data,{width:w,height:h}=image;
  // Read only source luma. Use opposite neighbors to detect ridges/valleys:
  // a flat fill, linear ramp or abrupt step has no two-sided contrast.
  const tone=new Uint8Array(w*h);
  for(let p=0;p<tone.length;p++)tone[p]=(54*a[4*p]+183*a[4*p+1]+19*a[4*p+2]+128)>>8;
  const skinShadow=skinRelief(a,w,h,t);
  const labels=new Uint8Array(w*h),locked=new Uint8Array(w*h),warm=new Uint8Array(w*h);
  function ridge(p,d){
    const c=tone[p],u=c-tone[p-d],v=c-tone[p+d];
    if(u*v<=0)return 0;
    const m=Math.min(Math.abs(u),Math.abs(v));
    return Math.sign(u)*Math.max(0,m-4)*Math.min(1,Math.max(0,(60-m)/22));
  }
  for(let i=0;i<a.length;i+=4){
    let r=a[i],g=a[i+1],b=a[i+2];
    let k=exactInk.get((r<<16)|(g<<8)|b);
    if(k===undefined){
      const p=i>>2,x=p%w,y=(p-x)/w;
      let detail=0;
      for(let n=1;n<=4;n*=2){
        if(x>=n&&x+n<w){const t=ridge(p,n);if(Math.abs(t)>Math.abs(detail))detail=t;}
        if(y>=n&&y+n<h){const t=ridge(p,n*w);if(Math.abs(t)>Math.abs(detail))detail=t;}
      }
      // Bound the local gain; never diffuse ink or perturb neighbors.
      // Give tinted highlights a little more room below paper white. Pure
      // white and neutral gradients stay on the unchanged neutral curve.
      const level=tone[p];
      const blush=(r>g+8 && r>b && b>100 && (g-b)<.85*(r-g)+6)
        ? Math.min(1,(r-b)/55)*Math.max(0,1-Math.abs(level-211)/40)*15 : 0;
      const shift=Math.round(Math.max(-38,Math.min(38,detail*t.detail))-blush);
      r=Math.min(255,Math.max(0,r+shift));g=Math.min(255,Math.max(0,g+shift));b=Math.min(255,Math.max(0,b+shift));
      const lum=inkY(r,g,b);k=grayCodes[lum<cuts[0]?0:lum<cuts[1]?1:lum<cuts[2]?2:3];
      if(r-b>t.warmGate && g-r<10 && (g>=b || r-Math.max(g,b)>35)){
        const x=.26*r+.56*g+.18*b, y=.70*(r-g), z=.68*(g-b);
        const dl=x-warmAxes[k][0];
        let best=.68*dl*dl+y*y+z*z;
        for(let n=4;n<=6;n++){
          const q=warmAxes[n],dx=x-q[0],dy=y-q[1],dz=z-q[2];
          const distance=.68*dx*dx+dy*dy+dz*dz-bias[n];
          if(distance<best){k=n;best=distance;}
        }
      }
      if(k<4){
        const skinInk=skinShadow(p,x,y);
        if(skinInk){k=skinInk;warm[p]=1;}
      }
    }else locked[i>>2]=1;
    labels[i>>2]=k;
  }
  return finishSolidRegions(image,labels,locked,warm,tone,guide.data,originalWeight,t);
}
return {pack:processImageData,decode:decodeProcessedData,dither:ditherImage,photoFloyd,solidGray,solidSeven,tuneSpec,normalizeTune};})();
