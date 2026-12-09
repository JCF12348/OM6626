// Background controls from the GR5513 host; no device or canvas writes.
const PAGE_BACKGROUND_STORAGE_KEY = 'epdCustomPageBackground';
const PAGE_BACKGROUND_SETTINGS_STORAGE_KEY = 'epdCustomPageBackgroundSettings';
const UI_OPACITY_STORAGE_KEY = 'epdUiOpacity';
const GLASS_CLARITY_STORAGE_KEY = 'epdGlassClarity';
const PAGE_BACKGROUND_DB_NAME = 'epdPageBackgroundV1';
const PAGE_BACKGROUND_DB_STORE = 'settings';
let currentPageBackgroundData = '';
const DEFAULT_PAGE_BACKGROUND_SETTINGS = { fit:'contain', zoom:1, offsetX:0, offsetY:0, rotate:0, flipX:false, flipY:false, brightness:1, contrast:1, saturation:1, mask:0.22 };

function openPageBackgroundDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
    const request = window.indexedDB.open(PAGE_BACKGROUND_DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(PAGE_BACKGROUND_DB_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function writePageBackgroundFallback(data, settings = DEFAULT_PAGE_BACKGROUND_SETTINGS) {
  const db = await openPageBackgroundDb();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(PAGE_BACKGROUND_DB_STORE, 'readwrite');
    transaction.objectStore(PAGE_BACKGROUND_DB_STORE).put({ data, settings }, 'current');
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

async function readPageBackgroundFallback() {
  const db = await openPageBackgroundDb();
  const value = await new Promise((resolve, reject) => {
    const request = db.transaction(PAGE_BACKGROUND_DB_STORE, 'readonly').objectStore(PAGE_BACKGROUND_DB_STORE).get('current');
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return value;
}

async function clearPageBackgroundFallback() {
  const db = await openPageBackgroundDb();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(PAGE_BACKGROUND_DB_STORE, 'readwrite');
    transaction.objectStore(PAGE_BACKGROUND_DB_STORE).delete('current');
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

function updateRangeFill(range) { if (!range) return; range.style.setProperty('--range-progress', `${((Number(range.value) - Number(range.min || 0)) / (Number(range.max || 1) - Number(range.min || 0))) * 100}%`); }
function clampValue(value, min, max, fallback) { const n = parseFloat(value); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; }
function applyUiOpacity(value) { const n = clampValue(value, 0, 1, 0.72); document.documentElement.style.setProperty('--ui-opacity', n); document.documentElement.style.setProperty('--ui-footer-opacity', Math.max(0, n - .1)); const r=document.getElementById('uiOpacityRange'), l=document.getElementById('uiOpacityValue'); if(r){r.value=n;updateRangeFill(r);} if(l)l.textContent=`${Math.round(n*100)}%`; }
function applyGlassClarity(value) { const n=clampValue(value,0,1,0); document.documentElement.style.setProperty('--glass-blur-size', `${((1-n)*24).toFixed(1)}px`); document.documentElement.style.setProperty('--page-bg-glass-blur-size', `${((1-n)*13.2).toFixed(1)}px`); const r=document.getElementById('glassClarityRange'),l=document.getElementById('glassClarityValue'); if(r){r.value=n;updateRangeFill(r);} if(l)l.textContent=`${Math.round(n*100)}%`; }
function normalizePageBackgroundSettings(source) { const s=source&&typeof source==='object'?source:{}; return { fit:['cover','contain','100% 100%'].includes(s.fit)?s.fit:'contain', zoom:clampValue(s.zoom,.5,3,1), offsetX:clampValue(s.offsetX,-40,40,0), offsetY:clampValue(s.offsetY,-40,40,0), rotate:clampValue(s.rotate,-180,180,0), flipX:s.flipX===true, flipY:s.flipY===true, brightness:clampValue(s.brightness,.4,1.6,1), contrast:clampValue(s.contrast,.5,1.8,1), saturation:clampValue(s.saturation,0,2,1), mask:clampValue(s.mask,0,.7,.22) }; }
function syncBackgroundControls(s) { const map=[['bgZoomRange','bgZoomValue',v=>`${Math.round(v*100)}%`],['bgOffsetXRange','bgOffsetXValue',v=>`${Math.round(v)}%`],['bgOffsetYRange','bgOffsetYValue',v=>`${Math.round(v)}%`],['bgRotateRange','bgRotateValue',v=>`${Math.round(v)}°`],['bgBrightnessRange','bgBrightnessValue',v=>`${Math.round(v*100)}%`],['bgContrastRange','bgContrastValue',v=>`${Math.round(v*100)}%`],['bgSaturationRange','bgSaturationValue',v=>`${Math.round(v*100)}%`],['bgMaskRange','bgMaskValue',v=>`${Math.round(v*100)}%`]]; map.forEach(([id,lid,f])=>{const r=document.getElementById(id),l=document.getElementById(lid);if(r){r.value=s[id.replace('bg','').replace('Range','').replace(/^./,c=>c.toLowerCase())] ?? r.value;updateRangeFill(r);}if(l&&r)l.textContent=f(Number(r.value));}); document.querySelectorAll('[data-bg-fit]').forEach(b=>b.classList.toggle('active',b.dataset.bgFit===s.fit)); document.querySelectorAll('[data-bg-toggle]').forEach(b=>b.classList.toggle('active',s[b.dataset.bgToggle]===true)); }
function readBackgroundControls(){ const active=document.querySelector('[data-bg-fit].active'); return normalizePageBackgroundSettings({fit:active?.dataset.bgFit,flipX:document.querySelector('[data-bg-toggle="flipX"]')?.classList.contains('active'),flipY:document.querySelector('[data-bg-toggle="flipY"]')?.classList.contains('active'),zoom:document.getElementById('bgZoomRange')?.value,offsetX:document.getElementById('bgOffsetXRange')?.value,offsetY:document.getElementById('bgOffsetYRange')?.value,rotate:document.getElementById('bgRotateRange')?.value,brightness:document.getElementById('bgBrightnessRange')?.value,contrast:document.getElementById('bgContrastRange')?.value,saturation:document.getElementById('bgSaturationRange')?.value,mask:document.getElementById('bgMaskRange')?.value}); }
function applyPageBackgroundSettings(settings){ const s=normalizePageBackgroundSettings(settings); document.documentElement.style.setProperty('--page-bg-fit',s.fit); document.documentElement.style.setProperty('--page-bg-transform',`translate(${s.offsetX}%,${s.offsetY}%) scale(${s.flipX?-s.zoom:s.zoom},${s.flipY?-s.zoom:s.zoom}) rotate(${s.rotate}deg)`); document.documentElement.style.setProperty('--page-bg-filter',`brightness(${s.brightness}) contrast(${s.contrast}) saturate(${s.saturation})`); document.documentElement.style.setProperty('--page-bg-overlay-opacity',s.mask); syncBackgroundControls(s); return s; }
function savePageBackgroundSettings(s){const n=applyPageBackgroundSettings(s);try{localStorage.setItem(PAGE_BACKGROUND_SETTINGS_STORAGE_KEY,JSON.stringify(n));}catch(error){}if(currentPageBackgroundData)void writePageBackgroundFallback(currentPageBackgroundData,n).catch(()=>{});return n;}
function applyPageBackground(data){currentPageBackgroundData=data||'';if(!data){document.body.classList.remove('custom-background');document.documentElement.style.setProperty('--page-bg-image','none');return;}document.body.classList.add('custom-background');document.documentElement.style.setProperty('--page-bg-image',`url("${data}")`);}
function resizeBackgroundImage(image){const scale=Math.min(1,1920/Math.max(image.width,image.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale));c.getContext('2d').drawImage(image,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82);}
function setPageBackgroundFromFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const image = new Image();
  const url = URL.createObjectURL(file);
  image.onload = () => {
    URL.revokeObjectURL(url);
    const data = resizeBackgroundImage(image);
    applyPageBackgroundSettings(DEFAULT_PAGE_BACKGROUND_SETTINGS);
    applyPageBackground(data);
    try {
      localStorage.setItem(PAGE_BACKGROUND_STORAGE_KEY, data);
      localStorage.setItem(PAGE_BACKGROUND_SETTINGS_STORAGE_KEY, JSON.stringify(DEFAULT_PAGE_BACKGROUND_SETTINGS));
    } catch (error) {
      addLog('浏览器常规存储不可用，已改用兼容存储保存网页背景');
    }
    void writePageBackgroundFallback(data, DEFAULT_PAGE_BACKGROUND_SETTINGS).catch(() => {
      addLog('网页背景已显示，但当前浏览器不允许持久保存');
    });
  };
  image.onerror = () => {
    URL.revokeObjectURL(url);
    addLog('网页背景读取失败，请重新选择 PNG、JPG、BMP 或 WebP 图片');
  };
  image.src = url;
}
function toggleBackgroundControls(){const p=document.getElementById('backgroundControls'),b=document.getElementById('toggleBackgroundControls');if(!p||!b)return;const open=p.hidden;p.hidden=!open;b.setAttribute('aria-expanded',String(open));b.classList.toggle('active',open);}
function initPageBackground(){const file=document.getElementById('pageBackgroundFile');if(!file)return;let savedSettings={...DEFAULT_PAGE_BACKGROUND_SETTINGS},savedData='';try{savedSettings=JSON.parse(localStorage.getItem(PAGE_BACKGROUND_SETTINGS_STORAGE_KEY)||'null')||savedSettings;applyUiOpacity(localStorage.getItem(UI_OPACITY_STORAGE_KEY)||.72);applyGlassClarity(localStorage.getItem(GLASS_CLARITY_STORAGE_KEY)||0);savedData=localStorage.getItem(PAGE_BACKGROUND_STORAGE_KEY)||'';applyPageBackground(savedData);}catch(e){applyUiOpacity(.72);applyGlassClarity(0);}applyPageBackgroundSettings(savedSettings);if(!savedData)void readPageBackgroundFallback().then(record=>{if(!record?.data)return;applyPageBackgroundSettings(record.settings||DEFAULT_PAGE_BACKGROUND_SETTINGS);applyPageBackground(record.data);}).catch(()=>{});file.addEventListener('change',()=>setPageBackgroundFromFile(file.files?.[0]));document.getElementById('toggleBackgroundControls')?.addEventListener('click',toggleBackgroundControls);document.getElementById('openBackgroundSettings')?.addEventListener('click',()=>document.getElementById('backgroundSettingsModal').hidden=false);document.getElementById('closeBackgroundSettings')?.addEventListener('click',()=>document.getElementById('backgroundSettingsModal').hidden=true);document.getElementById('doneBackgroundSettings')?.addEventListener('click',()=>document.getElementById('backgroundSettingsModal').hidden=true);document.getElementById('clearPageBackground')?.addEventListener('click',()=>{try{localStorage.removeItem(PAGE_BACKGROUND_STORAGE_KEY);}catch(e){}void clearPageBackgroundFallback().catch(()=>{});applyPageBackground('');file.value='';});document.getElementById('resetBackgroundDefaults')?.addEventListener('click',()=>{try{[PAGE_BACKGROUND_STORAGE_KEY,PAGE_BACKGROUND_SETTINGS_STORAGE_KEY,UI_OPACITY_STORAGE_KEY,GLASS_CLARITY_STORAGE_KEY].forEach(k=>localStorage.removeItem(k));}catch(e){}void clearPageBackgroundFallback().catch(()=>{});applyPageBackground('');applyPageBackgroundSettings(DEFAULT_PAGE_BACKGROUND_SETTINGS);applyUiOpacity(.72);applyGlassClarity(0);});document.getElementById('uiOpacityRange')?.addEventListener('input',e=>{applyUiOpacity(e.target.value);try{localStorage.setItem(UI_OPACITY_STORAGE_KEY,e.target.value);}catch(error){}});document.getElementById('glassClarityRange')?.addEventListener('input',e=>{applyGlassClarity(e.target.value);try{localStorage.setItem(GLASS_CLARITY_STORAGE_KEY,e.target.value);}catch(error){}});document.querySelectorAll('[data-bg-fit]').forEach(b=>b.addEventListener('click',()=>savePageBackgroundSettings({...readBackgroundControls(),fit:b.dataset.bgFit})));document.querySelectorAll('[data-bg-toggle]').forEach(b=>b.addEventListener('click',()=>{b.classList.toggle('active');savePageBackgroundSettings(readBackgroundControls());}));['zoom','offsetX','offsetY','rotate','brightness','contrast','saturation','mask'].forEach(key=>{const id='bg'+key.charAt(0).toUpperCase()+key.slice(1)+'Range';document.getElementById(id)?.addEventListener('input',()=>savePageBackgroundSettings(readBackgroundControls()));});}


document.addEventListener('DOMContentLoaded',()=>{
 initPageBackground();
 el('resetBackgroundAdjustments').onclick=()=>savePageBackgroundSettings(DEFAULT_PAGE_BACKGROUND_SETTINGS);
 el('pageBackgroundFile').addEventListener('click',e=>{e.currentTarget.value='';});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')el('backgroundSettingsModal').hidden=true;});
});
