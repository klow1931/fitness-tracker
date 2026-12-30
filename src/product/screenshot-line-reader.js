/* Bounded local numeric-line recognition. All training examples synthetic.
 * Reads actual cell pixels in order; cannot verify or write a performed set. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./screenshot-line-model'),require('./screenshot-refined-line-model'),require('./screenshot-wide-line-model'),require('./screenshot-notation-model'));
 else root.LoadnoteScreenshotLines=factory(root.LoadnoteScreenshotLineModel,root.LoadnoteScreenshotRefinedLineModel,root.LoadnoteScreenshotWideLineModel,root.LoadnoteScreenshotNotationModel);
})(globalThis,function(model,refinedModel,wideModel,notationModel){
 'use strict';
 const LABELS='0123456789,.:x+&@/-',NOTATION_LABELS=LABELS+'%abcdefghijklmnopqrstuvwyz',H=16,MAX_W=320,BEAM=12;
 const normalize=value=>String(value??'').trim().toLowerCase().replace(/×/g,'x').replace(/\s+/g,'').replace(/,+$/,'');
 // A reading is never a verified weight. Only numeric notation with
 // corroborating OCR or a distinct physical-glyph path is eligible; protect
 // text, units, percentages, durations and actual effort markers.
 const note=value=>/\b(?:yes|no|skip|lbs?|kg|rpe|bw|bodyweight|hold)\b|[a-z]{3,}|\d\s*@\s*\d|\d\s*%/i.test(String(value||''));
 const valid=value=>/^(?:(?:\d+(?:\.\d+)?(?:[x+&]\d+(?:\.\d+)?)*)|:\d{1,3})(?:,(?:(?:\d+(?:\.\d+)?(?:[x+&]\d+(?:\.\d+)?)*)|:\d{1,3}))*$/.test(normalize(value));
 const punctuation=value=>normalize(value).replace(/[^,.]/g,'');
 const markers=value=>[...new Set(normalize(value).match(/[:x+&]/g)||[])];
 const explicit=value=>String(value||'').match(/(?:\d\s*[x×+&]\s*\d|(?:^|[,\s]):\s*\d)/gi)?.flatMap(markers)||[];
 function eligible(previous,physical,wide){
  if(!previous||[previous,...physical].some(note)||/\b(?:lbs?|kg|rpe|yes|no|skip|bw|drop\s*set|machine|band\s*assist|bodyweight|warmup|hold)\b|\d\s*%/i.test(String(wide||'')))return false;
  return physical.filter(v=>/\d/.test(String(v||''))).length>=2;
 }
 function candidateKind(previous,physical,wide,value){
  if(!eligible(previous,physical,wide)||!valid(value)||normalize(value)===normalize(previous))return '';
  const raw=physical.some(v=>normalize(v)===normalize(value)),m=markers(value);
  // Notation already explicitly visible cannot silently be lost.
  if(markers(previous).some(ch=>!m.includes(ch))||physical.some(v=>explicit(v).some(ch=>!m.includes(ch))))return '';
  if(m.some(ch=>!physical.some(v=>markers(v).includes(ch))))return '';
  // Decimal/commas in a well-formed prior require independent OCR evidence
  // for a different punctuation structure. No program/history inference.
  if(valid(previous)&&punctuation(previous)!==punctuation(value)&&!raw&&!physical.some(v=>punctuation(v)===punctuation(value)))return '';
  return raw?'ocr':'pixel';
 }
 function choose(previous,physical,wide,paths,glyphPaths){
  const p=paths?.[0];if(!p||p.confidence<.92||p.margin<.6)return null;
  const kind=candidateKind(previous,physical,wide,p.text);
  if(!kind)return null;
  if(kind==='pixel'&&!glyphPaths?.slice(0,5).some(v=>v.text===p.text))return null;
  return p.text;
 }
 const percentile=(a,p)=>{a.sort((x,y)=>x-y);const q=(a.length-1)*p,i=Math.floor(q);return a[i]+((a[i+1]??a[i])-a[i])*(q-i);};
 function resize(src,w,h,outW,outH){
  const htmp=new Uint8Array(outW*h),out=new Float32Array(outW*outH);
  function weights(i,from,to){
   const scale=from/to,center=(i+.5)*scale,radius=Math.max(1,scale),values=[];let total=0;
   for(let j=Math.max(0,Math.floor(center-radius+.5));j<Math.min(from,Math.ceil(center+radius+.5));j++){
    const v=Math.max(0,1-Math.abs((j+.5-center)/radius));if(v){values.push([j,v]);total+=v;}
   }
   return values.map(([j,v])=>[j,v/total]);
  }
  const xs=Array.from({length:outW},(_,i)=>weights(i,w,outW)),ys=Array.from({length:outH},(_,i)=>weights(i,h,outH));
  for(let y=0;y<h;y++)for(let x=0;x<outW;x++)htmp[y*outW+x]=Math.round(xs[x].reduce((sum,[j,v])=>sum+src[y*w+j]*v,0));
  for(let y=0;y<outH;y++)for(let x=0;x<outW;x++)out[y*outW+x]=Math.round(ys[y].reduce((sum,[j,v])=>sum+htmp[j*outW+x]*v,0))/255;
  return out;
 }
 function prepare(cell,maxWidth=MAX_W){
  if(!model||!cell?.ink||cell.w<3||cell.w>340||cell.h<5||cell.h>28||cell.gray?.length!==cell.w*cell.h)return null;
  const w=cell.w,h=cell.h,source=Float32Array.from(cell.gray,v=>(255-v)/255);
  // Discard dark vertical table borders when they occupy an entire edge.
  for(const j of new Set([0,1,w-2,w-1]))if(j>=0&&j<w){
   let dark=0;for(let y=0;y<h;y++)if(source[y*w+j]>.27)dark++;
   if(dark>=h-2)for(let y=0;y<h;y++)source[y*w+j]=0;
  }
  let l=w,r=0,t=h,b=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(source[y*w+x]>.24){l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);}
  if(r<=l||b-t<4||b-t>20)return null;
  const shades=[];for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(source[y*w+x]>.18)shades.push(source[y*w+x]);
  const peak=Math.max(.2,percentile(shades,.92)),iw=r-l,ih=b-t,ow=Math.round(iw*H/ih);
  if(ow<2||ow>maxWidth-4)return null;
  const crop=new Uint8Array(iw*ih);
  for(let y=t;y<b;y++)for(let x=l;x<r;x++)crop[(y-t)*iw+x-l]=Math.floor(Math.min(1,source[y*w+x]/peak)*255);
  const pixels=resize(crop,iw,ih,ow,H),out=new Float32Array((ow+4)*H);
  for(let y=0;y<H;y++)out.set(pixels.subarray(y*ow,(y+1)*ow),y*(ow+4)+2);
  return {data:out,w:ow+4,h:H};
 }
 function infer(prepared,layers=model,labels=LABELS){
  let {data,w,h}=prepared;
  for(let k=0;k<layers.length;k++){
   const {input,output,kh,kw,sh,sw,ph,pw,weights,bias}=layers[k];
   const nh=Math.floor((h+2*ph-kh)/sh)+1,nw=Math.floor((w+2*pw-kw)/sw)+1,plane=nh*nw,priorPlane=h*w;
   const out=new Float32Array(output*plane);
   for(let oc=0;oc<output;oc++){
    const off=oc*plane;out.fill(bias[oc],off,off+plane);
    for(let ic=0;ic<input;ic++)for(let ky=0;ky<kh;ky++)for(let kx=0;kx<kw;kx++){
     const weight=weights[((oc*input+ic)*kh+ky)*kw+kx];if(weight===0)continue;
     const y0=Math.max(0,Math.ceil((ph-ky)/sh)),y1=Math.min(nh,Math.floor((h-1+ph-ky)/sh)+1);
     const x0=Math.max(0,Math.ceil((pw-kx)/sw)),x1=Math.min(nw,Math.floor((w-1+pw-kx)/sw)+1);
     for(let y=y0;y<y1;y++){
      let si=ic*priorPlane+(y*sh+ky-ph)*w+x0*sw+kx-pw,di=off+y*nw+x0;
      for(let x=x0;x<x1;x++,si+=sw,di++)out[di]+=data[si]*weight;
     }
    }
   }
   if(k<layers.length-1)for(let j=0;j<out.length;j++)if(out[j]<0)out[j]=0;
   data=out;w=nw;h=nh;
  }
  if(h!==1)return null;
  const frames=[];
  for(let x=0;x<w;x++){
   const vals=Array.from({length:labels.length+1},(_,k)=>data[k*w+x]),m=Math.max(...vals);
   const norm=m+Math.log(vals.reduce((s,v)=>s+Math.exp(v-m),0));frames.push(vals.map(v=>v-norm));
  }
  return frames;
 }
 const sum=(a,b)=>a===-Infinity?b:b===-Infinity?a:Math.max(a,b)+Math.log1p(Math.exp(-Math.abs(a-b)));
 function decode(frames,labels=LABELS){
  let beam=[{text:'',pb:0,pn:-Infinity,score:0}];
  for(const probs of frames){
   const next=new Map();
   function offer(text,pb,pn){
    let cur=next.get(text);if(!cur){cur={text,pb:-Infinity,pn:-Infinity};next.set(text,cur);}
    cur.pb=sum(cur.pb,pb);cur.pn=sum(cur.pn,pn);
   }
   // Keep the best nonblank symbols at each time step; preserve the blank
   // path and repeated-character alignment in standard CTC prefix search.
   const best=probs.map((p,k)=>({p,k})).filter(x=>x.k&&x.p>-11).sort((a,b)=>b.p-a.p).slice(0,6);
   for(const b of beam){
    const total=sum(b.pb,b.pn);
    offer(b.text,total+probs[0],-Infinity);
    const last=b.text.at(-1);
    for(const {p,k} of best){
     const ch=labels[k-1];
     if(ch===last){offer(b.text,-Infinity,b.pn+p);if(b.text.length<60)offer(b.text+ch,-Infinity,b.pb+p);}
     else if(b.text.length<60)offer(b.text+ch,-Infinity,total+p);
    }
   }
   beam=[...next.values()].map(x=>({...x,score:sum(x.pb,x.pn)})).sort((a,b)=>b.score-a.score).slice(0,BEAM);
  }
  return beam.filter(x=>x.text).map((x,i)=>({text:x.text,score:x.score,confidence:Math.exp(x.score/x.text.length),margin:i===0?x.score-(beam[1]?.score??x.score-10):0}));
 }
 function read(cell,layers=model,maxWidth=MAX_W,labels=LABELS){const p=prepare(cell,maxWidth);if(!p||!layers)return null;const frames=infer(p,layers,labels);return frames?decode(frames,labels):null;}

 // Several bounded contrast views of the same physical ink. These are
 // not independent evidence: each accepted view must still agree with
 // a distinct glyph path or unconstrained OCR. If qualified reads
 // disagree, retain the earlier proposal instead.
 function readViews(cell,layers=model,maxWidth=MAX_W,labels=LABELS){
  const base=read(cell,layers,maxWidth,labels);if(!base)return [];
  const {w,h,gray}=cell,ink=Array.from(gray,v=>(255-v)/255);
  const grayFrom=fn=>ink.map((v,i)=>Math.round(255*(1-Math.max(0,Math.min(1,fn(v,i))))));
  const sharp=grayFrom((v,i)=>{
   const x=i%w,y=Math.floor(i/w);let total=0,n=0;
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(x+a>=0&&x+a<w&&y+b>=0&&y+b<h){total+=ink[(y+b)*w+x+a];n++;}
   return v+.45*(v-total/n);
  });
  const darker=grayFrom(v=>v**.80),lighter=grayFrom(v=>v**1.25);
  return [base,read({...cell,gray:sharp},layers,maxWidth,labels),read({...cell,gray:darker},layers,maxWidth,labels),read({...cell,gray:lighter},layers,maxWidth,labels)].filter(p=>p?.length);
 }
 function chooseViews(previous,physical,wide,views,glyphPaths){
  const choices=new Set(views.map(p=>choose(previous,physical,wide,p,glyphPaths)).filter(Boolean));
  return choices.size===1?[...choices][0]:null;
 }
 // A separately initialized, harder-rendered synthetic model may recover
 // uncertain numeric lines. Both model families must support the exact
 // same sequence, with one strong leader and no rival strong leader.
 // Prior accepted line proposals are never replaced by this second pass.
 function readRefinedViews(cell){return refinedModel?readViews(cell,refinedModel):[];}
 function chooseRefinedStrong(previous,physical,wide,base,refined,glyphPaths){
  if(!eligible(previous,physical,wide)||!base?.length||!refined?.length)return null;
  const leaders=views=>views.map(p=>p[0]).filter(p=>p&&p.confidence>=.88&&p.margin>=.55);
  const a=leaders(base),b=leaders(refined);
  const strong=p=>p.confidence>=.94&&p.margin>=1;
  const texts=new Set([...a,...b].filter(strong).map(p=>p.text));
  if(texts.size!==1)return null;
  const value=[...texts][0],kind=candidateKind(previous,physical,wide,value);
  if(!kind)return null;
  if(a.some(p=>p.text!==value)||b.some(p=>p.text!==value))return null;
  const both=a.some(p=>p.text===value)&&b.some(p=>p.text===value);
  const corroborated=kind==='ocr'||glyphPaths?.slice(0,5).some(p=>p.text===value);
  const supports=views=>views.some(p=>p.slice(0,3).some(v=>v.text===value&&v.confidence>=.80));
  return both||corroborated&&supports(base)&&supports(refined)?value:null;
 }
 // A second route requires consistent support over three contrast
 // renderings from each independently trained model. A separate OCR
 // or glyph reading can corroborate a lower-count match. One clear
 // competing shared sequence blocks promotion, including the prior.
 function chooseRefined(previous,physical,wide,base,refined,glyphPaths){
  const strong=chooseRefinedStrong(previous,physical,wide,base,refined,glyphPaths);
  if(strong)return strong;
  if(!eligible(previous,physical,wide)||!base?.length||!refined?.length)return null;
  const votes=views=>{
   const m=new Map();
   for(const path of views){const p=path[0];if(!p||p.confidence<.8||p.margin<.2)continue;
    const v=m.get(p.text)||{count:0,peak:0,margin:0};
    v.count++;v.peak=Math.max(v.peak,p.confidence);v.margin=Math.max(v.margin,p.margin);m.set(p.text,v);
   }
   return m;
  };
  const a=votes(base),b=votes(refined),options=[];
  for(const [text,p] of a){const q=b.get(text);if(!q)continue;
   const kind=candidateKind(previous,physical,wide,text),cor=kind==='ocr'||glyphPaths?.slice(0,5).some(v=>v.text===text);
   if((p.count>=3&&q.count>=3||cor&&p.count>=1&&q.count>=1)&&Math.max(p.peak,q.peak)>=.9&&Math.max(p.margin,q.margin)>=.5)options.push({text,kind});
  }
  return options.length===1&&options[0].kind?options[0].text:null;
 }
 // A wider, separately trained model recognizes the entire cell and
 // can corroborate exact aligned set tokens even when the full beams
 // contain different mistakes. Never infer a missing set or delimiter.
 function readWideViews(cell){return wideModel?readViews(cell,wideModel):[];}
 function readLongViews(cell){return [model,refinedModel,wideModel].map(m=>m?readViews(cell,m,720):[]);}
 function readNotationViews(cell){return notationModel?readViews(cell,notationModel,480,NOTATION_LABELS):[];}
 // A faint, unbroken worksheet rule along the first/last two rows or
 // columns can distort the aspect of the entire physical line. Remove
 // only strips with broadly distributed ink, never internal marks.
 function isolate(cell){
  if(!cell?.ink||cell.w<6||cell.h<6||cell.gray?.length!==cell.w*cell.h)return null;
  const {w,h,gray}=cell;let l=0,r=w,t=0,b=h;
  const edge=(n,at)=>{let dark=0;for(let i=0;i<n;i++)if(255-at(i)>=28)dark++;return dark/n>.69;};
  for(let k=0;k<2;k++){
   if(t<h-5&&w>=12&&edge(w,x=>gray[t*w+x]))t++;
   if(b>t+5&&w>=12&&edge(w,x=>gray[(b-1)*w+x]))b--;
   if(l<w-5&&edge(b-t,y=>gray[(t+y)*w+l]))l++;
   if(r>l+5&&edge(b-t,y=>gray[(t+y)*w+r-1]))r--;
  }
  const data=[];for(let y=t;y<b;y++)for(let x=l;x<r;x++)data.push(gray[y*w+x]);
  return {cell:{ink:true,w:r-l,h:b-t,gray:data},changed:l>0||r<w||t>0||b<h};
 }
 // Some screenshots leave dotted horizontal rules one pixel inside a
 // whitespace margin. Discard only a row of pervasive low-contrast ink
 // spanning the full cell width; preserve nearby punctuation.
 function isolateRuling(cell){
  const base=isolate(cell);if(!base)return null;
  const {w,h,gray}=base.cell;let t=0,b=h;
  const occupied=y=>Array.from({length:w},(_,x)=>255-gray[y*w+x]);
  const blank=y=>occupied(y).filter(v=>v>=28).length/w<=.05;
  const rule=y=>{
   if(w<20)return false;
   const a=occupied(y),dark=a.filter(v=>v>=28).length/w;
   if(dark<.55||dark<.85&&Math.max(...a)>125)return false;
   const size=Math.min(12,Math.floor(w/3));
   for(let i=0;i<size;i++)if(!a.slice(Math.floor(i*w/size),Math.floor((i+1)*w/size)).some(v=>v>=28))return false;
   return true;
  };
  if(h>=8&&rule(0)&&blank(1))t=1;
  else if(h>=8&&blank(0)&&rule(1))t=2;
  if(b-t>=8&&rule(h-1)&&blank(h-2))b=h-1;
  else if(b-t>=8&&blank(h-1)&&rule(h-2))b=h-2;
  if(t===0&&b===h)return {...base,dotted:false};
  return {cell:{ink:true,w,h:b-t,gray:gray.slice(t*w,b*w)},changed:true,dotted:true};
 }
 const withoutRule=value=>normalize(String(value||'').replace(/^\s*[|¦]\s*/,''));
 const textual=value=>/\b(?:yes|no|skip|lb|lbs|kg|rpe|bw|bodyweight|hold|amrap)\b|\d\s*[@%]|[a-z]{3,}/i.test(String(value||''));
 const typedMarker=value=>String(value||'').match(/\b(?:yes|no|skip|lb|lbs|kg|rpe|rir|bw|bodyweight|hold|amrap|sec|secs|min|mins)\b|%|@\s*\d+(?:\.\d+)?|\d\s*[-/]\s*\d/gi)||[];
 const plainCount=v=>{const text=String(v||'').trim().replace(/^\s*[|¦]\s*/,'');return text.split(',').filter(p=>p.trim()).length;};
 const timeHint=scheme=>scheme?.filter(v=>/^\s*\d+\s*[x×]\s*:\s*(?:max|\d{1,3})\s*$/i.test(String(v||''))).length>=2;
 function isolatedCandidate(previous,physical,wide,value,proof,scheme,numeric){
  if(!valid(value)||!previous||normalize(previous)===normalize(value)||!proof?.families)return false;
  const clean=normalize(value),all=[previous,...physical];
  // Never discard units, effort, percentages or a recognized note. A
  // single garbled OCR word can be an artifact but matching notes are not.
  if(all.some(v=>typedMarker(v).length)||textual(previous))return false;
  if(physical.filter(textual).length>=2)return false;
  if(/\b(?:yes|no|skip|lb|lbs|kg|rpe|bw|bodyweight|hold|amrap)\b|@\s*\d/i.test(String(wide||'')))return false;
  if((String(wide||'').match(/\d+(?:\.\d+)?\s*%/g)||[]).some(p=>all.some(v=>(String(v||'').match(/\d+(?:\.\d+)?/g)||[]).includes(p.replace(/\s*%/,'')))))return false;
  const m=markers(clean);
  if(markers(previous).some(ch=>!m.includes(ch))||physical.some(v=>explicit(v).some(ch=>!m.includes(ch))))return false;
  if(m.some(ch=>!physical.some(v=>markers(v).includes(ch)))){if(!(m.length===1&&m[0]===':'&&/^:\d{1,3}(?:,:\d{1,3})+$/.test(clean)&&timeHint(scheme)&&proof.glyph))return false;}
  const shape=valid(previous)&&punctuation(previous)===punctuation(clean);
  const direct=physical.some(v=>withoutRule(v)===clean);
  if(valid(previous)&&(normalize(previous).match(/\./g)||[]).length!==(clean.match(/\./g)||[]).length&&!(direct&&proof.glyph))return false;
  const aligned=physical.filter(v=>plainCount(v)===plainCount(clean)&&/\d/.test(v||'')).length>=2;
  // A geometry repair requires an independent physical reading or three
  // strong concordant models with the previously observed token structure.
  // A malformed prior may have lost commas entirely. Only the
  // *same* observed digit stream in two unconstrained OCR renderings
  // plus a separate glyph sequence with matching token boundaries can
  // corroborate the newly isolated punctuation. No digits are invented.
  const stream=v=>String(v||'').replace(/[^0-9]/g,'');
  const recoveredSeparators=!valid(previous)&&/^\d+(?:,\d+)+$/.test(clean)&&
   physical.filter(v=>/^[\d.,\s]+$/.test(String(v||''))&&stream(v)===stream(clean)).length>=2&&proof.separators;
  if(proof.geometry)return !!(direct||proof.glyph||proof.unanimous&&(aligned||recoveredSeparators));
  // No geometry change: permit stronger corroboration only when the
  // independent glyph/raw OCR agrees or the existing numeric option does.
  return !!(direct||proof.glyph||proof.unanimous&&shape&&aligned&&proof.numeric&&normalize(numeric)===clean);
 }
 function chooseIsolated(previous,physical,wide,families,glyph,geometry,numeric,scheme){
  if(families.length!==3||families.some(v=>!v?.length))return null;
  const maps=families.map(v=>votesFor(v,t=>normalize(t),.89,.5)),choices=[];
  for(const value of new Set(maps.flatMap(m=>[...m.keys()]))){
   const hits=maps.map(m=>m.get(value));
   const independent=!!glyph?.slice(0,5).some(g=>g.text===value&&g.mean>=.85&&g.quality>=-.5);
   const direct=physical.some(v=>withoutRule(v)===value);
   const repeat=hits.filter(x=>x?.count>=2).length;
   const decisive=hits.filter(x=>x?.peak>=.94&&x.margin>=.75).length;
   // When a repaired rule leaves one weak rendering, two strong
   // independently trained models plus an exact glyph path may
   // corroborate a third model's lower-confidence leading sequence.
   const thirdLeader=families.every(f=>f.some(p=>p[0]?.text===value&&p[0].confidence>=.90));
   if(decisive<2||!(hits.every(Boolean)&&repeat>=2||geometry&&direct&&hits.every(Boolean)&&repeat>=1||geometry&&independent&&repeat>=2&&thirdLeader))continue;
   const rival=new Set(maps.flatMap(m=>[...m.keys()]));rival.delete(value);
   if([...rival].some(v=>maps.filter(m=>strong(m.get(v)||{peak:0,margin:0})&&m.get(v).count>=2).length>=2))continue;
   const unanimous=hits.every(h=>h?.count>=2&&h.peak>=.94&&h.margin>=.75);
   const separators=!!glyph?.slice(0,5).some(g=>g.mean>=.85&&g.quality>=-.5&&g.text.replace(/[.]/g,',')===value);
   const proof={value,families:true,geometry:!!geometry,glyph:independent,unanimous,separators,numeric:normalize(numeric)===value};
   if(isolatedCandidate(previous,physical,wide,value,proof,scheme,numeric))choices.push(proof);
  }
  return choices.length===1?choices[0]:null;
 }

 // Open-vocabulary synthetic model reads letters, units and percent signs
 // separately from the numeric-only families. It can corroborate already
 // observed text, never complete an unreadable note.
 const notePrefix=value=>String(value||'').match(/^([A-Za-z][A-Za-z .'-]{2,60})(,\s*|\s+)(?=\d)/);
 const unitList=value=>/^\d+(?:\.\d+)?(?:kg|lbs?)(?:,\d+(?:\.\d+)?(?:kg|lbs?))*$/.test(normalize(value));
 const units=value=>String(value||'').toLowerCase().match(/\b(?:kg|lbs?)\b/g)||[];
 const durationList=value=>/^:\d{1,3}(?:,:\d{1,3})+$/.test(normalize(value));
 const timedScheme=scheme=>scheme?.filter(v=>/^\s*\d+\s*[x×]\s*(?::\s*(?:max|\d{1,3})|max\s*time)\s*$/i.test(String(v||''))).length>=2;
 const pctTokens=value=>String(value||'').match(/\d+(?:\.\d+)?\s*%/g)||[];
 const notationEligible=(previous,physical,scheme)=>{
  if(!previous)return false;
  return !notePrefix(previous)&&!units(previous).length&&([previous,...physical].some(v=>String(v||'').includes('%'))||durationList(previous)||timedScheme(scheme)||physical.filter(v=>/(?:^|[,\s]):\d/.test(v||'')).length>=2);
 };

 const tokenShape=value=>String(value||'').split(',').map(t=>t.trim().replace(/\s+/g,'').length).join(',');
 function anchoredTail(previous,physical){
  const p=notePrefix(previous);if(!p)return null;
  const tail=previous.slice(p[0].length),shape=tokenShape(tail),count=plainCount(tail);
  if(count<2||count>12||[previous,...physical].some(v=>typedMarker(v).length)||/[a-z]{3,}/i.test(tail))return null;
  const aligned=physical.filter(v=>{const q=notePrefix(v);return q&&normalize(q[1])===normalize(p[1])&&plainCount(v.slice(q[0].length))===count&&tokenShape(v.slice(q[0].length))===shape;});
  return aligned.length>=2?{prefix:p[0],tail,shape,count}:null;
 }
 function noteTailCrops(cell,previous,physical){
  const anchor=anchoredTail(previous,physical),z=isolateRuling(cell);if(!anchor||!z)return [];
  const {w,h,gray}=z.cell,{prefix,tail}=anchor;
  const occupied=Array.from({length:w},(_,x)=>{for(let y=0;y<h;y++)if(255-gray[y*w+x]>=52)return true;return false;});
  const gaps=[];let start=-1;
  for(let x=0;x<=w;x++){if(!occupied[x]&&x<w){if(start<0)start=x;}else if(start>=0){if(start>0&&x<w&&x-start>=2)gaps.push([start,x]);start=-1;}}
  const left=occupied.indexOf(true),right=occupied.lastIndexOf(true)+1;if(left<0||right<=left)return [];
  const estimate=left+(right-left)*prefix.length/(prefix.length+tail.length);
  return gaps.filter(([s,e])=>e>left+(right-left)*.15&&s<right-(right-left)*.15).sort((a,b)=>Math.abs((a[0]+a[1])/2-estimate)-Math.abs((b[0]+b[1])/2-estimate)).slice(0,5).map(([s,e])=>{
   const cut=Math.floor((s+e)/2),data=[];for(let y=0;y<h;y++)data.push(...gray.slice(y*w+cut,y*w+right));
   return {cell:{w:right-cut,h,ink:true,gray:data},cut};
  });
 }
 function tailCandidate(previous,physical,wide,value,proof){
  const anchor=anchoredTail(previous,physical);if(!anchor||!proof?.tail||!value.startsWith(anchor.prefix)||normalize(value)===normalize(previous))return false;
  if(typedMarker(wide).length)return false;
  const result=value.slice(anchor.prefix.length);
  // Only recognize the existing numeric portion. Preserve the literal
  // text, punctuation, set boundaries and observed number of glyph slots.
  return /^\d+(?:\.\d+)?(?:,\d+(?:\.\d+)?)+$/.test(result)&&tokenShape(result)===anchor.shape&&
   punctuation(result).replace(/,/g,'')===punctuation(anchor.tail).replace(/,/g,'')&&plainCount(result)===anchor.count&&
   (proof.glyph===true||proof.allViews===true&&proof.full===true);
 }
 function chooseTail(previous,physical,wide,parts,fullFamilies){
  const anchor=anchoredTail(previous,physical);if(!anchor)return null;
  const choices=new Map();
  for(const part of parts){
   const families=part.families;if(families?.length!==3)continue;
   const maps=families.map(f=>votesFor(f,t=>normalize(t),.88,.45));
   for(const t of new Set(maps.flatMap(m=>[...m.keys()]))){
    const h=maps.map(m=>m.get(t));if(h.some(x=>!x)||h.filter(x=>x.count>=2&&x.peak>=.92&&x.margin>=.7).length<3)continue;
    const glyph=!!part.glyph?.slice(0,5).some(g=>g.text===t&&g.mean>=.90&&g.quality>=-.5);
    const allViews=families.every(f=>f.length===4&&f.every(p=>p[0]?.text===t&&p[0].confidence>=.93&&p[0].margin>=.8));
    const project=x=>normalize(x).split(',').slice(-anchor.count).join(',');
    // Confidence of the full numeric-only line is penalized by the
    // already anchored letters. Require unanimous suffix recognition
    // across all twelve views if using it instead of an exact glyph path.
    const full=fullFamilies?.length===3&&fullFamilies.every(f=>f.length===4&&f.every(p=>p[0]?.confidence>=.70&&project(p[0].text)===t));
    const proof={value:anchor.prefix+t,tail:true,glyph,allViews,full};
    if(tailCandidate(previous,physical,wide,proof.value,proof))choices.set(t,proof);
   }
  }
  return choices.size===1?[...choices.values()][0]:null;
 }

 function unitCrops(cell,previous,physical){
  const key=units(previous).join(',');if(!key||physical.filter(x=>units(x).join(',')===key).length<2)return [];
  const candidates=physical.filter(v=>unitList(v)&&units(v).join(',')===key&&normalize(v)!==normalize(previous));
  if(!candidates.length)return [];
  const z=isolateRuling(cell);if(!z)return [];const {w,h,gray}=z.cell;
  const active=Array.from({length:w},(_,x)=>{let sum=0,max=0;for(let y=0;y<h;y++){const d=255-gray[y*w+x];sum+=d;max=Math.max(max,d);}return max>=65&&sum>=90;});
  const runs=[];let start=-1;
  for(let x=0;x<=w;x++){if(active[x]&&start<0)start=x;else if(!active[x]&&start>=0){runs.push([start,x]);start=-1;}}
  const groups=[];for(const [s,e] of runs){if(groups.length&&s-groups.at(-1)[1]<Math.max(2,Math.round(h*.22)))groups.at(-1)[1]=e;else groups.push([s,e]);}
  // No implied units or missing text: there must be a distinct physical
  // numeric group and a separate unit group for every observed entry.
  if(groups.length!==2*units(previous).length||groups.length>24)return [];
  return groups.filter((_,i)=>i%2===0).map(([s,e])=>{let data=[];for(let y=0;y<h;y++)data.push(...gray.slice(y*w+s,y*w+e));return {ink:true,w:e-s,h,gray:data};});
 }
 function unitCandidate(previous,physical,wide,value,proof){
  if(!proof?.unit||!unitList(value)||normalize(previous)===normalize(value)||!physical.some(v=>normalize(v)===normalize(value)))return false;
  const target=units(value).join(',');if(!target||units(previous).join(',')!==target||physical.filter(v=>units(v).join(',')===target).length<2)return false;
  if([previous,...physical,wide].some(v=>String(v||'').includes('%')||/@\s*\d|\d\s*[-/+&x×]\s*\d|(?:^|[,\s]):\d/i.test(v||'')))return false;
  if([previous,...physical].some(v=>units(v).length&&units(v).join(',')!==target||/\b(?:yes|no|skip|rpe|rir|bw|hold|amrap)\b/i.test(v||'')))return false;
  // Restrict the proposal to a directly seen whole cell and corroborate
  // each value independently. Never synthesize or convert a unit.
  return true;
 }
 function chooseUnit(previous,physical,wide,parts){
  if(!parts?.length)return null;const choices=[];
  for(const value of new Set(physical.filter(v=>unitList(v)))){
   const tokens=normalize(value).split(',').map(v=>v.match(/^\d+(?:\.\d+)?/)[0]);
   if(tokens.length!==parts.length)continue;
   const matches=parts.every((part,i)=>{
    const t=tokens[i],maps=part.map(f=>votesFor(f,x=>normalize(x),.80,.4)),hits=maps.map(m=>m.get(t));
    return hits.every(Boolean)&&hits.filter(h=>h.count>=2&&h.peak>=.94&&h.margin>=.75).length>=2&&
     !maps.some(m=>[...m].some(([v,h])=>v!==t&&h.count>=2&&strong(h)));
   });
   const proof={value,unit:true};
   if(matches&&unitCandidate(previous,physical,wide,value,proof))choices.push(proof);
  }
  return choices.length===1?choices[0]:null;
 }
 function notationCandidate(previous,physical,wide,value,proof,scheme){
  if(!previous||!proof?.notation||normalize(previous)===normalize(value))return false;
  const actual=[previous,...physical];
  const known=value=>String(value||'').match(/\b(?:yes|no|skip|rpe|rir|bw|bodyweight|hold|amrap|sec|secs|min|mins)\b|@\s*\d+(?:\.\d+)?|\d\s*[-/]\s*\d/gi)||[];
  if(actual.some(x=>known(x).length)||known(wide).length)return false;
  if(!valid(value)||actual.some(x=>units(x).length||notePrefix(x)||known(x).length||/,[\s]*,/.test(x||'')))return false;
  // A lone damaged percent mark can be rejected only if a reader with
  // a trained percent glyph and the independent numeric/glyph readers
  // agree. Any two actual views, matching number, or meaningful note
  // stops promotion. Earlier originals remain visible for review.
  const percentages=physical.filter(x=>String(x||'').includes('%'));
  if(percentages.length>=2)return false;
  const digits=normalize(value).match(/\d+(?:\.\d+)?/g)||[];
  if([...actual,wide].some(x=>pctTokens(x).some(p=>digits.includes(p.replace(/\s*%/,'')))))return false;
  if(String(previous).includes('%')&&!percentages.some(x=>normalize(x)===normalize(previous)))return false;
  if(actual.some(x=>/[a-z]{3,}/i.test(x||'')))return false;
  const m=markers(value);
  if(markers(previous).some(ch=>!m.includes(ch))||physical.some(x=>explicit(x).some(ch=>!m.includes(ch))))return false;
  if(durationList(value)){
   if(!timedScheme(scheme)&&physical.filter(x=>/(?:^|[,\s]):\d/.test(x||'')).length<2)return false;
   // A scheme corroborates only the visible timing notation, not values or
   // set count. All actual duration digits must come from the four readers.
   const direct=physical.some(v=>{const a=normalize(v),clean=normalize(value);return a.replace(/:/g,'')===clean.replace(/:/g,'')&&a.split(',').length===clean.split(',').length&&
    (clean.match(/:/g)||[]).length-(a.match(/:/g)||[]).length<=1;});
   return proof.numeric===true&&proof.full===true&&(proof.glyph===true||percentages.length===0&&direct&&physical.filter(x=>/(?:^|[,\s]):\d/.test(x||'')).length>=2);
  }
  if(!percentages.length||markers(value).length||m.length||!proof.glyph)return false;
  const wordCount=x=>String(x||'').trim().split(/(?:,\s*|\.\s+|\s+)/).filter(Boolean).length;
  if(valid(previous)&&normalize(previous).includes('.')&&punctuation(previous)!==punctuation(value)){
   // A period followed by a visible gap is a possible broken separator.
   // Keep a normally formatted decimal; require two actual aligned
   // readings of the gap, and the four models plus exact glyph proof.
   if(!/\.\s+\d/.test(previous)||physical.filter(x=>/\.\s+\d/.test(x||'')&&wordCount(x)===plainCount(value)).length<2||normalize(value).includes('.'))return false;
  }
  return proof.numeric===true&&proof.full===true&&physical.filter(x=>!String(x||'').includes('%')&&(plainCount(x)===plainCount(value)||wordCount(x)===plainCount(value))).length>=2;
 }
 function chooseNotation(previous,physical,wide,views,families,glyph,scheme){
  if(!notationEligible(previous,physical,scheme)||!views?.length)return null;
  const leaders=votesFor(views,t=>normalize(t),.85,.45),choices=[];
  for(const [raw,ev]of leaders){
   if(ev.count<2||ev.peak<.92||ev.margin<.75)continue;
   if([...leaders].some(([t,x])=>t!==raw&&x.count>=2&&strong(x)))continue;
   if(!valid(raw))continue;
   const support=families.map(f=>votesFor(f,t=>normalize(t),.89,.45).get(raw));
   const normal=support.every(x=>x)&&support.filter(x=>x.count>=2&&x.peak>=.92).length>=2;
   // One direct unrestricted read may lose a single colon even when
   // every numeric value was correctly read. Require the same comma
   // positions and all original digits, more than one physical colon
   // reading, no explicitly empty set, and a strong leader in all
   // three numeric families plus the independent notation-family vote.
   const timedDirect=durationList(raw)&&!physical.some(v=>/,[\s]*,/.test(v||''))&&
    physical.filter(v=>/(?:^|[,\s]):\d/.test(v||'')).length>=2&&physical.some(v=>{const a=normalize(v);return a.replace(/:/g,'')===raw.replace(/:/g,'')&&a.split(',').length===raw.split(',').length&&
     (raw.match(/:/g)||[]).length-(a.match(/:/g)||[]).length===1;});
   const numeric=normal||timedDirect&&support.every(x=>x?.peak>=.94&&x.margin>=.75);
   const value=raw;
   // An independently segmented glyph alternative can be a little
   // weaker only when all sixteen contrast/model leaders agree at
   // unusually high confidence. Still require exact glyph sequence.
   const allStrong=[...families,views].every(f=>f.length===4&&f.every(p=>p[0]?.text===raw&&p[0].confidence>=.97&&p[0].margin>=1.5));
   const proof={value,notation:true,full:true,numeric,glyph:!!glyph?.slice(0,5).some(x=>x.text===raw&&x.quality>=-.45&&(x.mean>=.90||allStrong&&x.mean>=.82))};
   if(notationCandidate(previous,physical,wide,value,proof,scheme))choices.push(proof);
  }
  return choices.length===1?choices[0]:null;
 }
 function readIsolated(cell,previous,physical,wide,numeric){
  const isolated=isolate(cell);if(!isolated)return null;
  const long=!prepare(isolated.cell)&&!!prepare(isolated.cell,720);
  if(!isolated.changed&&!long&&(!numeric||normalize(numeric)===normalize(previous)))return null;
  if(!previous||textual(previous)||[previous,...physical].some(v=>typedMarker(v).length)||physical.filter(textual).length>=2)return null;
  const families=readLongViews(isolated.cell);
  return {families,cell:isolated.cell,geometry:isolated.changed||long};
 }

 const split=value=>valid(value)?normalize(value).split(','):null;
 const votesFor=(views,project,minimum=.78,margin=.18)=>{
  const out=new Map();
  for(const path of views||[]){
   const p=path[0];if(!p||p.confidence<minimum||p.margin<margin)continue;
   const v=project(p.text);if(!v)continue;
   const o=out.get(v)||{count:0,peak:0,margin:0};
   o.count++;o.peak=Math.max(o.peak,p.confidence);o.margin=Math.max(o.margin,p.margin);out.set(v,o);
  }
  return out;
 };
 function supported(votes,value){return votes.map(v=>v.get(value)).filter(o=>o?.count>=2);}
 function strong(o){return o.peak>=.90&&o.margin>=.5;}
 // A lone OCR outlier can misread an ordinary glyph as an operator.
 // Retain every marker in the current proposal and every explicit marker
 // corroborated by two physical OCR views. A new complete candidate may
 // disregard only a *single* conflicting OCR marker, with exact separate
 // OCR/glyph evidence and agreement from all three model families.
 function relaxedCandidateKind(previous,physical,wide,value,glyphSupported){
  if(!eligible(previous,physical,wide)||!valid(value)||normalize(value)===normalize(previous))return '';
  const raw=physical.some(v=>normalize(v)===normalize(value));
  if(!raw&&!glyphSupported)return '';
  const m=markers(value);
  if(markers(previous).some(ch=>!m.includes(ch))||m.some(ch=>!physical.some(v=>markers(v).includes(ch))))return '';
  for(const ch of ':x+&')if(!m.includes(ch)&&physical.filter(v=>explicit(v).includes(ch)).length>=2)return '';
  return 'corroborated';
 }
 // A full-sheet OCR artifact can resemble a percentage even when
 // independently isolated cell reads are all ordinary numeric text.
 // Do not dismiss any percentage or note seen in the actual cell.
 function wideArtifactEligible(previous,physical,wide){
  if(!valid(previous)||normalize(previous).split(',').length<3||[previous,...physical].some(v=>note(v)||String(v||'').includes('%')))return false;
  if(!/\d\s*%/.test(String(wide||''))||/\b(?:lbs?|kg|rpe|yes|no|skip|bw|drop\s*set|machine|band\s*assist|bodyweight|warmup|hold)\b/i.test(String(wide||'')))return false;
  const percents=String(wide).match(/\d+(?:\.\d+)?\s*%/g)||[];
  // If the percentage's number matches any observed token, it may be a
  // real prescription even when the tiny cell OCR dropped the sign.
  if(percents.length!==1||[previous,...physical].some(v=>String(v||'').match(/\d+(?:\.\d+)?/g)?.includes(percents[0].replace(/\s*%/,''))))return false;
  return physical.filter(v=>/\d/.test(String(v||''))).length>=2&&physical.some(v=>valid(v));
 }
 function wideArtifactCandidate(previous,physical,wide,value,glyphSupported){
  return glyphSupported&&wideArtifactEligible(previous,physical,wide)&&valid(value)&&normalize(previous)!==normalize(value)&&punctuation(previous)===punctuation(value)&&markers(previous).join('')===markers(value).join('')&&physical.every(v=>explicit(v).every(ch=>markers(value).includes(ch)))?'pixel':'';
 }
 function chooseWideArtifact(previous,physical,wide,base,refined,third,glyphPaths){
  if(!wideArtifactEligible(previous,physical,wide))return null;
  const families=[base,refined,third],votes=families.map(f=>votesFor(f,v=>normalize(v),.88,.5)),choices=[];
  for(const value of new Set(votes.flatMap(m=>[...m.keys()]))){
   const sup=supported(votes,value),glyphSupported=!!glyphPaths?.slice(0,3).some(g=>g.text===value&&g.mean>=.92&&g.quality>=-.45);
   if(sup.length!==3||!sup.every(strong))continue;
   const kind=wideArtifactCandidate(previous,physical,wide,value,glyphSupported);
   choices.push({value,glyphSupported,kind});
  }
  if(choices.length!==1||!choices[0].kind)return null;
  return {value:choices[0].value,glyphSupported:true,wideArtifact:true};
 }
 function chooseConsensus(previous,physical,wide,base,refined,third,glyphPaths,schemeReads){
  if(!base?.length||!refined?.length||!third?.length)return null;
  if(!eligible(previous,physical,wide))return chooseWideArtifact(previous,physical,wide,base,refined,third,glyphPaths);
  const families=[base,refined,third],leaders=families.map(x=>votesFor(x,v=>normalize(v)));
  const proposals=new Set(leaders.flatMap(m=>[...m.keys()]));
  const matched=[];
  for(const value of proposals){
   const sup=supported(leaders,value);
   const kind=candidateKind(previous,physical,wide,value);
   const independent=physical.some(v=>normalize(v)===value)||glyphPaths?.slice(0,5).some(p=>p.text===value);
   // A competing consensus includes the prior, not just new candidates.
   if(sup.length===3&&sup.filter(strong).length>=2||sup.length>=2&&sup.some(strong)&&independent)matched.push({value,kind});
  }
  if(matched.length===1&&matched[0].kind)return matched[0].value;
  // When all three model families have a strong leader and at least one
  // family repeats it, independent agreement can outweigh a single
  // family's lower-quality contrast view. No rival two-family consensus.
  if(matched.length<=1){
   const lists=families.map(f=>f.map(p=>p[0]).filter(p=>p?.confidence>=.94&&p.margin>=.65).map(p=>p.text));
   const shared=[...new Set(lists.flat())].filter(t=>lists.every(x=>x.includes(t))&&lists.some(x=>x.filter(y=>y===t).length>=2));
   if(shared.length===1&&candidateKind(previous,physical,wide,shared[0])&&![...new Set(lists.flat())].some(t=>t!==shared[0]&&lists.filter(x=>x.filter(y=>y===t).length>=2).length>=2))return shared[0];
  }
  // The larger model and both older families must read the same complete
  // sequence with confidence, including independent exact OCR/glyph
  // corroboration. A competing consensus blocks this exception.
  if(matched.length<=1){
   const relaxed=families.map(x=>votesFor(x,v=>normalize(v),.85,.45));
   const options=[];
   for(const value of new Set(relaxed.flatMap(m=>[...m.keys()]))){
    const sup=relaxed.map(m=>m.get(value)),all=sup.every(Boolean);
    const glyphSupported=!!glyphPaths?.slice(0,5).some(g=>g.text===value);
    if(!all||sup.filter(v=>v.count>=2).length<2||sup.filter(v=>v.peak>=.94&&v.margin>=.8).length<2)continue;
    const kind=relaxedCandidateKind(previous,physical,wide,value,glyphSupported);
    if(!kind)continue;
    const rival=[...new Set(relaxed.flatMap(m=>[...m.keys()]))].some(v=>v!==value&&relaxed.filter(m=>(m.get(v)?.count||0)>=2&&strong(m.get(v))).length>=2);
    if(!rival)options.push({value,glyphSupported});
   }
   if(options.length===1)return options[0];
  }
  if(matched.length)return null;
  // Aligned set tokens can be read separately by the different model
  // families. Require a valid comma count already corroborated by two
  // real OCR views; forbid count shifts, punctuation changes or lost
  // explicitly observed notation in each individual token.
  const prior=split(previous);if(!prior||prior.length<1||prior.length>12)return null;
  const aligned=physical.map(split).filter(v=>v?.length===prior.length);
  if(aligned.length<2)return null;
  const glyph=(glyphPaths||[]).slice(0,5).map(p=>split(p.text)).filter(v=>v?.length===prior.length);
  const result=prior.slice();
  for(let i=0;i<prior.length;i++){
   const project=value=>{const p=split(value);return p?.length===prior.length?p[i]:'';};
   const sets=families.map(v=>votesFor(v,project));
   const possible=new Set(sets.flatMap(m=>[...m.keys()]));
   const choices=[];
   for(const value of possible){
    const evidence=supported(sets,value),external=aligned.some(p=>p[i]===value)||glyph.some(p=>p[i]===value);
    if((evidence.length===3&&evidence.filter(strong).length>=2||evidence.length>=2&&evidence.some(strong)&&external))choices.push(value);
   }
   // A token can still contain two different damaged digits. If the
   // sequence length and every non-digit position are independently
   // aligned, compare exact digit slots rather than shifting a set.
   if(choices.length===0){
    const mask=v=>v.replace(/\d/g,'#'),shape=mask(prior[i]);
    const alignedTokens=aligned.map(v=>v[i]).filter(v=>mask(v)===shape);
    if(alignedTokens.length<2)continue;
    const glyphTokens=glyph.map(v=>v[i]).filter(v=>mask(v)===shape);
    const digits=[...prior[i]];
    for(let k=0;k<digits.length;k++){
     if(!/\d/.test(digits[k]))continue;
     const projectDigit=value=>{const p=split(value);return p?.length===prior.length&&mask(p[i])===shape?p[i][k]:'';};
     const positions=families.map(v=>votesFor(v,projectDigit));
     const options=[];
     for(const ch of new Set(positions.flatMap(m=>[...m.keys()]))){
      const ev=supported(positions,ch),external=alignedTokens.some(t=>t[k]===ch)||glyphTokens.some(t=>t[k]===ch);
      if(ev.length===3&&ev.every(strong)||ev.length>=2&&ev.some(strong)&&external)options.push(ch);
     }
     if(options.length===1)digits[k]=options[0];
    }
    const joined=digits.join('');if(joined!==prior[i])choices.push(joined);
   }
   if(choices.length!==1)continue;
   const value=choices[0];
   if(value===prior[i]||punctuation(value)!==punctuation(prior[i])||markers(prior[i]).some(ch=>!markers(value).includes(ch))||aligned.some(p=>explicit(p[i]).some(ch=>!markers(value).includes(ch)))||markers(value).some(ch=>!aligned.some(p=>markers(p[i]).includes(ch))))continue;
   result[i]=value;
  }
  const value=result.join(',');
  return candidateKind(previous,physical,wide,value)?value:null;
 }
 return {read,readViews,readLongViews,readNotationViews,notationEligible,chooseNotation,notationCandidate,anchoredTail,noteTailCrops,chooseTail,tailCandidate,unitCrops,chooseUnit,unitCandidate,isolate,isolateRuling,readIsolated,chooseIsolated,isolatedCandidate,readRefinedViews,chooseRefined,readWideViews,chooseConsensus,relaxedCandidateKind,wideArtifactEligible,wideArtifactCandidate,normalize,prepare,infer,decode,eligible,candidateKind,choose,chooseViews};
});
