/* Read one image on-device and hand reviewed text to the existing importers. */
(function(){
 'use strict';
 let library;
 const local=name=>new URL('assets/vendor/'+name,document.baseURI).href;
 function engine(){
  if(window.Tesseract)return Promise.resolve(window.Tesseract);
  return library||=new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src=local('tesseract.min.js');
   script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error('Reader is unavailable.'));
   script.onerror=()=>{script.remove();reject(Error('Reader is unavailable.'));};
   document.head.append(script);
  }).catch(e=>{library=null;throw e;});
 }
 // Fit one row pitch to all complete Day sections. A single band may
 // have a thinner cyan interior; estimating its pitch alone can invent rows.
 function denseLayout(geometry,source,scale){
  const {days,edges}=geometry;
  const bandWidth=days.map(d=>d.end-d.start+1).sort((a,b)=>a-b);
  const typical=bandWidth[Math.floor(bandWidth.length/2)]+2;
  const gaps=days.slice(1).map((d,i)=>d.start-days[i].start);
  let best=null;
  for(let p=typical*.85;p<=typical*1.24;p+=.1){
   const counts=gaps.map(g=>Math.round(g/p));
   if(counts.some(n=>n<2||n>20))continue;
   const fitted=gaps.reduce((sum,g,i)=>sum+g/counts[i],0)/gaps.length;
   const errors=gaps.map((g,i)=>Math.abs(g/counts[i]-fitted));
   const score=errors.reduce((a,b)=>a+b*b,0)+Math.abs(fitted-typical)*.015;
   if(!best||score<best.score)best={score,pitch:fitted,counts,errors};
  }
  if(!best||best.pitch/scale<11||best.pitch/scale>=24||best.errors.some(e=>e>1.7))return null;
  // Find the real bottom edge at the original resolution, not the image
  // edge: screenshots often include blank spreadsheet rows below the table.
  const left=Math.round(edges[0]/scale),right=Math.round(edges.at(-1)/scale);
  const {width:w,height:h,data}=source;
  const dark=(x,y)=>{const i=(y*w+x)*4;return data[i]*.3+data[i+1]*.6+data[i+2]*.1<110;};
  const border=(x,y)=>{for(let dx=-2;dx<=2;dx++)if(x+dx>=0&&x+dx<w&&dark(x+dx,y))return true;return false;};
  let bottom=0;
  for(let y=h-1;y>Math.round(days.at(-1).end/scale);y--){
   if(border(left,y)&&border(right,y)&&y>1&&border(left,y-1)&&border(right,y-1)){bottom=(y+1)*scale;break;}
  }
  // A screenshot may end partway through a row, or its last section may
  // not have dark vertical borders on both sides. Only recover complete
  // rows ending at repeated, visible horizontal rules. Never treat the
  // image edge itself as the bottom of a set of cells.
  let trailingCrop=false,visibleCount=0,visibleEdges=[];
  if(!bottom||bottom-days.at(-1).start<best.pitch*1.65||geometry.recoveredOuter){
   const base=days.at(-1).start/scale,p=best.pitch/scale;
   const a=Math.max(0,left+3),b=Math.min(w,right-3),width=b-a;
   const boundary=y=>{
    if(y<0||y>=h)return false;
    let total=0,black=0,covered=0;
    for(let j=0;j<6;j++){
     const lo=a+Math.floor(j*width/6),hi=a+Math.floor((j+1)*width/6);let medium=0;
     for(let x=lo;x<hi;x++){
      const i=(y*w+x)*4,v=data[i]*.3+data[i+1]*.6+data[i+2]*.1;
      if(v<165)medium++;if(v<110)black++;
     }
     total+=medium;if(medium>(hi-lo)*.10)covered++;
    }
    return covered>=5&&(black>width*.60||total>width*.16&&black<total*.23);
   };
   for(let k=1;k<=20;k++){
    const expected=base+k*p;
    if(expected>h-1)break;
    let found=-1;
    for(let d=0;d<=2&&found<0;d++)for(const y of new Set([Math.round(expected)+d,Math.round(expected)-d]))if(boundary(y)){found=y;break;}
    if(found<0)break;
    visibleCount=k;visibleEdges[k]=(found+1)*scale;
   }
   // A continuing table touches the image bottom: evidence on either
   // outside edge, and a row-sized remainder, not unrelated blank space.
   const remaining=h-(visibleEdges[visibleCount]||0)/scale;
   let continuing=0;
   for(let y=h-4;y<h;y++)if(y>=0&&(border(left,y)||border(right,y)))continuing++;
   if(visibleCount>=2&&remaining>=0&&remaining<p+3&&continuing>=3){
    bottom=visibleEdges[visibleCount];trailingCrop=true;
   }else if(!bottom||bottom-days.at(-1).start<best.pitch*1.65)return null;
  }
  const layout=[];
  for(let j=0;j<days.length;j++){
   const base=days[j].start,complete=j<gaps.length;
   const p=complete?gaps[j]/best.counts[j]:best.pitch;
   const count=complete?best.counts[j]:trailingCrop?visibleCount:Math.round((bottom-base)/p);
   if(count<2||count>20||!complete&&!trailingCrop&&Math.abs(bottom-base-count*p)>p*.47)return null;
   for(let k=j===0?2:1;k<count;k++){
    const top=!complete&&trailingCrop?visibleEdges[k]:base+k*p,bottom=!complete&&trailingCrop?visibleEdges[k+1]:Math.min(complete?days[j+1].start:base+count*p,base+(k+1)*p);
    layout.push({day:j+1,top,bottom});
   }
  }
  if(trailingCrop)Object.defineProperty(layout,'trailingCrop',{value:true});
  return layout.length>=days.length&&layout.length<=55?layout:null;
 }
 function denseCells(bitmap,geometry,scale){
  const rough=geometry.days.map(d=>(d.end-d.start+3)/scale).sort((a,b)=>a-b);
  if(rough[Math.floor(rough.length/2)]>=26||bitmap.width*bitmap.height>5000000)return null;
  const original=document.createElement('canvas');original.width=bitmap.width;original.height=bitmap.height;
  const raw=original.getContext('2d',{willReadFrequently:true});raw.drawImage(bitmap,0,0);
  const source=raw.getImageData(0,0,original.width,original.height),layout=denseLayout(geometry,source,scale);
  original.width=original.height=0;
  if(!layout)return null;
  const {edges}=geometry,cols=edges.length-1;
  const left=Math.ceil(edges[0]/scale+3),right=Math.floor(edges.at(-1)/scale-3),rules=new Set();
  // Identify faint dotted or solid horizontal rules at the physical edges
  // of the rows. A rule spans the sheet, including blank Week cells.
  for(const row of layout)for(const edge of [row.top,row.bottom]){
   for(let y=Math.max(0,Math.round(edge/scale)-2);y<=Math.min(source.height-1,Math.round(edge/scale)+3);y++){
    let medium=0,black=0;
    for(let x=left;x<right;x++){
     const i=(y*source.width+x)*4,light=source.data[i]*.3+source.data[i+1]*.6+source.data[i+2]*.1;
     if(light<165)medium++;if(light<110)black++;
    }
    const width=right-left;
    if(black>width*.60||medium>width*.16&&black<medium*.23)rules.add(y);
   }
  }
  // Sample each cell from the untouched JPEG, trim only blank horizontal
  // margins, and keep its original physical address even if OCR misses it.
  const samples=layout.map(row=>edges.slice(1).map((edge,c)=>{
   const x0=Math.max(0,Math.ceil(edges[c]/scale+2)),x1=Math.min(source.width,Math.floor(edge/scale-2));
   const y0=Math.max(0,Math.round(row.top/scale+1)),y1=Math.min(source.height,Math.round(row.bottom/scale-1));
   const w=x1-x0,h=y1-y0,gray=new Uint8Array(w*h),darkByCol=new Uint16Array(w);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=((y0+y)*source.width+x0+x)*4;
    const light=Math.round(source.data[i]*.3+source.data[i+1]*.6+source.data[i+2]*.1);
    gray[y*w+x]=rules.has(y0+y)?255:light;
   }
   // Tiny compression remnants of a dotted horizontal rule can survive
   // the full-width detector in empty future-week cells. Remove only a
   // single faint edge row with repeated spaced dots and no interior ink;
   // a small real glyph or punctuation remains a reviewable cell.
   const markedRows=[];
   for(let y=0;y<h;y++)if(gray.subarray(y*w,(y+1)*w).some(v=>v<165))markedRows.push(y);
   if(markedRows.length===1&&(markedRows[0]===0||markedRows[0]===h-1)){
    const y=markedRows[0],marks=[];
    for(let x=0;x<w;x++)if(gray[y*w+x]<165)marks.push(x);
    const spaced=marks.slice(1).filter((x,i)=>x-marks[i]>=4&&x-marks[i]<=12).length;
    if(marks.length>=4&&spaced>=2&&marks.at(-1)-marks[0]>=20&&marks.every(x=>gray[y*w+x]>=110))gray.fill(255,y*w,(y+1)*w);
   }
   for(let y=0;y<h;y++){
    let darkCount=0;for(let x=0;x<w;x++)if(gray[y*w+x]<145)darkCount++;
    // Drop leftover dotted rules at a cell edge; don't remove actual glyphs.
    if((y<=1||y>=h-2)&&darkCount>w*.28){gray.fill(255,y*w,(y+1)*w);continue;}
    for(let x=0;x<w;x++)if(gray[y*w+x]<165)darkByCol[x]++;
   }
   let l=darkByCol.findIndex(v=>v>=2),r=darkByCol.findLastIndex(v=>v>=2);
   const ink=darkByCol.reduce((a,b)=>a+b,0)>=4;
   if(ink&&l<0){l=darkByCol.findIndex(v=>v>0);r=darkByCol.findLastIndex(v=>v>0);}
   if(!ink)return {ink:false,w:1,h,gray:new Uint8Array(h).fill(255)};
   l=Math.max(0,l-2);r=Math.min(w-1,r+2);
   let t=h,b=0;
   for(let y=0;y<h;y++)for(let x=l;x<=r;x++)if(gray[y*w+x]<165){t=Math.min(t,y);b=Math.max(b,y);}
   t=Math.max(0,t-2);b=Math.min(h-1,b+2);
   const trimmed=new Uint8Array((r-l+1)*(b-t+1));
   for(let y=t;y<=b;y++)trimmed.set(gray.subarray(y*w+l,y*w+r+1),(y-t)*(r-l+1));
   return {ink:true,w:r-l+1,h:b-t+1,gray:trimmed};
  }));
  // Ignore a truly blank physical row. Nonblank unread cells stay in place.
  const kept=layout.map((row,i)=>({row,cells:samples[i]})).filter(x=>x.cells.some(c=>c.ink));
  if(!kept.length)return null;
  const entries=kept.flatMap((row,r)=>row.cells.map((cell,c)=>({cell,r,c}))).filter(x=>x.cell.ink);
  const canvas=document.createElement('canvas'),pad=30,limit=7500000;
  let positions=[],zoom=5,atlasWidth=0,atlasHeight=0;
  // Pack only inked cells. A wide exercise name or drop-set note should
  // not force every other cell in its Week column to use the same width.
  for(;;){
   let x=0,y=0,shelf=0,maxX=0;
   positions=[];
   const maxW=3300;
   for(const {cell,r,c} of entries){
    const w=Math.ceil(cell.w*zoom)+pad,h=Math.ceil(cell.h*zoom)+pad;
    if(x&&x+w>maxW){y+=shelf;x=0;shelf=0;}
    positions.push({r,c,left:x,top:y,right:x+w,bottom:y+h});
    x+=w;shelf=Math.max(shelf,h);maxX=Math.max(maxX,x);
   }
   atlasWidth=maxX;atlasHeight=y+shelf;
   if(atlasWidth*atlasHeight<=limit&&atlasHeight<=4100)break;
   zoom-=.2;if(zoom<2.6)return null;
  }
  function render(alternative){
   canvas.width=atlasWidth;canvas.height=atlasHeight;
   const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   const cell=document.createElement('canvas');
   positions.forEach(({r,c,left,top})=>{
    const sample=kept[r].cells[c];cell.width=sample.w;cell.height=sample.h;
    const out=cell.getContext('2d'),pixels=out.createImageData(sample.w,sample.h);
    for(let k=0;k<sample.gray.length;k++){
     const light=sample.gray[k],shade=alternative?Math.max(0,Math.min(255,(light-60)*255/140)):Math.max(0,Math.min(255,(light-10)*255/205));
     const i=k*4;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=shade;pixels.data[i+3]=255;
    }
    out.putImageData(pixels,0,0);
    ctx.drawImage(cell,left+pad/2,top+pad/2,sample.w*zoom,sample.h*zoom);
   });
   cell.width=cell.height=0;
  }
  // One physical cell at a time with generous margins: the single-line
  // reader can retain tiny punctuation and context lost by the sparse atlas.
  function renderSingle(r,c,target,mode="raw"){
   const sample=kept[r]?.cells[c];if(!sample?.ink)return false;
   const zoom=Math.min(mode==="raw"?7:8,1650/sample.w),pad=24;
   target.width=Math.ceil(sample.w*zoom)+2*pad;target.height=Math.ceil(sample.h*zoom)+2*pad;
   const out=target.getContext('2d');out.fillStyle='white';out.fillRect(0,0,target.width,target.height);
   const original=document.createElement('canvas');original.width=sample.w;original.height=sample.h;
   const ctx=original.getContext('2d'),pixels=ctx.createImageData(sample.w,sample.h);
   for(let k=0;k<sample.gray.length;k++){
    const i=k*4,raw=sample.gray[k],light=mode==="note-contrast"?Math.max(0,Math.min(255,(raw-20)*255/215)):raw;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=light;pixels.data[i+3]=255;
   }
   ctx.putImageData(pixels,0,0);out.imageSmoothingEnabled=true;out.imageSmoothingQuality='high';
   out.drawImage(original,pad,pad,sample.w*zoom,sample.h*zoom);original.width=original.height=0;
   return true;
  }
  // Break a numeric list only at clearly empty vertical gaps. Keep every
  // visible punctuation pixel with its original neighboring glyphs. No
  // commas, decimal points, units or reps are inserted by reconstruction.
  function numericParts(cell){
   const occupied=Array.from({length:cell.w},(_,x)=>{
    for(let y=0;y<cell.h;y++)if(cell.gray[y*cell.w+x]<185)return true;
    return false;
   });
   const bands=[];let left=occupied.indexOf(true);
   if(left<0)return [];
   let previous=left;
   for(let x=left+1;x<cell.w;x++)if(occupied[x]){
    if(x-previous>=4){bands.push([left,previous+1]);left=x;}
    previous=x;
   }
   bands.push([left,previous+1]);
   // Do not fragment single-glyph groups or barely separated characters.
   const parts=bands.length>1&&bands.every(([l,r])=>r-l>=3)?bands:[[0,cell.w]];
   return parts.map(([l,r])=>({left:Math.max(0,l-1),right:Math.min(cell.w,r+1)}));
  }
  function renderNumeric(entries,target){
   const pad=24,zoom=9,stride=104;
   const selected=entries.map(({r,c})=>({r,c,cell:kept[r]?.cells[c]})).filter(({cell})=>cell?.ink);
   const pieces=selected.flatMap(({r,c,cell})=>numericParts(cell).map(({left,right},part)=>({r,c,cell,left,right,part})));
   if(!pieces.length)return null;
   const positions=pieces.map(({right,left},i)=>({r:i,c:0,left:0,top:i*stride,right:Math.ceil((right-left)*zoom*1.12)+2*pad,bottom:(i+1)*stride}));
   target.width=Math.max(...positions.map(p=>p.right));target.height=positions.length*stride;
   if(target.width*target.height>6000000||target.height>5700)return null;
   const out=target.getContext('2d');out.fillStyle='white';out.fillRect(0,0,target.width,target.height);
   out.imageSmoothingEnabled=true;out.imageSmoothingQuality='high';
   const tile=document.createElement('canvas');
   for(let i=0;i<pieces.length;i++){
    const {cell,left,right}=pieces[i],position=positions[i],width=right-left;
    tile.width=width;tile.height=cell.h;
    const ctx=tile.getContext('2d'),pixels=ctx.createImageData(width,cell.h);
    for(let y=0;y<cell.h;y++)for(let x=0;x<width;x++){
     const shade=Math.max(0,Math.min(255,(cell.gray[y*cell.w+left+x]-32)*255/205)),k=(y*width+x)*4;
     pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=shade;pixels.data[k+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    const h=Math.min(cell.h*zoom,stride-20),w=position.right-2*pad;
    out.drawImage(tile,pad,position.top+(stride-h)/2,w,h);
   }
   tile.width=tile.height=0;
   return {positions,columns:1,dayNumbers:positions.map(()=>1),pieces:pieces.map(({r,c,part})=>({r,c,part}))};
  }
  render(false);
  return {canvas,render,renderSingle,renderNumeric,readPixelDigits:(r,c,proposal)=>window.LoadnoteScreenshotDigits?.read(kept[r]?.cells[c],proposal),readPixelSymbols:(r,c)=>window.LoadnoteScreenshotSymbols?.recognize(kept[r]?.cells[c]),readPixelLine:(r,c)=>window.LoadnoteScreenshotLines?.readViews(kept[r]?.cells[c]),readRefinedLine:(r,c)=>window.LoadnoteScreenshotLines?.readRefinedViews(kept[r]?.cells[c]),readWideLine:(r,c)=>window.LoadnoteScreenshotLines?.readWideViews(kept[r]?.cells[c]),readIsolatedLine:(r,c,previous,physical,wide,numeric)=>window.LoadnoteScreenshotLines?.readIsolated(kept[r]?.cells[c],previous,physical,wide,numeric),readRuling:(r,c)=>window.LoadnoteScreenshotLines?.isolateRuling(kept[r]?.cells[c]),readNoteTail:(r,c,previous,physical)=>window.LoadnoteScreenshotLines?.noteTailCrops(kept[r]?.cells[c],previous,physical),readUnitCrops:(r,c,previous,physical)=>window.LoadnoteScreenshotLines?.unitCrops(kept[r]?.cells[c],previous,physical),dayNumbers:kept.map(r=>r.row.day),positions,columns:cols,layout:kept.map(r=>r.row),ink:kept.map(r=>r.cells.map(c=>c.ink)),edges,width:Math.round(bitmap.width*scale),height:Math.round(bitmap.height*scale),dense:true,trailingCrop:!!layout.trailingCrop};
 }
 // Suppress worksheet ruling and tinted cell backgrounds so the OCR can
 // detect words independently. Keep the untouched image for human review.
 function cleanGridImage(bitmap){
  const canvas=document.createElement('canvas');
  const scale=Math.min(1.65,3300/Math.max(bitmap.width,bitmap.height),Math.sqrt(3200000/(bitmap.width*bitmap.height)));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const {width:w,height:h}=canvas,ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.drawImage(bitmap,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h),data=pixels.data;
  const rows=new Uint32Array(h),cols=new Uint32Array(w),runs=new Uint32Array(w),bands=[],limit=112;
  for(let y=0;y<h;y++){
   let cyan=0,left=w,right=0,run=0;
   for(let x=0;x<w;x++){
    const i=(y*w+x)*4,r=data[i],g=data[i+1],b=data[i+2],light=(r*3+g*6+b)/10;
    if(r<135&&g>140&&b>145&&g-r>55&&b-r>65){cyan++;left=Math.min(left,x);right=x;}
    const dark=light<limit;
    if(dark){rows[y]=Math.max(rows[y],++run);cols[x]=Math.max(cols[x],++runs[x]);}
    else{run=0;runs[x]=0;}
    const shade=light>=138?255:Math.max(0,(light-27)*1.75);
    data[i]=data[i+1]=data[i+2]=shade;
   }
   if(cyan>w*.4){
    const prev=bands.at(-1);
    if(prev&&y-prev.end<3){prev.end=y;prev.left=Math.min(prev.left,left);prev.right=Math.max(prev.right,right);}
    else bands.push({start:y,end:y,left,right});
   }
  }
  let geometry;
  const dayBands=bands.filter(b=>b.end-b.start>=6);
  if(dayBands.length>=2&&dayBands.length<=7){
   const first=dayBands[0],height=first.end-first.start,top=first.end+3,bottom=Math.min(h,first.end+height);
   const borders=[];
   for(let x=Math.max(0,first.left-6);x<=Math.min(w-1,first.right+6);x++){
    let stroke=0;
    for(let y=top;y<bottom;y++)if(data[(y*w+x)*4]<limit&&rows[y]<=w*.26)stroke++;
    if(stroke<(bottom-top)*.68)continue;
    if(borders.length&&x-borders.at(-1).end<4)borders.at(-1).end=x;
    else borders.push({start:x,end:x});
   }
   const edges=borders.map(b=>(b.start+b.end)/2),bandWidth=first.right-first.left;
   const stable=dayBands.every(b=>Math.abs(b.left-first.left)<12&&Math.abs(b.right-first.right)<12);
   const leftMatch=Math.abs(edges[0]-first.left)<12,rightMatch=Math.abs(edges.at(-1)-first.right)<12;
   let recoveredOuter=false;
   // The vertical border may be faint or absent in the header even though
   // all repeated visible Day bands end at the same physical table edge.
   // Recover only one outside edge, never an interior column, and still
   // require independently read numbered Week headings before using it.
   if(stable&&dayBands.length>=3&&edges.length>=6&&leftMatch!==rightMatch){
    const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
    if(!leftMatch&&edges[0]>first.left+bandWidth*.04){edges.unshift(median(dayBands.map(b=>b.left))-1.5);recoveredOuter=true;}
    else if(!rightMatch&&edges.at(-1)<first.right-bandWidth*.04){edges.push(median(dayBands.map(b=>b.right))+1.5);recoveredOuter=true;}
   }
   if(edges.length>=6&&edges.length<=16&&Math.abs(edges[0]-first.left)<12&&Math.abs(edges.at(-1)-first.right)<12&&edges.slice(1).every((x,i)=>x-edges[i]>Math.max(18*scale,bandWidth*.035))&&stable){
    geometry={edges,days:dayBands,headerEnd:bottom+2,recoveredOuter};
   }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   if(rows[y]>.26*w||cols[x]>.3*h){const i=(y*w+x)*4;data[i]=data[i+1]=data[i+2]=255;}
  }
  let tiles;
  if(geometry){
   // Recover physical cell bounds on dense, consistently ruled sheets.
   tiles=denseCells(bitmap,geometry,scale);
   if(tiles){geometry.layout=tiles.layout;geometry.trailingCrop=tiles.trailingCrop;}

  }
  ctx.putImageData(pixels,0,0);return {canvas,geometry,tiles};
 }
 // Re-read Day headings in their independently detected band positions.
 // The compact label crops preserve the original characters and do not
 // assume a section number from color alone.
 async function readBandLabels(worker,canvas,geometry,active){
  const labels=[],crop=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  try{
   await worker.setParameters({tessedit_pageseg_mode:'7'});
   for(const day of geometry.days){
    if(!active())break;
    const x=Math.max(0,Math.ceil(geometry.edges[0]+4)),right=Math.min(canvas.width,Math.floor(geometry.edges.at(-1)-4));
    const y=Math.max(0,day.start+1),bottom=Math.min(canvas.height,day.end-1),w=right-x,h=bottom-y;
    if(w<=0||h<=1){labels.push(null);continue;}
    const {data}=ctx.getImageData(x,y,w,h);let l=w,r=0,t=h,b=0,ink=0;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     if(data[(j*w+i)*4]>=145)continue;
     l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,j);b=Math.max(b,j);ink++;
    }
    // Do not choose an arbitrary text cluster in a noisy/wide strip.
    if(ink<5||r-l>w*.45||b-t<2){labels.push(null);continue;}
    const sw=r-l+1,sh=b-t+1,zoom=Math.min(5,1400/sw),pad=20;
    crop.width=Math.ceil(sw*zoom)+2*pad;crop.height=Math.ceil(sh*zoom)+2*pad;
    const out=crop.getContext('2d');out.fillStyle='white';out.fillRect(0,0,crop.width,crop.height);
    out.imageSmoothingEnabled=true;out.imageSmoothingQuality='high';
    out.drawImage(canvas,x+l,y+t,sw,sh,pad,pad,sw*zoom,sh*zoom);
    const result=await worker.recognize(crop).catch(()=>null);
    const m=String(result?.data?.text||'').trim().match(/^day\s*#?\s*([1-7])\s*[:.]?$/i);
    labels.push(m?Number(m[1]):null);
   }
  }finally{
   crop.width=crop.height=0;
   if(active())await worker.setParameters({tessedit_pageseg_mode:'11'});
  }
  return labels;
 }
 function add(target,defaultMode,receive,{initialWeekday,receiveCompleted}={}){
  const launcher=document.createElement('button');
  launcher.type='button';launcher.className='btn-secondary';launcher.textContent='Import from screenshot';
  const pasteLauncher=document.createElement('button'),actions=document.createElement('div');
  pasteLauncher.type='button';pasteLauncher.className='btn-secondary';pasteLauncher.dataset.gridImport='true';pasteLauncher.textContent='Paste spreadsheet grid';
  actions.className='import-method-actions';actions.setAttribute('role','group');actions.setAttribute('aria-label','Week-by-week spreadsheet import methods');
  actions.append(pasteLauncher,launcher);
  const summary=target.closest('details')?.querySelector('summary');
  if(summary)summary.after(actions);else target.after(actions);
  launcher.onclick=()=>open(false);pasteLauncher.onclick=()=>open(true);
  function open(pasteOnly){
   if(document.getElementById('screenshot-import-dialog'))return;
   let mode=defaultMode;
   const dialog=document.createElement('dialog');
   dialog.id='screenshot-import-dialog';dialog.className='card schedule-dialog custom-program-dialog';
   dialog.setAttribute('aria-labelledby','screenshot-import-title');
   dialog.innerHTML='<h2 id="screenshot-import-title">Import from screenshot</h2><p>Choose one PNG or JPEG. The image is read on this device and is not saved with your workouts. Loadnote checks for a spreadsheet layout. Review the result against the original before continuing.</p><label>Choose screenshot<input type="file" class="input" accept="image/png,image/jpeg,.png,.jpg,.jpeg"></label><p role="status"></p><details class="more-details" hidden><summary>View original screenshot</summary><canvas width="0" height="0" role="img" aria-label="Original import screenshot" style="max-width:100%;max-height:22rem;object-fit:contain"></canvas></details><label>Review and correct recognized text<textarea class="input" rows="6" maxlength="16000"></textarea></label><p class="more-hint" data-example></p><p role="alert"></p><label><input type="checkbox"> I checked the exercises, numbers, and units against the screenshot.</label><div class="programming-workspace-actions"><button type="button" class="btn-primary" disabled>Continue to import review</button><button type="button" class="btn-secondary">Cancel</button></div>';
   const [file,confirm]=dialog.querySelectorAll('input');
   const [submit,cancel]=dialog.querySelectorAll('button');
   const draft=dialog.querySelector('textarea'),status=dialog.querySelector('[role=status]'),error=dialog.querySelector('[role=alert]');
   const preview=dialog.querySelector('canvas'),original=dialog.querySelector('details');
   if(pasteOnly){
    dialog.querySelector('h2').textContent='Paste spreadsheet grid';
    dialog.querySelector('p').textContent='Copy the grid from Excel, Google Sheets, or a text file. No screenshot or photo is needed. Review the values and dates here before continuing.';
    file.closest('label').hidden=true;file.closest('label').style.display='none';file.disabled=true;
    confirm.closest('label').lastChild.textContent=' I checked the exercises, numbers, and units against my original spreadsheet.';
   }

   const layout=document.createElement('label');
   layout.innerHTML='<span>Screenshot layout</span><select class="input"><option value="auto">Detect automatically</option><option value="text">Workout text</option><option value="grid">Spreadsheet screenshot</option></select>';
   file.closest('label').before(layout);if(pasteOnly){layout.hidden=true;layout.style.display='none';}
   const selector=layout.querySelector('select'),format=window.LoadnoteScreenshotImport;
   const grid=document.createElement('section');grid.hidden=true;
   grid.innerHTML='<p class="more-hint">Include all Week and Day headings. Review the recognized grid against the original. Use tabs or | to keep cells separate; don’t remove delimiters for empty weeks.</p><label>Review spreadsheet grid<textarea class="input" rows="7" maxlength="16000" wrap="off" spellcheck="false"></textarea></label><label>Training week starts on<select class="input" data-week-start></select></label><p class="more-hint">When you continue, this becomes your default training week start on this device.</p><label>Training weekdays in Day order<input class="input" placeholder="Mon,Tue,Thu,Fri,Sat"></label><label>Default load unit<select class="input"><option value="">Choose lb or kg</option><option>lb</option><option>kg</option></select></label><button class="btn-secondary" type="button">Preview spreadsheet</button><div aria-live="polite"></div>';
   draft.closest('label').after(grid);if(pasteOnly){grid.querySelector('p').textContent='Paste the full week-by-week grid with all Week and Day headings. Tabs or | separate cells. Keep delimiters for blank weeks.';}
   const input=grid.querySelector('textarea'),days=grid.querySelector('input'),unit=grid.querySelector('select:not([data-week-start])'),weekDay=grid.querySelector('[data-week-start]'),gridButton=grid.querySelector('button'),review=grid.querySelector('div');
   const weekPreference=window.LoadnoteWeekStart;
   weekDay.innerHTML=format.fullDays.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('');
   weekDay.value=String(weekPreference.getPreferred()??initialWeekday?.()??0);
   const options=document.createElement('div');
   const historyOptions=document.createElement('div'),programOptions=document.createElement('p');
   historyOptions.innerHTML='<label><span data-start-label></span><input class="input" type="date"></label><label><input type="checkbox"> For weight-only sets, I performed the prescribed reps.</label><p class="more-hint">Time-only holds are treated as unweighted. “Yes” and blank cells don’t establish actual sets or minutes.</p>';
   programOptions.className='more-hint';
   programOptions.textContent='Future plan entries become targets. The draft starts on the selected weekday on or after its current start date. Review that date before scheduling.';
   options.append(historyOptions,programOptions);
   const recovery=document.createElement('label');
   recovery.hidden=true;
   recovery.innerHTML='<input type="checkbox"> <span></span>';
   const acceptRecovery=recovery.querySelector('input');
   gridButton.before(options,recovery);
   const start=options.querySelector('input[type=date]'),assume=options.querySelector('input[type=checkbox]');
   const startLabel=options.querySelector('[data-start-label]');
   const labelWeekStart=()=>{if(startLabel)startLabel.textContent=format.fullDays[Number(weekDay.value)]+' of Week 1';};
   weekDay.addEventListener('input',labelWeekStart);
   labelWeekStart();
   const help=dialog.querySelector('[data-example]');
   let worker=null,token=0,busy=false,gridValue='',currentImage=null,gridMode=false;
   let conflicts=[],conflictPage=0,photoNames=null,editors=[],omittedCount=0,reviewSnapshot=null;
   const omission=document.createElement('label'),omit=document.createElement('input'),omitText=document.createElement('span');
   omit.type='checkbox';omission.hidden=true;omission.style.display='none';omission.append(omit,' ',omitText);
   confirm.closest('label').before(omission);omit.onchange=sync;
   const confirmedNames=new Set();
   let undoNames=null;
   // Only learn from explicit choices tied to the current OCR source. Pending
   // choices are discarded on cancel, a new image, or manual grid editing.
   let originalNames=new Set(),pendingMemory=new Map(),nameDecisions=new Map();
   const memoryPanel=document.createElement('details'),memorySummary=document.createElement('summary'),memoryList=document.createElement('div');
   memoryPanel.className='more-details';memoryPanel.append(memorySummary,memoryList);
   if(!pasteOnly)gridButton.before(memoryPanel);
   function savedNames(){try{return format.readNameMemory(window.localStorage);}catch{return [];}}
   function refreshRememberedChoices(){
    renderMemory();
    // Only refresh a name review. Forgetting is not an instruction to apply
    // unrelated pending set edits, or to discard the name correction undo.
    if(review.querySelector('[data-photo-name-review]')&&!pendingChanges().length)gridButton.click();
    memorySummary.focus();
   }
   function renderMemory(){
    const entries=savedNames();
    memorySummary.textContent='Remembered screenshot names · '+entries.length;
    memoryList.replaceChildren();
    const note=document.createElement('p');
    note.textContent='Optional name suggestions stay in this browser or Home Screen app, not in training backups. They never change a workout or replace a name without your review. No weights, reps, dates or photos are remembered.';
    memoryList.append(note);
    for(const {from,to} of entries){
     const row=document.createElement('p'),forget=document.createElement('button');
     row.append(from+' → '+to+' ');forget.type='button';forget.className='btn-secondary';forget.textContent='Forget';
     forget.setAttribute('aria-label','Forget remembered name '+from);
     forget.onclick=()=>{try{format.forgetNameMemory(window.localStorage,from);pendingMemory.delete(from);undoNames?.memory.delete(from);refreshRememberedChoices();}catch{error.textContent='Could not forget this name. Try again.';}};
     row.append(forget);memoryList.append(row);
    }
    if(entries.length){
     const clear=document.createElement('button');clear.type='button';clear.className='btn-secondary';clear.textContent='Forget all remembered names';
     clear.onclick=()=>{try{format.forgetNameMemory(window.localStorage);pendingMemory.clear();undoNames?.memory.clear();refreshRememberedChoices();}catch{error.textContent='Could not clear remembered names. Try again.';}};
     memoryList.append(clear);
    }
   }
   renderMemory();
   // An explicit local archive keeps withheld values inspectable after the
   // import dialog closes. It is never read by the workout importer or Coach.
   // No snapshots/photos, automatic saves, or replay into Workout History.
   const archive=document.createElement('details'),archiveTitle=document.createElement('summary'),archiveBody=document.createElement('div');
   archive.className='more-details';archive.append(archiveTitle,archiveBody);gridButton.before(archive);
   function evidenceDownload(item){
    const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({kind:'loadnote-review-only-evidence',version:1,review:item},null,2)],{type:'application/json'}));
    link.href=url;link.download='loadnote-unresolved-review.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   }
   function renderArchive(){
    archiveBody.replaceChildren();
    const note=document.createElement('p');
    note.className='more-hint';note.textContent='Review-only entries stay on this device, outside Workout History, Coach calculations and training backups. Download a copy before clearing website data. When resolving a value later, check existing saved workouts to avoid duplicate entries.';
    archiveBody.append(note);
    let entries;
    try{entries=format.readUnresolvedEvidence(window.localStorage);}
    catch(e){archiveTitle.textContent='Saved unresolved evidence unavailable';const p=document.createElement('p');p.textContent=e.message;archiveBody.append(p);return;}
    archiveTitle.textContent='Saved unresolved evidence · '+entries.length;
    for(const item of entries.slice().reverse()){
     const detail=document.createElement('details'),label=document.createElement('summary');
     label.textContent=(item.mode==='history'?'Completed workout review':'Program review')+' · '+item.savedAt.slice(0,10)+' · '+item.cells.length+' cell(s)';
     detail.append(label);
     const list=document.createElement('ul');
     for(const cell of item.cells){
      const li=document.createElement('li');
      li.textContent=(cell.date||'Week '+cell.week+' · Day '+cell.day)+' · source row: '+cell.sourceExercise+' · '+cell.sourceCell+' · '+cell.reason+(cell.defaultUnit?' · source default unit '+cell.defaultUnit:'')+
       (cell.readableLoads.length?' · '+cell.readableLoads.map(x=>'set '+x.set+': '+x.weight+' '+x.unit+' (reps unconfirmed)').join('; '):'');
      list.append(li);
     }
     detail.append(list);
     const download=document.createElement('button');download.type='button';download.className='btn-secondary';download.textContent='Download saved review';download.onclick=()=>evidenceDownload(item);
     const remove=document.createElement('button');remove.type='button';remove.className='btn-secondary';remove.textContent='Remove saved review';
     remove.onclick=()=>{try{format.removeUnresolvedEvidence(window.localStorage,item.id);renderArchive();archiveTitle.focus();}catch(e){error.textContent=e.message;}};
     detail.append(download,remove);archiveBody.append(detail);
    }
   }
   renderArchive();
   const conflictReview=document.createElement('div');
   gridButton.before(conflictReview);
   const rpeGridHint=document.createElement('p');
   rpeGridHint.className='more-hint';
   rpeGridHint.textContent='Optional: replace a reviewed Starting Weight / RPE cell with RPE by week: 6.5 / 7 / 7.5 / 8 (one target per week; - if unknown). Only completed entries carry the target. A starting RPE alone is not a weekly progression or actual effort.';
   grid.querySelector('textarea').closest('label').before(rpeGridHint);
   const destination=document.createElement('p');
   destination.className='more-hint';
   file.closest('label').before(destination);
   function updateMode(){
    const history=mode==='history';
    historyOptions.hidden=!history;programOptions.hidden=history;rpeGridHint.hidden=!history;
    destination.textContent=history
     ?'Completed training goes to Workout History under the dates you actually trained. It can inform Coach and Progress. Review only work you performed.'
     :'A future plan goes to Coach → Your program → Custom Program Studio after review. Saving a plan does not record completed workouts or put it on Calendar.';
    help.textContent=history
     ?'Use the actual date (YYYY-MM-DD) and one performed set per line, e.g. Squat 5 reps @ 225 lb RPE 7. RPE in a performed-set line must be actual reported effort; leave it off if unknown. For prescribed targets or multiple dates, use a reviewed grid or Date and Exercise CSV with explicit RPE columns.'
     :'Include Week 1, a weekday, and lines like Squat 3x5 @ 225 lb RPE 7, or a CSV with Week, Day and Exercise headers.';
   }
   if(receiveCompleted){
    const label=document.createElement('label'),choice=document.createElement('select');
    label.textContent=pasteOnly?'Spreadsheet contains':'Screenshot contains';label.htmlFor='screenshot-training-purpose';
    choice.id=label.htmlFor;choice.className='input';
    choice.append(new Option('A future program','program'),new Option('A past program I completed','history'));
    choice.value=mode;
    layout.before(label,choice);
    choice.addEventListener('change',()=>{
     mode=choice.value;assume.checked=false;
     updateMode();invalidate();
    });
   }
   updateMode();
   function showLayout(isGrid){
    gridMode=isGrid;grid.hidden=!isGrid;draft.closest('label').hidden=isGrid;help.hidden=isGrid;
    if(pasteOnly){draft.closest('label').style.display='none';help.style.display='none';}
   }
   function pendingChanges(){return editors.filter(e=>e.field.value!==e.initial);}
   function reviewOptions(){return {weekStart:start?.value,dayMap:days.value,unit:unit.value,useScheme:assume?.checked,weekStartsOn:Number(weekDay.value)};}
   function snapshot(){return {text:input.value,context:JSON.stringify([mode,reviewOptions(),!recovery.hidden,acceptRecovery.checked])};}
   function reviewMatches(){
    const current=snapshot();
    return reviewSnapshot!==null&&current.text===reviewSnapshot.text&&current.context===reviewSnapshot.context;
   }
   const staleMessage='The grid or import settings changed since this review. Your corrections are kept but cannot be applied here. Restore the reviewed grid and settings, or discard unapplied corrections and preview again.';
   function requireCurrentReview(){
    if(reviewMatches())return true;
    confirm.checked=false;omit.checked=false;gridValue='';
    error.textContent=staleMessage;sync();return false;
   }
   function invalidate({reset=false}={}){
    gridValue='';confirm.checked=false;omit.checked=false;omittedCount=0;omission.hidden=true;omission.style.display='none';error.textContent='';
    if(reset||!pendingChanges().length){editors=[];reviewSnapshot=null;review.replaceChildren();}
    else error.textContent=reviewMatches()?'You have unapplied corrections. Apply them with the next preview, or discard them explicitly.':staleMessage;
    sync();
   }
   function registerCorrection(issue,field,kind,index){
    const row=reviewSnapshot.text.split('\n')[issue.line-1]||'',cell=row.split(row.includes('\t')?'\t':'|')[issue.column]??'';
    editors.push({field,initial:field.value,line:issue.line,column:issue.column,original:cell,kind,index});
    field.addEventListener('input',()=>{confirm.checked=false;omit.checked=false;sync();});
   }
   function applyPending(){
    const pending=pendingChanges();if(!pending.length)return true;
    if(!requireCurrentReview())return false;
    if(pending.some(e=>!e.field.reportValidity()))return false;
    try{
     const next=format.applyGridCorrections(input.value,pending.map(({field,line,column,original,kind,index})=>({line,column,original,kind,index,replacement:field.value})),reviewSnapshot.text);
     input.value=next;editors=[];return true;
    }catch(e){error.textContent=e.message;pending[0].field.focus();sync();return false;}
   }
   function applyPreview(){gridButton.click();}

   // Editing a proposed cell value must not remove its own editor.
   // Apply explicitly rebuilds the preview after committing it.
   grid.addEventListener('input',event=>{if(!review.contains(event.target)){if(event.target===input){
     confirmedNames.clear();undoNames=null;originalNames.clear();pendingMemory.clear();nameDecisions.clear();
     // A pasted or reordered row can no longer be tied to a source crop.
     photoNames?.clear();
    }invalidate();}});
   selector.onchange=()=>{
    if(currentImage){readImage(currentImage);return;}
    recovery.hidden=true;acceptRecovery.checked=false;
    showLayout(selector.value==='grid');input.value=format.gridTemplate;invalidate({reset:true});
   };
   function jumpToCell(issue){
    if(!requireCurrentReview())return;
    const lines=input.value.split('\n'),index=issue.line-1;
    if(index<0||index>=lines.length)return;
    const row=lines[index],sep=row.includes('\t')?'\t':'|',cells=row.split(sep);
    const before=lines.slice(0,index).reduce((total,line)=>total+line.length+1,0);
    const col=Math.min(issue.column,cells.length-1);
    const left=before+cells.slice(0,col).reduce((total,cell)=>total+cell.length+1,0);
    input.focus({preventScroll:true});input.setSelectionRange(left,left+cells[col].length);
    const lineHeight=parseFloat(getComputedStyle(input).lineHeight)||22;
    input.scrollTop=Math.max(0,(index-1)*lineHeight);
    input.scrollIntoView({block:'nearest'});
   }
   function replaceCell(issue,value){
    const lines=input.value.split('\n'),i=issue.line-1;
    const sep=lines[i].includes('\t')?'\t':'|',cells=lines[i].split(sep);
    while(cells.length<=issue.column)cells.push('');
    cells[issue.column]=value;lines[i]=cells.join(sep);input.value=lines.join('\n');
   }
   async function rereadOneCell(issue,button,result,addCandidate){
    if(busy||!dialog.open||!conflicts.includes(issue))return;
    const id=token,active=()=>id===token&&dialog.open;
    busy=true;sync();button.disabled=true;result.textContent='Reading just this original cell…';
    let cell,localWorker,timer,timedOut=false;
    try{
     const {x,y,w,h}=issue.crop;
     const inset=Math.min(1.5,h*.08),zoom=Math.min(6,1900/Math.max(w,h)),pad=20;
     cell=document.createElement('canvas');cell.width=Math.ceil(w*zoom+pad*2);cell.height=Math.ceil(h*zoom+pad*2);
     const ctx=cell.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,cell.width,cell.height);
     ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
     ctx.drawImage(preview,x+inset,y+inset,Math.max(1,w-inset*2),Math.max(1,h-inset*2),pad,pad,(w-inset*2)*zoom,(h-inset*2)*zoom);
     // No numeric whitelist: handwritten notes, units and skipped sets
     // must not be coerced into numbers by a more focused recognition pass.
     const task=(async()=>{
      const ocr=await engine();
      if(!active()||timedOut)return '';
      localWorker=await ocr.createWorker('eng',1,{workerPath:local('ocr-worker.min.js'),corePath:local('ocr-core.wasm.js'),langPath:local('ocr-lang'),workerBlobURL:false,cacheMethod:'none'});
      if(!active()||timedOut){await localWorker.terminate();return '';}
      worker=localWorker;
      await localWorker.setParameters({tessedit_pageseg_mode:'7',preserve_interword_spaces:'1'});
      const {data}=await localWorker.recognize(cell);
      return String(data?.text||'').trim().replace(/\s+/g,' ').slice(0,500);
     })();
     const candidate=await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>{timedOut=true;reject(Error('Cell reading timed out.'));},25000);})]);
     if(active()&&conflicts.includes(issue)){
      if(candidate){
       if(!issue.options)issue.options=[{label:'Full image',value:issue.first},...(issue.second!==undefined?[{label:'Close-up',value:issue.second}]:[])];
       if(!issue.options.some(o=>o.value===candidate)){
        issue.options.push({label:'Focused cell',value:candidate});addCandidate(candidate);
        result.textContent='Additional reading available. Choose it only if it matches the original.';
       }else result.textContent='The focused reading matched an existing choice. Verify it against the original.';
      }else result.textContent='No additional readable result. Correct this cell from the original.';
     }
    }catch(e){if(active())result.textContent='Could not re-read this cell. Use the original or paste the spreadsheet.';}
    finally{
     clearTimeout(timer);
     if(localWorker){if(worker===localWorker)worker=null;localWorker.terminate().catch(()=>{});}
     if(cell)cell.width=cell.height=0;
     if(active()){busy=false;sync();button.disabled=false;}
    }
   }
   function showConflicts(){
    conflictReview.replaceChildren();
    input.readOnly=conflicts.length>0;
    if(!conflicts.length){conflictPage=0;return;}
    const pageSize=8;
    conflictPage=Math.min(conflictPage,Math.floor((conflicts.length-1)/pageSize));
    const from=conflictPage*pageSize,details=document.createElement('details');details.open=true;
    const head=document.createElement('summary');head.textContent=conflicts.length+' screenshot cells to confirm before preview';details.append(head);
    const nav=document.createElement('div');nav.className='programming-workspace-actions';
    const position=document.createElement('p');position.textContent='Showing '+(from+1)+'–'+Math.min(from+pageSize,conflicts.length)+' of '+conflicts.length+' remaining cells.';
    const previous=document.createElement('button'),next=document.createElement('button');
    previous.type=next.type='button';previous.className=next.className='btn-secondary';previous.textContent='Previous cells';next.textContent='Next cells';
    previous.disabled=from===0;next.disabled=from+pageSize>=conflicts.length;
    previous.onclick=()=>{conflictPage--;showConflicts();conflictReview.querySelector('summary')?.focus();};
    next.onclick=()=>{conflictPage++;showConflicts();conflictReview.querySelector('summary')?.focus();};
    nav.append(position,previous,next);details.append(nav);
    for(const issue of conflicts.slice(from,from+pageSize)){
     const item=document.createElement('fieldset'),label=document.createElement('legend');
     label.textContent=issue.message;item.append(label);
     const crop=document.createElement('canvas'),{x,y,w,h}=issue.crop;
     crop.width=Math.ceil(w);crop.height=Math.ceil(h);
     crop.style.width='min(100%, 320px)';crop.style.height='auto';
     crop.setAttribute('role','img');crop.setAttribute('aria-label','Original cell: '+issue.message);
     crop.getContext('2d').drawImage(preview,x,y,w,h,0,0,crop.width,crop.height);
     item.append(crop);
     const labelEdit=document.createElement('label'),edit=document.createElement('input');
     labelEdit.textContent='Corrected cell value';edit.className='input';edit.value=issue.first||'';labelEdit.append(edit);
     function resolve(value){
      if(/[|\t\r\n]/.test(value)){edit.setCustomValidity('Use a value for just this cell.');edit.reportValidity();return;}
      replaceCell(issue,value);conflicts=conflicts.filter(other=>other!==issue);
      showConflicts();invalidate();(conflictReview.querySelector('summary')||gridButton).focus();
     }
     const options=issue.options?issue.options.map(o=>[o.label,o.value]):[['Full image',issue.first],...(issue.second!==undefined?[['Close-up',issue.second]]:[]),...(issue.alternative!==undefined?[['Higher contrast',issue.alternative]]:[])];
     for(const [pass,value] of options){
      const b=document.createElement('button');b.type='button';b.className='btn-secondary';
      b.textContent=pass+': '+(value||'Leave blank');b.onclick=()=>resolve(value);item.append(b);
     }
     const parts=format.numericReviewParts(issue);
     if(parts){
      const details=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent='Review individual sets';details.append(summary);
      const hint=document.createElement('p');hint.className='more-hint';hint.textContent='Compare each set with the original cell. Choose a reading or edit just that set.';details.append(hint);
      const fields=parts.map((part,i)=>{
       const label=document.createElement('label'),field=document.createElement('input');
       label.textContent='Set '+(i+1)+' reading';field.className='input';field.value=part.value;
       label.append(field);details.append(label);
       for(const value of part.choices){
        if(part.choices.length<2)break;
        const choice=document.createElement('button');
        choice.type='button';choice.className='btn-secondary';choice.textContent='Set '+(i+1)+': '+value;
        choice.onclick=()=>{field.value=value;reviewed.checked=false;apply.disabled=true;};details.append(choice);
       }
       field.oninput=()=>{field.setCustomValidity('');reviewed.checked=false;apply.disabled=true;};
       return field;
      });
      const label=document.createElement('label'),reviewed=document.createElement('input'),apply=document.createElement('button');
      reviewed.type='checkbox';label.append(reviewed,' I checked each set against the original cell.');
      apply.type='button';apply.className='btn-primary';apply.textContent='Use reviewed sets';apply.disabled=true;
      reviewed.onchange=()=>{apply.disabled=!reviewed.checked;};
      apply.onclick=()=>{
       if(!reviewed.checked||!conflicts.includes(issue))return;
       for(const field of fields){if(!field.value.trim()||/[,|\t\r\n]/.test(field.value)){field.setCustomValidity('Enter one set reading, without a comma or a new line.');field.reportValidity();return;}}
       resolve(fields.map(field=>field.value.trim()).join(', '));
      };
      details.append(label,apply);item.append(details);
     }
     const reread=document.createElement('button'),rereadResult=document.createElement('p');
     reread.type='button';reread.className='btn-secondary';reread.textContent='Read this cell again';
     rereadResult.className='more-hint';rereadResult.setAttribute('aria-live','polite');
     reread.onclick=()=>rereadOneCell(issue,reread,rereadResult,value=>{
      const candidate=document.createElement('button');candidate.type='button';candidate.className='btn-secondary';
      candidate.textContent='Focused cell: '+value;candidate.onclick=()=>resolve(value);reread.before(candidate);
     });
     item.append(reread,rereadResult);
     const save=document.createElement('button');save.type='button';save.className='btn-secondary';save.textContent='Use corrected value';
     edit.oninput=()=>edit.setCustomValidity('');
     save.onclick=()=>resolve(edit.value);item.append(labelEdit,save);details.append(item);
    }
    conflictReview.append(details);
   }
   function showNameReview(issues){
    const intro=document.createElement('p');
    intro.textContent='Check the exercise names the screenshot reader didn’t recognize. These are suggestions, not replacements.';
    review.append(intro);
    for(const issue of issues){
     const box=document.createElement('fieldset'),heading=document.createElement('legend');
     box.dataset.photoNameReview='true';heading.textContent=issue.message;box.append(heading);
     const bounds=photoNames.get(format.reviewKey(issue.line,issue.name));
     if(bounds){
      const canvas=document.createElement('canvas'),{x,y,w,h}=bounds;
      canvas.width=Math.ceil(w);canvas.height=Math.ceil(h);
      canvas.style.width='min(100%, 280px)';canvas.style.height='auto';
      canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Original lift name: '+issue.name);
      canvas.getContext('2d').drawImage(preview,x,y,w,h,0,0,canvas.width,canvas.height);
      box.append(canvas);
     }
     const label=document.createElement('label'),edit=document.createElement('input');
     label.textContent='Corrected exercise name';edit.className='input';edit.setAttribute('list','exercise-list');edit.maxLength=120;
     label.append(edit);
     const matches=issues.filter(other=>other.name===issue.name);
     const canRemember=originalNames.has(issue.name)&&!/^[^\p{L}]*$/u.test(issue.name);
     const remember=document.createElement('input');remember.type='checkbox';
     if(canRemember){
      const option=document.createElement('label');
      option.append(remember,' Remember this corrected name on this device');
      box.append(option);
     }
     const remembered=canRemember?format.nameMemorySuggestion(savedNames(),issue.name):'';
     const repeat=document.createElement('input');repeat.type='checkbox';
     if(matches.length>1){
      const option=document.createElement('label');
      option.append(repeat,' Apply to all '+matches.length+' exact matches in this screenshot');
      const locations=document.createElement('p');locations.className='more-hint';
      locations.textContent=matches.map(m=>'Day '+m.day+' (line '+m.line+')').join(', ');
      box.append(option,locations);
     }
     function choose(value){
      if(!requireCurrentReview())return;
      const targets=repeat.checked?matches:[issue];
      let result;
      try{result=format.correctGridNames(input.value,targets,value);}
      catch(e){edit.setCustomValidity(e.message);edit.reportValidity();return;}
      undoNames={before:input.value,after:result.text,confirmed:new Set(confirmedNames),count:targets.length,memory:new Map(pendingMemory),decisions:new Map(nameDecisions)};
      const corrected=String(value).trim();
      if(canRemember){
       const previous=nameDecisions.get(issue.name);
       // If identical OCR labels mean different exercises in this image,
       // do not learn a global mapping (even if a checkbox was selected).
       const decision=previous===undefined?corrected:previous===corrected?corrected:null;
       nameDecisions.set(issue.name,decision);
       if(decision===null||corrected===issue.name)pendingMemory.delete(issue.name);
       else if(remember.checked)pendingMemory.set(issue.name,corrected);
      }
      input.value=result.text;
      for(const key of result.keys)confirmedNames.add(key);
      gridButton.click();(review.querySelector('legend')||gridButton).scrollIntoView({block:'nearest'});
      (review.querySelector('fieldset button')||gridButton).focus({preventScroll:true});
     }
     function addChoice(label,value){
      const b=document.createElement('button');b.type='button';b.className='btn-secondary';b.textContent=label;b.onclick=()=>choose(value);box.append(b);
     }
     if(remembered)addChoice('Use remembered name: '+remembered,remembered);
     for(const name of issue.suggestions)addChoice('Use '+name,name);
     addChoice('Keep as custom exercise',issue.name);
     const apply=document.createElement('button');apply.type='button';apply.className='btn-primary';apply.textContent='Use corrected name';
     apply.onclick=()=>choose(edit.value);edit.oninput=()=>edit.setCustomValidity('');
     box.append(label,apply);review.append(box);
    }
   }
   function showIssues(issues,blocking){
    if(!issues.length)return;
    const details=document.createElement('details');details.open=true;
    const title=document.createElement('summary');title.textContent=issues.length+(blocking?' corrections required':' items to check');details.append(title);
    const list=document.createElement('ul');
    for(const issue of issues){
     const item=document.createElement('li'),message=document.createElement('span'),button=document.createElement('button');
     message.textContent=issue.message+' ';button.type='button';button.className='btn-secondary';button.textContent='Go to cell';
     button.setAttribute('aria-label','Go to cell: '+issue.message);button.onclick=()=>jumpToCell(issue);
     const edit=document.createElement('button');
     edit.type='button';edit.className='btn-secondary';edit.textContent='Edit only this cell';
     edit.setAttribute('aria-label','Edit only this cell: '+issue.message);
     edit.onclick=()=>{
      if(!requireCurrentReview())return;
      const lines=input.value.split('\n'),index=issue.line-1;
      if(index<1||index>=lines.length)return;
      const sep=lines[index].includes('\t')?'\t':'|';
      const cells=lines[index].split(sep);
      const label=document.createElement('label'),field=document.createElement('input'),apply=document.createElement('button');
      label.textContent='Cell value';field.className='input';field.value=cells[issue.column]||'';
      label.append(field);
      apply.type='button';apply.className='btn-primary';apply.textContent='Apply and preview';
      const before=document.createElement('p');before.className='more-hint';before.textContent='Recognized cell: '+(field.value||'(blank)');
      registerCorrection(issue,field,'cell');
      apply.onclick=applyPreview;
      field.oninput=()=>field.setCustomValidity('');
      edit.replaceWith(before,label,apply);field.focus();
     };
     item.append(message,button,edit);
     if(issue.omitted||issue.suspect){message.style.color='#dc2626';message.style.fontWeight='600';}
     if(issue.unclear?.length){
      const fields=issue.unclear.map(entry=>{
       const label=document.createElement('label'),field=document.createElement('input');
       label.textContent='Correct set '+(entry.index+1)+' · '+(entry.duration?'actual duration':mode==='history'?'actual result':'planned target');
       field.className='input';field.value=entry.original;field.placeholder=entry.duration?'e.g. :30 or 30 sec':'Weight × reps';
       field.oninput=()=>field.setCustomValidity('');
       const before=document.createElement('p');before.className='more-hint';before.textContent='Recognized set '+(entry.index+1)+': '+(entry.original||'(blank)');
       label.append(field);item.append(before,label);registerCorrection(issue,field,'set',entry.index);return {entry,field};
      });
      const apply=document.createElement('button');apply.type='button';apply.className='btn-primary';apply.textContent='Preview set corrections';
      apply.onclick=applyPreview;
      item.append(apply);
     }
     if(issue.missingReps?.length){
      const fields=issue.missingReps.map(({index,weight,unit})=>{
       const label=document.createElement('label'),field=document.createElement('input');
       label.textContent='Actual reps for set '+(index+1)+' ('+weight+' '+unit+')';
       field.type='number';field.min='1';field.max='999';field.step='1';field.inputMode='numeric';field.className='input';
       label.append(field);item.append(label);registerCorrection(issue,field,'reps',index);return [index,field];
      });
      const apply=document.createElement('button');apply.type='button';apply.className='btn-primary';apply.textContent='Apply actual reps';
      apply.onclick=applyPreview;
      item.append(apply);
     }
     list.append(item);
    }
    if(editors.length||issues.length){
     const applyAll=document.createElement('button');applyAll.type='button';applyAll.className='btn-primary';applyAll.textContent='Apply all corrections and preview';applyAll.onclick=applyPreview;
     const discard=document.createElement('button');discard.type='button';discard.className='btn-secondary';discard.textContent='Discard unapplied corrections';discard.onclick=()=>{editors=[];gridButton.click();};
     details.append(applyAll,discard);
    }
    details.append(list);review.append(details);
   }
   gridButton.onclick=()=>{
    if(!applyPending())return;
    invalidate({reset:true});
    // Bind all issue coordinates and editor values to this reviewed source.
    reviewSnapshot=snapshot();
    try{
     if(photoNames){
      if(undoNames&&undoNames.after===input.value){
       const undo=document.createElement('button');undo.type='button';undo.className='btn-secondary';
       undo.textContent='Undo last name review ('+undoNames.count+' '+(undoNames.count===1?'row':'rows')+')';
       undo.onclick=()=>{
        if(!undoNames||input.value!==undoNames.after||!requireCurrentReview())return;
        if(pendingChanges().length){error.textContent='Apply or discard your unapplied corrections before undoing the name review.';sync();return;}
        input.value=undoNames.before;confirmedNames.clear();
        for(const key of undoNames.confirmed)confirmedNames.add(key);
        pendingMemory=undoNames.memory;nameDecisions=undoNames.decisions;
        undoNames=null;gridButton.click();(review.querySelector('fieldset button')||gridButton).focus();
       };
       review.append(undo);
      }
      const catalog=[...Array.from(document.querySelectorAll('#exercise-list option'),option=>({name:option.value})),
       ...(window.LoadnoteExerciseReference?.entries||[]),...(typeof data==='object'?data?.exerciseCatalog||[]:[])];
      const issues=format.checkGridNames(input.value,catalog,confirmedNames);
      if(issues.length){showNameReview(issues);sync();return;}
     }
     const result=format.convertGrid(input.value,mode,reviewOptions());
     gridValue=result.value;
     const summary=document.createElement('p');
     summary.textContent=result.count?result.count+(result.count===1?' import row across ':' import rows across ')+result.groups.length+(result.groups.length===1?' session.':' sessions.')+' Open sessions to check the values.':'No importable entries yet. Check the grid and the flagged cells.';
     review.append(summary);
     if(result.continued){
      const note=document.createElement('p');note.className='more-hint';
      note.textContent=result.continued+' exercise row(s) with a blank Day use the preceding labeled day. Check the session dates below.';
      review.append(note);
     }
     const breakdown=document.createElement('details'),title=document.createElement('summary');
     const omitted=result.weekReview.reduce((sum,w)=>sum+w.omitted,0);
     omittedCount=omitted;omission.hidden=!omitted;omission.style.display=omitted?'':'none';omitText.textContent='I explicitly approve excluding '+omitted+' unreadable or incompatible '+(omitted===1?'entry':'entries')+' from this import.';
     title.textContent='Review by week · '+omitted+' unreadable or incompatible '+(omitted===1?'entry':'entries')+' omitted';
     breakdown.append(title);
     const list=document.createElement('ul');
     for(const w of result.weekReview){
      const item=document.createElement('li');
      item.textContent='Week '+w.week+' · Sessions: '+w.sessions+' · Entries included: '+w.included+
       ' · Skipped cells: '+w.skippedCells+(w.skippedEntries?' · Skipped sets: '+w.skippedEntries:'')+' · Blank cells: '+w.blankCells+' · Omitted entries: '+w.omitted;
      if(w.firstIssue){
       const jump=document.createElement('button');jump.type='button';jump.className='btn-secondary';
       jump.textContent='Check first flagged cell in Week '+w.week;
       jump.onclick=()=>jumpToCell(w.firstIssue);item.append(' ',jump);
      }
      list.append(item);
     }
     breakdown.append(list);review.append(breakdown);
     if(result.reviewEvidence.length){
      const panel=document.createElement('div'),message=document.createElement('p'),saveEvidence=document.createElement('button'),download=document.createElement('button'),savedStatus=document.createElement('p');
      message.className='more-hint';message.textContent=result.reviewEvidence.length+' unresolved cell(s) can be kept for later review, without counting their loads as completed sets. Save or download before continuing if you want to keep them.';
      saveEvidence.type='button';saveEvidence.className='btn-secondary';saveEvidence.textContent='Save unresolved evidence on this device';
      download.type='button';download.className='btn-secondary';download.textContent='Download unresolved evidence';
      savedStatus.setAttribute('aria-live','polite');
      const current=()=>requireCurrentReview()&&!pendingChanges().length;
      saveEvidence.onclick=()=>{if(!current())return;try{format.saveUnresolvedEvidence(window.localStorage,mode,result.reviewEvidence);savedStatus.textContent='Saved for review only. No workout was saved.';renderArchive();}catch(e){savedStatus.textContent=e.message;}};
      download.onclick=()=>{if(current())evidenceDownload({savedAt:new Date().toISOString(),mode,cells:result.reviewEvidence});};
      panel.append(message,saveEvidence,download,savedStatus);review.append(panel);
     }
     showIssues(result.issues,false);
     for(const group of result.groups){
      const session=document.createElement('details'),heading=document.createElement('summary'),list=document.createElement('ul');
      heading.textContent=group.label;session.append(heading);
      for(const line of group.lines){const li=document.createElement('li');li.textContent=line;list.append(li);}
      session.append(list);review.append(session);
     }
    }catch(e){
     if(e.gridIssues?.length){error.textContent='Fix the listed grid cells, then preview again.';showIssues(e.gridIssues,true);}
     else error.textContent=e.message;
    }
    sync();
   };
   function sync(){submit.disabled=busy||!confirm.checked||(gridMode&&(!reviewMatches()||pendingChanges().length>0||omittedCount>0&&!omit.checked))||!(gridMode?gridValue:draft.value.trim());gridButton.disabled=busy||conflicts.length>0||(!recovery.hidden&&!acceptRecovery.checked);}
   function stop(){
    token++;busy=false;
    if(worker){worker.terminate().catch(()=>{});worker=null;}
    preview.width=0;preview.height=0;
   }
   draft.oninput=()=>{confirm.checked=false;error.textContent='';sync();};
   confirm.onchange=sync;
   cancel.onclick=()=>dialog.close();
   dialog.addEventListener('close',()=>{stop();dialog.remove();const opener=pasteOnly?pasteLauncher:launcher;if(opener.isConnected)opener.focus();});
   file.onchange=()=>{const image=file.files?.[0];if(image){currentImage=image;readImage(image);}};
   async function readImage(image){
    stop();conflicts=[];conflictPage=0;photoNames=null;undoNames=null;confirmedNames.clear();originalNames.clear();pendingMemory.clear();nameDecisions.clear();showConflicts();const id=token,choice=selector.value;
    let isGrid=choice==='grid';
    recovery.hidden=true;acceptRecovery.checked=false;
    input.value=format.gridTemplate;showLayout(isGrid);invalidate({reset:true});
    original.hidden=true;original.open=false;draft.value='';
    busy=true;status.textContent='Opening the screenshot…';sync();
    const active=()=>id===token&&dialog.open;
    let timer,preparedGrid;
    try{
     if(image.size>8*1024*1024)throw Error('Choose a PNG or JPEG screenshot under 8 MB.');
     const sig=new Uint8Array(await image.slice(0,8).arrayBuffer());
     if(!active())return;
     const png=[137,80,78,71,13,10,26,10].every((value,i)=>sig[i]===value),jpeg=sig[0]===255&&sig[1]===216&&sig[2]===255;
     if(!png&&!jpeg)throw Error('Choose a PNG or JPEG screenshot under 8 MB.');
     const decoded=image.slice(0,image.size,png?'image/png':'image/jpeg');
     const bitmap=await createImageBitmap(decoded);
     try{
      if(!active())return;
      if(!bitmap.width||bitmap.width*bitmap.height>16000000)throw Error('Crop the screenshot to the workout or plan and try again.');
      const scale=Math.min(1,3000/Math.max(bitmap.width,bitmap.height),Math.sqrt(3600000/(bitmap.width*bitmap.height)));
      preview.width=Math.max(1,Math.round(bitmap.width*scale));
      preview.height=Math.max(1,Math.round(bitmap.height*scale));
      preview.getContext('2d').drawImage(bitmap,0,0,preview.width,preview.height);
      if(isGrid||choice==='auto'&&bitmap.width>=bitmap.height*1.4){
       preparedGrid=cleanGridImage(bitmap);
       // Only route automatically when the sheet's repeated colored Day
       // bands and vertical boundaries match. OCR still checks Week labels.
       if(choice==='auto'&&preparedGrid.geometry){
        isGrid=true;showLayout(true);
       }
      }
     }finally{bitmap.close();}
     original.hidden=false;status.textContent='Reading the screenshot on this device…';
     timer=setTimeout(()=>{if(active()){token++;busy=false;if(worker){worker.terminate().catch(()=>{});worker=null;}status.textContent='';error.textContent='The reader took too long. Try a smaller screenshot or paste corrected text.';sync();}},isGrid?150000:60000);
     const ocr=await engine();if(!active())return;
     let failWorker;
     const failure=new Promise((_,reject)=>{failWorker=reject;});
     const localWorker=await Promise.race([failure,ocr.createWorker('eng',1,{workerPath:local('ocr-worker.min.js'),corePath:local('ocr-core.wasm.js'),langPath:local('ocr-lang'),workerBlobURL:false,cacheMethod:'none',errorHandler:()=>failWorker(Error('The local reader could not start or read this image. Try a clearer crop.'))})]);
     if(!active()){await localWorker.terminate();return;}
     worker=localWorker;
     await worker.setParameters({preserve_interword_spaces:'1'});
     if(!active())return;
     if(isGrid)await worker.setParameters({tessedit_pageseg_mode:'11'});
     if(!active())return;
     const {data}=isGrid
      ?await worker.recognize(preparedGrid.canvas,{}, {blocks:true})
      :await worker.recognize(decoded);
     if(!active())return;
     if(isGrid){
      if(preparedGrid.geometry?.recoveredOuter||preparedGrid.geometry?.trailingCrop){
       status.textContent='Checking the numbered Day headings…';
       preparedGrid.geometry.verifiedBandLabels=await readBandLabels(worker,preparedGrid.canvas,preparedGrid.geometry,active);
       if(!active())return;
      }
      let gridRows=format.readGrid(data.blocks,preparedGrid.geometry);
      const tiles=preparedGrid.tiles;
      const croppedBottom=!!(gridRows.physicalLayout&&tiles?.trailingCrop),dayLayoutReview=!!gridRows.dayLayoutReview;
      let checkedCloseup=false;
      // For dense ruled sheets the rows were independently recovered from
      // the colored bands and outer border; read the original physical cells
      // twice, rather than correcting a noisy whole-image table cell by cell.
      if(tiles?.dense&&gridRows.physicalLayout&&!gridRows.leadingDayCount&&tiles.columns+1===gridRows[0].length&&tiles.dayNumbers.length===gridRows.length-1&&gridRows.slice(1).every((row,i)=>row[0]===String(tiles.dayNumbers[i]))){
       status.textContent='Reading enlarged spreadsheet cells…';
       const closeup=await worker.recognize(tiles.canvas,{}, {blocks:true}).catch(()=>null);
       if(!active())return;
       if(closeup?.data?.blocks?.length){
        const cells=format.readGridTiles(closeup.data.blocks,tiles,gridRows[0]);
        status.textContent='Checking cells with a second contrast reading…';
        tiles.render(true);
        const alternative=await worker.recognize(tiles.canvas,{}, {blocks:true}).catch(()=>null);
        if(!active())return;
        const other=alternative?.data?.blocks?.length?format.readGridTiles(alternative.data.blocks,tiles,gridRows[0]):null;
        // The wide and two cell atlas reads are already available. Give
        // the independent single-line reader its own bounded time budget;
        // a slow phone can still use the earlier safe, reviewed result.
        clearTimeout(timer);
        const focused=gridRows.map((row,r)=>{
         if(r===0)return row;
         const values=[row[0],...row.slice(1).map(()=> '')];
         Object.defineProperty(values,'cellConfidence',{value:row.map(()=>null)});
         return values;
        });
        const crop=document.createElement('canvas');
        const candidates=tiles.ink.flatMap((row,r)=>row.map((ink,c)=>({r,c,ink}))).filter(({ink,c})=>ink&&c>=3);
        if(candidates.length>180){
         const priority=({r,c})=>{
          const a=cells[r+1][c+1],b=other?.[r+1]?.[c+1];
          return !a||!b||a!==b||(cells[r+1].cellConfidence?.[c+1]??0)<75?0:1;
         };
         candidates.sort((a,b)=>priority(a)-priority(b));
        }
        const limit=Math.min(candidates.length,180),deadline=performance.now()+60000;
        const bounded=async task=>{
         let timeout;
         try{return await Promise.race([task,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Individual cell reading budget reached.')),Math.max(0,deadline-performance.now()));})]);}
         finally{clearTimeout(timeout);}
        };
        let readCount=0;
        try{
         status.textContent='Checking numbers in individual spreadsheet cells…';
         await bounded(worker.setParameters({tessedit_pageseg_mode:'7'}));
         for(const {r,c} of candidates.slice(0,limit)){
          if(!active()||performance.now()>=deadline)break;
          if(!tiles.renderSingle(r,c,crop))continue;
          const result=await bounded(worker.recognize(crop));
          if(!active())return;
          const value=String(result?.data?.text||'').trim().replace(/\s+/g,' ').slice(0,500);
          // Do not manufacture a reading or infer lost punctuation.
          if(value&&Number.isFinite(result?.data?.confidence)){
           focused[r+1][c+1]=value;focused[r+1].cellConfidence[c+1]=result.data.confidence;
          }
          readCount++;
          if(readCount%8===0)status.textContent='Checking individual cells ('+readCount+' of '+limit+')…';
         }
        }catch(e){
         // Keep every earlier reading, but release a stalled worker.
         if(active()&&worker){worker.terminate().catch(()=>{});worker=null;}
        }finally{crop.width=crop.height=0;}
        if(!active())return;
        // A second, explicitly numeric OCR view supplies review choices
        // for ambiguous lists. Restrict it to cells already read as numeric
        // by at least two passes; never force words or blank cells to digits.
        const numeric=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
        if(worker&&active()){
         const eligible=candidates.filter(({r,c})=>format.numericDetailEligible([cells[r+1][c+1],other?.[r+1]?.[c+1],focused[r+1][c+1],gridRows[r+1][c+1]]));
         const atlas=document.createElement('canvas'),end=performance.now()+30000;
         const within=async task=>{
          let timeout;
          try{return await Promise.race([task,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Numeric detail budget reached.')),Math.max(0,end-performance.now()));})]);}
          finally{clearTimeout(timeout);}
         };
         try{
          status.textContent='Checking ambiguous weight and rep lists…';
          await within(worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'0123456789.,:xX×@% '}));
          for(let i=0;i<Math.min(eligible.length,180)&&active()&&performance.now()<end;i+=10){
           const layout=tiles.renderNumeric(eligible.slice(i,Math.min(i+10,180)),atlas);
           if(!layout)continue;
           const result=await within(worker.recognize(atlas,{}, {blocks:true}));
           if(!active())return;
           const readings=format.readGridTiles(result?.data?.blocks,layout,['Day','Numeric detail']);
           const grouped=new Map();
           layout.pieces.forEach(({r,c,part},j)=>{
            const k=r+','+c;if(!grouped.has(k))grouped.set(k,{r,c,parts:[]});
            grouped.get(k).parts[part]=readings[j+1][1];
           });
           for(const {r,c,parts} of grouped.values())if(parts.length&&parts.every(Boolean))numeric[r+1][c+1]=parts.join(' ');
          }
         }catch(e){if(active()&&worker){worker.terminate().catch(()=>{});worker=null;}}
         finally{atlas.width=atlas.height=0;}
        }
        if(!active())return;
        // Preserve the existing three readings and normal focused pass.
        // A raw-line view skips page-layout heuristics on the same isolated
        // original physical cell. It does not whitelist digits or infer a
        // missing weight. Time and count caps keep the extra pass optional.
        const rawLine=gridRows.map((row,r)=>{
         if(!r)return row;
         const values=[row[0],...row.slice(1).map(()=> '')];
         Object.defineProperty(values,'cellConfidence',{value:row.map(()=>null)});
         return values;
        });
        if(worker&&active()){
         const candidatesRaw=candidates.filter(({r,c})=>format.preferRawNumericLine([cells[r+1][c+1],other?.[r+1]?.[c+1],focused[r+1][c+1]],gridRows[r+1][c+1]));
         const priority=({r,c})=>{
          const reads=[cells[r+1][c+1],other?.[r+1]?.[c+1],focused[r+1][c+1],gridRows[r+1][c+1]].filter(Boolean).map(v=>v.replace(/\s+/g,''));
          return new Set(reads).size>1?0:1;
         };
         candidatesRaw.sort((a,b)=>priority(a)-priority(b));
         const crop=document.createElement('canvas'),end=performance.now()+35000;
         const within=async task=>{
          let timeout;
          try{return await Promise.race([task,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Raw weight line budget reached.')),Math.max(0,end-performance.now()));})]);}
          finally{clearTimeout(timeout);}
         };
         try{
          status.textContent='Rechecking weight-only lines…';
          await within(worker.setParameters({tessedit_pageseg_mode:'13',tessedit_char_whitelist:''}));
          for(const {r,c} of candidatesRaw.slice(0,120)){
           if(!active()||performance.now()>=end)break;
           if(!tiles.renderSingle(r,c,crop))continue;
           const result=await within(worker.recognize(crop,{}, {blocks:true}));
           if(!active())return;
           const reading=String(result?.data?.text||'').trim().replace(/\s+/g,' ').slice(0,500);
           const words=(result?.data?.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).flatMap(l=>l.words||[])));
           const scores=words.map(w=>w.confidence).filter(Number.isFinite);
           const confidence=scores.length?Math.min(...scores):result?.data?.confidence;
           if(reading&&Number.isFinite(confidence)){rawLine[r+1][c+1]=reading;rawLine[r+1].cellConfidence[c+1]=confidence;}
          }
         }catch(e){if(active()&&worker){worker.terminate().catch(()=>{});worker=null;}}
         finally{crop.width=crop.height=0;}
        }
        if(!active())return;
        let combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine);
        // A small bundled classifier has independent synthetic-glyph
        // training rather than another reading by the same OCR engine.
        // Work in verified physical cells; do not use training history,
        // upload anything or fill missing values. Yield and cap runtime.
        const digitReader=window.LoadnoteScreenshotDigits;
        let digitLine,symbolLine,completeLine,refinedLine,consensusLine,noteLine,isolatedLine,rulingLine,tailLine,unitLine,notationLine;
        const symbolPaths=new Map();
        if(digitReader&&tiles.readPixelDigits){
         digitLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
         const end=performance.now()+15000;
         let count=0,examined=0;
         status.textContent='Checking slashed zeros against the original pixels…';
         for(const {r,c} of candidates){
          if(!active())return;
          if(examined>=160||performance.now()>=end)break;
          const j=r+1,k=c+1,proposal=combined.rows[j][k];
          if(!digitReader.eligible(proposal,[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k],numeric[j][k]],gridRows[j][k]))continue;
          examined++;
          try{
           const value=tiles.readPixelDigits(r,c,proposal);
           if(value){digitLine[j][k]=value;count++;}
          }catch(e){/* earlier OCR remains available if pixels cannot be read */}
          if(examined%2===0)await new Promise(resolve=>setTimeout(resolve,0));
         }
         if(!active())return;
         if(count)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine);
        }
        const symbolReader=window.LoadnoteScreenshotSymbols;
        if(symbolReader&&tiles.readPixelSymbols){
         symbolLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
         const end=performance.now()+20000;
         let count=0,examined=0;
         status.textContent='Checking reps, timing and separators against the original pixels…';
         for(const {r,c} of candidates){
          if(!active())return;
          if(examined>=160||performance.now()>=end)break;
          const j=r+1,k=c+1,proposal=combined.rows[j][k];
          const physical=[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k]],wide=gridRows[j][k];
          if(!symbolReader.eligible(proposal,physical,wide))continue;
          examined++;
          try{
           const paths=tiles.readPixelSymbols(r,c);
           symbolPaths.set(j+','+k,paths);
           const value=symbolReader.choose(proposal,physical,wide,paths,[cells[j][2],other?.[j]?.[2]]);
           if(value){symbolLine[j][k]=value;count++;}
          }catch(e){/* earlier readings remain available on abstention */}
          if(examined%2===0)await new Promise(resolve=>setTimeout(resolve,0));
         }
         if(!active())return;
         if(count)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine,symbolLine);
        }
        // Independent sequence recognition sees the whole physical line
        // rather than selecting characters under an OCR-shaped template.
        const lineReader=window.LoadnoteScreenshotLines;
        if(lineReader&&tiles.readPixelLine){
         const lineReadings=completeLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
         const end=performance.now()+20000;
         let count=0,examined=0;
         const linePaths=new Map();
         status.textContent='Comparing complete numeric lines against the original pixels…';
         for(const {r,c} of candidates){
          if(!active())return;
          if(examined>=160||performance.now()>=end)break;
          const j=r+1,k=c+1,key=j+','+k,proposal=combined.rows[j][k];
          const physical=[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k]],wide=gridRows[j][k];
          if(!lineReader.eligible(proposal,physical,wide))continue;
          examined++;
          try{
           const views=tiles.readPixelLine(r,c)||[];
           linePaths.set(key,views);
           const kinds=views.map(p=>p[0]&&lineReader.candidateKind(proposal,physical,wide,p[0].text));
           if(kinds.some(Boolean)){
            const glyph=kinds.includes('pixel')?(symbolPaths.has(key)?symbolPaths.get(key):tiles.readPixelSymbols?.(r,c)):null;
            const value=lineReader.chooseViews(proposal,physical,wide,views,glyph);
            if(value){lineReadings[j][k]=value;count++;}
           }
          }catch(e){/* keep earlier reviewed proposal */}
          if(examined%2===0)await new Promise(resolve=>setTimeout(resolve,0));
         }
         if(!active())return;
         if(count)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine,symbolLine,lineReadings);
         // Keep the earlier pass intact. Spend a separate bounded budget only
         // on unresolved cells with physical disagreement or low confidence.
         if(lineReader.chooseRefined&&tiles.readRefinedLine){
          const refined=refinedLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
          const issues=new Set(combined.issues.map(i=>(i.line-1)+','+i.column));
          const until=performance.now()+15000;
          let n=0,accepted=0;
          const refinedPaths=new Map();
          status.textContent='Cross-checking uncertain numeric lines…';
          for(const {r,c} of candidates){
           if(!active())return;
           if(n>=120||performance.now()>=until)break;
           const j=r+1,k=c+1,key=j+','+k,proposal=combined.rows[j][k];
           if(lineReadings[j][k]||!issues.has(key)||!linePaths.get(key)?.length)continue;
           const physical=[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k]],wide=gridRows[j][k];
           if(!lineReader.eligible(proposal,physical,wide))continue;
           n++;
           try{
            const base=linePaths.get(key),extra=tiles.readRefinedLine(r,c);
            refinedPaths.set(key,extra);
            const glyph=symbolPaths.has(key)?symbolPaths.get(key):tiles.readPixelSymbols?.(r,c);
            const value=lineReader.chooseRefined(proposal,physical,wide,base,extra,glyph);
            if(value){refined[j][k]=value;accepted++;}
           }catch(e){/* retain the earlier result on abstention */}
           if(n%2===0)await new Promise(resolve=>setTimeout(resolve,0));
          }
          if(!active())return;
          if(accepted)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine,symbolLine,lineReadings,refined);
          // Use the larger independent reader only for still-flagged cells.
          // Earlier successful whole-line choices stay intact; compare the
          // same physical set positions, never the prescribed set count.
          if(lineReader.chooseConsensus&&tiles.readWideLine){
           const consensus=consensusLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
           const flagged=new Set(combined.issues.map(i=>(i.line-1)+','+i.column));
           const stop=performance.now()+22000;
           let examined=0,changed=0;
           status.textContent='Cross-checking individual set values in uncertain cells…';
           for(const {r,c} of candidates){
            if(!active())return;
            if(examined>=100||performance.now()>=stop)break;
            const j=r+1,k=c+1,key=j+','+k,proposal=combined.rows[j][k];
            if(lineReadings[j][k]||refined[j][k]||!flagged.has(key))continue;
            const physical=[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k]],wide=gridRows[j][k];
            const artifact=lineReader.wideArtifactEligible?.(proposal,physical,wide);
            if(!artifact&&(!lineReader.eligible(proposal,physical,wide)||!linePaths.get(key)?.length||!refinedPaths.get(key)?.length))continue;
            examined++;
            try{
             const paths=tiles.readWideLine(r,c);
             const glyph=symbolPaths.has(key)?symbolPaths.get(key):tiles.readPixelSymbols?.(r,c);
             const base=linePaths.get(key)||tiles.readPixelLine(r,c);
             const extra=refinedPaths.get(key)||tiles.readRefinedLine(r,c);
             const value=lineReader.chooseConsensus(proposal,physical,wide,base,extra,paths,glyph);
             if(value){consensus[j][k]=value;changed++;}
            }catch(e){/* retain the prior review on abstention */}
            if(examined%2===0)await new Promise(resolve=>setTimeout(resolve,0));
           }
           if(!active())return;
           if(changed)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine,symbolLine,lineReadings,refined,consensus);
          }
         }
        }
        // Reread notes with unconstrained OCR only. Two physical
        // renderings must agree with an existing exact note reading.
        // Never use numeric models to infer missing text or repeat words.
        if(worker&&active()&&format.chooseNoteDetail){
         noteLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
         const flagged=new Set(combined.issues.map(i=>(i.line-1)+','+i.column));
         const end=performance.now()+18000,crop=document.createElement('canvas');let n=0,changed=0;
         const within=async task=>{let timeout;try{return await Promise.race([task,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Text detail budget reached.')),Math.max(0,end-performance.now()));})]);}finally{clearTimeout(timeout);}};
         try{
          status.textContent='Checking uncertain text notes against the original cells…';
          await within(worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:''}));
          for(const {r,c} of candidates){
           if(!active())return;
           if(n>=12||performance.now()>=end)break;
           const j=r+1,k=c+1,key=j+','+k,proposal=combined.rows[j][k];
           const physical=[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k]];
           if(!flagged.has(key)||!format.noteDetailEligible(proposal,physical))continue;
           n++;const reads=[];
           for(const mode of ['note-raw','note-contrast']){
            if(!tiles.renderSingle(r,c,crop,mode))continue;
            const result=await within(worker.recognize(crop,{}, {blocks:true}));if(!active())return;
            const value=String(result?.data?.text||'').trim().replace(/\s+/g,' ').slice(0,500);
            const words=(result?.data?.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).flatMap(l=>l.words||[])));
            const scores=words.map(w=>w.confidence).filter(Number.isFinite),score=scores.length?Math.min(...scores):result?.data?.confidence;
            if(value&&Number.isFinite(score))reads.push({value,score});
           }
           const value=format.chooseNoteDetail(proposal,physical,reads);
           if(value){noteLine[j][k]=value;changed++;}
          }
         }catch(e){if(active()&&worker){worker.terminate().catch(()=>{});worker=null;}}
         finally{crop.width=crop.height=0;}
         if(!active())return;
         if(changed)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine,symbolLine,completeLine,refinedLine,consensusLine,noteLine);
        }
        // Isolate faint perimeter rules and allow wider convolutional
        // reads only for unresolved, physically detected week cells.
        // No prior crop, notes, actual settings or grid order is changed.
        if(lineReader?.chooseIsolated&&tiles.readIsolatedLine){
         isolatedLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
         const flagged=new Set(combined.issues.map(i=>(i.line-1)+','+i.column)),end=performance.now()+35000;
         let examined=0,changed=0;
         status.textContent='Separating faint worksheet borders from individual numbers…';
         for(const {r,c} of candidates){
          if(!active())return;
          if(examined>=100||performance.now()>=end)break;
          const j=r+1,k=c+1,proposal=combined.rows[j][k],wide=gridRows[j][k];
          if(!flagged.has(j+','+k))continue;
          const physical=[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k]];
          try{
           const isolated=tiles.readIsolatedLine(r,c,proposal,physical,wide,numeric[j][k]);
           if(!isolated)continue;
           examined++;
           const glyph=window.LoadnoteScreenshotSymbols?.recognize(isolated.cell)||[];
           const proof=lineReader.chooseIsolated(proposal,physical,wide,isolated.families,glyph,isolated.geometry,numeric[j][k],[cells[j][2],other?.[j]?.[2]]);
           if(proof){isolatedLine[j][k]=proof;changed++;}
          }catch(e){/* retain earlier reviewed result on any abstention */}
          if(examined%2===0)await new Promise(resolve=>setTimeout(resolve,0));
         }
         if(!active())return;
         if(changed)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine,symbolLine,completeLine,refinedLine,consensusLine,noteLine,isolatedLine);
        }
        // Dotted and inset ruling can survive the perimeter pass.
        // Re-read only unresolved cells with a detected physical rule;
        // retain every earlier proposal and original crop for review.
        if(lineReader?.chooseIsolated&&tiles.readRuling){
         rulingLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
         const flagged=new Set(combined.issues.map(i=>(i.line-1)+','+i.column)),end=performance.now()+14000;
         let examined=0,changed=0;
         status.textContent='Checking interrupted and inset worksheet rules…';
         for(const {r,c} of candidates){
          if(!active())return;
          if(examined>=60||performance.now()>=end)break;
          const j=r+1,k=c+1,proposal=combined.rows[j][k],wide=gridRows[j][k];
          if(!flagged.has(j+','+k)||isolatedLine?.[j]?.[k])continue;
          const physical=[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k]];
          try{
           const isolated=tiles.readRuling(r,c);if(!isolated?.dotted)continue;
           examined++;
           const glyph=window.LoadnoteScreenshotSymbols?.recognize(isolated.cell)||[];
           const proof=lineReader.chooseIsolated(proposal,physical,wide,lineReader.readLongViews(isolated.cell),glyph,true,numeric[j][k],[cells[j][2],other?.[j]?.[2]]);
           if(proof){rulingLine[j][k]=proof;changed++;}
          }catch(e){/* preserve earlier review */}
          if(examined%2===0)await new Promise(resolve=>setTimeout(resolve,0));
         }
         if(!active())return;
         if(changed)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine,symbolLine,completeLine,refinedLine,consensusLine,noteLine,isolatedLine,rulingLine);
        }
        // Preserve the note exactly as directly read by two OCR views.
        // Separate the physical numeric suffix at a whitespace gap and
        // require a unique crop consistent with the existing token shape.
        if(lineReader?.chooseTail&&tiles.readNoteTail){
         tailLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
         const flagged=new Set(combined.issues.map(i=>(i.line-1)+','+i.column)),end=performance.now()+20000;
         let examined=0,changed=0;
         status.textContent='Checking numbers following existing notes…';
         for(const {r,c} of candidates){
          if(!active())return;
          if(examined>=18||performance.now()>=end)break;
          const j=r+1,k=c+1,proposal=combined.rows[j][k],wide=gridRows[j][k];
          if(!flagged.has(j+','+k)||isolatedLine?.[j]?.[k]||rulingLine?.[j]?.[k])continue;
          const physical=[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k]];
          try{
           const crops=tiles.readNoteTail(r,c,proposal,physical);if(!crops?.length)continue;
           examined++;
           const parts=[];
           for(const crop of crops){
            if(performance.now()>=end||!active())break;
            parts.push({families:lineReader.readLongViews(crop.cell),glyph:window.LoadnoteScreenshotSymbols?.recognize(crop.cell)||[]});
           }
           if(parts.length!==crops.length)break;
           const full=[tiles.readPixelLine(r,c),tiles.readRefinedLine(r,c),tiles.readWideLine(r,c)];
           const proof=lineReader.chooseTail(proposal,physical,wide,parts,full);
           if(proof){tailLine[j][k]=proof;changed++;}
          }catch(e){/* retain earlier proposal */}
          await new Promise(resolve=>setTimeout(resolve,0));
         }
         if(!active())return;
         if(changed)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine,symbolLine,completeLine,refinedLine,consensusLine,noteLine,isolatedLine,rulingLine,tailLine);
        }
        // Unit-bearing candidates must already exist as a complete
        // direct OCR alternative; confirm each physical numeric group.
        if(lineReader?.chooseUnit&&tiles.readUnitCrops){
         unitLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
         const flagged=new Set(combined.issues.map(i=>(i.line-1)+','+i.column)),end=performance.now()+12000;
         let examined=0,changed=0;
         status.textContent='Checking numbers alongside visible weight units…';
         for(const {r,c} of candidates){
          if(!active())return;
          if(examined>=20||performance.now()>=end)break;
          const j=r+1,k=c+1,proposal=combined.rows[j][k],wide=gridRows[j][k];
          if(!flagged.has(j+','+k)||isolatedLine?.[j]?.[k]||rulingLine?.[j]?.[k]||tailLine?.[j]?.[k])continue;
          const physical=[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k]];
          try{
           const crops=tiles.readUnitCrops(r,c,proposal,physical);if(!crops?.length)continue;
           examined++;
           const proof=lineReader.chooseUnit(proposal,physical,wide,crops.map(c=>lineReader.readLongViews(c)));
           if(proof){unitLine[j][k]=proof;changed++;}
          }catch(e){/* retain earlier proposal */}
          await new Promise(resolve=>setTimeout(resolve,0));
         }
         if(!active())return;
         if(changed)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine,symbolLine,completeLine,refinedLine,consensusLine,noteLine,isolatedLine,rulingLine,tailLine,unitLine);
        }
        // A separately trained letter/notation reader explicitly sees
        // percent signs and colon glyphs instead of treating them as
        // numeric noise. Only conflicted timing or percent cells qualify.
        if(lineReader?.chooseNotation&&tiles.readRuling){
         notationLine=gridRows.map((row,r)=>r===0?row:[row[0],...row.slice(1).map(()=> '')]);
         const flagged=new Set(combined.issues.map(i=>(i.line-1)+','+i.column)),end=performance.now()+23000;
         let examined=0,changed=0;
         status.textContent='Cross-checking uncertain timing and percentage marks…';
         for(const {r,c} of candidates){
          if(!active())return;
          if(examined>=45||performance.now()>=end)break;
          const j=r+1,k=c+1,proposal=combined.rows[j][k],wide=gridRows[j][k];
          if(!flagged.has(j+','+k)||isolatedLine?.[j]?.[k]||rulingLine?.[j]?.[k]||tailLine?.[j]?.[k]||unitLine?.[j]?.[k])continue;
          const physical=[cells[j][k],other?.[j]?.[k],focused[j][k],rawLine[j][k]],scheme=[cells[j][2],other?.[j]?.[2]];
          if(!lineReader.notationEligible(proposal,physical,scheme)||!([proposal,...physical].some(v=>String(v||'').includes('%')||/(?:^|[,\s]):\d/.test(v||''))||scheme.filter(v=>/max\s*time|x\s*:/i.test(v||'')).length>=2))continue;
          try{
           const crop=tiles.readRuling(r,c);if(!crop)continue;
           examined++;
           const views=lineReader.readNotationViews(crop.cell);if(!views?.length)continue;
           const full=lineReader.readLongViews(crop.cell),glyph=window.LoadnoteScreenshotSymbols?.recognize(crop.cell)||[];
           const proof=lineReader.chooseNotation(proposal,physical,wide,views,full,glyph,scheme);
           if(proof){notationLine[j][k]=proof;changed++;}
          }catch(e){/* retain earlier proposal */}
          if(examined%2===0)await new Promise(resolve=>setTimeout(resolve,0));
         }
         if(!active())return;
         if(changed)combined=format.combineDenseReadings(gridRows,cells,other,tiles.ink,focused,numeric,rawLine,digitLine,symbolLine,completeLine,refinedLine,consensusLine,noteLine,isolatedLine,rulingLine,tailLine,unitLine,notationLine);
        }
        gridRows=combined.rows;checkedCloseup=true;
        conflicts=combined.issues.map(issue=>{
         const row=tiles.layout[issue.line-2],c=issue.column;
         const x=tiles.edges[c-1]*preview.width/tiles.width,y=row.top*preview.height/tiles.height;
         const w=tiles.edges[c]*preview.width/tiles.width-x,h=row.bottom*preview.height/tiles.height-y;
         return {...issue,crop:{x,y,w,h}};
        });
       }
      }
      if((preparedGrid.geometry?.recoveredOuter||preparedGrid.geometry?.trailingCrop)&&!gridRows.leadingDayCount&&!checkedCloseup)throw Error('The table edges were detected, but its individual cells could not be checked. Retake or paste the source grid.');
      photoNames=new Map();
      originalNames=new Set(gridRows.slice(1).map(row=>String(row[1]||'').trim()));
      const sx=preview.width/preparedGrid.canvas.width,sy=preview.height/preparedGrid.canvas.height;
      for(const [index,row] of gridRows.slice(1).entries()){
       const physical=checkedCloseup&&tiles?.dense?tiles.layout[index]:null;
       const b=physical?{left:tiles.edges[0],right:tiles.edges[1],top:physical.top,bottom:physical.bottom}:row.liftBounds;if(!b)continue;
       const x=Math.max(0,b.left*sx-5),y=Math.max(0,b.top*sy-4);
       const w=Math.min(preview.width,b.right*sx+5)-x,h=Math.min(preview.height,b.bottom*sy+4)-y;
       if(w>0&&h>0)photoNames.set(format.reviewKey(index+2,row[1]),{x,y,w,h});
      }
      input.value=format.gridText(gridRows);showConflicts();
      if(gridRows.leadingDayCount){
       recovery.querySelector('span').textContent='The Day 1 heading is missing. I confirm the '+gridRows.leadingDayCount+' exercise rows before Day 2 belong to Day 1.';
       recovery.hidden=false;
      }else if(croppedBottom||dayLayoutReview){
       recovery.querySelector('span').textContent=(dayLayoutReview?'Some Day headings could not be read clearly. I confirm the numbered Day sections match the original. ':'')+(croppedBottom?'The bottom of this screenshot is cut off. I confirm only the fully visible rows should be included; I will import missing rows separately.':'');
       recovery.hidden=false;
      }
      status.textContent=(choice==='auto'?'Grid ready. Spreadsheet layout detected. ':'Grid ready. ')+
       (croppedBottom?'The bottom edge is cropped. Review only the complete rows, or retake the screenshot. ':'')+
       (checkedCloseup?('Enlarged cells read in '+(gridRows.length-1)+' physical exercise rows. '+conflicts.length+' cells need confirmation. Compare all values with the original, then preview the spreadsheet.'):
        'Full-image read only. The close-up could not be checked. Compare weights and reps with the original before previewing.');
      return;
     }
     const recognized=String(data.text||'').trim();
     if(!recognized||recognized.length>16000)throw Error('No usable text detected. Try a clearer crop.');
     draft.value=recognized;
     status.textContent='Text ready. Open the original to check it before continuing.';
    }catch(e){if(active()){error.textContent=e.message||'Could not read this screenshot.';status.textContent='';}}
    finally{if(preparedGrid){preparedGrid.canvas.width=0;preparedGrid.canvas.height=0;if(preparedGrid.tiles){preparedGrid.tiles.canvas.width=0;preparedGrid.tiles.canvas.height=0;}}clearTimeout(timer);if(active()){if(worker){worker.terminate().catch(()=>{});worker=null;}busy=false;sync();if(error.textContent)file.value='';}}
   }
   submit.onclick=()=>{
    if(submit.disabled)return;
    if(gridMode&&!requireCurrentReview())return;
    try{
     const value=gridMode?gridValue:format.prepare(draft.value,mode);
     if(mode==='history'&&receiveCompleted){
      dialog.close();receiveCompleted(value,{source:pasteOnly?'paste-grid':'screenshot'});
     }else{
      receive(value,gridMode?{weekStartsOn:Number(weekDay.value),source:pasteOnly?'paste-grid':'screenshot'}:undefined);
      dialog.close();
     }
     if(gridMode)weekPreference.set(Number(weekDay.value));
     if(gridMode&&!pasteOnly&&pendingMemory.size){
      try{
       format.saveNameMemory(window.localStorage,[...pendingMemory].map(([from,to])=>({from,to})));
       window.showToast?.('Confirmed name suggestions remembered on this device','success');
      }catch{window.showToast?.('Import review opened, but name suggestions could not be remembered','warning');}
     }
    }
    catch(e){error.textContent=e.message;}
   };
   if(pasteOnly){selector.value='grid';selector.disabled=true;showLayout(true);input.value='';input.placeholder=format.gridTemplate;sync();}
   document.body.append(dialog);dialog.showModal();(pasteOnly?input:file).focus();
  }
 }
 window.LoadnoteScreenshotImportUI={add};
})();
