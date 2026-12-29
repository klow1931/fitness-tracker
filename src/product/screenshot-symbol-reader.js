/* Independent pixel evidence for numeric and training-notation screenshot cells.
 * No inference of sets, values or notation from training data. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./screenshot-symbol-model'));
 else root.LoadnoteScreenshotSymbols=factory(root.LoadnoteScreenshotSymbolModel);
})(globalThis,function(model){
 'use strict';
 const labels='0123456789,.:x+&@/-',W=10,H=12;
 const normalized=value=>String(value??'').trim().toLowerCase().replace(/×/g,'x').replace(/\s+/g,'').replace(/,+$/,'');
 const notation=value=>[...new Set(normalized(value).match(/[:x+&@/-]/g)||[])];
 const wellFormed=value=>/^(?:(?:\d+(?:\.\d+)?(?:[x+&@/-]\d+(?:\.\d+)?)*)|:\d{1,3})(?:,(?:(?:\d+(?:\.\d+)?(?:[x+&@/-]\d+(?:\.\d+)?)*)|:\d{1,3}))*$/.test(normalized(value));
 const note=value=>/\b(?:yes|no|skip|lbs?|kg|rpe|bw|bodyweight|hold)\b|[a-z]{3,}/i.test(String(value||''));
 const explicit=value=>String(value||'').match(/(?:\d\s*[x×+&@/-]\s*\d|(?:^|[,\s]):\s*\d)/gi)?.flatMap(notation)||[];
 // Two separate OCR views that recognize numeric word boundaries support
 // a comma only if the independent pixel path also reads it. Spaces are
 // not treated as verified separators without that physical evidence.
 const zeroCompatible=(a,b)=>a.length===b.length&&[...a].every((ch,i)=>ch===b[i]||/[689]/.test(ch)&&b[i]==='0');
 const numericWords=value=>{const s=String(value??'').trim().replace(/,+$/,'');return /^\d+(?:\.\d+)?(?:(?:\s*,\s*|\s+)\d+(?:\.\d+)?)+$/.test(s)?s.split(/\s*,\s*|\s+/).join(','):'';};
 function separatorEvidence(previous,physical,value){
  const p=normalized(previous),v=normalized(value);
  return /^\d+(?:\.\d+)?(?:,\d+(?:\.\d+)?)+$/.test(v)&&!notation(p).length&&
   zeroCompatible(p.replace(/,/g,''),v.replace(/,/g,''))&&v.split(',').length>p.split(',').length&&
   physical.filter(x=>zeroCompatible(numericWords(x),v)).length>=2;
 }
 function eligible(previous,physical,wide){
  if(!previous||note(previous)||physical.some(note)||[previous,...physical].some(v=>/\d\s*@\s*\d|\d\s*%/.test(String(v||'')))||/\b(?:lbs?|kg|rpe|yes|no|skip|bw|drop\s*set|machine|band\s*assist|bodyweight|warmup|hold)\b|\d\s*%/i.test(String(wide||'')))return false;
  if(wellFormed(previous)&&physical.filter(v=>normalized(v)===normalized(previous)).length>=2&&!physical.some(v=>numericWords(v)&&normalized(v).replace(/,/g,'')===normalized(previous).replace(/,/g,'')&&numericWords(v).split(',').length>normalized(previous).split(',').length))return false;
  const views=physical.filter(v=>/\d/.test(String(v||'')));
  if(views.length<2)return false;
  return !wellFormed(previous)||physical.some(v=>v&&normalized(v)!==normalized(previous))||physical.some(v=>notation(v).length);
 }
 const timingHint=views=>Array.isArray(views)&&views.filter(v=>/^\s*\d+\s*[x×]\s*:\s*(?:max|\d{1,3})\s*$/i.test(String(v||''))).length>=2;
 function candidateKind(previous,physical,wide,value,schemeReads){
  if(!eligible(previous,physical,wide)||!wellFormed(value)||normalized(value)===normalized(previous))return '';
  const markers=notation(value),prior=notation(previous);
  if(markers.some(ch=>!':x+&'.includes(ch)))return '';
  if(prior.some(ch=>!markers.includes(ch))||physical.some(v=>explicit(v).some(ch=>!markers.includes(ch))))return '';
  if(separatorEvidence(previous,physical,value))return 'separator';
  if(wellFormed(previous)&&!physical.some(v=>normalized(v)===normalized(value))){
   const count=(v,ch)=>[...normalized(v)].filter(c=>c===ch).length;
   if(count(previous,'.')!==count(value,'.')||count(previous,',')!==count(value,','))return '';
  }
  if(markers.length){
   if(markers.every(ch=>physical.some(v=>notation(v).includes(ch))))return 'notation';
   // An explicit timed prescription can corroborate the *type* of the
   // observed colon glyphs; it never supplies the number of sets or times.
   if(markers.length===1&&markers[0]===':'&&/^:\d{1,3}(?:,:\d{1,3})+$/.test(normalized(value))&&timingHint(schemeReads))return 'timed';
   return '';
  }
  if(physical.some(v=>normalized(v)===normalized(value)))return 'corroborated';
  return !wellFormed(previous)?'malformed':'';
 }
 function choose(previous,physical,wide,paths,schemeReads){
  const best=paths?.[0];if(!best||best.min<.75||best.mean<.85||best.quality<-.6)return null;
  const kind=candidateKind(previous,physical,wide,best.text,schemeReads);
  if(!kind||(kind==='corroborated'||kind==='separator')&&best.margin<.25||kind==='malformed'&&best.margin<.7||kind==='separator'&&(best.min<.85||best.margin<.5)||kind==='timed'&&best.margin<.2)return null;
  return best.text;
 }
 const percentile=(arr,p)=>{arr.sort((a,b)=>a-b);const at=(arr.length-1)*p,i=Math.floor(at);return arr[i]+((arr[i+1]??arr[i])-arr[i])*(at-i);};
 // Pillow-compatible triangular resampling. Work directly with the
 // original physical crop; enlargement cannot recreate erased pixels.
 function resize(src,w,h,outW,outH){
  const htmp=new Uint8Array(outW*h),out=new Float32Array(outW*outH);
  function weights(i,from,to){
   const scale=from/to,center=(i+.5)*scale,radius=Math.max(1,scale),values=[];
   let total=0;
   for(let j=Math.max(0,Math.floor(center-radius+.5));j<Math.min(from,Math.ceil(center+radius+.5));j++){
    const weight=Math.max(0,1-Math.abs((j+.5-center)/radius));if(weight){values.push([j,weight]);total+=weight;}
   }
   return values.map(([j,v])=>[j,v/total]);
  }
  const xs=Array.from({length:outW},(_,i)=>weights(i,w,outW)),ys=Array.from({length:outH},(_,i)=>weights(i,h,outH));
  for(let y=0;y<h;y++)for(let x=0;x<outW;x++)htmp[y*outW+x]=Math.round(xs[x].reduce((sum,[j,v])=>sum+src[y*w+j]*v,0));
  for(let y=0;y<outH;y++)for(let x=0;x<outW;x++)out[y*outW+x]=Math.round(ys[y].reduce((sum,[j,v])=>sum+htmp[j*outW+x]*v,0))/255;
  return out;
 }
 function feature(a,w,h,s,e){
  let l=w,r=0,t=h,b=0;
  for(let y=0;y<h;y++)for(let x=s;x<e;x++)if(a[y*w+x]>.20){l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);}
  if(r<=l||b<=t)return null;
  const shades=[];
  for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(a[y*w+x]>.18)shades.push(a[y*w+x]);
  const peak=Math.max(.2,percentile(shades,.92)),iw=r-l,ih=b-t,crop=new Uint8Array(iw*ih);
  for(let y=t;y<b;y++)for(let x=l;x<r;x++)crop[(y-t)*iw+x-l]=Math.floor(Math.min(1,a[y*w+x]/peak)*255);
  const resized=resize(crop,iw,ih,W,H),v=new Float32Array(W*H+3);v.set(resized);v[W*H]=Math.min(1.5,iw/ih)/1.5;v[W*H+1]=Math.min(1,ih/16);v[W*H+2]=Math.min(1,iw/12);
  return {key:[l,r,t,b].join(','),v};
 }
 function classify(input){
  let a=input;
  for(let k=0;k<model.length;k++){
   const {input:width,output,weights,bias}=model[k],next=new Float32Array(output);
   for(let j=0;j<output;j++){let sum=bias[j],offset=j*width;for(let i=0;i<width;i++)sum+=a[i]*weights[offset+i];next[j]=k+1<model.length?Math.max(0,sum):sum;}
   a=next;
  }
  const max=Math.max(...a);let total=0;for(let i=0;i<a.length;i++){a[i]=Math.exp(a[i]-max);total+=a[i];}
  return Array.from(a,v=>v/total);
 }

 // A bounded, variable-length glyph lattice. Each path must explain the
 // physical ink in order; no insertion of unobserved characters.
 function recognize(cell){
  if(!model||!cell?.ink||cell.w>300||cell.h>24||cell.h<5||cell.w<2||cell.gray?.length!==cell.w*cell.h)return null;
  const h=cell.h,oldW=cell.w,source=Float32Array.from(cell.gray,v=>(255-v)/255);
  for(const j of new Set([0,1,oldW-2,oldW-1]))if(j>=0&&j<oldW){
   let dark=0;for(let y=0;y<h;y++)if(source[y*oldW+j]>.27)dark++;
   if(dark>=h-2)for(let y=0;y<h;y++)source[y*oldW+j]=0;
  }
  let l=oldW,r=0;
  for(let y=0;y<h;y++)for(let x=0;x<oldW;x++)if(source[y*oldW+x]>.24){l=Math.min(l,x);r=Math.max(r,x+1);}
  if(r<=l)return null;
  const w=r-l,a=new Float32Array(w*h),signal=new Float32Array(w),mass=new Uint16Array(h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=source[y*oldW+x+l];a[y*w+x]=v;signal[x]=Math.max(signal[x],v);if(v>.26)mass[y]++;}
  const minMass=Math.max(1,Math.max(...mass)*.28),active=Array.from(mass.keys()).filter(y=>mass[y]>=minMass),dh=active.length?active.at(-1)-active[0]+1:0;
  if(dh<5||dh>16)return null;
  const starts=Array.from({length:w},()=>[]),cache=new Map(),maxWidth=Math.max(11,Math.floor(dh*1.4));
  for(let s=0;s<w;s++)for(let e=s+1;e<=Math.min(w,s+maxWidth);e++){
   let il=w,ir=0,t=h,b=0;
   for(let y=0;y<h;y++)for(let x=s;x<e;x++)if(a[y*w+x]>.24){il=Math.min(il,x);ir=Math.max(ir,x+1);t=Math.min(t,y);b=Math.max(b,y+1);}
   if(ir<=il||b<=t)continue;
   const iw=ir-il,ih=b-t;if(iw>dh*1.1||ih>dh*1.4)continue;
   const ft=feature(a,w,h,s,e);if(!ft)continue;
   let probs=cache.get(ft.key);if(!probs){probs=classify(ft.v);cache.set(ft.key,probs);}
   starts[s].push({s,e,iw,ih,t,b,il,ir,probs});
  }

  const lattice=Array.from({length:w+1},()=>new Map());
  lattice[0].set('start',[{text:'',score:0,min:1,mean:0}]);
  function nextState(state,ch){
   const digit=/\d/.test(ch);
   if(state==='start')return digit?'number':ch===':'?'durationStart':null;
   if(state==='durationStart')return digit?'duration':null;
   if(state==='duration')return digit?'duration':ch===','?'start':null;
   if(state==='operator'||state==='decimalStart')return digit?(state==='operator'?'number':'decimal'):null;
   if(state==='number'||state==='decimal'){
    if(digit)return state;
    if(ch===',' )return 'start';
    if(ch==='.'&&state==='number')return 'decimalStart';
    if('x+&@/-'.includes(ch))return 'operator';
    if(ch===':'&&state==='number')return 'durationStart';
   }
   return null;
  }
  function push(end,state,result){
   const paths=lattice[end].get(state)||[];
   const old=paths.findIndex(v=>v.text===result.text);
   if(old>=0){if(paths[old].score>=result.score)return;paths.splice(old,1);}
   paths.push(result);paths.sort((a,b)=>b.score-a.score);paths.length=Math.min(paths.length,4);
   lattice[end].set(state,paths);
  }
  for(let prev=0;prev<w;prev++){
   if(!lattice[prev].size)continue;
   for(let st=prev;st<=Math.min(w-1,prev+Math.max(2,Math.floor(dh*1.25)));st++){
    if(st>prev&&signal[st-1]>.30)break;
    for(const o of starts[st]||[]){
     const {e,iw,ih,t,b,il,ir,probs}=o;
     let cut=0;if(il===st&&st>0)cut+=.32*Math.min(1,signal[st-1]/.45);if(ir===e&&e<w)cut+=.32*Math.min(1,signal[e]/.45);
     const candidates=probs.map((p,k)=>({p,ch:labels[k]})).sort((a,b)=>b.p-a.p).slice(0,3);
     for(const {p,ch} of candidates){
      if(p<.15)continue;
      const isDigit=/\d/.test(ch);let geom;
      if(isDigit){
       if(ih<dh*.63||ih>dh*1.35||iw<2||iw>dh*.95+1)continue;
       geom=.17*Math.abs(ih-dh)+.10*Math.abs(iw-dh*.6);
      }else if(ch===','||ch==='.'){
       if(ih>dh*.58||iw>dh*.60||b<active.at(-1)-dh*.25)continue;
       geom=.15*Math.max(0,active.at(-1)-b);
      }else if(ch===':'){
       if(ih<dh*.28||ih>dh*.81||iw>dh*.45+1)continue;
       geom=.12*Math.abs(ih-dh*.6);
      }else if(ch==='x'||ch==='+'||ch==='-'){
       if(ih>dh*1.05||iw>dh*.95+1||ih<1)continue;
       geom=.12*Math.abs(ih-dh*.62);
      }else{
       if(ih<dh*.48||ih>dh*1.4||iw>dh*1.2)continue;
       geom=.12*Math.abs(ih-dh);
      }
      const weight=Math.log(p+.001)-geom-cut-.06*(e-st-iw)-.09;
      for(const [state,paths] of lattice[prev]){
       const next=nextState(state,ch);if(!next)continue;
       for(const path of paths){
        if(path.text.length>=55)continue;
        push(e,next,{text:path.text+ch,score:path.score+weight,min:Math.min(path.min,p),mean:path.mean+p});
       }
      }
     }
    }
   }
  }
  const results=[];
  for(let end=0;end<=w;end++){
   if(signal.subarray(end).some(v=>v>.30))continue;
   for(const [state,paths]of lattice[end])if(['number','decimal','duration'].includes(state))results.push(...paths);
  }
  results.sort((a,b)=>b.score-a.score);
  const unique=[];for(const p of results)if(!unique.some(x=>x.text===p.text)){unique.push(p);if(unique.length===5)break;}
  return unique.map((p,i)=>({...p,quality:p.score/p.text.length,mean:p.mean/p.text.length,margin:i===0?p.score-(unique[1]?.score??p.score-10):0}));
 }
 return {recognize,eligible,candidateKind,choose};
});
