const LAYOUT_TEMPLATES_KEY = 'omInkLayoutV1';
let layoutDragState = null;
let layoutSuppressClick = false;

const layoutScope='.main,.app-top-nav';
let appliedOffsets={};
function editable(el){return el instanceof HTMLElement&&el.closest(layoutScope)&&!el.closest('#layoutEditorPanel')&&
 !el.matches('script,style,option,input[type=hidden]')&&!el.hidden;}
function layoutKey(el){
 if(el.id)return el.id;
 if(el.dataset.slotKey)return 'slot:'+el.dataset.slotKey;
 const parent=el.parentElement;if(!parent)return el.tagName;
 const peers=[...parent.children].filter(n=>n.tagName===el.tagName);
 return layoutKey(parent)+'/'+el.tagName+':'+peers.indexOf(el);
}
function layoutEditableElements(){return [...document.querySelectorAll('.main,.main *, .app-top-nav,.app-top-nav *')].filter(editable);}
function readLayoutOffsets(){const out={...appliedOffsets};for(const el of layoutEditableElements()){
 const key=layoutKey(el),x=Number(el.dataset.layoutX||0),y=Number(el.dataset.layoutY||0);
 if(x||y)out[key]={x,y};else delete out[key];}return out;}
function applyOne(el){const v=appliedOffsets[layoutKey(el)];const x=Number(v?.x)||0,y=Number(v?.y)||0;
 el.dataset.layoutX=x;el.dataset.layoutY=y;el.style.translate=x||y?x+'px '+y+'px':'';}
// Transforms do not change flow height. Fit edited fieldsets to their visual content.
let fitFrame=0;
function scheduleLayoutFit(){if(!fitFrame)fitFrame=requestAnimationFrame(()=>{fitFrame=0;fitLayoutFrames();});}
function fitLayoutFrames(){
 const log=el('log'),grip=el('logGrip');
 if(grip&&!appliedOffsets.logGrip){grip.style.translate=log?.style.translate||'';}
 for(const box of [...document.querySelectorAll('.main fieldset,.main [data-layout-frame]')].reverse()){
  if(!Array.from(box.querySelectorAll('[data-layout-y]')).some(n=>Number(n.dataset.layoutY))){
   if(box.dataset.fitHeight){box.style.height='';delete box.dataset.fitHeight;}continue;
  }
  const top=box.getBoundingClientRect().top,style=getComputedStyle(box);let bottom=top;
  function visit(n){
   if(n.nodeType===3){if(n.textContent.trim()){const range=document.createRange();range.selectNodeContents(n);
    for(const r of range.getClientRects())bottom=Math.max(bottom,r.bottom);}return;}
   if(n.nodeType!==1||!n.getClientRects().length)return;
   if(n.matches('legend,button,input,select,textarea,canvas,img,fieldset,#log,#logGrip,.canvas-container')||!n.children.length){
    bottom=Math.max(bottom,n.getBoundingClientRect().bottom);return;
   }
   for(const child of n.childNodes)visit(child);
  }
  for(const child of box.childNodes)visit(child);
  box.dataset.fitHeight='1';box.style.boxSizing='border-box';
  box.style.height=Math.ceil(bottom-top+parseFloat(style.paddingBottom)+parseFloat(style.borderBottomWidth))+'px';
 }
}
window.addEventListener('resize',scheduleLayoutFit);
function rememberLayout(){try{localStorage.setItem('om-active-layout',JSON.stringify(appliedOffsets));}catch{}}
function applyLayoutOffsets(layout={}){appliedOffsets={...layout};rememberLayout();layoutEditableElements().forEach(applyOne);fitLayoutFrames();}
function loadLayoutTemplates() {
  try { return JSON.parse(localStorage.getItem(LAYOUT_TEMPLATES_KEY) || '{}') || {}; } catch (e) { return {}; }
}

function refreshLayoutTemplateSelect() {
  const select = document.getElementById('layoutTemplateSelect');
  if (!select) return;
  const templates = loadLayoutTemplates();
  select.innerHTML = '<option value="">选择模板</option>';
  Object.keys(templates).sort().forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    select.appendChild(option);
  });
}

function setLayoutEditing(enabled) {
  const panel = document.getElementById('layoutEditorPanel');
  const button = document.getElementById('layoutEditorButton');
  document.body.classList.toggle('layout-editing', enabled);
  if (panel) panel.hidden = !enabled;
  if (button) {
    button.classList.toggle('active', enabled);
    button.textContent = enabled ? '退出布局编辑' : '编辑布局';
    button.setAttribute('aria-pressed', String(enabled));
  }
  if (enabled) {
    refreshLayoutTemplateSelect();
    if(panel&&button&&button.closest('#settings-panel')&&document.activeElement===button){
      panel.scrollIntoView({block:'start',behavior:'instant'});
      document.getElementById('closeLayoutEditor')?.focus({preventScroll:true});
    }
  }
  if (!enabled) hideLayoutGuides();scheduleLayoutFit();
}

function ensureLayoutGuides() {
  if (document.getElementById('layoutGuideX')) return;
  const vertical = document.createElement('div');
  const horizontal = document.createElement('div');
  vertical.id = 'layoutGuideX'; horizontal.id = 'layoutGuideY';
  vertical.className = 'layout-guide layout-guide-x'; horizontal.className = 'layout-guide layout-guide-y';
  document.body.append(vertical, horizontal);
}
function showLayoutGuides(x, y) {
  ensureLayoutGuides();
  const vertical = document.getElementById('layoutGuideX');
  const horizontal = document.getElementById('layoutGuideY');
  vertical.style.left = `${Math.round(x)}px`; vertical.hidden = x == null;
  horizontal.style.top = `${Math.round(y)}px`; horizontal.hidden = y == null;
}
function hideLayoutGuides() {
  document.getElementById('layoutGuideX')?.setAttribute('hidden', '');
  document.getElementById('layoutGuideY')?.setAttribute('hidden', '');
}
function snapLayoutPosition(state, x, y) {
  const grid=Number(document.getElementById('omGridStep').value)||8, snap=document.getElementById('omAlign').checked;
  const rect=state.rect,ox=rect.left-state.baseX,oy=rect.top-state.baseY;
  const near=(v,base,len,axis)=>{
    let best=Infinity,guide=null,delta=0;
    if(snap)for(const r of state.neighbours){const start=axis==='x'?r.left:r.top,dim=axis==='x'?r.width:r.height;
     for(const f of [0,.5,1]){const target=start+dim*f,d=target-(base+v+len*f);
      if(Math.abs(d)<=6&&Math.abs(d)<best){best=Math.abs(d);delta=d;guide=target;}}}
    const scroll=axis==='x'?window.scrollX:window.scrollY;
    return guide!==null?[v+delta,guide]:[Math.round((base+scroll+v)/grid)*grid-base-scroll,null];
  };
  const [xx,gx]=near(x,ox,rect.width,'x'),[yy,gy]=near(y,oy,rect.height,'y');
  return {x:Math.round(xx),y:Math.round(yy),guideX:gx,guideY:gy};
}
function initLayoutEditor() {
  const button = document.getElementById('layoutEditorButton');
  if (!button) return;
  try{const v=JSON.parse(localStorage.getItem('om-active-layout'));if(v&&typeof v==='object')applyLayoutOffsets(v);}catch{}
  const step=document.getElementById('omGridStep');step.onchange=()=>document.body.style.setProperty('--om-grid',step.value+'px');
  button.addEventListener('click', () => setLayoutEditing(!document.body.classList.contains('layout-editing')));
  document.getElementById('closeLayoutEditor')?.addEventListener('click', () => setLayoutEditing(false));
  document.getElementById('saveLayoutTemplate')?.addEventListener('click', () => {
    const nameInput = document.getElementById('layoutTemplateName');
    const name = nameInput.value.trim() || `布局 ${new Date().toLocaleString()}`;
    const templates = loadLayoutTemplates();
    templates[name] = readLayoutOffsets();
    localStorage.setItem(LAYOUT_TEMPLATES_KEY, JSON.stringify(templates));
    nameInput.value = name;
    refreshLayoutTemplateSelect();
    document.getElementById('layoutTemplateSelect').value = name;
  });
  document.getElementById('loadLayoutTemplate')?.addEventListener('click', () => {
    const name = document.getElementById('layoutTemplateSelect').value;
    const templates = loadLayoutTemplates();
    if (name && templates[name]) applyLayoutOffsets(templates[name]);
  });
  document.getElementById('deleteLayoutTemplate')?.addEventListener('click', () => {
    const select = document.getElementById('layoutTemplateSelect');
    const name = select.value;
    if (!name) return;
    const templates = loadLayoutTemplates();
    delete templates[name];
    localStorage.setItem(LAYOUT_TEMPLATES_KEY, JSON.stringify(templates));
    refreshLayoutTemplateSelect();
  });
  document.getElementById('resetLayoutTemplate')?.addEventListener('click', () => {
    applyLayoutOffsets({});
  });
  document.addEventListener('pointerdown', (event) => {
    if (!document.body.classList.contains('layout-editing') || event.button !== 0) return;
    const target = event.target;
    if (!editable(target))return;
    event.stopImmediatePropagation();
    const rect = target.getBoundingClientRect();
    layoutDragState = { target, rect, neighbours:layoutEditableElements().filter(n=>n!==target&&!target.contains(n)&&!n.contains(target)&&n.getClientRects().length).map(n=>n.getBoundingClientRect()), startX: event.clientX, startY: event.clientY, baseX: Number(target.dataset.layoutX || 0), baseY: Number(target.dataset.layoutY || 0), moved: false };
    target.classList.add('layout-dragging');
    target.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }, true);
  document.addEventListener('pointermove', (event) => {
    if (!layoutDragState) return;
    const dx = event.clientX - layoutDragState.startX;
    const dy = event.clientY - layoutDragState.startY;
    if (Math.abs(dx) + Math.abs(dy) > 3) layoutDragState.moved = true;
    const rawX = Math.round(layoutDragState.baseX + dx);
    const rawY = Math.round(layoutDragState.baseY + dy);
    const snapped = snapLayoutPosition(layoutDragState, rawX, rawY);
    showLayoutGuides(snapped.guideX,snapped.guideY);
    const x = snapped.x;
    const y = snapped.y;
    appliedOffsets[layoutKey(layoutDragState.target)]={x,y};
    layoutDragState.target.dataset.layoutX = String(x);
    layoutDragState.target.dataset.layoutY = String(y);
    layoutDragState.target.style.translate = `${x}px ${y}px`;scheduleLayoutFit();
  }, true);
  document.addEventListener('pointercancel',()=>{layoutDragState?.target.classList.remove('layout-dragging');layoutDragState=null;rememberLayout();hideLayoutGuides();},true);
  document.addEventListener('pointerup', () => {
    if (!layoutDragState) return;
    layoutDragState.target.classList.remove('layout-dragging');
    hideLayoutGuides();
    layoutSuppressClick = layoutDragState.moved;if(layoutSuppressClick)rememberLayout();
    layoutDragState = null;
  }, true);
  document.addEventListener('click', (event) => {
    if (layoutSuppressClick||(document.body.classList.contains('layout-editing')&&editable(event.target)&&event.target.id!=='layoutEditorButton')) { event.preventDefault(); event.stopPropagation(); layoutSuppressClick = false; }
  }, true);
}

document.addEventListener('DOMContentLoaded',initLayoutEditor);
window.addEventListener('scroll',()=>{if(document.body.classList.contains('layout-editing')){
 document.body.style.setProperty('--om-grid-x',-window.scrollX+'px');document.body.style.setProperty('--om-grid-y',-window.scrollY+'px');}}, {passive:true});
