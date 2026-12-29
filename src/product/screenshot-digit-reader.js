/* Bounded independent pixel evidence for tiny weight-only screenshot cells.
 * No inference of sets, values or notation from training data. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./screenshot-digit-model'));
 else root.LoadnoteScreenshotDigits=factory(root.LoadnoteScreenshotDigitModel);
})(globalThis,function(model){
 'use strict';
 const labels='0123456789,.',W=10,H=12;
 const normalized=value=>String(value??'').trim().replace(/\s+/g,'').replace(/,+$/,'');
 const weightList=value=>/^\d+(?:\.\d+)?(?:\s*,\s*\d+(?:\.\d+)?)*,?$/.test(String(value??'').trim());
 const explicit=value=>/\b(?:yes|no|skip|lbs?|kg|rpe)\b|\d\s*[x×@+*−-]\s*\d|(?:^|[,\s]):\s*\d|\d\s*%/i.test(String(value||''));
 const note=value=>/[A-Za-z]{3,}|[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(String(value||''));
 // The wide image can pick up neighboring text. Still reject meaningful
 // unit, duration, effort and rep markers from ANY view. Require multiple
 // independent physical-cell text reads and at least one complete list.
 function eligible(proposal,physical,wide){
  const unconstrained=physical.slice(0,4);
  return weightList(proposal)&&/[689]/.test(proposal)&&unconstrained.filter(v=>/\d/.test(String(v||''))&&!explicit(v)&&!note(v)).length>=2&&
   unconstrained.some(weightList)&&!physical.some(v=>explicit(v)||note(v))&&!explicit(wide)&&!/\b(?:drop\s*set|machine|band\s*assist|bodyweight|warmup|hold)\b/i.test(String(wide||''));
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
 // Align exactly as many visible glyph segments as the existing OCR's
 // digit/decimal/comma structure. A missed/extra delimiter is never fixed
 // here. Low-contrast cells, ambiguous/oversized geometry, and empty crops
 // abstain rather than manufacturing a reading.
 function read(cell,proposal){
  const q=normalized(proposal);
  if(!model||!cell?.ink||!weightList(proposal)||!/[689]/.test(q)||q.length>35||cell.w>300||cell.h>24||cell.h<5||cell.w<2||cell.gray?.length!==cell.w*cell.h)return null;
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
  let dp=new Map([[0,{score:0,path:[]}]]);
  for(const ch of q){
   const next=new Map(),isDigit=/\d/.test(ch);
   for(const [prev,{score,path}] of dp)for(let st=prev;st<=Math.min(w,prev+Math.max(2,Math.floor(dh*1.25)));st++){
    if(st>prev&&signal[st-1]>.30)break;
    for(const o of starts[st]||[]){
     const {e,iw,ih,b,il,ir,probs}=o;
     let k,p,original,geom;
     if(isDigit){
      if(ih<dh*.63||ih>dh*1.35||iw<2||iw>dh*.95+1)continue;
      k=0;for(let i=1;i<10;i++)if(probs[i]>probs[k])k=i;
      p=probs[k];original=probs[Number(ch)];if(p<.21)continue;
      geom=.17*Math.abs(ih-dh)+.10*Math.abs(iw-dh*.6);
     }else{
      if(ih>dh*.58||iw>dh*.6)continue;
      k=labels.indexOf(ch);p=original=probs[k];if(p<.10)continue;
      geom=.15*Math.max(0,active.at(-1)-b);
     }
     let cut=0;if(il===st&&st>0)cut+=.32*Math.min(1,signal[st-1]/.45);if(ir===e&&e<w)cut+=.32*Math.min(1,signal[e]/.45);
     const value=score+Math.log(p+.001)-geom-cut-.06*(e-st-iw);
     if(!next.has(e)||value>next.get(e).score)next.set(e,{score:value,path:[...path,{digit:labels[k],p,original}]});
    }
   }
   if(!next.size)return null;dp=next;
  }
  let best=null;
  for(const [end,result] of dp){
   if(signal.subarray(end).some(v=>v>.30))continue;
   if(!best||result.score>best.score)best=result;
  }
  if(!best||best.score/q.length<-.8)return null;
  // This release targets high-confidence slashed-zero recognition alone.
  // Do not change other digits that may have been incorrectly segmented.
  // Always return a reviewable proposal, never a verified actual weight.
  const value=q.split('').map((ch,i)=>{
   const d=best.path[i];return /[689]/.test(ch)&&d.digit==='0'&&d.p>=.90&&d.p-d.original>=.65?'0':ch;
  }).join('');
  if(value===q)return null;
  // Retain exact whitespace and delimiter positions from the prior read.
  let i=0;return String(proposal).replace(/\d|[,.]/g,ch=>i<value.length?value[i++]:ch);
 }
 function validCorrection(before,after){
  const a=String(before??'').trim(),b=String(after??'').trim();
  return weightList(a)&&weightList(b)&&a.length===b.length&&a!==b&&[...a].every((ch,i)=>ch===b[i]||/[689]/.test(ch)&&b[i]==='0');
 }
 return {read,eligible,validCorrection};
});
