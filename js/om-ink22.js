/* V220 legacy ID 41 calibration; V292 three full-screen passes. Keep the raw photograph; never quantize a seven-ink preview. */
'use strict';
function createInk22(){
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
// V292 candidates. The 49-cell measurements were made with different PLLs,
// NOT measured RGB values for these full-glass triplets. Keep the mapping
// in the upload so a new optical calibration needs no firmware reflash.
// Order: first drive, finish, finish. 1 is the low-change finishing lane.
// Editing RGBs used for both nearest-ink selection and canvas rendering.
// Not measured reflectance. Each position keeps its original wire triplet.
const colors=[
 ['101',0,0,0],['111',255,255,255],['211',255,218,0],['311',243,24,19],
 ['121',195,205,211],['123',155,172,185],['131',111,133,152],['133',76,102,130],
 ['132',46,65,86],['011',238,114,45],['012',242,186,150],['013',226,129,113],
 ['031',89,86,76],['021',163,141,91],['023',143,114,64],['221',110,116,66],
 ['321',166,103,51],['331',94,76,65],['231',48,50,45],['312',233,76,27],
 ['313',205,47,21],['212',245,149,18]
];
// 400x300: estimate relative tones from the 8x8 photo, cross-checked
// against the 6x4 chart. 06/07 are brown, not light skin. 62/58 are
// near-neutral highlights; reserve 05 for orange and 57 for shaded skin.
// Relative estimates from DF43 8x8 cell medians (00 black, 21 white).
// Blend with previous estimates to limit exposure/glare bias. Codes stay fixed.
const panel420=colors.slice(0,4).concat([
 [25,169,188,200],[22,157,181,198],[30,148,167,186],[29,72,84,103],
 [23,55,70,85],[5,226,69,17],[62,161,152,142],[58,144,129,105],
 [18,160,165,181],[10,140,140,137],[11,85,85,84],[41,110,104,60],
 [57,169,86,33],[55,108,69,55],[15,63,64,62],[54,152,84,39],
 [61,118,64,44],[9,142,102,58]
].map(([k,...rgb])=>[k.toString(4).padStart(3,'0'),...rgb]));
const codesFor=inks=>inks.map(c=>parseInt(c[0],4));
// V299: distinct JD79651 intermediate inks. Keep the four primaries common.
const jd213=colors.slice(0,4).concat([
 [72,89,130],[170,186,204],[36,40,56],[249,184,163],[117,96,103],
 [234,76,28],[249,123,30],[214,49,28],[255,219,134],[255,194,57],
 [255,193,12],[201,137,27],[210,151,80],[118,25,28],[76,18,22],
 [166,25,24],[200,77,26],[133,86,26]
].map((rgb,i)=>[colors[i+4][0],...rgb]));
function inksFor(id,version=typeof tx!=='undefined'&&tx?deviceVer:Infinity){
 if(id===108)return version>=299?jd213:colors;
 if([66,71,72,91,107].includes(id))return panel420;
 if(typeof inkPanels!=='undefined'&&inkPanels[id]?.[1]===400&&inkPanels[id][2]===300&&inkPanels[id][3]==='BWRY')return panel420;
 return colors;
}
const kernels={
 floydSteinberg:[16,7,0,0,3,5,1,0,0,0,0,0,0],
 atkinson:[8,1,1,0,1,1,1,0,0,0,1,0,0],
 stucki:[42,8,4,2,4,8,4,2,1,2,4,2,1],
 jarvis:[48,7,5,3,5,7,5,3,1,3,5,3,1]
};
const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const fraction420=t=>Math.min(1,Math.max(0,t));
// The channel order belongs to the existing wire palette. These families
// constrain candidate pairs only; no firmware colour codes are reassigned.
const perceptualModes=Object.freeze({inkPair:'智能混色',inkSoft:'低颗粒',inkFine:'高细节'});
// Quantize against the complete wire palette. For photos use source hue
// as a soft prior, never as a rule that removes candidate inks.
function photo22(rgba,w,h,settings,inks){
 const alg=settings.alg||'floydSteinberg',strength=Math.max(0,Math.min(5,settings.strength??1));
 const soft=alg==='inkSoft',fine=alg==='inkFine',adaptive=alg==='inkAdaptive';
 const perceptual=adaptive||fine||soft||alg==='inkPair';
 const kernel=perceptual?kernels.floydSteinberg:kernels[alg];
 const map=settings.studioMap,tune=settings.studio;
 const source=settings.original&&(!settings.filter||settings.filter==='none')?settings.original:null;
 const indices=new Uint8Array(w*h),preview=new Uint8ClampedArray(rgba.length);
 const errors=new Float32Array(9*w),taps=[];
 if(kernel&&strength)for(let i=1;i<kernel.length;i++)if(kernel[i])
  taps.push([i<3?i:(i-3)%5-2,i<3?0:i<8?1:2,kernel[i]/kernel[0]]);
 const clip=v=>Math.max(-96,Math.min(96,v));
 const luma=(a,i)=>.299*a[i]+.587*a[i+1]+.114*a[i+2];
 const calibrated=inks===panel420&&source&&settings.saturation!==0;
 const swatches=inks.map(([,r,g,b])=>[r,g,b,.299*r+.587*g+.114*b,r-g,g-b]);
 for(let y=0;y<h;y++){
  const dir=y&1?-1:1;
  for(let x=dir>0?0:w-1;x>=0&&x<w;x+=dir){
   const p=y*w+x,i=4*p,j=(y%3*w+x)*3,alpha=rgba[i+3]/255;
   const R=255+(rgba[i]-255)*alpha,G=255+(rgba[i+1]-255)*alpha,B=255+(rgba[i+2]-255)*alpha;
   const paper=Math.min(R,G,B)>=251,black=Math.max(R,G,B)<=6;
   const src=source&&source[i+3]===255?source:rgba;
   const rg=src[i]-src[i+1],gb=src[i+1]-src[i+2];
   const warm=settings.saturation===0?0:fraction420(rg/32)*fraction420(gb/22)*fraction420((src[i+2]-30)/65);
   const skin=map?map.mask[p]/255:warm;
   const Y=.299*R+.587*G+.114*B;
   // Low-chroma highlights cannot absorb saturated ink without visible
   // coloured flecks. Prefer quieter neighbours, still scoring all inks.
   const pale=source&&alpha===1?fraction420((Y-125)/62)*fraction420((140-Math.max(Math.abs(rg),Math.abs(gb),Math.abs(rg+gb)))/95):0;
   let detail=0,edge=0;
   if(source&&alpha===1&&(perceptual||B>=R-5)){
    const original=luma(src,i);
    let sum=0,n=0;
    for(let k=0;k<4;k++){
     if((!k&&!x)||(k===1&&x===w-1)||(k===2&&!y)||(k===3&&y===h-1))continue;
     const q=i+(k===0?-4:k===1?4:k===2?-4*w:4*w);
     const d=original-luma(src,q);
     edge=Math.max(edge,Math.abs(d));
     if(Math.abs(d)<42){sum+=d;n++;}
    }
    const gain=fine?1.25:soft ? .24:adaptive ? .7:.48;
    detail=(n?sum/n:0)*gain*(1-.5*skin);
   }
   // Guard light warm gradients, not saturated yellow, red or shadows.
   const cream=calibrated&&alpha===1?fraction420((Y-125)/60)*fraction420((B-35)/75)*
    fraction420((R-B-6)/29)*fraction420((G-B+5)/19)*fraction420((R-G+8)/19):0;
   const amount=(map?map.scale[p]:1)*strength;
   const extra=Math.max(0,amount-1);
   const noise=alg==='bayer'?(bayer[(y&3)*4+(x&3)]-7.5)*5*amount:
    kernel&&extra?(((52.9829189*((.06711056*x+.00583715*y)%1))%1)-.5)*extra*13:0;
   // Roll off contrast in pale highlights before clipped channels turn
   // cream to white. Leave brightness, studio adjustments and paper intact.
   const shoulder=settings.saturation===0?0:pale*Math.max(0,Math.min(.26,(settings.contrast??1)-1))*.85;
   const r=R+errors[j]+detail-shoulder*(src[i]-128);
   const g=G+errors[j+1]+detail-shoulder*(src[i+1]-128);
   const b=B+errors[j+2]+detail-shoulder*(src[i+2]-128);
   errors[j]=errors[j+1]=errors[j+2]=0;
   // Deterministic threshold jitter breaks up recurring error-diffusion
   // patterns without injecting that noise into the next pixel.
   const jitter=cream&&kernel&&amount?(((52.9829189*((.06711056*x+.00583715*y)%1))%1)-.5)*9*cream*Math.min(1,amount):0;
   const light=.299*r+.587*g+.114*b+noise+jitter;
   const prior=(perceptual ? .12:.055)+.055*pale;
   const chromaWeight=perceptual ? .26:.15;
   let best=Infinity,index=paper?1:0;
   if(!paper&&!black)for(let k=0;k<swatches.length;k++){
    const c=swatches[k],dr=r+noise-c[0],dg=g+noise-c[1],db=b+noise-c[2];
    const dy=light-c[3],u=r-g-c[4],v=g-b-c[5];
    const base=Y-c[3],du=R-G-c[4],dv=G-B-c[5];
    // Prefer similar local colours in smooth regions. A distant ink
    // can still win when accumulated error justifies the contrast.
    const d=.30*dr*dr+.48*dg*dg+.22*db*db+.68*dy*dy+
      chromaWeight*(u*u+v*v)+prior*(base*base+(1+skin)*(du*du+dv*dv));
    // 62/58 are grey-brown on glass. Favor paper and orange over
    // yellow specks in pale fur and skin, but never exclude an ink.
    const score=d+cream*(k===2?4700:k===9?-1000:k===1?-460:
     c[4]<-4||c[5]<-4?5100:k===10||k===11?520:0);
    if(score<best){best=score;index=k;}
   }
   const c=swatches[index];indices[p]=index;
   preview[i]=c[0];preview[i+1]=c[1];preview[i+2]=c[2];preview[i+3]=255;
   if(!taps.length||paper||black||!amount)continue;
   const er=r-c[0],eg=g-c[1],eb=b-c[2],l=.299*er+.587*eg+.114*eb;
   const feedback=Math.min(1,amount)*(soft ? .79:adaptive?1-.19*edge/(edge+24):1);
   const gain=feedback*(tune?.diffusion??50)/50;
   const lum=l*(tune?.luma??50)/50;
   const chroma=(tune?.chroma??50)/50*(1-.05*cream)*(1-.12*skin)*(1-.07*pale)*(soft ? .8:1);
   const a=clip((lum+(er-l)*chroma)*gain),d=clip((lum+(eg-l)*chroma)*gain),z=clip((lum+(eb-l)*chroma)*gain);
   for(const [dx,dy,weight] of taps){
    const xx=x+dir*dx;if(xx<0||xx>=w||y+dy>=h)continue;
    const q=((y+dy)%3*w+xx)*3;
    errors[q]+=a*weight;errors[q+1]+=d*weight;errors[q+2]+=z*weight;
   }
  }
 }
 return {indices,preview};
}
function quantize(rgba,w,h,settings={},inks=colors){
 if(inks.length===22)return photo22(rgba,w,h,settings,inks);
 const alg=settings.alg||'floydSteinberg',adaptive=alg==='inkAdaptive'&&settings.strength!==0,kernel=adaptive?kernels.floydSteinberg:kernels[alg],strength=Math.max(0,Math.min(5,settings.strength??1));
 const map=settings.studioMap,tune=settings.studio;
 // Keep the classic 1.0 kernel. Above unity vary the decision threshold
 // with a zero-mean spatial signal instead of amplifying feedback.
 const extra=0;
 const taps=[];
 if(kernel&&strength)for(let i=1;i<kernel.length;i++)if(kernel[i]){
  taps.push([i<3?i:(i-3)%5-2,i<3?0:i<8?1:2,kernel[i]/kernel[0]*Math.min(1,strength)]);
 }
 // Three signed error rows, serpentine scan. Never diffuse into the source
 // canvas, never quantize an already dithered seven-colour frame.
 const err=new Float32Array(9*w),out=new Uint8Array(w*h),preview=new Uint8ClampedArray(rgba.length);
 const clip=v=>Math.max(-94,Math.min(94,v)),byte=v=>Math.max(0,Math.min(255,v));
 for(let y=0;y<h;y++){
  const dir=y&1?-1:1;
  for(let x=dir>0?0:w-1;x>=0&&x<w;x+=dir){
   const p=y*w+x,i=p*4,j=(y%3*w+x)*3,a=rgba[i+3]/255;
   const R=255+(rgba[i]-255)*a,G=255+(rgba[i+1]-255)*a,B=255+(rgba[i+2]-255)*a;
   const hi=Math.max(R,G,B),lo=Math.min(R,G,B),sat=hi-lo;
   const white=lo>=251,black=hi<=28;
   // Limit chroma diffusion on saturated ink and keep highlights neutral.
   // Warm midtones prefer peach/red over yellow; do not tint neutral paper.
   const warm=R>G&&G>B&&B>65&&R>155?
     Math.min(1,(R-G)/32,(G-B)/16,(B-65)/55,(R-155)/50):0;
   const solid=Math.max(0,Math.min(1,(sat-140)/90));
   let gain=1-.55*solid-.20*warm,lift=0,transition=0;
   if(adaptive){
    // Four axial neighbours: flat fills need no dots, strong edges must
    // not receive a halo. Use the unquantized pixels in both scan directions.
    const y0=.299*R+.587*G+.114*B;
    let edge=0;
    for(let n=0;n<4;n++){
     if((n===0&&!x)||(n===1&&x===w-1)||(n===2&&!y)||(n===3&&y===h-1))continue;
     const q=i+(n===0?-4:n===1?4:n===2?-4*w:4*w);
     edge=Math.max(edge,Math.abs(R-rgba[q]),Math.abs(G-rgba[q+1]),Math.abs(B-rgba[q+2]));
    }
    const ramp=Math.min(1,edge/4),detail=1/(1+edge*edge/3600);
    const skin=R>G&&G>B?Math.min(1,Math.max(0,(B-28)/58),Math.max(0,(G-76)/60),(R-G)/18):0;
    transition=ramp*detail*Math.min(1,strength);
    const level=Math.min(1,Math.max(0,(y0-28)/35));
    gain*=ramp*(.24+.66*detail)*(1-.83*skin)*level*Math.min(1.22,1+.12*(strength-1));
    // A small mid-shadow lift away from outlines; preserve ink black.
    lift=9*level*Math.max(0,1-Math.abs(y0-92)/86)*detail*Math.min(1,strength);
   }
   const amount=map?map.scale[p]:1;
   if(map){
    gain*=amount;
    transition*=amount;
   }
   const noise=extra?((52.9829189*((.06711056*x+.00583715*y)%1))%1)-.5:0;
   const bias=extra?noise*extra*12*gain:adaptive?lift:alg==='bayer'?(bayer[(y&3)*4+(x&3)]-7.5)*6*strength*gain:0;
   if(transition>0&&(inks===panel420||inks===jd213)&&B>R&&B>=G&&hi>60)
    gain*=1+.18*transition;
   const r=byte(R+err[j]*gain+bias),g=byte(G+err[j+1]*gain+bias),b=byte(B+err[j+2]*gain+bias);
   err[j]=err[j+1]=err[j+2]=0;
   let k=white?1:0,best=Infinity;
   if(!white&&!black)for(let t=0;t<inks.length;t++){
    const c=inks[t],dr=r-c[1],dg=g-c[2],db=b-c[3],dy=.3*dr+.59*dg+.11*db;
    const hue=(dr-dg)*(dr-dg)+(dg-db)*(dg-db);
    const d=(.32*dr*dr+.43*dg*dg+.25*db*db+.82*dy*dy+.09*hue)*
      (warm&&c[2]-c[3]>68&&c[1]-c[2]<100?1+2.5*warm:1);
    if(d<best){best=d;k=t;}
   }
   const c=inks[k];out[p]=k;
   preview[i]=c[1];preview[i+1]=c[2];preview[i+2]=c[3];preview[i+3]=255;
   if(!taps.length||white||black)continue;
   // Fade error close to a swatch, preserve luminance ramps outside it.
   const scale=Math.min(1,Math.sqrt(best)/30);
   const offset=extra?bias:0;
   let er=scale*clip(r-offset-c[1]),eg=scale*clip(g-offset-c[2]),eb=scale*clip(b-offset-c[3]);
   if(adaptive){
    // Keep tonal detail without carrying saturated error across skin/sky.
    const l=.299*er+.587*eg+.114*eb;
    er=l+.28*(er-l);eg=l+.28*(eg-l);eb=l+.28*(eb-l);
   }
   if(map){
    const l=.299*er+.587*eg+.114*eb;
    const lum=l*tune.luma/50,ch=tune.chroma/50,k=tune.diffusion/50;
    er=clip((lum+(er-l)*ch)*k);eg=clip((lum+(eg-l)*ch)*k);eb=clip((lum+(eb-l)*ch)*k);
   }
   for(const [dx,dy,weight] of taps){
    const xx=x+dir*dx;if(xx<0||xx>=w||y+dy>=h)continue;
    const t=((y+dy)%3*w+xx)*3;
    err[t]+=er*weight;err[t+1]+=eg*weight;err[t+2]+=eb*weight;
   }
  }
 }
 return {indices:out,preview};
}
function logical(x,y,w,h,id){
 return id===94?(h-1-x)*w+y:id===102?w*h-1-(y*w+x):y*w+x;
}
function pack(p,mask){
 const {id,w,h,indices}=p,W=id===108?128:id===94?h:w,H=id===108?250:id===94?w:h;
 const data=new Uint8Array(32+W*H*5/8);data.set(codesFor(p.inks||inksFor(id)));
 for(let y=0,n=0;y<H;y++)for(let x=0;x<W;x++,n++){
  const j=id===108?x*w+w-1-y:logical(x,y,w,h,id);
  const k=id===108&&x>=122?1:mask?.[4*j+3]?(mask[4*j]?1:0):indices[j];
  const bit=n*5,i=32+(bit>>3),s=bit&7;
  data[i]|=k<<s;if(s>3)data[i+1]|=k>>(8-s);
 }
 return data;
}
function native(rgba,w,h,id,settings){
 if((id===108?w!==250||h!==122:w%8||h%4)||rgba.length!==w*h*4)throw Error('22 色画布尺寸不符');
 const inks=inksFor(id),p={w,h,id,inks,...quantize(rgba,w,h,settings,inks)};
 p.data=pack(p);p.used=new Set(p.indices).size;return p;
}
function chart(w,h,id){
 const inks=inksFor(id),codes=codesFor(inks),data=new Uint8Array(64),preview=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<64;i++)data[i]=logical(i%8,i>>3,8,8,id);
 const W=id===94?h:w,H=id===94?w:h;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const j=logical(x,y,w,h,id)*4,k=data[Math.floor(y*8/H)*8+Math.floor(x*8/W)];
  const c=inks[codes.indexOf(k)],v=222;
  preview[j]=c?c[1]:v;preview[j+1]=c?c[2]:v;preview[j+2]=c?c[3]:v;preview[j+3]=255;
 }
 return {id,w,h,data,inks,preview,chart:true};
}
return {plan,samples,anchors,colors,perceptualModes,palette:inksFor,native,pack,chart,quantize};
}
const omInk22=createInk22();
if(typeof module==='object'&&module.exports)module.exports=omInk22;
let lastInk22=null;
function previewInk22(rgba,w,h,id,settings=getDitherSettings()){
 const p=lastInk22=rgba?omInk22.native(rgba,w,h,id,settings):omInk22.chart(w,h,id);
 return displayInk22(p,w,h);
}
function displayInk22(p,w,h){
 lastInk22=p;
 if(p.chart){
  // Label the browser reference only. The actual panel gets uniform cells.
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const c=cv.getContext('2d');c.putImageData(new ImageData(p.preview,w,h),0,0);
  c.font='bold '+Math.floor(Math.min(w,h)/20)+'px monospace';
  c.textAlign='center';c.textBaseline='middle';
  for(let i=0;i<64;i++){
   const x=(i%8+.5)*w/8,y=((i>>3)+.5)*h/8;
   c.fillStyle=p.preview[4*(Math.floor(y)*w+Math.floor(x))+1]>135?'#202634':'#fff';
   c.fillText(String(i).padStart(2,'0'),x,y);
  }
  p.preview=c.getImageData(0,0,w,h).data;
 }
 el('ink22Note').textContent=(p.inks===omInk22.palette(108,299)?'2.13 专用 · ':p.inks===omInk22.palette(91)?'4.2 校色 · ':'通用多色 · ')+(p.chart?'8×8 · 左上 00 至右下 63，逐行排列。编号仅网页显示，不叠加 SSID。':
  '使用 '+p.used+'/22 个候选色 · 整屏三阶段 · 预览为估色');
 return new ImageData(p.preview,w,h);
}
function sendInk22Canvas(pixels,w,h,id,slot=null){
 if(!tx||!canInk22(id))return addLog('整屏多色需要 213 V293 或 420 V292 以上固件');
 let p=lastInk22;
 if(p&&p.id===id&&p.inks!==omInk22.palette(id))return addLog('设备配色已切换，请重新选择色卡或从原图生成预览');
 if(!p||p.id!==id||p.w!==w||p.h!==h||pixels.some((v,i)=>p.preview[i]!==v)){
  const img=previewInk22(pixels,w,h,id);
  if(canvas.width===w&&canvas.height===h)ctx.putImageData(img,0,0);
  p=lastInk22;
 }
 return exclusive(async()=>{
  if(id!==reportedPanel)throw Error('驱动已切换');
  if(slot!==null){
   if(p.chart)throw Error('校色图仅供直传，请先选择照片');
   if(galleryVariant()!==6||!Number.isInteger(slot)||slot<0||slot>=Math.floor((slotMap?.[1]||0)/galleryBlocks(id,6)))throw Error('当前图库不可用');
   const key=nativeCacheKey(id,6,slot),preview=uploadSlotPreview();
   try{localStorage.removeItem(key);}catch{}
   await nativeTransfer('save',6,slot,p.data);
   try{localStorage.setItem(key,preview);}catch{}
   renderInkSlots();return;
  }
  let data=p.data;
  if(!p.chart&&el('imageNameStamp').checked){
   const mask=new Uint8ClampedArray(w*h*4);
   if(stampInkName(mask,w,h))data=omInk22.pack(p,mask);
  }
  addLog((p.chart?'64 组合校色图':'整屏 22 色 · '+p.used+' 个候选色')+' · '+w+'×'+h+' · 一次上传，校验后设备连续整屏刷新 3 次');
  if(await sendNativeDirect(p.chart?5:4,data))return;
  if(id===108)throw Error('2.13 多色仅支持 RAM 直传');
  await refreshExtra();checkAction();
  const blocks=Math.ceil(data.length/32512);
  addLog('使用 '+blocks+' 个临时空闲块 · 不写入图库');
  await nativeTransfer('send',4,0,data);
 },slot===null?pictureView(p.chart?'64 组合校色图':'整屏多色'):{});
}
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
