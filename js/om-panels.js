/* OM protocol extension: images are packed at the selected panel's native resolution.
 * Never reinterpret an old device, a legacy slot, or a 400x300 editor buffer as a native frame. */
'use strict';
const inkPanels={"1": ["4.2寸 (黑白, UC8176)", 400, 300, "BW"], "2": ["4.2寸 (三色, SSD1619)", 400, 300, "BWR"], "3": ["4.2寸 (三色, UC8176)", 400, 300, "BWR"], "4": ["4.2寸 (黑白, SSD1619)", 400, 300, "BW"], "5": ["4.2寸 (四色, JCF)", 400, 300, "BWRY"], "6": ["7.5寸 (黑白, UC8179)", 800, 480, "BW"], "7": ["7.5寸 (三色, UC8179)", 800, 480, "BWR"], "8": ["7.5寸低分 (黑白, UC8159)", 640, 384, "BW"], "9": ["7.5寸低分 (三色, UC8159)", 640, 384, "BWR"], "10": ["7.5寸HD (黑白, SSD1677)", 880, 528, "BW"], "11": ["7.5寸HD (三色, SSD1677)", 880, 528, "BWR"], "12": ["7.5寸 (四色, JD79668)", 800, 480, "BWRY"], "13": ["3.7寸 (四色, GDEM037F51)", 416, 240, "BWRY"], "14": ["3.7寸 (三色, GDEY037Z03)", 416, 240, "BWR"], "15": ["3.7寸 (三色, YS4370JS0C3)", 416, 240, "BWR"], "16": ["3.98寸（四色，SE0398NZ07-A0）", 768, 552, "BWRY"], "17": ["3.98寸（四色，SE0398NZ07-A1）", 768, 552, "BWRY"], "18": ["3.7寸 (三色，LG 3.7寸）", 416, 240, "BWR"], "19": ["3.98寸（四色，SE0398NZ07-New-A1）", 768, 552, "BWRY"], "20": ["3.87寸（四色，KEGM038701E01-J665）", 800, 480, "BWRY"], "21": ["9.7寸（四色，JD79665,LUT）", 960, 680, "BWRY"], "22": ["4.2寸 (四色, JD79668)", 400, 300, "BWRY"], "23": ["4.2寸 (黑白, SSD1683)", 400, 300, "BW"], "24": ["2.13寸 (三色, 250*128，SSD1619)", 128, 250, "BWR"], "25": ["2.13寸 低分(三色, 250*122,SSD1619)", 128, 250, "BWR"], "26": ["5.65寸(7色，微雪)", 600, 448, "ACEP7"], "28": ["3.64寸 (6色,图公主相纸)", 760, 568, "E6"], "29": ["5.83寸低分 (黑白, UC8159)", 600, 448, "BW"], "30": ["5.83寸低分 (三色, UC8159)", 600, 448, "BWR"], "31": ["5.83寸 (黑白, UC8179)", 648, 480, "BW"], "32": ["5.83寸 (三色, UC8179)", 648, 480, "BWR"], "33": ["5.83寸 (四色, JD79665)", 648, 480, "BWRY"], "35": ["5.83寸 (黑白黄, UC8159)", 648, 480, "BWR"], "36": ["2.13寸 超低分(黑白, 212*104, SSD1619)", 104, 212, "BW"], "37": ["2.13寸 超低分偏移(黑白, 212*104, SSD1619)", 104, 212, "BW"], "38": ["3.7寸 (黑白, GDEY037T03 / UC8253)", 240, 416, "BW"], "39": ["10.2寸（四色，JD79665）", 960, 640, "BWRY"], "40": ["2.9寸(三色,296*128,SSD1619)", 128, 296, "BWR"], "41": ["9.7寸（四色，SSD2677,LUT）", 960, 672, "BWRY"], "42": ["10.2寸(四色,SSD2677)", 960, 640, "BWRY"], "56": ["9.7寸(四色映射校正，SSD2677)", 960, 672, "BWRY"], "65": ["7.5寸 (四色, JD79665)", 800, 480, "BWRY"]};
Object.assign(inkPanels,{
 110:['2.13寸 (黑白红, SSD168x)',128,250,'BWR'],111:['2.13寸 (黑白, SSD1680)',128,250,'BW'],
 112:['2.13寸 (三色, SSD1680)',128,250,'BWR'],113:['2.13寸低分 (黑白, SSD1680)',104,212,'BW'],
 114:['2.13寸低分 (三色, SSD1680)',104,212,'BWR'],115:['2.13寸 (三色, JD79656)',128,250,'BWR']
});
inkPanels[108]=['2.13寸(四色,JD79651,OM默认)',128,250,'BWRY'];
inkPanels[109]=['2.13寸(四色,JD79651,OM默认)局刷',128,250,'BWRY'];
inkPanels[66]=['4.2寸(四色,79665,LUT)',400,300,'BWRY'];
const lutSpecs=[['3.87',800,480],['3.98',768,552],['4.2',400,300],['5.65',600,448],['5.83',600,448],['5.83',648,480],['7.5',640,384],['7.5',800,480],['7.5',880,528]];
lutSpecs.forEach(([s,w,h],i)=>['JD79665','SSD2677'].forEach((ic,k)=>{
 const disambiguate=s==='5.83'||s==='7.5'?' '+w+'×'+h:'';
 inkPanels[67+2*i+k]=[s+'寸(四色，'+ic+'多色测试)'+disambiguate,w,h,'BWRY'];
}));
['A0','A1','NEWA1'].forEach((version,i)=>['JD79665','SSD2677'].forEach((ic,k)=>{
 inkPanels[85+2*i+k]=['3.98寸(四色，'+version+'，'+ic+'多色测试)',768,552,'BWRY'];
}));
const omDefault=['4.2寸（四色，JD79668，OM 默认）',400,300,'BWRY'];
const trialParents=[0,5,12,13,16,17,19,20,21,22,33,39,41,42,56,65,66];
function ownTrial(id){return +id>=91&&+id<91+trialParents.length;}
function trialParent(id){return ownTrial(id)?trialParents[+id-91]:+id;}
trialParents.forEach((id,i)=>{const [name,w,h,color]=id?inkPanels[id]:omDefault;
 inkPanels[91+i]=[name+'多色测试',w,h,color];});
function trialPanel(id){return +id>=67&&+id<=107;}
function lutImagePanel(id){return trialPanel(id)||xlPanel(id);}
const panelIC={110:'SSD168x',5:'JD79668',12:'JD79668',14:'UC8253',15:'UC8253',18:'UC8253',20:'JD79665',66:'JD79665'};
function panelFilters(reset=false){
 const sels=['panelColor','panelSize','panelIC'].map(el),normal=el('panelSelect'),trial=el('trialSelect');
 const names={BW:'黑白',BWR:'黑白红',BWY:'黑白黄',BWRY:'四色',ACEP7:'七色',E6:'六色'};
 let rows=[[0,omDefault],...Object.entries(inkPanels)];
 const split=!tx||deviceVer>=243?243:deviceVer>=235?235:deviceVer>=221?221:deviceVer>=215?215:deviceVer>=214?214:212;
 normal.dataset.split=String(split);
 rows=rows.filter(([id])=>+id<110||split>=243).filter(([id])=>+id!==109||!tx||deviceVer>=235).filter(([id])=>+id!==108||split>=221).filter(([id])=>split>=215?(!trialPanel(id)||ownTrial(id)):split===214?(+id<91&&![69,70].includes(+id)):+id<85);
 rows=rows.map(([key,[label,,,kind]])=>{let id=+key;return {id,label,keys:[names[id===35?'BWY':kind],parseFloat(label)+'寸',panelIC[trialParent(id)]||label.match(/(?:UC|SSD|JD)\d+/)?.[0]||'未标注']}});
 if(!sels[0].options.length)sels.forEach((s,i)=>{s.add(new Option('全部',''));const vals=[...new Set(rows.map(r=>r.keys[i]))];vals.sort((a,b)=>i===1?parseFloat(a)-parseFloat(b):a.localeCompare(b));for(const v of vals)s.add(new Option(v,v));});
 if(reset)sels.forEach(s=>s.value='');
 const selected=[normal.value,trial.value],current=tx?reportedPanel:offlinePanel;
 for(const [i,s] of [normal,trial].entries()){
  s.replaceChildren(new Option(i?'选择多色测试驱动':'选择正式驱动',''));
  for(const r of rows.filter(r=>trialPanel(r.id)===!!i&&sels.every((s,j)=>!s.value||s.value===r.keys[j])).sort((a,b)=>parseFloat(a.label)-parseFloat(b.label)||a.id-b.id)){
   const o=new Option(r.label,r.id),p=editorProfile(r.id);o.dataset.size=p.size;o.dataset.color=p.mode;
   if(r.id===35)o.dataset.accent='yellow';if(r.id===28)o.dataset.dither='tgzAuto';s.add(o);
  }
  s.value=selected[i]||String(current);if(s.selectedIndex<0)s.value='';
 }
}
let reportedPanel=0,offlinePanel=0;
let panelSession=null, panelReadback=-1, panelRequest=null;
document.addEventListener('DOMContentLoaded',panelUI);
function nGeometry(id,v){
 const m=inkPanels[id];if(!m)throw Error('请选择屏型');
 const [,w,h,kind]=m,rot=[13,14,15,18].includes(trialParent(id)),pw=rot?h:w,ph=rot?w:h;
 const b=v===1||[8,9,26,28,29,30].includes(id)?4:kind==='BWRY'?2:1;
 const planes=v===2||(b===1&&kind==='BWR')?2:1;
 return {pw,ph,w:pw<ph?ph:pw,h:(id===25||id===108||id===109||(id>=110&&id<=112)||id===115)?122:pw<ph?pw:ph,b,planes,bytes:Math.ceil(pw*b/8)*ph*planes};
}
const inkModes={BW:'blackWhiteColor',BWR:'threeColor',BWRY:'fourColor',E6:'sixColor',ACEP7:'sevenColor'};
const modeLabels={blackWhiteColor:'黑 / 白',threeColor:'黑 / 白 / 红',fourColor:'黑 / 白 / 黄 / 红',sixColor:'六色',sevenColor:'七色',gray4:'黑 / 深灰 / 浅灰 / 白',yellow3:'黑 / 白 / 黄',factory7:'双阶段七色'};
function editorProfile(id,v=0){
 const m=inkPanels[id],g=id?nGeometry(id,v):{w:400,h:300};
 const mode=v===2?'gray4':v===1?'factory7':id===35?'yellow3':m?inkModes[m[3]]:'fourColor';
 return {...g,mode,size:(m?parseFloat(m[0]):4.2)+'_'+g.w+'_'+g.h};
}
function syncSolidGrayChoice(enabled){
 const alg=el('ditherAlg'),option=alg.querySelector('option[value="grayInkNone"]');
 if(!enabled&&alg.value==='grayInkNone')alg.value='none';
 option.hidden=option.disabled=!enabled;
 globalThis.omTune?.sync(enabled);
 alg.querySelector('option[value="none"]').textContent=enabled?'无抖动 · 七色实色':'无抖动';
}
let editorProfileKey='';
function syncPanelEditor(id,v=0,manual=false){
 if(!canvas||!paintManager)return;
 if(xlEdit){if(xlEdit.profile===id+':'+v&&!manual)return;xlCloseEdit(false);}
 if(tx)el('interleavedcount').value=!fastInk||(id&&deviceVer<207)?1:48;
 const p=editorProfile(id,v),key=id+':'+v;
 if(!manual&&key===editorProfileKey)return;
 clearInkChartLabel();const old=editorProfileKey;editorProfileKey=key;
 const size=el('canvasSize'),mode=el('ditherMode');
 if(!size.dataset.profiles){
  const seen=new Set();size.replaceChildren();
  for(const k of [0,...Object.keys(inkPanels)]){const q=editorProfile(+k);if(!seen.has(q.size)){size.add(new Option(q.w+' × '+q.h,q.size));seen.add(q.size);}}
  mode.replaceChildren(...Object.entries(modeLabels).map(([k,l])=>new Option(l,k)));size.dataset.profiles='1';
  size.onchange=()=>syncPanelEditor(tx?reportedPanel:offlinePanel,+el('nativeMode').value,true);
  mode.onchange=()=>{const active=tx?reportedPanel:offlinePanel,variant=el('nativeMode');
   if(ownTrial(active)){mode.value='factory7';variant.value='1';}
   else if(lutImagePanel(active)){variant.value=mode.value==='factory7'?'1':'0';}
   syncPanelEditor(active,+variant.value,true);panelUI();};
 }
 if(manual){const [,w,h]=size.value.split('_');p.w=+w;p.h=+h;p.mode=mode.value;}
 else {size.value=p.size;mode.value=p.mode;}
 syncSolidGrayChoice(p.mode==='factory7'&&lutImagePanel(id));
 if(id===28&&el('ditherAlg').querySelector('option[value="tgzAuto"]'))el('ditherAlg').value='tgzAuto';
 else if(el('ditherAlg').value==='tgzAuto')el('ditherAlg').value='floydSteinberg';
 if(!old&&canvas.width===p.w&&canvas.height===p.h)return;
 const hasImage=cropManager.hasImage(),collage=canvas.dataset.collageEditing==='1';
 const prev=document.createElement('canvas');prev.width=canvas.width;prev.height=canvas.height;
 if(!hasImage&&!collage)prev.getContext('2d').drawImage(canvas,0,0);
 resetDitherPreviewSource();paintManager.clearHistory();paintManager.clearElements();
 canvas.width=p.w;canvas.height=p.h;fillCanvas('white');
 if(collage)window.applyCollage();else if(hasImage)cropManager.resetTransform(true);
 else {const z=Math.min(p.w/prev.width,p.h/prev.height);
  ctx.drawImage(prev,(p.w-prev.width*z)/2,(p.h-prev.height*z)/2,prev.width*z,prev.height*z);
  paintManager.setBaseImageData();paintManager.saveToHistory();}
}
function xlPanel(id){return [21,39,41,42,56].includes(trialParent(id));}
// Hardware control experiment only: use the existing target driver, native
// refresh and two 1bpp planes. The four donor symbols are hypotheses, not an
// electrical LUT conversion. The fourth raw combination may alias another ink.
function tri420Frame(pass){
 const table=[[1,1,1,1,3,2,0],[0,1,3,2,1,1,1]][pass];
 const bits=[1,3,0,2]; // (BW bit << 1 | red bit): black, white, both asserted, red
 const frame=new Uint8Array(30000);
 for(let y=0;y<300;y++)for(let x=0;x<400;x++){
  const pair=y<24?[1,3,2][Math.floor(x*3/400)]:bits[table[Math.floor(x*7/400)]];
  const i=y*50+(x>>3),mask=128>>(x&7);
  if(pair&2)frame[i]|=mask;if(pair&1)frame[15000+i]|=mask;
 }
 return frame;
}
function runTri420Bench(){
 const id=reportedPanel,peer=tx;
 if(!peer||![2,3].includes(id)||deviceVer<207||protectedAction)return;
 const label=id===2?'SSD1619':'UC8176',say=t=>{el('tri420Status').textContent=t;addLog(label+' · '+t);};
 return exclusive(async()=>{
  for(let i=0;i<2;i++){
   checkAction();if(tx!==peer||reportedPanel!==id)throw Error('连接或驱动已更换');
   say('原生波形对照 '+(i+1)+'/2');
   try{await nativeTransfer('send',0,255,tri420Frame(i));}catch(e){
    if(peer===tx&&reportedPanel===id)el('tri420Status').textContent='测试未完成 · 停在第 '+(i+1)+' 阶段';
    throw e;
   } // resolves only after waitPanel
  }
  checkAction();say('两阶段完成，请在静置 10 秒后记录七栏的颜色');
 },pictureView('三色双阶段对照'));
}
function panelUI(){
 const triId=tx?reportedPanel:offlinePanel,tri=el('tri420Bench'),start=el('tri420Start');
 if(tri.dataset.panel!==String(triId)){el('tri420Status').textContent='';tri.dataset.panel=String(triId);}
 tri.hidden=![2,3].includes(triId);
 start.disabled=!tx||protectedAction||deviceVer<207||tri.hidden;
 if(!tri.hidden)start.textContent='运行 '+(triId===2?'SSD1619':'UC8176')+' 两阶段测试';
 const xl=xlPanel(tx?reportedPanel:offlinePanel)&&(!tx||deviceVer>=211);
 const small=([108,109].includes(triId)&&(!tx||deviceVer>=226)||triId===112&&(!tx||deviceVer>=245)),zero=el('xlStandardTheme');
 zero.hidden=!(xl||small);zero.style.display=xl||small?'':'none';zero.textContent=small?'恢复默认':'标准双图';
 const model=tx?reportedPanel:offlinePanel,smallMore=small&&(!tx||deviceVer>=228),four20=(model===0)&&(!tx||deviceVer>=232),host=el('themeTools');
 host.dataset.previewPanel=model===0?'420':small?(model===112?'213tri':'213'):'';
 const names=small?['分栏大日期',(!tx||deviceVer>=227?'山水月笺':'铅印月历'),'农历日签','一周焦点','岁时花笺']:['分栏大日期','经典月历','日期双栏','一周焦点','极简日历'];
 const more=smallMore||four20;
 const extraNames=four20?['赤日历','月序刻度','晨光台历','三日连页','未来四周']:['竹影月历','檐下周历','窗花日签','帆影旬历'];
 for(let id=6;id<=10;id++){
  let b=host.querySelector('[data-theme="'+id+'"]'),label=extraNames[id-6];
  if(more&&label&&!b){b=document.createElement('button');b.type='button';b.className='secondary om-choice';b.dataset.theme=String(id);b.onclick=()=>switchInk(1,id);host.appendChild(b);}
  if(more&&label&&b){b.disabled=!tx||protectedAction;b.textContent=label;b.hidden=false;b.setAttribute('aria-pressed',String(!!tx&&Number(el('inkMode').value)===1&&Number(el('inkTheme').value)===id));}
  else if(b){b.remove();}
 }
 document.querySelectorAll('#themeTools [data-theme]').forEach(b=>{const i=Number(b.dataset.theme);if(i&&i<=5&&b.textContent!==names[i-1])b.textContent=names[i-1];});el('xlImages').hidden=!xl;
 el('xlImages').querySelectorAll('[data-xl-device]').forEach(b=>b.disabled=!tx||protectedAction||!(slotMap?.[1]));
 el('xlImageStatus').textContent=tx?'上图：'+(nativeCatalog?.[28]&1?'已保存':'默认')+' · 下图：'+(nativeCatalog?.[28]&2?'已保存':'默认'):'离线预览';
 if(model===109)el('partialClock').value='1';
 el('partialClock').disabled=!tx||deviceVer<209||protectedAction||![4,23,24,25,38].includes(reportedPanel);
 const box=el('panelTools');if(!box)return;
 box.hidden=!!tx&&deviceVer<200;

 const select=el('panelSelect');
 if(!select.options.length||select.dataset.split!==String(!tx||deviceVer>=243?243:deviceVer>=235?235:deviceVer>=221?221:deviceVer>=215?215:deviceVer>=214?214:212))panelFilters();
 const trial=el('trialSelect');
 const session=box.hidden?null:tx;
 if(panelReadback!==reportedPanel||panelSession!==session){
  const current=session?reportedPanel:offlinePanel;select.value=trialPanel(current)?'':String(current);trial.value=trialPanel(current)?String(current):'';panelReadback=reportedPanel;panelSession=session;
 }
 select.disabled=box.hidden||protectedAction;
 trial.disabled=select.disabled||!!tx&&deviceVer<212;
 el('trialApply').disabled=trial.disabled||!trial.value||+trial.value===(tx?reportedPanel:offlinePanel);
 const temp=nativeCatalog?.[29];el('panelTemperature').textContent=tx&&temp!=null?'屏温：'+(temp===128?'--':(temp>127?temp-256:temp)+' ℃'):'';

 el('panelApply').disabled=select.disabled||!select.value||(!tx?Number(select.value)===offlinePanel:Number(select.value)===(panelRequest?.session===session?panelRequest.id:reportedPanel));
 select.title=!tx?'连接设备后可设置驱动':deviceVer<200?'当前固件不支持选屏':'选择与实物匹配的驱动，然后点确定';
 el('ink22Launch').hidden=!(tx&&deviceVer>=220&&reportedPanel===41);
 const variant=el('nativeMode'),activeId=tx?reportedPanel:offlinePanel,key=String(activeId);
 if(variant.dataset.id!==key){
  variant.replaceChildren();if(!ownTrial(activeId))variant.add(new Option('常规','0'));variant.dataset.id=key;
  if(lutImagePanel(activeId))variant.add(new Option(ownTrial(activeId)?'双阶段七色（固定）':'双阶段七色','1'));
  if(activeId===38)variant.add(new Option('四级灰阶','2'));
 }
 if(ownTrial(activeId))variant.value='1';
 el('ditherMode').disabled=!!xlEdit||ownTrial(activeId);
 variant.disabled=!!protectedAction||variant.options.length<2;
 if(!tx){el('nativeTools').hidden=true;syncPanelEditor(offlinePanel,+variant.value);select.title='离线编辑，不会写入设备';return;}
 if(box.hidden){if(!tx||deviceVer<200)syncPanelEditor(0);return;}
 el('nativeTools').hidden=!reportedPanel;if(!reportedPanel){syncPanelEditor(0);return;}
 syncPanelEditor(reportedPanel,+variant.value);renderInkSlots();
 const g=nGeometry(reportedPanel,+variant.value),cnt=Math.floor((slotMap?.[1]||0)/Math.ceil(g.bytes/32512));
 el('nativeGroup').max=cnt;el('nativeGroup').value=Math.min(cnt,Math.max(1,+el('nativeGroup').value||1));
 el('nativeMeta').textContent=([69,70].includes(reportedPanel)&&deviceVer>=214?'当前为旧版通用 3.98 测试驱动，请按面板版本选 A0、A1 或 NEWA1。 ':'')+g.w+'×'+g.h+' · '+readKB(g.bytes)+' KB · 可寻址 '+cnt+' 组（有旧数据的组受保护）';
 for(const e of el('nativeTools').querySelectorAll('button,input,select'))e.disabled=protectedAction||locked||!cnt;
}
function selectPanel(id){const requested=Number(id);
 if(!tx){offlinePanel=requested;panelReadback=-1;panelUI();return Promise.resolve();}if(protectedAction)return Promise.resolve();
 const label=inkPanels[requested]?.[0]||'OM 默认';
 const request={id:requested,session:tx};panelRequest=request;panelUI();
 return exclusive(async()=>{
 addLog('请求切换驱动：'+label+'（设备固件 '+deviceVer+'）');
 if(requested===109&&deviceVer<235)throw Error('局刷驱动需要 V235');
 if(requested===108&&deviceVer<221)throw Error('OM 2.13 寸四色驱动需要 V221 或更新固件');
 if(ownTrial(requested)&&deviceVer<215)throw Error('按原型号派生的测试驱动需要 V215 或更新固件');
 if(requested>=85&&deviceVer<214)throw Error('3.98 分版驱动需要 V214 或更新固件');
 if(trialPanel(requested)&&deviceVer<212)throw Error('多色测试驱动需要 V212 或更新固件');
 if(requested===66&&deviceVer<209)throw Error('该驱动需要 V2.0.9');
 if(deviceVer<200)throw Error('固件不支持选屏');
 if(deviceVer<203){
  let state=await statusInk();checkAction();
  if(state.getUint8(4)||state.getUint8(6)){
   if(caps?.[2]&128)await writeInk([0x67]);
   else if(state.getUint8(6))await writeInk([0x44]);
   state=await statusInk();checkAction();
   if(state.getUint8(4)||state.getUint8(6))throw Error('驱动未切换：固件 '+deviceVer+' 仍在执行旧任务。刷新中切驱动需要 V2.0.3 或更新固件。');
  }
 }
 await writeInk([0x58,requested]);let s=await infoInk.readValue();
 if(request.session!==tx)return;
 reportedPanel=s.getUint8(1);
 // Preserve a newer drop-down choice while acknowledging this write.
 panelReadback=reportedPanel;checkAction();
 if(reportedPanel!==requested)throw Error('设备回读型号不一致');if(deviceVer>=226){const state=await statusInk();checkAction();confirmedView=[state.getUint8(1),state.getUint8(2)];paintDisplay();}await refreshCatalog();panelUI();addLog('设备已确认驱动：'+label);
},{prepare:false}).finally(()=>{
  if(panelRequest===request){panelRequest=null;panelUI();}
 });
}
const nativeRGB={black:[0,0,0],white:[255,255,255],red:[255,0,0],yellow:[255,255,0],green:[0,180,0],blue:[0,0,255],orange:[255,128,0],dark:[85,85,85],light:[170,170,170]};
function nPack(id,v,rgba){
 const g=nGeometry(id,v),stride=Math.ceil(g.pw*g.b/8),out=new Uint8Array(g.bytes),kind=inkPanels[id][3];
 const colors=v===2?['black','dark','light','white']:v===1?['black','white','dark','light','red','yellow','orange']:
 id===26?['black','white','green','blue','red','yellow','orange']:id===28?['black','white','yellow','red','blue','green']:
 kind==='BW'?['black','white']:kind==='BWR'?['black','white',id===35?'yellow':'red']:['black','white','yellow','red'];
 if(lutImagePanel(id)&&(v===0||v===1)){
  if(rgba.length!==g.w*g.h*4)throw Error('原图画布尺寸不符');
  const pixels={width:g.w,height:g.h,data:rgba};
  const raw=omXLCodec.pack(pixels,v?'tlsrSevenColor':'fourColor');
  if(ownTrial(id)&&trialParent(id)===13){
   // Logical landscape -> the parent's 240 x 416 physical RAM orientation.
   const b=v?4:2,mask=(1<<b)-1,rot=new Uint8Array(raw.length);
   for(let y=0;y<g.ph;y++)for(let x=0;x<g.pw;x++){
    const s=((g.h-1-x)*g.w+y)*b,d=(y*g.pw+x)*b;
    rot[d>>3]|=((raw[s>>3]>>(8-b-(s&7)))&mask)<<(8-b-(d&7));
   }return rot;
  }
  if(trialParent(id)!==39||(!ownTrial(id)&&v))return raw;
  if(v){raw.reverse();for(let i=0;i<raw.length;i++)raw[i]=raw[i]>>>4|raw[i]<<4;return raw;}
  // ID39 is rotated only in ordinary four-color mode. Reverse byte order and pixel pairs.
  raw.reverse();for(let i=0;i<raw.length;i++){let z=raw[i];raw[i]=(z>>>6)|((z>>>2)&12)|((z<<2)&48)|(z<<6);}return raw;
 }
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
  if(action==='show'||action==='delete'){await writeInk([action==='show'?0x5c:0x5d,v,k]);if(action==='show')acceptPicture();await waitPanel();if(action==='delete'){try{localStorage.removeItem(nativeCacheKey(id,v,k));}catch{}await refreshExtra();}addLog(action==='show'?'图片刷新完成':'原生图片组已删除');return;}
  const g=nGeometry(id,v),cv=document.createElement('canvas');cv.width=g.w;cv.height=g.h;
  const ctx=cv.getContext('2d'),im=await createImageBitmap(file);try{
   ctx.fillStyle='white';ctx.fillRect(0,0,g.w,g.h);const z=Math.min(g.w/im.width,g.h/im.height);
   ctx.drawImage(im,(g.w-im.width*z)/2,(g.h-im.height*z)/2,im.width*z,im.height*z);
  }finally{im.close();}
  let pic=ctx.getImageData(0,0,g.w,g.h);
  if(lutImagePanel(id))pic=omXLPreview(pic,getDitherSettings(),v?'tlsrSevenColor':'fourColor');
  if(action!=="save")stampInkName(pic.data,g.w,g.h);await nativeTransfer(action,v,k,nPack(id,v,pic.data));
 },['show','send'].includes(action)?pictureView():{});
}
// Exact dictionary of native bytes; never requantize a seven-ink frame to fit RAM.
function tileFrame(data){
 const table=2*Math.ceil(data.length/64);let used=table;
 if(table+3>30000)return null;
 const out=new Uint8Array(30000),seen=new Map(),tail=new Uint8Array(64);
 for(let off=0,i=0;off<data.length;off+=64,i+=2){
  let block=data.subarray(off,off+64);
  if(block.length<64){tail.set(block);block=tail;}
  const key=String.fromCharCode(...block);let index=seen.get(key);
  if(index===undefined){
   const rle=rleCompress(block),stored=rle.length<64?rle:block;
   if(used+1+stored.length>out.length)return null;
   index=used;seen.set(key,index);out[used++]=stored.length;out.set(stored,used);used+=stored.length;
  }
  out[i]=index;out[i+1]=index>>>8;
 }
 return out.subarray(0,used);
}
async function sendNativeDirect(v,data){
 if(deviceVer>=207&&data.length<=30000){await nativeTransfer('send',v,255,data);return true;}
 if(deviceVer>=217){
  const tiles=tileFrame(data);if(tiles){
   addLog('无损分块 RAM 直传 · '+readKB(data.length)+' → '+readKB(tiles.length)+' KB · 不占图片槽');
   await nativeTransfer('send',v,254,tiles);return true;
  }
 }
 return false;
}
// No NOR or OTA workspace. A window becomes writable only after its last row
// has been copied. Commit validates the band, and the last band also validates
// the whole pass before DRF. A reliable replay starts at the device cursor.
async function stream398(v,data){
 if(data.length!==211968)throw Error('3.98 原生七色帧尺寸不符');
 const s=await statusInk(),step=Math.min(240,s.getUint16(12,true)-4);
 if(step<3)throw Error('ATT 有效载荷过小');
 const crc=crc32(data),start=performance.now(),total=data.length*2,session=tx,progress=progressLog();
 let fast=!!fastInk?.writeValueWithoutResponse,active=false,air=0,count=0;
 const cursor=async()=>{checkAction();const q=await statusInk();checkAction();if(q.byteLength!==20)throw Error('设备已退出分窗传图（状态 '+q.getUint8(5)+'）');
  return q.getUint8(17)|q.getUint8(18)<<8|q.getUint8(19)<<16;};
 try{
  await writeInk([0x55,v,253,crc&255,crc>>>8&255,crc>>>16&255,crc>>>24]);active=true;
  addLog('3.98 七色 · 双阶段分窗直传 · 不占图片槽');
  for(let pass=0;pass<2;pass++)for(let off=0;off<data.length;off+=24576){
   const base=pass*data.length+off,b=data.subarray(off,off+24576),end=base+b.length;
   const until=performance.now()+120000;
   for(;;){const x=await cursor();if(x===base)break;if(x!==0xffffff||performance.now()>until)throw Error('等待面板接收下一段失败');await actionDelay(30);}
   let skip=0;
   for(;;){
    try{
     const plan=planPackets(b.subarray(skip),step,true);
     for(const rec of plan.packets){checkAction();const pos=base+skip+rec.off,op=plan.op===0x45?0x5f:0x5a;
      const pkt=Uint8Array.from([op,pos&255,pos>>>8&255,pos>>>16,...rec.b]);count++;air+=rec.b.length;
      if(fast&&count%48)await fastInk.writeValueWithoutResponse(pkt);else await writeInk(pkt);
      if(!(count%32))progress('阶段 '+(pass+1)+'/2 · '+transferStats(start,pos,total,air,count));
     }
     const c=crc32(b);await writeInk([0x57,end&255,end>>>8&255,end>>>16,c&255,c>>>8&255,c>>>16&255,c>>>24]);break;
    }catch(e){checkAction();if(!fast||tx!==session)throw e;const x=await cursor();if(x<base||x>=end)throw e;fast=false;skip=x-base;addLog('续传当前分段 · 可靠写入');}
   }
   progress('阶段 '+(pass+1)+'/2 · '+transferStats(start,end,total,air,count));
  }
  acceptPicture();await waitPanel();checkAction();active=false;addLog('七色图片刷新完成 · '+transferStats(start,total,total,air,count));
 }catch(e){if(active&&running===sequence&&tx===session&&dev?.gatt.connected)try{await writeInk([0x67]);}catch{}throw e;}
}
async function nativeTransfer(action,v,k,data){
  addLog('开始原生传图 · '+readKB(data.length)+' KB');const progress=progressLog();
  if(deviceVer>=207)return bulkNative(action,v,k,data,progress);
  const begin=performance.now();let summary='';
  checkAction();const crc=crc32(data),status=await statusInk();
  const step=Math.min(240,Math.max(1,status.getUint16(12,true)-4));let active=false;
  try{await writeInk([0x59,v,k,crc&255,crc>>>8&255,crc>>>16&255,crc>>>24]);active=true;await waitPanel();
   for(let off=0,last=begin;off<data.length;off+=step){await writeInk([0x5a,off&255,off>>8&255,off>>16,...data.subarray(off,off+step)]);
    const done=Math.min(off+step,data.length);if(done===data.length||performance.now()-last>=150){last=performance.now();summary=transferStats(begin,done,data.length,done,Math.ceil(done/step),Math.ceil(data.length/step));progress('原生图写入 '+summary);}}
   await writeInk([0x5b,action==='send'?1:0]);active=false;await finishNative(action,begin,' · '+summary);
  }catch(e){if(active&&dev?.gatt.connected)try{await writeInk([0x44]);}catch{}throw e;}

}

// V207: a decoded window fits the OM6626 shared frame. Control packets are
// acknowledged; only data packets may use the ordered ATT command lane.
async function finishNative(action,begin,detail=''){
 const sent=performance.now(),show=action==='send';
 if(show)acceptPicture();else checkAction();
 addLog('原生传输完成'+detail+' · 传输 '+((sent-begin)/1000).toFixed(2)+' s（含暂存）');
 await waitPanel();
 const seconds=((performance.now()-sent)/1000).toFixed(2);
 await refreshExtra();checkAction();addLog((show?'图片刷新完成 · 刷屏 ':'图片组已保存 · 校验 ')+seconds+' s');
}
async function bulkNative(action,v,k,data,progress=progressLog()){
 const session=tx,crc=crc32(data),s=await statusInk();
 const step=Math.min(240,s.getUint16(12,true)-4);
 if(step<3)throw Error('ATT 有效载荷过小');
 const windows=[];
 for(let off=0;off<data.length;off+=30000){
  const bytes=data.subarray(off,off+30000);
  windows.push({off,end:off+bytes.length,plan:planPackets(bytes,step,true)});
 }
 let fast=typeof fastInk?.writeValueWithoutResponse==='function',started=false;
 const begin=performance.now();let air=0,count=0,lastLog=begin,radioMs=0;
 try{
  for(;;){
   checkAction();const header=[0x55,v,k,crc&255,crc>>>8&255,crc>>>16&255,crc>>>24];
   if(k===254)header.push(data.length&255,data.length>>>8);
   await writeInk(header);started=true;
   if(k<254)await waitPanel(false,12);
   try{
    for(const {off,end,plan} of windows){
     const burst=performance.now();
     for(const [idx,rec] of plan.packets.entries()){
      checkAction();const pos=off+rec.off;
      const p=Uint8Array.from([plan.op===0x45?0x5f:0x5a,pos&255,pos>>>8&255,pos>>>16,...rec.b]);
      count++;
      if(fast&&count%48)await fastInk.writeValueWithoutResponse(p);else await writeInk(p);
      air+=rec.b.length;const done=off+(plan.packets[idx+1]?.off??(end-off));
      if(done===data.length||performance.now()-lastLog>=150){lastLog=performance.now();progress('BLE '+transferStats(burst-radioMs,done,data.length,air,count));}
     }
     radioMs+=performance.now()-burst;
     if(k<254){await writeInk([0x57,end&255,end>>>8&255,end>>>16]);await waitPanel(false,12);}

    }
    await writeInk([0x5b,action==='send'?1:0]);started=false;break;
   }catch(e){checkAction();if(!fast||tx!==session||!dev?.gatt.connected)throw e;
    await writeInk([0x44]);fast=false;addLog('快速写入未完整接收，改用可靠写入重传');}
  }
  await finishNative(action,begin,' · BLE '+readKB(air)+' KB · '+transferStats(performance.now()-radioMs,data.length,data.length,air,count)+' · 准备及暂存 '+((performance.now()-begin-radioMs)/1000).toFixed(2)+' s');
 }catch(e){if(started&&tx===session&&dev?.gatt.connected)try{await writeInk([0x44]);}catch{}throw e;}
}
