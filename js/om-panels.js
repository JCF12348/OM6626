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
// A panel is replaceable. Only the V279+ information record identifies the firmware.
const compactIds=new Set([24,25,36,37,40,108,109,110,111,112,113,114,115]);
let offlineBoard=420,connectedBoard=0;
function activeBoard(){return tx?connectedBoard:offlineBoard;}
function boardAllows(id,board=activeBoard()){
 return (id===0||Object.hasOwn(inkPanels,id))&&(!board||compactIds.has(id)===(board===213));
}
function setOfflineBoard(value){
 if(tx||protectedAction||![213,420].includes(+value))return;
 offlineBoard=+value;offlinePanel=offlineBoard===213?108:0;panelReadback=-1;
 panelUI();
}
function readBoardInfo(v){
 const version=v.getUint16(2,true);
 if(version<279)return 0;
 const code=v.byteLength===11?v.getUint8(10):0;
 const board=code===1?213:code===2?420:0;
 if(!board||!boardAllows(v.getUint8(1),board))throw Error('固件板型与驱动不匹配，请重新连接');
 return board;
}
function mergedModes(){return !tx||deviceVer>=327;}
function modeCapable(id){return id===108||trialParents.includes(trialParent(id));}
function setDisplayMode(value){
 const id=tx?reportedPanel:offlinePanel,base=trialParent(id),small=id===108;
 if(!mergedModes()||!modeCapable(id)||el('displayMode').disabled||protectedAction||locked||![0,1].includes(value))return;
 const target=small?108:value?91+trialParents.indexOf(base):base;
 if(!tx){
  if(small){el('nativeMode').value=value?'4':'0';panelUI();return;}
  return selectPanel(target);
 }
 return exclusive(async()=>{
  if(id!==reportedPanel)throw Error('驱动已变更，请重新读取');
  await writeInk([0x7a,4+value]);checkAction();
  if(!small){
   const info=await infoInk.readValue();checkAction();
   if(info.getUint8(1)!==target)throw Error('显示模式未确认，请重新读取');
   reportedPanel=target;panelReadback=-1;
  }
  await refreshCatalog();checkAction();
  if(nativeCatalog?.[0]!==target||(small&&nativeCatalog[26]>>7!==value))throw Error('显示模式未确认，请重新读取');
  if(!small){await readSlots();checkAction();showStorage();}
  addLog('显示模式已保存：'+(value?'多色模式':'标准四色'));
 },{prepare:false});
}
function boardUI(){
 const board=activeBoard(),picker=el('boardSelect'),small=board===213;
 picker.value=String(board);picker.disabled=!!tx||protectedAction;
 const trial=el('trialSelect').closest('.field-group');
 const id=tx?reportedPanel:offlinePanel,merged=mergedModes(),group=el('displayModeGroup');
 group.hidden=!merged;
 el('nativeMode').closest('.field-group').hidden=merged&&id===108;
 trial.hidden=merged||small&&!canInk22(108);trial.style.display=trial.hidden?'none':'';
 trial.parentElement.style.gridTemplateColumns=trial.hidden&&group.hidden?'minmax(0,1fr)':'';
 el('clockFontPanel').hidden=small;el('clockFontPanel').style.display=small?'none':'';
 const select=el('panelSelect');
 if(select.dataset.board!==String(board)||select.dataset.merged!==String(merged)){
  select.dataset.merged=String(merged);
  select.dataset.board=String(board);
  for(const k of ['panelColor','panelSize','panelIC','panelSelect','trialSelect'])el(k).replaceChildren();
  panelReadback=-1;
 }
}
function panelFilters(reset=false){
 const sels=['panelColor','panelSize','panelIC'].map(el),normal=el('panelSelect'),trial=el('trialSelect');
 const names={BW:'黑白',BWR:'黑白红',BWY:'黑白黄',BWRY:'四色',ACEP7:'七色',E6:'六色'};
 let rows=[[0,omDefault],...Object.entries(inkPanels)];
 const split=!tx||deviceVer>=243?243:deviceVer>=235?235:deviceVer>=221?221:deviceVer>=215?215:deviceVer>=214?214:212;
 normal.dataset.split=String(split);normal.dataset.jd=String(canInk22(108));
 rows=rows.filter(([id])=>boardAllows(+id)).filter(([id])=>+id<110||split>=243).filter(([id])=>+id!==109||(!mergedModes()&&deviceVer>=235)).filter(([id])=>+id!==108||split>=221).filter(([id])=>split>=215?(!trialPanel(id)||ownTrial(id)):split===214?(+id<91&&![69,70].includes(+id)):+id<85);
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
  if(i&&canInk22(108)&&rows.some(r=>r.id===108&&sels.every((s,j)=>!s.value||s.value===r.keys[j]))){
   const o=new Option(inkPanels[108][0]+'多色测试','jd213');o.dataset.size=editorProfile(108).size;o.dataset.color='ink22';s.add(o);
  }
  s.value=selected[i]||String(!i&&mergedModes()?trialParent(current):current);if(s.selectedIndex<0)s.value='';
 }
}
let reportedPanel=0,offlinePanel=0;
let panelSession=null, panelReadback=-1, panelRequest=null;
document.addEventListener('DOMContentLoaded',panelUI);
function nGeometry(id,v){
 const m=inkPanels[id];if(!m)throw Error('请选择屏型');
 const [,w,h,kind]=m,rot=[13,14,15,18].includes(trialParent(id)),pw=rot?h:w,ph=rot?w:h;
 const b=v===4?5:v===1||[8,9,26,28,29,30].includes(id)?4:kind==='BWRY'?2:1;
 const planes=v===2||(b===1&&kind==='BWR')?2:1;
 return {pw,ph,w:pw<ph?ph:pw,h:(id===25||id===108||id===109||(id>=110&&id<=112)||id===115)?122:pw<ph?pw:ph,b,planes,bytes:Math.ceil(pw*b/8)*ph*planes+(v===4?32:0)};
}
const inkModes={BW:'blackWhiteColor',BWR:'threeColor',BWRY:'fourColor',E6:'sixColor',ACEP7:'sevenColor'};
const modeLabels={blackWhiteColor:'黑 / 白',threeColor:'黑 / 白 / 红',fourColor:'黑 / 白 / 黄 / 红',sixColor:'六色',sevenColor:'七色',gray4:'黑 / 深灰 / 浅灰 / 白',yellow3:'黑 / 白 / 黄',factory7:'双阶段七色'};
function editorProfile(id,v=0){
 const m=inkPanels[id],g=id?nGeometry(id,v):{w:400,h:300};
 const mode=v===4?'ink22':v===2?'gray4':v===1?'factory7':id===35?'yellow3':m?inkModes[m[3]]:'fourColor';
 return {...g,mode,size:(m?parseFloat(m[0]):4.2)+'_'+g.w+'_'+g.h};
}
function syncSolidGrayChoice(enabled){
 const alg=el('ditherAlg'),option=alg.querySelector('option[value="grayInkNone"]');
 if(!enabled&&alg.value==='grayInkNone')alg.value='none';
 option.hidden=option.disabled=!enabled;
 globalThis.omTune?.sync(enabled);
 alg.querySelector('option[value="none"]').textContent=enabled?'无抖动 · 七色实色':'无抖动';
}
function canInk22(id){return id===108?activeBoard()===213&&(!tx||deviceVer>=293): lutImagePanel(id)&&activeBoard()===420&&(!tx||deviceVer>=292);}
let editorProfileKey='',beforeInk22='';
function syncPanelEditor(id,v=0,manual=false){
 if(!canvas||!paintManager)return;
 if(xlEdit){if(xlEdit.profile===id+':'+v&&!manual)return;xlCloseEdit(false);}
 if(tx)el('interleavedcount').value=!fastInk||(id&&deviceVer<207)?1:48;
 const p=editorProfile(id,v),key=activeBoard()+'/'+id+':'+v;
 if(!manual&&key===editorProfileKey&&canInk22(id)===!!el('ditherMode').querySelector('option[value="ink22"]'))return;
 clearInkChartLabel();const old=editorProfileKey;editorProfileKey=key;
 const size=el('canvasSize'),mode=el('ditherMode');
 if(size.dataset.profiles!==String(activeBoard())){
  const seen=new Set();size.replaceChildren();
  for(const k of [0,...Object.keys(inkPanels)]){if(!boardAllows(+k))continue;const q=editorProfile(+k);if(!seen.has(q.size)){size.add(new Option(q.w+' × '+q.h,q.size));seen.add(q.size);}}
  mode.replaceChildren(...Object.entries(modeLabels).filter(([k])=>activeBoard()!==213||['blackWhiteColor','threeColor','fourColor'].includes(k)).map(([k,l])=>new Option(l,k)));size.dataset.profiles=String(activeBoard());
  size.onchange=()=>syncPanelEditor(tx?reportedPanel:offlinePanel,+el('nativeMode').value,true);
  mode.onchange=()=>{const active=tx?reportedPanel:offlinePanel,variant=el('nativeMode');
   if(mode.value==='ink22'&&canInk22(active))variant.value='4';
   else if(active===108)variant.value='0';
   else if(ownTrial(active)){mode.value='factory7';variant.value='1';}
   else if(lutImagePanel(active)){variant.value=mode.value==='factory7'?'1':'0';}
   if(active===108&&mergedModes()&&tx){
    const multi=variant.value==='4'?1:0;
    if(multi!==(nativeCatalog?.[26]>>7)){setDisplayMode(multi);return;}
   }
   if(active===108)rememberJD();
   syncPanelEditor(active,+variant.value,true);panelUI();};
 }
 const opt=mode.querySelector('option[value="ink22"]');
 if(canInk22(id)){if(!opt)mode.add(new Option('22 色 · 整屏','ink22'));}else opt?.remove();
 for(const o of mode.options)o.disabled=ownTrial(id)&&o.value!=='factory7'&&o.value!=='ink22';
 const alg=el('ditherAlg');
 if(v===4){
  if(!beforeInk22)beforeInk22=alg.value;
  manual=false;
  el('ink22Note').textContent='可调抖动 · 一次上传，三阶段整屏刷新 · 仅直传';
 }
 size.disabled=v===4;
 for(const opt of alg.options)if(['epdOptimize','tgzAuto'].includes(opt.value))opt.hidden=opt.disabled=v===4;
 if(manual){const [,w,h]=size.value.split('_');p.w=+w;p.h=+h;p.mode=mode.value;}
 else {size.value=p.size;mode.value=p.mode;}
 syncSolidGrayChoice(p.mode==='factory7'&&lutImagePanel(id));
 if(v!==4&&beforeInk22){
  if(beforeInk22!=='grayInkNone'||p.mode==='factory7')alg.value=beforeInk22;
  beforeInk22='';
 }
 const smart=alg.querySelector('option[value="inkAdaptive"]');
 const enabled=p.mode==='ink22'||(p.mode==='factory7'&&lutImagePanel(id));
 if(enabled&&!smart)alg.add(new Option('智能自适应抖动','inkAdaptive'),1);
 if(!enabled&&smart){
  if(alg.value==='inkAdaptive')alg.value='floydSteinberg';
  smart.remove();
 }
 // These are full-frame 22-ink algorithms, not generic RGB dithers.
 for(const [value,label] of Object.entries(omInk22.perceptualModes)){
  const option=alg.querySelector('option[value="'+value+'"]');
  if(p.mode==='ink22'){
   if(!option)alg.add(new Option('感知量化 · '+label,value),alg.querySelector('option[value="inkAdaptive"]').index+1+Object.keys(omInk22.perceptualModes).indexOf(value));
  }else if(option){
   if(alg.value===value)alg.value='floydSteinberg';
   option.remove();
  }
 }
 if(v===4&&old!==key)alg.value='inkPair';
 if(id===28&&el('ditherAlg').querySelector('option[value="tgzAuto"]'))el('ditherAlg').value='tgzAuto';
 else if(el('ditherAlg').value==='tgzAuto')el('ditherAlg').value='floydSteinberg';
 globalThis.omStudio?.sync();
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
function r27BenchFrame(){
 const c=document.createElement('canvas');c.width=250;c.height=122;
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,250,122);
 ctx.fillStyle='black';ctx.font='bold 18px sans-serif';ctx.textAlign='center';
 for(let i=0;i<8;i++){
  const x=10+30*i;
  ctx.fillText(String(i+1),x+10,22);
  if(!(i&1)){
   ctx.fillRect(x,32,4,56);ctx.fillRect(x+16,64,4,24);
   for(const y of [32,56,80])ctx.fillRect(x,y,20,8);
  }
  ctx.fillRect(x,104,20,6);
 }
 return nPack(109,0,ctx.getImageData(0,0,250,122).data);
}
function runR27Bench(){
 const peer=tx;
 if(!peer||reportedPanel!==109||deviceVer!==274||protectedAction)return;
 const say=t=>{el('r27Status').textContent=t;addLog('JD79651 校准 · '+t);};
 return exclusive(async()=>{
  const guard=()=>{checkAction();if(peer!==tx||reportedPanel!==109)throw Error('校准已停止：连接或驱动已更换');};
  try{
   guard();say('第八轮 · 全刷奇数栏 6，偶数栏留白');
   await nativeTransfer('send',0,255,r27BenchFrame());
   const stages=['局刷补写 6','6 → 7','7 → 8','8 → 7'];
   for(let step=0;step<4;step++){
    for(let pair=0;pair<4;pair++){
     guard();say(stages[step]+' · 第 '+(2*pair+1)+'、'+(2*pair+2)+' 栏 · '+(step%2?'退白 '+['连续 8','4 停 2 退 4','4 停 4 退 4','6 停 2 退 2'][pair]+' 扫 · PLL 2 / 不覆盖 PWR':'写黑 12 扫'));
     await writeInk([0x4a,16+4*step+pair]);guard();await waitPanel();
    }
    guard();
    if(step===1||step===2){say(stages[step]+' · 请拍整屏，10 秒后继续');await actionDelay(10000);}
   }
   guard();say('完成 · 最后一次 7 请静置 10 秒再拍照');
  }catch(e){if(peer===tx&&reportedPanel===109)el('r27Status').textContent='校准中止';throw e;}
 },pictureView('局刷波形校准'));
}
function jdPreference(){
 return !mergedModes()&&tx&&reportedPanel===108&&canInk22(108)&&dev?.id?'om.jd213.mode/'+dev.id:'';
}
function rememberJD(){
 const key=jdPreference();
 if(key)try{localStorage.setItem(key,el('nativeMode').value);}catch{addLog('浏览器未保存 2.13 模式');}
}
// Local gallery selection is independent of the pending/accepted device view.
let galleryMode=0;
function previewInk(mode){
 if(protectedAction||!(mode===1||mode===2))return;
 galleryMode=mode;
 syncClockGallery();
}
function syncClockGallery(){
 const host=el('themeTools'),pick=el('clockFace'),actual=Number(el('inkMode').value);
 const clock=(galleryMode||(tx?actual:1))===2,faces=host.dataset.clockSupport==='1';
 el('calendarmodebutton').setAttribute('aria-pressed',String(!clock));
 el('clockmodebutton').setAttribute('aria-pressed',String(clock));
 host.dataset.clock=clock?'1':'0';
 el('partialRow').hidden=!clock;
 el('clockDebug').hidden=!clock;
 el('jdProbe').hidden=!tx||reportedPanel!==108||deviceVer!==333;
 el('jdProbeRead').disabled=locked||protectedAction||!previewChar;
 if(el('jdProbe').hidden)resetJD213();
 el('debugJump').disabled=el('debugReset').disabled=!tx||protectedAction;
 el('themeTitle').textContent=clock?(tx&&faces&&deviceVer<309?'时钟主题（仅预览）':'时钟主题'):'日历主题';
 const zero=el('xlStandardTheme');
 zero.textContent=clock?'原版时钟':host.dataset.standardLabel;
 zero.hidden=!clock&&!host.dataset.standardLabel;
 zero.style.display=zero.hidden?'none':'';
 for(const b of host.querySelectorAll('button[data-theme]')){
  const i=Number(b.dataset.theme);
  if(i){
   b.hidden=clock&&!faces||i>5&&host.dataset.more!=='1';
   if(clock&&tx&&deviceVer<309){
    b.title='当前固件仅支持预览，切换主题需 V309 或以上';
    b.setAttribute('aria-disabled','true');
   }else if(b.hasAttribute('aria-disabled')){
    b.removeAttribute('aria-disabled');b.removeAttribute('title');
   }
   const label=clock?pick.options[i].textContent.replace(/^\d+\s*·\s*/,''):b.dataset.calendarName;
   if(label&&b.textContent!==label)b.textContent=label;
  }
  const active=clock?actual===2&&i===Number(pick.value):actual===1&&i===Number(el('inkTheme').value);
  b.setAttribute('aria-pressed',String(!!tx&&active));
 }
 globalThis.syncThemeThumbs?.();
}
function threeGrades(id){
 return (id===0&&connectedBoard===420)||(deviceVer>=327&&((id===91&&connectedBoard===420)||(id===108&&connectedBoard===213)));
}
function gradeValue(id){const v=nativeCatalog?.[26];return id===108&&deviceVer>=327&&v!=null?v&127:v;}
function syncPartialClock(model){
 const p=el('partialClock'),large=threeGrades(reportedPanel);
 const grade=!!tx&&deviceVer>=325&&(large||model===109);
 const choices=grade?(large?[[0,'全刷'],[2,'清晰优先'],[3,'低闪优先']]:[[2,'01 · 清晰优先'],[3,'02 · 低闪优先']]):
  [[0,'全刷（默认）'],[1,model===109?'驱动固定局刷':'兼容屏局刷']];
 el('partialLabel').textContent=grade?'局刷挡位':'时钟分钟刷新';
 const key=grade?(large?'420':'213'):model===109?'fixed':'legacy';
 if(p.dataset.profile!==key){
  p.replaceChildren(...choices.map(([v,label])=>new Option(label,String(v))));
  p.dataset.profile=key;
 }
 const v=gradeValue(reportedPanel),valid=nativeCatalog?.[0]===reportedPanel&&choices.some(([n])=>n===v);
 p.value=String(grade?(valid?v:large?0:3):model===109?1:[4,23,24,25,38].includes(model)&&v===1?1:0);
 p.title=grade?'清晰优先：黄影较淡，闪烁较明显；低闪优先：闪烁较轻，可能有黄影。下次分钟刷新生效，断电记忆。':'';
 p.disabled=!tx||protectedAction||(grade?!valid||locked:deviceVer<209||![4,23,24,25,38].includes(reportedPanel));
}
function setPartialClock(value){
 const id=reportedPanel,large=threeGrades(id),grade=id===109||large;
 if(grade&&(deviceVer<325||locked||!(large?[0,2,3]:[2,3]).includes(value)))return;
 return exclusive(async()=>{
  if(reportedPanel!==id)throw Error('驱动已变更，请重新读取');
  await writeInk([0x7a,value]);
  if(!grade)return refreshExtra();
  await refreshCatalog();checkAction();
  if(nativeCatalog?.[0]!==id||gradeValue(id)!==value)throw Error('局刷挡位未确认，请重新读取');
  addLog('局刷挡位已保存：'+(value===0?'全刷':value===2?'清晰优先':'低闪优先')+'，下次分钟刷新生效');
 },{prepare:!grade});
}
function panelUI(){
 boardUI();
 const triId=tx?reportedPanel:offlinePanel,tri=el('tri420Bench'),start=el('tri420Start');
 if(tri.dataset.panel!==String(triId)){el('tri420Status').textContent='';tri.dataset.panel=String(triId);}
 tri.hidden=![2,3].includes(triId);
 start.disabled=!tx||protectedAction||deviceVer<207||tri.hidden;
 if(!tri.hidden)start.textContent='运行 '+(triId===2?'SSD1619':'UC8176')+' 两阶段测试';
 const xl=xlPanel(tx?reportedPanel:offlinePanel)&&(!tx||deviceVer>=211);
 const small=([108,109].includes(triId)&&(!tx||deviceVer>=226)||triId===112&&(!tx||deviceVer>=245)),zero=el('xlStandardTheme');
 zero.hidden=!(xl||small);zero.style.display=xl||small?'':'none';zero.textContent=small?'恢复默认':'标准双图';
 const model=trialParent(triId)===0&&(!tx||deviceVer>=293)?0:triId,smallMore=small&&(!tx||deviceVer>=228),tri420=model===2&&(!tx||deviceVer>=280),four20=tri420||(model===0&&(!tx||deviceVer>=232)),host=el('themeTools');
 host.dataset.standardLabel=xl||small?zero.textContent:"";
 const inkXL=xl&&(!tx||deviceVer>=283);
 host.dataset.previewPanel=inkXL?'xl'+inkPanels[model][2]:model===0?'420':tri420?'420tri':small?(model===112?'213tri':'213'):'';
 const ink281=inkXL||(four20&&(!tx||deviceVer>=281));
 const gf213=small&&(!tx||deviceVer>=313);
 host.dataset.gf213=gf213?'1':'';
 const clockOptions=el('clockFace').options;
 ['云鹤山岚','竹影清风','月下团圆','花灯迎福'].forEach((name,index)=>{
  const option=clockOptions[index+1];
  option.dataset.originalLabel??=option.textContent;
  const label=gf213?'0'+(index+1)+' · '+name:option.dataset.originalLabel;
  if(option.textContent!==label)option.textContent=label;
 });
 const names=gf213?['江楼晓日','松鹤延年','竹报平安','长安灯市','玉兔望月']:ink281?['松鹤延年','锦绣华章','竹报平安','长安拾光','禅意清欢']:small?['分栏大日期',(!tx||deviceVer>=227?'山水月笺':'铅印月历'),'农历日签','一周焦点','岁时花笺']:['分栏大日期','经典月历','日期双栏','一周焦点','极简日历'];
 const more=smallMore||four20||inkXL;
 host.dataset.more=more?'1':'';
 const guofeng=inkXL||(four20&&(!tx||deviceVer>=278));
 host.dataset.lion311=four20&&(!tx||deviceVer>=311)?'1':'';
 host.dataset.ink420=inkXL?'283':ink281?'281':guofeng?'280':'';
 const extraNames=gf213?['荷塘双鲤','喜鹊登梅','瑞狮迎春','一帆风顺','祥云锦卷']:guofeng?['江山入画','玉兔望月','瑞狮迎春','荷塘三日','喜鹊登梅']:
  four20?['赤日历','月序刻度','晨光台历','三日连页','未来四周']:['竹影月历','檐下周历','窗花日签','帆影旬历',(!tx||deviceVer>=280)?'喜鹊登梅':null];
 for(let id=6;id<=10;id++){
  let b=host.querySelector('[data-theme="'+id+'"]'),label=extraNames[id-6];
  if(more&&label&&!b){b=document.createElement('button');b.type='button';b.className='secondary om-choice';b.dataset.theme=String(id);b.onclick=()=>switchInk(1,id);host.appendChild(b);}
  if(more&&label&&b){b.disabled=!tx||protectedAction;b.dataset.calendarName=label;b.hidden=false;b.setAttribute('aria-pressed',String(!!tx&&Number(el('inkMode').value)===1&&Number(el('inkTheme').value)===id));}
  else if(b){b.remove();}
 }
 document.querySelectorAll('#themeTools [data-theme]').forEach(b=>{const i=Number(b.dataset.theme);if(i&&i<=5)b.dataset.calendarName=names[i-1];});el('xlImages').hidden=!xl;
 el('xlImages').querySelectorAll('[data-xl-device]').forEach(b=>b.disabled=!tx||protectedAction||!(slotMap?.[1]));
 el('xlImageStatus').textContent=tx?'上图：'+(nativeCatalog?.[28]&1?'已保存':'默认')+' · 下图：'+(nativeCatalog?.[28]&2?'已保存':'默认'):'离线预览';
 const bench=el('r27Bench');
 if(bench){
  bench.hidden=model!==109||!tx||deviceVer!==274;
  el('r27Start').disabled=!tx||deviceVer!==274||protectedAction||bench.hidden;
  if(!tx||deviceVer!==274)el('r27Status').textContent='请连接 V274 固件';
  else if(bench.hidden||el('r27Status').textContent.startsWith('请连接'))el('r27Status').textContent='';
 }
 const faceSupported=small||four20;
 el('clockFaceRow').style.display=faceSupported?'flex':'none';
 el('clockFace').disabled=!tx||!faceSupported||deviceVer<309||protectedAction;
 el('clockFace').title=tx&&deviceVer<309?'请先升级至 V309':'选择后切换时钟并校时';
 syncPartialClock(model);
 host.dataset.clockSupport=faceSupported?'1':'0';
 syncClockGallery();
 const caption=el('inkLandscapeInfo');
 caption.textContent='OM6626   /   '+(inkPanels[model]||omDefault)[0].split('(')[0]+(tx?'   /   '+el('idInk').textContent:'');
 const unavailable=!!tx&&deviceVer<200;

 const select=el('panelSelect');
 if(select.dataset.jd!==String(canInk22(108))||!select.options.length||select.dataset.split!==String(!tx||deviceVer>=243?243:deviceVer>=235?235:deviceVer>=221?221:deviceVer>=215?215:deviceVer>=214?214:212))panelFilters();
 const trial=el('trialSelect');
 const session=unavailable?null:tx;
 const newReadback=panelReadback!==reportedPanel||panelSession!==session;
 if(newReadback){
  const current=session?reportedPanel:offlinePanel;select.value=mergedModes()?String(trialParent(current)):trialPanel(current)?'':String(current);trial.value=trialPanel(current)?String(current):'';panelReadback=reportedPanel;panelSession=session;
 }
 select.disabled=unavailable||protectedAction;
 trial.disabled=activeBoard()===213&&!canInk22(108)||select.disabled||!!tx&&deviceVer<212;
 el('trialApply').disabled=trial.disabled||!trial.value||+trial.value===(tx?reportedPanel:offlinePanel);
 const temp=nativeCatalog?.[29];el('panelTemperature').textContent=tx&&temp!=null?'屏温：'+(temp===128?'--':(temp>127?temp-256:temp)+' ℃'):'';

 const variant=el('nativeMode'),activeId=tx?reportedPanel:offlinePanel,multi=canInk22(activeId),key=activeId+':'+multi;
 const changed=variant.dataset.id!==key;
 if(changed){
  variant.replaceChildren();if(!ownTrial(activeId))variant.add(new Option('常规','0'));variant.dataset.id=key;
  if(lutImagePanel(activeId))variant.add(new Option(ownTrial(activeId)&&!multi?'双阶段七色（固定）':'双阶段七色','1'));
  if(multi){
   variant.add(new Option('22 色 · 整屏','4'));
   if(trialPanel(activeId))variant.value='4';
  }
  if(activeId===38)variant.add(new Option('四级灰阶','2'));
 }
 if(ownTrial(activeId)&&variant.value!=='4')variant.value='1';
 if(mergedModes()&&activeId===108&&tx&&nativeCatalog?.[0]===108)variant.value=nativeCatalog[26]&128?'4':'0';
 if(!mergedModes()&&activeId===108&&multi&&(changed||newReadback)){
  const pref=jdPreference();
  if(pref)try{variant.value=localStorage.getItem(pref)==='4'?'4':'0';}catch{}
  trial.value=variant.value==='4'?'jd213':'';
 }
 const jdActive=(tx?reportedPanel:offlinePanel)===108&&canInk22(108)&&el('nativeMode').value==='4';
 const display=el('displayMode'),supported=modeCapable(activeId)&&boardAllows(activeId);
 const pending=mergedModes()&&select.value!==''&&Number(select.value)!==trialParent(activeId);
 display.options[0].textContent=supported?'标准四色':'当前驱动不支持多色';
 display.options[1].disabled=!supported;
 display.title=pending?'请先确认驱动':supported?'':'当前驱动不支持多色';
 display.value=jdActive||ownTrial(activeId)?'1':'0';
 display.disabled=!mergedModes()||!supported||pending||protectedAction||locked||!!panelRequest||!!tx&&(nativeCatalog?.[0]!==activeId||nativeCatalog.length<27);
 display.style.opacity=display.disabled?'0.55':'';
 display.style.cursor=display.disabled?'not-allowed':'';
 if(jdActive)el('trialApply').disabled=true;
 select.title=!tx?'连接设备后可设置驱动':deviceVer<200?'当前固件不支持选屏':'选择驱动后，在弹窗中确认切换';
 el('ink22Launch').hidden=!(tx&&deviceVer>=220&&deviceVer<291&&reportedPanel===41);
 const ink22=variant.value==='4';
 el('ink22Tools').hidden=!ink22||!!xlEdit;
 el('ditherMode').disabled=!!xlEdit||(ownTrial(activeId)&&!multi);
 variant.disabled=!!protectedAction||variant.options.length<2;
 if(!tx){syncPanelEditor(offlinePanel,+variant.value);select.title='离线编辑，不会写入设备';return;}
 if(unavailable){if(!tx||deviceVer<200)syncPanelEditor(0);return;}
 if(!reportedPanel){syncPanelEditor(0);return;}
 syncPanelEditor(reportedPanel,+variant.value);renderInkSlots();
}
async function applyTrial(){
 const value=el('trialSelect').value;
 if(value!=='jd213')return selectPanel(value);
 const peer=tx;
 if(!canInk22(108)||protectedAction)return;
 if((tx?reportedPanel:offlinePanel)!==108)await selectPanel(108);
 if(tx!==peer||!canInk22(108)||(tx?reportedPanel:offlinePanel)!==108||protectedAction)return;
 el('trialSelect').value='jd213';el('nativeMode').value='4';rememberJD();panelUI();
}
let pendingChoice=null;
function restorePanelChoice(){
 const select=el('panelSelect'),id=tx?reportedPanel:offlinePanel;
 const value=mergedModes()?String(trialParent(id)):trialPanel(id)?'':String(id);
 if(value&&!Array.from(select.options).some(o=>o.value===value))panelFilters(true);
 select.value=value;panelUI();
}
function confirmPanelChoice(){
 const select=el('panelSelect'),value=select.value,id=tx?reportedPanel:offlinePanel;
 const current=mergedModes()?trialParent(id):id;
 const resetJD=!mergedModes()&&id===108&&el('nativeMode').value==='4';
 if(select.disabled||protectedAction||!value||(+value===current&&!resetJD))return restorePanelChoice();
 pendingChoice={value,peer:tx,board:activeBoard(),id,resetJD};
 el('panelChoice').textContent=select.selectedOptions[0].textContent;
 el('panelConfirm').showModal();
}
function finishPanelChoice(accept){
 const choice=pendingChoice;pendingChoice=null;
 el('panelConfirm').close();
 if(!choice||!accept||protectedAction||choice.peer!==tx||choice.board!==activeBoard()||
    choice.id!==(tx?reportedPanel:offlinePanel))return restorePanelChoice();
 if(choice.resetJD&&choice.value==='108'){
  el('trialSelect').value='';el('nativeMode').value='0';rememberJD();panelUI();return;
 }
 return selectPanel(choice.value).finally(()=>{
  if(!pendingChoice&&!panelRequest&&choice.peer===tx)restorePanelChoice();
 });
}
function selectPanel(id){const requested=Number(id);
 if(id===''||!boardAllows(requested)){addLog('驱动不属于当前板型，未切换');return Promise.resolve();}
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
 if(reportedPanel!==requested)throw Error('设备回读型号不一致');if(deviceVer>=226){const state=await statusInk();checkAction();confirmedView=[state.getUint8(1),state.getUint8(2)];paintDisplay();}await refreshExtra();panelUI();addLog('设备已确认驱动：'+label);
},{prepare:false}).finally(()=>{
  if(panelRequest===request){panelRequest=null;panelUI();}
 });
}
const nativeRGB={black:[0,0,0],white:[255,255,255],red:[255,0,0],yellow:[255,255,0],green:[0,180,0],blue:[0,0,255],orange:[255,128,0],dark:[85,85,85],light:[170,170,170]};
function nPack(id,v,rgba){
 if(v===4)throw Error('22 色请使用整屏直传');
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
function nativeAction(action,k){
 const id=reportedPanel,v=galleryVariant();
 if(!Number.isInteger(k)||k<0||!id||v===4||!['show','delete'].includes(action))return;
 if(action==='delete'&&!confirm('擦除槽位 '+(k+1)+'？'))return;
 return exclusive(async()=>{
  if(id!==reportedPanel)throw Error('屏型已切换');
  await writeInk([action==='show'?0x5c:0x5d,v,k]);
  if(action==='show')acceptPicture();
  await waitPanel();
  if(action==='delete'){try{localStorage.removeItem(nativeCacheKey(id,v,k));}catch{}await refreshExtra();}
  addLog(action==='show'?'图片刷新完成':'槽位已删除');
 },action==='show'?pictureView():{});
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
async function streamPanelBands(id,v,data){
 const xl=id===56||id===105,band=xl?24000:24576,passes=v===1||(xl&&(deviceVer===288||(id===56&&deviceVer>=290)))?2:1;
 if(id!==reportedPanel||data.length!==(xl?960*672/(v?2:4):211968))throw Error('分段传图尺寸或驱动不匹配');
 const s=await statusInk(),step=Math.min(240,s.getUint16(12,true)-4);
 if(step<3)throw Error('ATT 有效载荷过小');
 photoBegin();const crc=crc32(data),start=performance.now(),total=data.length*passes,session=tx,progress=progressLog();
 let fast=!!fastInk?.writeValueWithoutResponse,active=false,air=0,count=0;
 const cursor=async()=>{checkAction();const q=await statusInk();checkAction();if(q.byteLength!==20||(deviceVer>=303&&q.getUint8(19)>=27&&q.getUint8(19)!==255))throw Error('设备已退出分窗传图（状态 '+q.getUint8(5)+'）');
  return q.getUint8(17)|q.getUint8(18)<<8|q.getUint8(19)<<16;};
 try{
  await writeInk([0x55,v,253,crc&255,crc>>>8&255,crc>>>16&255,crc>>>24]);active=true;
  addLog((xl?'9.7':'3.98')+(v?' 七色':' 四色')+(passes===2?' · 双阶段':' · 单阶段')+'分窗直传 · 不占图片槽');
  for(let pass=0;pass<passes;pass++)for(let off=0;off<data.length;off+=band){
   const base=pass*data.length+off,b=data.subarray(off,off+band),end=base+b.length;
   const until=performance.now()+120000;
   for(;;){const x=await cursor();if(x===base)break;if(x!==0xffffff||performance.now()>until)throw Error('等待面板接收下一段失败');await actionDelay(30);}
   let skip=0;
   for(;;){
    try{
     const plan=planPackets(b.subarray(skip),step,true);
     for(const rec of plan.packets){checkAction();const pos=base+skip+rec.off,op=plan.op===0x45?0x5f:0x5a;
      const pkt=Uint8Array.from([op,pos&255,pos>>>8&255,pos>>>16,...rec.b]);count++;air+=rec.b.length;
      if(fast&&count%48)await fastInk.writeValueWithoutResponse(pkt);else await writeInk(pkt);
      if(!(count%32))progress('阶段 '+(pass+1)+'/'+passes+' · '+photoStats(start,pos,total,air,count));
     }
     const c=crc32(b);await writeInk([0x57,end&255,end>>>8&255,end>>>16,c&255,c>>>8&255,c>>>16&255,c>>>24]);break;
    }catch(e){checkAction();if(!fast||tx!==session)throw e;const x=await cursor();if(x<base||x>=end)throw e;fast=false;skip=x-base;addLog('续传当前分段 · 可靠写入');}
   }
   progress('阶段 '+(pass+1)+'/'+passes+' · '+photoStats(start,end,total,air,count));
  }
  acceptPicture();photoWait(true);await waitPanel();checkAction();active=false;addLog('图片刷新完成 · '+transferStats(start,total,total,air,count));
 }catch(e){if(active&&running===sequence&&tx===session&&dev?.gatt.connected)try{await writeInk([0x67]);}catch{}throw e;}
}
async function nativeTransfer(action,v,k,data){
  photoBegin();addLog('开始原生传图 · '+readKB(data.length)+' KB');const progress=progressLog();
  if(deviceVer>=207)return bulkNative(action,v,k,data,progress);
  const begin=performance.now();let summary='';
  checkAction();const crc=crc32(data),status=await statusInk();
  const step=Math.min(240,Math.max(1,status.getUint16(12,true)-4));let active=false;
  try{await writeInk([0x59,v,k,crc&255,crc>>>8&255,crc>>>16&255,crc>>>24]);active=true;await waitPanel();
   for(let off=0,last=begin;off<data.length;off+=step){await writeInk([0x5a,off&255,off>>8&255,off>>16,...data.subarray(off,off+step)]);
    const done=Math.min(off+step,data.length);if(done===data.length||performance.now()-last>=150){last=performance.now();summary=photoStats(begin,done,data.length,done,Math.ceil(done/step),Math.ceil(data.length/step));progress('原生图写入 '+summary);}}
   await writeInk([0x5b,action==='send'?1:0]);active=false;await finishNative(action,begin,' · '+summary);
  }catch(e){if(active&&dev?.gatt.connected)try{await writeInk([0x44]);}catch{}throw e;}

}

// V207: a decoded window fits the OM6626 shared frame. Control packets are
// acknowledged; only data packets may use the ordered ATT command lane.
async function finishNative(action,begin,detail=''){
 const sent=performance.now(),show=action==='send';
 if(show)acceptPicture();else checkAction();photoWait(show);
 addLog('原生传输完成'+detail+' · 传输 '+((sent-begin)/1000).toFixed(2)+' s（含暂存）');
 await waitPanel();
 const seconds=((performance.now()-sent)/1000).toFixed(2);
 await refreshExtra();checkAction();addLog((show?'图片刷新完成 · 刷屏 ':'图片已存入槽位 · 校验 ')+seconds+' s');
}
async function bulkNative(action,v,k,data,progress=progressLog()){
 photoBegin();const session=tx,crc=crc32(data),s=await statusInk();
 const step=Math.min(240,s.getUint16(12,true)-4);
 if(step<3)throw Error('ATT 有效载荷过小');
 const windows=[];
 for(let off=0;off<data.length;off+=30000){
  const bytes=data.subarray(off,off+30000);
  windows.push({off,end:off+bytes.length,plan:planPackets(bytes,step,true)});
 }
 let fast=typeof fastInk?.writeValueWithoutResponse==='function',started=false;
 const begin=performance.now();const timing=imageWriteTiming();let air=0,count=0,lastLog=begin,radioMs=0;
 try{
  for(;;){
   checkAction();const header=[0x55,v,k,crc&255,crc>>>8&255,crc>>>16&255,crc>>>24];
   if(k===254)header.push(data.length&255,data.length>>>8);
   await writeInk(header);started=true;
   if(k<254){
    try{await waitPanel(false,12);}
    catch(e){if(v===6&&e.message.endsWith('错误 6'))throw Error('图库空闲块不足，每图需要 '+galleryBlocks(reportedPanel,6)+' 块');if(v===4&&e.message.endsWith('错误 6'))throw Error('外置 Flash 空闲块不足，需 '+Math.ceil(data.length/32512)+' 块，未覆盖已有图片');throw e;}
   }
   try{
    for(const {off,end,plan} of windows){
     const burst=performance.now();
     for(const [idx,rec] of plan.packets.entries()){
      checkAction();const pos=off+rec.off;
      const p=Uint8Array.from([plan.op===0x45?0x5f:0x5a,pos&255,pos>>>8&255,pos>>>16,...rec.b]);
      count++;
      const quick=fast&&count%48!==0,at=performance.now();
      if(quick)await fastInk.writeValueWithoutResponse(p);else await writeInk(p);
      timing.record(quick,at);
      air+=rec.b.length;const done=off+(plan.packets[idx+1]?.off??(end-off));
      if(done===data.length||performance.now()-lastLog>=150){lastLog=performance.now();progress('BLE '+photoStats(burst-radioMs,done,data.length,air,count));}
     }
     radioMs+=performance.now()-burst;
     if(k<254){await writeInk([0x57,end&255,end>>>8&255,end>>>16]);await waitPanel(false,12);}

    }
    await writeInk([0x5b,action==='send'?1:0]);started=false;
    if(v===4||v===5)addLog('整图已传完 · 设备校验后本地执行三次整屏刷新，请等待完成');
    break;
   }catch(e){checkAction();if(!fast||tx!==session||!dev?.gatt.connected)throw e;
    await writeInk([0x44]);fast=false;addLog('快速写入未完整接收，改用可靠写入重传');}
  }
  timing.report();
  await finishNative(action,begin,' · BLE '+readKB(air)+' KB · '+transferStats(performance.now()-radioMs,data.length,data.length,air,count)+' · 准备及暂存 '+((performance.now()-begin-radioMs)/1000).toFixed(2)+' s');
 }catch(e){if(started&&tx===session&&dev?.gatt.connected)try{await writeInk([0x44]);}catch{}throw e;}
}
