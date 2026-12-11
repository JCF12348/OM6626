/* V220 optical trial, ID 41 only. Keep the raw photograph; never quantize a seven-ink preview. */
'use strict';
const omInk22=(()=>{
const samples=[[15,151,26,21],[29,143,154,154],[30,105,121,128],[31,103,119,127],[32,89,108,116],[33,84,102,113],[34,80,99,109],[35,77,96,107],[36,177,96,16],[37,185,144,120],[38,182,107,92],[39,181,75,27],[40,179,70,27],[41,177,67,27],[42,175,67,27],[43,131,124,81],[44,125,108,71],[45,126,106,67],[46,123,100,58],[47,123,96,53],[48,123,92,47],[49,122,88,44]];
const anchors=[[0,24,27,27],[1,238,238,231],[2,226,164,9]];
const palette=[...anchors,...samples],valid=new Set(palette.map(v=>v[0]));
const linear=Array.from({length:256},(_,n)=>{const s=n/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
function lab(r,g,b){
 const R=linear[r],G=linear[g],B=linear[b], f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
 const x=f((.4124564*R+.3575761*G+.1804375*B)/.95047),y=f(.2126729*R+.7151522*G+.072175*B),z=f((.0193339*R+.119192*G+.9503041*B)/1.08883);
 return [116*y-16,500*(x-y),200*(y-z)];
}
const refs=palette.map(([k,r,g,b])=>[k,...lab(r,g,b)]);
function encode(rgba,w,h){
 if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w*h*4!==rgba.length)throw RangeError('geometry');
 const out=new Uint8Array(w*h),cache=new Map();
 for(let p=0;p<out.length;p++){const i=4*p,alpha=rgba[i+3]/255,ch=c=>Math.round(255+(rgba[i+c]-255)*alpha);
 const r=ch(0),g=ch(1),b=ch(2),key=r*65536+g*256+b;let id=cache.get(key);
 if(id===undefined){const [l,a,z]=lab(r,g,b);let best=Infinity;
 for(const [k,L,A,Z] of refs){const d=(l-L)**2+(a-A)**2+(z-Z)**2;if(d<best){best=d;id=k;}}
 if(cache.size<65536)cache.set(key,id);}
 out[p]=id;
 }return out;
}

// Local waveform can vary across rectangles, but not between pixels in one rectangle.
// Choose disjoint aligned rectangles by the reduction in Lab squared error.
const row=id=>id===0?0:id===1?1:id===2?3:id===15?2:4+Math.floor((id-29)/7);
const tables=Array.from({length:7},(_,c)=>refs.map(([id,L,A,B])=>{
 let cost=Infinity,ink=-1;
 for(const [k,l,a,b] of refs){
  if(k>2&&(k-1)%7!==c)continue;
  const d=(L-l)**2+(A-a)**2+(B-b)**2;
  if(d<cost){cost=d;ink=k;}
 }
 return {cost,ink};
}));
const idx=Object.fromEntries(refs.map(([id],i)=>[id,i]));
function plan(rgba,w,h,budget=28){
 if(w%4||h%4||!Number.isInteger(budget)||budget<1||budget>64)throw Error('分窗尺寸错误');
 const ids=encode(rgba,w,h),W=w/4,H=h/4,S=W+1;
 const sums=Array.from({length:7},()=>new Float64Array(S*(H+1)));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=idx[ids[y*w+x]],off=((y>>2)+1)*S+(x>>2)+1;
  for(let c=0;c<7;c++)sums[c][off]+=tables[c][k].cost;
 }
 for(const s of sums)for(let y=1;y<=H;y++){let a=0;for(let x=1;x<=W;x++){
  const i=y*S+x;a+=s[i];s[i]=a+s[i-S];
 }}
 function rect(x,y,r,b){
  let cost=Infinity,col=0;
  sums.forEach((s,c)=>{const d=s[b*S+r]-s[y*S+r]-s[b*S+x]+s[y*S+x];if(d<cost-1e-6){cost=d;col=c;}});
  return {x,y,r,b,col,cost,area:(r-x)*(b-y)*16};
 }
 function split(q){
  const {x,y,r,b}=q;let best=null,score=Infinity;
  function test(a,z){
   const biggest=Math.max(a.area,z.area);
   // Oversize windows always shrink substantially, even on a uniform image.
   if(q.area>60000&&biggest>q.area*.76)return;
   const n=a.cost+z.cost+1e-8*biggest;
   if(n<score){score=n;best=[a,z];}
  }
  for(let i=x+1;i<r;i++)test(rect(x,y,i,b),rect(i,y,r,b));
  for(let j=y+1;j<b;j++)test(rect(x,y,r,j),rect(x,j,r,b));
  q.children=best;q.gain=best?q.cost-score:-Infinity;return q;
 }
 const list=[split(rect(0,0,W,H))];
 for(;;){
  let pos=-1,key=-Infinity;
  for(let i=0;i<list.length;i++){
   const q=list[i],priority=q.area>60000?1e15+q.area:q.gain;
   if(q.children&&priority>key&&(q.area>60000||(list.length<budget&&q.gain>1e-5))){key=priority;pos=i;}
  }
  if(pos<0)break;
  list.splice(pos,1,...list[pos].children.map(split));
 }
 // Reserve real source occurrences of rare samples before choosing the remaining
 // windows. Never introduce a colored pixel just to inflate a palette count.
 const hist=list.map(q=>{
  const h=new Uint32Array(50);
  for(let y=q.y*4;y<q.b*4;y++)for(let x=q.x*4;x<q.r*4;x++)h[ids[y*w+x]]++;
  return h;
 });
 const available=new Set(samples.map(a=>a[0]).filter(n=>hist.some(h=>h[n])));
 const todo=new Set(available),fixed=new Set();
 while(todo.size){
  let choice=null;
  for(const k of todo){
   const c=(k-1)%7,options=[];
   for(let j=0;j<list.length;j++)if(!fixed.has(j)&&hist[j][k]){
    const q=list[j],s=sums[c],d=s[q.b*S+q.r]-s[q.y*S+q.r]-s[q.b*S+q.x]+s[q.y*S+q.x];
    let gain=0;for(const n of todo)if((n-1)%7===c&&hist[j][n])gain++;
    options.push({j,c,gain,penalty:(Math.max(0,d-q.cost)+1)/gain});
   }
   options.sort((a,b)=>b.gain-a.gain||a.penalty-b.penalty);
   if(options.length&&(!choice||options.length<choice.count||
      (options.length===choice.count&&options[0].penalty<choice.penalty)))choice={...options[0],count:options.length};
  }
  if(!choice)break;
  const {j,c}=choice;fixed.add(j);list[j].col=c;
  for(const k of todo)if((k-1)%7===c&&hist[j][k])todo.delete(k);
 }
 const used=new Set(),wanted=new Set(ids);let same=0;
 const windows=list.map(q=>{
  const x=q.x*4,y=q.y*4,width=(q.r-q.x)*4,height=(q.b-q.y)*4,data=new Uint8Array(width*height/2);
  for(let j=0,n=0;j<height;j++)for(let i=0;i<width;i++,n++){
   const id=ids[(y+j)*w+x+i],ink=tables[q.col][idx[id]].ink;used.add(ink);
   if(ink===id)same++;data[n>>1]|=row(ink)<<(n%2?0:4);
  }
  return {x,y,width,height,col:q.col,data};
 });
 return {windows,used:[...used],wanted:[...wanted],same};
}
return {plan,samples,anchors};
})();
if(typeof module==='object'&&module.exports)module.exports=omInk22;
async function sendInk22Photo(){
 const input=el('ink22File'),file=input.files[0];if(!file){input.click();return;}
 if(!tx||reportedPanel!==41||deviceVer<220)return;
 return exclusive(async()=>{
  const im=await createImageBitmap(file),w=960,h=672,cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const ct=cv.getContext('2d');try{
   ct.fillStyle='white';ct.fillRect(0,0,w,h);const z=Math.min(w/im.width,h/im.height);
   ct.drawImage(im,(w-im.width*z)/2,(h-im.height*z)/2,im.width*z,im.height*z);
  }finally{im.close();}
  checkAction();const rgba=ct.getImageData(0,0,w,h).data;stampInkName(rgba,w,h);const p=omInk22.plan(rgba,w,h);
  const inks=a=>a.filter(n=>n>2).length;
  addLog('分窗编码：原图匹配 '+inks(p.wanted)+' 个校色样本，实际发送 '+inks(p.used)+' 个（另计基准色）；'+(100*p.same/(w*h)).toFixed(1)+'% 像素保持首选编号');
  const s=await statusInk(),mtu=Math.min(240,s.getUint16(12,true)-4),progress=progressLog();
  if(mtu<3)throw Error('ATT 长度过小');
  let count=0,bytes=0,radio=0,session=tx,pending=false;
  try{for(const [i,q] of p.windows.entries()){
   checkAction();if(reportedPanel!==41)throw Error('驱动已切换');
   const start=performance.now(),crc=crc32(q.data),u16=n=>[n&255,n>>>8];
   await writeInk([0x55,3,252,crc&255,crc>>>8&255,crc>>>16&255,crc>>>24,...u16(q.x),...u16(q.y),...u16(q.width),...u16(q.height),q.col]);
   pending=true;const plan=planPackets(q.data,mtu,true);
   for(const rec of plan.packets){
    checkAction();const off=rec.off,pkt=Uint8Array.from([plan.op===0x45?0x5f:0x5a,off&255,off>>>8&255,off>>>16,...rec.b]);
    // A missing packet must never trigger a partial waveform.
    await writeInk(pkt);count++;bytes+=rec.b.length;
   }
   await writeInk([0x5b,1]);pending=false;radio+=performance.now()-start;
   progress('分窗 '+(i+1)+'/'+p.windows.length+' 刷新中 · '+Math.round(i*100/p.windows.length)+'% · '+count+' 包 · BLE '+(bytes/Math.max(1,radio)*1000/1000).toFixed(1)+' KB/s');
   await waitPanel();
  }}catch(e){if(pending&&tx===session&&running===sequence)try{await writeInk([0x44]);}catch{}throw e;}
  acceptPicture();addLog('分窗刷新完成 · 100% · '+count+' 包 · 未追加全屏刷新');
 },pictureView());
}
