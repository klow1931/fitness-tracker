/* Screenshot text helpers. Never infer a performed set from a prescription. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./screenshot-digit-reader'),require('./screenshot-symbol-reader'),require('./screenshot-line-reader'));
 else root.LoadnoteScreenshotImport=factory(root.LoadnoteScreenshotDigits,root.LoadnoteScreenshotSymbols,root.LoadnoteScreenshotLines);
})(globalThis,function(digits,symbols,lines){
 'use strict';
 const maxText=16000;
 const csv=rows=>rows.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(',')).join('\n');
 const clean=value=>String(value??'').replace(/\u00a0/g,' ').replace(/[\u200b\u200c\u200d]/g,'').trim();
 function prepare(value,mode){
  const raw=clean(value);
  if(!raw||raw.length>maxText)throw Error('Use a short, readable screenshot or correct the extracted text.');
  const lines=raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(lines.length>160)throw Error('Use a smaller screenshot with no more than 160 lines.');
  const fields=line=>line.split(line.includes('\t')?/\t/:line.includes('|')?/\|/:/ {2,}/).map(s=>s.trim());
  const head=fields(lines[0]).map(s=>s.toLowerCase());
  const expected=mode==='history'?['date','exercise']:['week','day','exercise'];
  if(lines[0].includes(',')&&expected.every(key=>new RegExp('(?:^|,)\\s*"?'+key+'"?\\s*(?:,|$)','i').test(lines[0])))return raw;
  if(expected.every(key=>head.includes(key))){
   const rows=lines.map(fields);
   if(rows.some(row=>row.length!==head.length))throw Error('Column boundaries are unclear. Correct the extracted text as CSV before continuing.');
   return csv(rows);
  }
  if(mode==='program'){
   if(lines.some(line=>/@\s*\d+(?:\.\d+)?\b(?!\.?\d|\s*(?:kg\b|lbs?\b|%|percent\b))/i.test(line)))
    throw Error('Label the number after @ with lb, kg, %, or write RPE explicitly.');
   return raw;
  }
  const match=lines[0].match(/^(?:date\s*:\s*)?(\d{4}-\d{2}-\d{2})$/i);
  if(!match)throw Error('Start with the actual date (YYYY-MM-DD) or use a CSV with Date and Exercise headers.');
  const sets=lines.slice(1).map((line,i)=>{
   const set=line.match(/^(.+?)\s*:?\s+(\d+)\s+reps?\s*@\s*(\d+(?:\.\d+)?)\s*(lbs?|kg)(?:\s+RPE\s+(\d+(?:\.\d+)?))?$/i);
   const loadFirst=line.match(/^(.+?)\s*:?\s+(\d+(?:\.\d+)?)\s*(lbs?|kg)\s*[×x]\s*(\d+)(?:\s+reps?)?(?:\s+RPE\s+(\d+(?:\.\d+)?))?$/i);
   if((!set&&!loadFirst)||/\b(?:planned|target|prescribed)\b|\d\s*[×x]\s*\d/i.test(line))throw Error('Line '+(i+2)+': use one actual set per line, e.g. Squat 5 reps @ 225 lb RPE 7. Do not include planned sets.');
   return set?[match[1],set[1],i+1,set[2],set[3],set[4],set[5]||'']:[match[1],loadFirst[1],i+1,loadFirst[4],loadFirst[2],loadFirst[3],loadFirst[5]||''];
  });
  if(!sets.length)throw Error('Add at least one performed set.');
  return csv([['Date','Exercise','Set index','Reps','Weight','Unit','Actual RPE'],...sets]);
 }
 // Read the OCR word positions, not its plain-text reading order. An
 // unlabeled/partial grid needs manual correction, not fabricated week labels.
 function withLiftBounds(row,words){
  if(words.length)Object.defineProperty(row,'liftBounds',{value:{
   left:Math.min(...words.map(w=>w.x0)),right:Math.max(...words.map(w=>w.x1)),
   top:Math.min(...words.map(w=>w.y0)),bottom:Math.max(...words.map(w=>w.y1))
  }});
  return row;
 }
 function readGrid(blocks,geometry){
  const words=(blocks||[]).flatMap(b=>b.paragraphs||[]).flatMap(p=>p.lines||[]).flatMap(l=>l.words||[]).map(w=>{
   const {x0,x1,y0,y1}=w.bbox||{};
   return {text:clean(w.text),x0,x1,y0,y1,x:(x0+x1)/2,y:(y0+y1)/2};
  }).filter(w=>w.text&&Number.isFinite(w.x+w.y)&&w.x1>w.x0&&w.y1>w.y0).sort((a,b)=>a.y-b.y);
  if(!words.length||words.length>8000)throw Error('No readable grid found. Crop around the table, including its Week and Day labels.');
  const heights=words.map(w=>w.y1-w.y0).sort((a,b)=>a-b);
  const tolerance=Math.max(2,heights[Math.floor(heights.length/2)]*.86),lines=[];
  for(const w of words){
   const prev=lines.at(-1);
   if(prev&&w.y-prev.y<=tolerance)prev.words.push(w);
   else lines.push({y:w.y,words:[w]});
  }
  const lineWords=({words})=>words.sort((a,b)=>a.x-b.x).map(w=>w.text).join(' ');
  const headings=['(?:lifts?|exercises?)','(?:rep\\s*scheme|sets\\s*(?:[x×/]|and)\\s*reps)','(?:starting|start)\\s*(?:weight|load)','week\\s*#?\\s*1'];
  const findHeader=line=>{
   const list=line.words;
   const joined=lineWords(line);
   const full=new RegExp(headings.join('\\s+')+'(?:\\s+week\\s*#?\\s*\\d+)+','i');
   const hit=joined.match(full);
   if(!hit)return null;
   const found=[...hit[0].matchAll(/lifts?|exercises?|rep\s*scheme|sets\s*(?:[x×/]|and)\s*reps|(?:starting|start)\s*(?:weight|load)|week\s*#?\s*(\d+)/gi)];
   if(found.length<5||found.slice(3).some((m,i)=>Number(m[1])!==i+1))return null;
   let offset=0;
   const spans=list.map(w=>{const start=offset;offset+=w.text.length+1;return {w,start,end:offset-1};});
   return found.map(m=>{
    const inside=spans.filter(z=>z.start<m.index+hit.index+m[0].length&&z.end>m.index+hit.index);
    return (inside[0]?.w.x0+inside.at(-1)?.w.x1)/2;
   });
  };
  const readDay=line=>Number(lineWords(line).match(/^(?:\d+\s+)?day\s*#?\s*([1-7])\s*[:.]?$/i)?.[1]||0);
  const firstDay=lines.findIndex(readDay);
  const leadingDayTwo=firstDay>=0&&readDay(lines[firstDay])===2;
  const firstBand=geometry?.days?.[0];
  const croppedBand=leadingDayTwo&&firstBand&&lines[firstDay].y>=firstBand.start&&lines[firstDay].y<=firstBand.end+1;
  // Some blue-banded grids have readable borders but small aliased labels.
  // Only use geometry when OCR independently sees at least two numbered
  // Week labels at the expected positions. Known Day labels must agree.
  if(geometry&&!croppedBand){
   const {edges,days,headerEnd}=geometry,labels=[];
   for(const line of lines.filter(l=>l.y>days[0].end&&l.y<headerEnd)){
    const row=edges.slice(1).map(()=>[]);
    for(const word of line.words){
     const index=edges.slice(1).findIndex((right,i)=>word.x>=edges[i]&&word.x<right);
     if(index>=0)row[index].push(word);
    }
    row.slice(3).forEach((cell,i)=>{
     const m=lineWords({words:cell}).match(/^(?:week|wk)\s*(\d+)$/i);
     if(m)labels.push(Number(m[1])===i+1);
    });
   }
   if(labels.length>=2&&labels.every(Boolean)){
    const found=[];
    // Independently check visible Day labels, including the first band
    // when we recovered an outside edge or excluded a clipped final row.
    const layoutRecovery=!!(geometry.recoveredOuter||geometry.trailingCrop),verifiedDays=new Set();
    if(layoutRecovery)for(const [index,label] of (geometry.verifiedBandLabels||[]).entries()){
     if(label!=null&&label!==index+1)throw Error('A Day label disagrees with its colored row. Review the source grid manually.');
     if(label!=null)verifiedDays.add(index);
    }
    for(const line of lines.filter(l=>layoutRecovery||l.y>headerEnd)){
     const index=days.findLastIndex(b=>line.y>=b.start);
     if(index<0||line.y>days[index].end+1)continue;
     const inTable=layoutRecovery?line.words.filter(w=>w.x>=edges[0]&&w.x<edges.at(-1)):line.words;
     const declared=lineWords({words:inTable}).match(/\bday\s*#?\s*([1-7])\b/i);
     if(declared&&Number(declared[1])!==index+1)throw Error('A Day label disagrees with its colored row. Review the source grid manually.');
     if(declared)verifiedDays.add(index);
    }
    if(layoutRecovery&&(!verifiedDays.has(0)||verifiedDays.size<2))throw Error('Could not verify the first Day and another numbered Day heading. Retake the screenshot or paste the source grid.');
    if(layoutRecovery&&!geometry.layout)throw Error('Could not verify complete physical rows at the table edge. Retake the screenshot with the full table or paste the source grid.');
    if(geometry.layout){
     for(const row of geometry.layout){
      const cells=edges.slice(1).map(()=>[]);
      for(const word of words){
       if(word.y<row.top||word.y>=row.bottom)continue;
       const col=edges.slice(1).findIndex((right,i)=>word.x>=edges[i]&&word.x<right);
       if(col>=0)cells[col].push(word);
      }
      found.push(withLiftBounds([String(row.day),...cells.map(ws=>lineWords({words:ws}))],cells[0]));
     }
    }else{
    for(const line of lines.filter(l=>l.y>headerEnd)){
     const index=days.findLastIndex(b=>line.y>=b.start);
     if(index<0)continue;
     if(line.y<=days[index].end+1)continue;
     const cells=edges.slice(1).map(()=>[]);
     for(const word of line.words){
      const col=edges.slice(1).findIndex((right,i)=>word.x>=edges[i]&&word.x<right);
      if(col>=0)cells[col].push(word);
     }
     const values=cells.map(words=>lineWords({words}));
     if(values.some(Boolean))found.push(withLiftBounds([String(index+1),...values],cells[0]));
    }
    }
    if(found.length){
     const grid=[['Day','Lift','Rep Scheme','Starting Weight',...edges.slice(4).map((_,i)=>'Week '+(i+1))],...found];
     if(geometry.layout)Object.defineProperty(grid,'physicalLayout',{value:true});
     if(layoutRecovery&&verifiedDays.size<days.length)Object.defineProperty(grid,'dayLayoutReview',{value:true});
     return grid;
    }
   }
  }
  if((geometry?.recoveredOuter&&!croppedBand)||geometry?.trailingCrop)throw Error('The table edges were detected, but the Week or Day labels could not be verified. Include all headings or paste the source grid.');
  let anchors,day=0,lastDay=0,leadingDayCount=0;
  const rows=[],beforeFirst=[];
  const missingDays=()=>Error('Day labels are missing or out of order. Include every Day heading or correct the source grid manually.');
  for(const line of lines){
   const next=readDay(line);
   if(next){
    if(next===2&&!lastDay&&anchors&&beforeFirst.some(r=>/\p{L}/u.test(r[0])&&r.slice(1).some(Boolean))){
     // A complete Week header, exercise rows, and a visible Day 2 anchor
     // support a tentative Day 1 grouping. The UI requires confirmation.
     lastDay=1;
     leadingDayCount=beforeFirst.length;
     rows.push(...beforeFirst.map(row=>withLiftBounds(['1',...row],row.liftWords)));
    }
    if(next!==lastDay+1)throw missingDays();
    day=lastDay=next;continue;
   }
   const detected=findHeader(line);
   if(detected){
    if(anchors&&anchors.length!==detected.length)throw Error('Week columns aren’t consistent. Crop around the complete grid.');
    anchors=detected;continue;
   }
   if(!anchors||(!day&&!leadingDayTwo))continue;
   const edges=croppedBand&&geometry.edges.length===anchors.length+1?geometry.edges:null;
   const cells=anchors.map(()=>[]),liftWords=[];
   for(const word of line.words){
    // Ignore row-number gutters outside the table. Never fill a gap by
    // moving an entry to a different Week column.
    if(edges){
     const col=edges.slice(1).findIndex((right,i)=>word.x>=edges[i]&&word.x<right);
     if(col>=0){cells[col].push(word.text);if(col===0)liftWords.push(word);}
    }else{
     if(word.x<anchors[0]-(anchors[1]-anchors[0])*.58||word.x>anchors.at(-1)+(anchors.at(-1)-anchors.at(-2))*.57)continue;
     let col=0;while(col+1<anchors.length&&word.x>(anchors[col]+anchors[col+1])/2)col++;
     cells[col].push(word.text);if(col===0)liftWords.push(word);
    }
   }
   const row=cells.map(parts=>parts.join(' '));
   if(row.some(Boolean)){
    if(day)rows.push(withLiftBounds([String(day),...row],liftWords));
    else{Object.defineProperty(row,'liftWords',{value:liftWords});beforeFirst.push(row);}
   }
  }
  if(!anchors||!lastDay||!rows.length)throw Error('Could not find a Week header and numbered Day sections. Crop to the table or enter the source grid manually.');
  const grid=[['Day','Lift','Rep Scheme','Starting Weight',...anchors.slice(3).map((_,i)=>'Week '+(i+1))],...rows];
  if(leadingDayCount)Object.defineProperty(grid,'leadingDayCount',{value:leadingDayCount});
  return grid;
 }
 function readGridTiles(blocks,{dayNumbers,x,stride,positions,columns},head){
  const cells=dayNumbers.map(day=>[String(day),...Array.from({length:positions?columns:x.length-1},()=>[])]);
  for(const b of blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[])for(const w of l.words||[]){
   const {x0,x1,y0,y1}=w.bbox||{},cx=(x0+x1)/2,cy=(y0+y1)/2;
   const position=positions?.find(p=>x0>=p.left&&x1<=p.right&&y0>=p.top&&y1<=p.bottom);
   const col=positions?(position?.c??-1):x.slice(1).findIndex((right,i)=>cx>=x[i]&&cx<right);
   const row=positions?(position?.r??-1):Math.floor(cy/stride);
   if(col>=0&&cells[row]&&clean(w.text))cells[row][col+1].push({text:clean(w.text),x:x0,confidence:Number.isFinite(w.confidence)?w.confidence:null});
  }
  return [head,...cells.map(row=>{
   const values=[row[0],...row.slice(1).map(cell=>cell.sort((a,b)=>a.x-b.x).map(w=>w.text).join(' '))];
   Object.defineProperty(values,'cellConfidence',{value:[null,...row.slice(1).map(cell=>{
    const scores=cell.map(w=>w.confidence).filter(Number.isFinite);
    return scores.length?Math.min(...scores):null;
   })]});
   return values;
  })];
 }
 // Independently sampled cells are bound to the verified physical layout,
 // never to a fuzzy row name or OCR reading order. The wide pass only
 // validates headings and supplies additional plausible conflicting values.
 // The extra digit-only reading is useful only when unconstrained reads
 // already establish a numeric cell. It cannot replace exercise or note
 // text, and a matching OCR engine is not independent human confirmation.
 function numericDetailEligible(values){
  const readings=values.map(clean).filter(Boolean);
  return readings.filter(value=>/^[\d.,:×x@%\s]+$/i.test(value)&&/\d/.test(value)).length>=2&&
   !readings.some(value=>/\b(?:no|yes|skip|lbs?|kg|rpe)\b/i.test(value)||/[A-Za-z]{3,}/.test(value)||/^\s*[A-Za-z]+\s*$/.test(value));
 }
 // A cropped weight-only line benefits from raw-line OCR: the image
 // already has known physical bounds and needs no word-layout heuristics.
 // Leave rep/effort/unit/duration notation and meaningful notes to normal
 // line OCR. Do not constrain the recognized characters or infer weights.
 function preferRawNumericLine(values,wide){
  const physical=values.map(clean).filter(Boolean),whole=clean(wide),reads=[...physical,whole].filter(Boolean);
  const numeric=value=>/^\d[\d.,\s]*$/.test(value);
  const explicit=value=>/[x×:@%]/i.test(value)||/\b(?:yes|no|skip|lbs?|kg|rpe)\b/i.test(value)||/^[A-Za-z\s]+$/.test(value);
  if(!reads.some(numeric)||reads.some(explicit)||physical.some(value=>/[A-Za-z]{3,}/.test(value)))return false;
  // Wide OCR can contain stray letters from neighboring columns. Only
  // overlook non-word-layout noise when two physical cell reads already
  // represent a weight list; never overlook an intelligible note or unit.
  if(/[A-Za-z]{3,}/.test(whole)){
   if(physical.filter(numeric).length<2||/[A-Za-z]{2,}\s+[A-Za-z]{2,}|^[A-Za-z]{3,}\s+\d|\d\s+[A-Za-z]{3,}$/.test(whole))return false;
  }
  return true;
 }
 // Notes are never interpreted by the numeric-only models. A separate
 // direct OCR reread can propose a complete note only when the previous
 // cell already contains text evidence and both new physical reads agree.
 const noteKey=value=>clean(value).toLowerCase().replace(/\s+/g,' ').replace(/\s*([,×:])\s*/g,'$1');
 const noteWords=value=>(noteKey(value).match(/[a-z]{3,}/g)||[]);
 function noteDetailEligible(previous,physical){
  if(!previous||!noteWords(previous).length)return false;
  const reads=physical.filter(v=>noteWords(v).some(w=>noteWords(previous).includes(w)));
  return reads.length>=2;
 }
 function noteDetailCandidate(previous,physical,value){
  if(!noteDetailEligible(previous,physical)||!value||noteKey(value)===noteKey(previous)||!noteWords(value).length)return false;
  // Require another unconstrained reading of this *complete* note. Do
  // not complete truncated words from repetition or a dictionary.
  if(!physical.some(v=>noteKey(v)===noteKey(value)))return false;
  const explicit=value=>(noteKey(value).match(/\b(?:yes|no|skip|lb|lbs|kg|rpe|bw|bodyweight|hold)\b|\d+(?:\.\d+)?\s*%|@\s*\d+(?:\.\d+)?|[x×]\s*\d+|:\s*\d+/g)||[]).map(v=>v.replace(/\s+/g,''));
  const markers=explicit(value);
  return [previous,...physical].every(v=>explicit(v).every(x=>markers.includes(x)));
 }
 function chooseNoteDetail(previous,physical,readings){
  if(!noteDetailEligible(previous,physical)||readings.length<2)return null;
  const qualified=readings.filter(r=>r?.score>=75&&r.value);
  if(qualified.length<2||!qualified.some(r=>r.score>=85)||new Set(qualified.map(r=>noteKey(r.value))).size!==1)return null;
  const value=qualified[0].value;
  return noteDetailCandidate(previous,physical,value)?value:null;
 }
 function combineDenseReadings(wide,primary,contrast,ink,focused,numeric,rawLine,digitLine,symbolLine,lineReadings,refinedLine,consensusLine,noteLine,isolatedLine,rulingLine,tailLine,unitLine,notationLine){
  const sameShape=rows=>Array.isArray(rows)&&rows.length===wide.length&&rows.every((row,i)=>row.length===wide[0].length&&(i===0||row[0]===wide[i][0]));
  if(!sameShape(primary)||contrast&&!sameShape(contrast)||focused&&!sameShape(focused)||numeric&&!sameShape(numeric)||rawLine&&!sameShape(rawLine)||digitLine&&!sameShape(digitLine)||symbolLine&&!sameShape(symbolLine)||lineReadings&&!sameShape(lineReadings)||refinedLine&&!sameShape(refinedLine)||consensusLine&&!sameShape(consensusLine)||noteLine&&!sameShape(noteLine)||isolatedLine&&!sameShape(isolatedLine)||rulingLine&&!sameShape(rulingLine)||tailLine&&!sameShape(tailLine)||unitLine&&!sameShape(unitLine)||notationLine&&!sameShape(notationLine)||ink.length!==wide.length-1||ink.some(row=>row.length!==wide[0].length-1))throw Error('The close-up rows do not match the verified grid. Review or crop the original.');
  const key=value=>clean(value).toLowerCase().replace(/\s+/g,' ').replace(/\s*([,×:])\s*/g,'$1');
  const plausible=value=>clean(value).split(',').every(part=>/^(?:\d+(?:\.\d+)?(?:\s*(?:lb|lbs|kg))?(?:\s*[x×]\s*\d+(?:\s*@\s*\d+(?:\.\d+)?)?)?|:\d{1,3}|skip|no|yes)$/i.test(clean(part)));
  const rows=[wide[0]],issues=[];
  for(let r=1;r<wide.length;r++){
   const row=[wide[r][0]];
   for(let c=1;c<wide[0].length;c++){
    const a=clean(primary[r][c]),b=clean(contrast?.[r]?.[c]),w=clean(wide[r][c]),f=c>=4?clean(focused?.[r]?.[c]):'';
    const nonblank=ink[r-1][c-1];
    // Blank original cells are retained, not filled by a stray wide word.
    if(!nonblank){row.push('');continue;}
    // Prefer a well-formed numeric candidate to broken numeric punctuation
    // for the proposed grid only. All different readings still need review.
    const numericLike=value=>!!value&&/^[\d.,:×x@%\s]+$/i.test(value);
    const previous=c>=4&&numericLike(a)&&!plausible(a)&&plausible(b)&&b?b:a||b||w;
    // Prefer a full, confidently recognized single-line numeric reading as
    // a proposal, not as an accepted result. Do not rewrite its punctuation,
    // substitute inferred reps, or turn text-only notes into numbers.
    const focusedScore=focused?.[r]?.cellConfidence?.[c];
    const note=value=>/^(?:no|yes|skip)$/i.test(value)||((value.match(/[A-Za-z]{2,}/g)||[]).some(word=>!/^(?:lb|lbs|kg|rpe|no|yes|skip)$/i.test(word)));
    const preservesNote=!previous||(!note(previous)&&!note(f))||key(previous)===key(f);
    // Keep already-recognized explicit duration, reps, effort and unit
    // markers if a new read appears to omit them. Both options stay visible.
    const markers=value=>[/(?:^|[,\s]):\d/,/[x×]\s*\d/i,/@\s*\d/,/\blbs?\b/i,/\bkg\b/i,/\brpe\b/i].map(pattern=>pattern.test(value));
    const previousMarkers=markers(previous),focusedMarkers=markers(f);
    const preservesMarkers=previousMarkers.every((found,i)=>!found||focusedMarkers[i]);
    const focusedValid=!!f&&preservesNote&&preservesMarkers&&plausible(f.replace(/,+$/,''))&&Number.isFinite(focusedScore)&&focusedScore>=70;
    const firstProposal=focusedValid?f:previous||f;
    // A restricted numeric read is only a review alternative. It must
    // retain explicit syntax already visible in the unconstrained reads.
    const n=c>=4?clean(numeric?.[r]?.[c]):'';
    const eligible=numericDetailEligible([a,b,f,w]);
    const detailMarkers=markers(n);
    const numericOption=eligible&&n&&plausible(n.replace(/,+$/,''))&&[a,b,f,w].every(value=>markers(value).every((found,i)=>!found||detailMarkers[i]))?n:'';
    const numericConflict=!!numericOption&&![a,b,w,f].some(v=>key(v)===key(numericOption));
    // Raw-line recognition is separate from the standard focused pass.
    // Only a strongly read *whole weight list* with unchanged punctuation
    // structure can become the first proposal; every differing value still
    // blocks review. Preserve the normal focused result as an option.
    const raw=c>=4?clean(rawLine?.[r]?.[c]):'';
    const rawScore=rawLine?.[r]?.cellConfidence?.[c];
    const rawEligible=preferRawNumericLine([a,b,f,firstProposal],w);
    const weightList=value=>/^\d+(?:\.\d+)?(?:\s*,\s*\d+(?:\.\d+)?)*,?$/.test(clean(value));
    const rawOption=rawEligible&&weightList(raw)&&Number.isFinite(rawScore)&&rawScore>=55?raw:'';
    const punctuation=value=>clean(value).replace(/,+$/,'').replace(/[^,.]/g,'');
    const rawStrong=rawScore>=70||rawScore>=65&&!!a&&!!b&&key(a)!==key(b)&&
     (Number.isFinite(focusedScore)&&focusedScore<80||[a,b,w].some(v=>v&&key(v)===key(rawOption)));
    const rawPromoted=!!rawOption&&rawStrong&&punctuation(rawOption)===punctuation(firstProposal)&&
     [firstProposal,a,b,w,f].some(value=>weightList(value)&&punctuation(value)===punctuation(rawOption));
    const earlierProposal=rawPromoted?rawOption:firstProposal;
    // Independent pixels may correct only visibly supported zero confusions.
    // Never change punctuation, set count, notes, reps, units, or a blank.
    // Even when all OCR engines agreed on a wrong number, a changed digit
    // must enter the same mandatory review gate as every other conflict.
    const pixel=c>=4?clean(digitLine?.[r]?.[c]):'';
    const digitOption=pixel&&digits?.eligible(earlierProposal,[a,b,f,raw,n],w)&&digits.validCorrection(earlierProposal,pixel)?pixel:'';
    const digitProposal=digitOption||earlierProposal;
    // Independent symbol reading uses the same physical cell, with
    // corroborated notation and a mandatory review option. Preserve
    // previously read units, notes and effort markers.
    const symbol=c>=4?clean(symbolLine?.[r]?.[c]):'';
    const symbolOption=symbol&&symbols?.candidateKind(digitProposal,[a,b,f,raw],w,symbol,[primary[r][2],contrast?.[r]?.[2]])?symbol:'';
    const symbolProposal=symbolOption||digitProposal;
    const line=c>=4?clean(lineReadings?.[r]?.[c]):'';
    const lineOption=line&&lines?.candidateKind(symbolProposal,[a,b,f,raw],w,line)?line:'';
    const refined=c>=4?clean(refinedLine?.[r]?.[c]):'';
    const refinedOption=!lineOption&&refined&&lines?.candidateKind(symbolProposal,[a,b,f,raw],w,refined)?refined:'';
    const proof=c>=4?consensusLine?.[r]?.[c]:null;
    const consensus=clean(typeof proof==='object'?proof?.value:proof);
    const consensusOption=!lineOption&&!refinedOption&&consensus&&(lines?.candidateKind(symbolProposal,[a,b,f,raw],w,consensus)||typeof proof==='object'&&(lines?.relaxedCandidateKind(symbolProposal,[a,b,f,raw],w,consensus,proof.glyphSupported===true)||proof.wideArtifact===true&&lines?.wideArtifactCandidate(symbolProposal,[a,b,f,raw],w,consensus,proof.glyphSupported===true)))?consensus:'';
    const reviewedNote=c>=4?clean(noteLine?.[r]?.[c]):'';
    const noteOption=reviewedNote&&!consensusOption&&!refinedOption&&!lineOption&&noteDetailCandidate(symbolProposal,[a,b,f,raw],reviewedNote)?reviewedNote:'';
    const priorProposal=noteOption||consensusOption||refinedOption||lineOption||symbolProposal;
    const isolatedProof=c>=4?isolatedLine?.[r]?.[c]:null;
    const isolatedValue=clean(isolatedProof?.value);
    const isolatedOption=isolatedValue&&lines?.isolatedCandidate(priorProposal,[a,b,f,raw],w,isolatedValue,isolatedProof,[primary[r][2],contrast?.[r]?.[2]],n)?isolatedValue:'';
    const isolatedProposal=isolatedOption||priorProposal;
    const rulingProof=c>=4?rulingLine?.[r]?.[c]:null;
    const rulingValue=clean(rulingProof?.value);
    const rulingOption=!isolatedOption&&rulingValue&&lines?.isolatedCandidate(isolatedProposal,[a,b,f,raw],w,rulingValue,rulingProof,[primary[r][2],contrast?.[r]?.[2]],n)?rulingValue:'';
    const rulingProposal=rulingOption||isolatedProposal;
    const tailProof=c>=4?tailLine?.[r]?.[c]:null;
    const tailValue=clean(tailProof?.value);
    const tailOption=!isolatedOption&&!rulingOption&&tailValue&&lines?.tailCandidate(rulingProposal,[a,b,f,raw],w,tailValue,tailProof)?tailValue:'';
    const tailProposal=tailOption||rulingProposal;
    const unitProof=c>=4?unitLine?.[r]?.[c]:null;
    const unitValue=clean(unitProof?.value);
    const unitOption=!isolatedOption&&!rulingOption&&!tailOption&&unitValue&&lines?.unitCandidate(tailProposal,[a,b,f,raw],w,unitValue,unitProof)?unitValue:'';
    const unitProposal=unitOption||tailProposal;
    const notationProof=c>=4?notationLine?.[r]?.[c]:null;
    const notationValue=clean(notationProof?.value);
    const notationOption=!isolatedOption&&!rulingOption&&!tailOption&&!unitOption&&notationValue&&lines?.notationCandidate(unitProposal,[a,b,f,raw],w,notationValue,notationProof,[primary[r][2],contrast?.[r]?.[2]])?notationValue:'';
    const proposal=notationOption||unitProposal;
    const rawConflict=!!rawOption&&[a,b,w,f,firstProposal].some(v=>v&&key(v)!==key(rawOption));
    row.push(proposal);
    // A repeated text note may be visibly truncated even when all OCR
    // views agree. Flag a strict prefix of a repeated word group without
    // completing it or replacing any text.
    const noteParts=proposal.split(',').map(v=>clean(v).toLowerCase().replace(/\s+/g,' '));
    const truncatedNote=c>=4&&noteParts.some(v=>v.length>=3&&/^[a-z]+(?:[ -][a-z]+)*$/.test(v)&&noteParts.some(full=>full.length>v.length&&full.startsWith(v)&&/^[a-z]+(?:[ -][a-z]+)*$/.test(full)&&noteParts.filter(x=>x===full).length>=2));
    const mismatch=!!(a&&b&&key(a)!==key(b));
    const missing=!a||!b;
    const focusedConflict=!!f&&[a,b].some(v=>v&&key(v)!==key(f));
    const wideConflict=c>=4&&w&&plausible(w)&&key(w)!==key(proposal);
    const scores=[primary[r].cellConfidence?.[c],contrast?.[r]?.cellConfidence?.[c]].filter(Number.isFinite);
    const lowConfidence=c>=4&&scores.length>0&&(Math.min(...scores)<45||scores.length===2&&scores.every(v=>v<75));
    if(mismatch||missing||wideConflict||lowConfidence||focusedConflict||numericConflict||rawConflict||digitOption||symbolOption||lineOption||refinedOption||consensusOption||noteOption||isolatedOption||rulingOption||tailOption||unitOption||notationOption||truncatedNote){
     const options=[{label:'Cell read',value:a},...(contrast?[{label:'Contrast read',value:b}]:[]),...(w&&![a,b].some(v=>key(v)===key(w))?[{label:'Full image',value:w}]:[]),...(f&&![a,b,w].some(v=>key(v)===key(f))?[{label:'Individual cell',value:f}]:[]),...(numericConflict?[{label:'Numeric detail',value:numericOption}]:[]),...(rawOption&&![a,b,w,f,numericOption].some(v=>key(v)===key(rawOption))?[{label:'Raw weight line',value:rawOption}]:[]),...(digitOption?[{label:'Pixel digit read',value:digitOption}]:[]),...(symbolOption?[{label:'Pixel symbol read',value:symbolOption}]:[]),...(lineOption?[{label:'Pixel line read',value:lineOption}]:[]),...(refinedOption?[{label:'Refined line read',value:refinedOption}]:[]),...(consensusOption?[{label:'Consensus detail read',value:consensusOption}]:[]),...(noteOption?[{label:'Text detail read',value:noteOption}]:[]),...(isolatedOption?[{label:'Isolated detail read',value:isolatedOption}]:[]),...(rulingOption?[{label:'Ruling detail read',value:rulingOption}]:[]),...(tailOption?[{label:'Note number detail',value:tailOption}]:[]),...(unitOption?[{label:'Unit number detail',value:unitOption}]:[]),...(notationOption?[{label:'Notation detail read',value:notationOption}]:[])];
     issues.push({line:r+1,column:c,first:proposal,options,message:wide[0][c]+' · Day '+wide[r][0]+' · '+(primary[r][1]||wide[r][1]||'exercise row '+r)+' (grid line '+(r+1)+'): '+(truncatedNote?'a repeated text note may be cropped; check the original.':missing?'a cell reading is missing; check the original.':mismatch||wideConflict||focusedConflict||numericConflict||rawConflict||digitOption||symbolOption||lineOption||refinedOption||consensusOption||noteOption||isolatedOption||rulingOption||tailOption||unitOption||notationOption?'screenshot readings differ.':'low OCR confidence; check the original.')});
    }
   }
   rows.push(row);
  }
  return {rows,issues};
 }
 // Split only clearly comma-delimited lists read in the same physical
 // cell. Equal length and valid syntax are required for position-by-position
 // choices; a missing or extra set cannot shift the following numbers.
 function numericReviewParts(issue){
  const parse=value=>{
   const parts=clean(value).replace(/,+$/,'').split(',').map(clean);
   return parts.length>=2&&parts.length<=12&&parts.every(part=>/^(?:\d+(?:\.\d+)?(?:\s*(?:lb|lbs|kg))?(?:\s*[x×]\s*\d+(?:\s*@\s*\d+(?:\.\d+)?)?)?|:\d{1,3})$/i.test(part))?parts:null;
  };
  const first=parse(issue?.first);
  if(!first||issue.column<4)return null;
  const reads=[first,...(issue.options||[]).map(o=>parse(o.value)).filter(parts=>parts?.length===first.length)];
  const values=first.map((value,i)=>({value,choices:[...new Set(reads.map(parts=>parts[i]))]}));
  return values.some(part=>part.choices.length>1)?values:null;
 }
 // Require aligned Day sections, and independently match each exercise
 // before attaching a close-up reading to its original column.
 function compareGridReadings(wide,detail){
  if(wide.length!==detail.length||wide.slice(1).some((row,i)=>row[0]!==detail[i+1][0]))return [];
  const normalize=value=>clean(value||'').toLowerCase().replace(/\s+/g,' ');
  const key=value=>normalize(value).replace(/\s*([,×:])\s*/g,'$1');
  const issues=[];
  for(let r=1;r<wide.length;r++){
   const row=wide[r],close=detail[r];
   if(!row[1]||normalize(row[1])!==normalize(close[1]))continue;
   for(let c=2;c<wide[0].length;c++){
    const first=clean(row[c]||''),second=clean(close[c]||'');
    if(!second||key(first)===key(second))continue;
    issues.push({line:r+1,column:c,first,second,message:wide[0][c]+' · Day '+row[0]+' · '+row[1]+' (grid line '+(r+1)+'): screenshot readings differ.'});
   }
  }
  return issues;
 }
 // Coverage is separate from digit agreement: a close-up can succeed
 // without identifying every original row. Never infer a missing row.
 function gridReadCoverage(wide,detail){
  const normalize=value=>clean(value).toLowerCase().replace(/\s+/g,' ');
  const matches=wide.slice(1).filter((row,i)=>row[1]&&row[0]===detail[i+1]?.[0]&&normalize(row[1])===normalize(detail[i+1]?.[1]));
  const extra=detail.slice(wide.length).filter(row=>row.slice(1).some(value=>clean(value)));
  return {checkedRows:matches.length,totalRows:Math.max(0,wide.length-1),extraRows:extra.length};
 }
 // Replace only the selected comma-separated entries. Keep the positions
 // of all other sets so mixed rep schemes retain their original alignment.
 function correctEntries(value,changes){
  const parts=value.split(','),seen=new Set();
  for(const {index,original,replacement} of changes){
   if(!Number.isInteger(index)||index<0||index>=parts.length||seen.has(index)||clean(parts[index])!==original)
    throw Error('The set list changed. Preview the grid again.');
   if(!clean(replacement)||/[,|\t\r\n]/.test(replacement))throw Error('Enter one set without separators.');
   seen.add(index);parts[index]=clean(replacement);
  }
  return parts.join(',');
 }
 function applyActualReps(value,reps){
  const fragments=value.split(',').map(clean);
  for(const [index,repsValue] of reps){
   const numeric=fragments[index]?.match(load);
   if(!numeric||numeric[3]||numeric[2]&&numeric[4]||!/^\d{1,3}$/.test(String(repsValue))||Number(repsValue)<1)throw Error('Enter actual reps as a whole number from 1 to 999.');
   fragments[index]=numeric[1]+(numeric[2]||numeric[4]?' '+(numeric[2]||numeric[4]):'')+' × '+Number(repsValue)+(numeric[5]?' RPE '+numeric[5]:'');
  }
  return fragments.join(', ');
 }
 // Corrections refer to coordinates in a particular reviewed grid, not just
 // a matching cell value. Equal weights can belong to different lifts/weeks.
 function applyGridCorrections(value,changes,reviewedValue){
  if(typeof reviewedValue!=='string'||String(value)!==reviewedValue)throw Error('The reviewed grid changed. Restore it or discard the unapplied corrections and preview again.');
  const lines=String(value).split('\n'),cells=new Map();
  for(const change of changes){
   const {line,column,original,kind,replacement,index}=change;
   const raw=lines[line-1];
   if(!Number.isInteger(line)||line<2||raw==null||!Number.isInteger(column)||column<0)throw Error('The grid changed. Review the source before applying corrections.');
   const sep=raw.includes('\t')?'\t':'|',row=raw.split(sep),cell=row[column]??'';
   if(cell!==original)throw Error('A source cell changed. Discard the stale correction or restore the source cell before applying.');
   const key=line+':'+column;
   if(!cells.has(key))cells.set(key,{line,column,original,whole:[],sets:[],reps:[]});
   const group=cells.get(key);
   if(kind==='cell')group.whole.push(String(replacement));
   else if(kind==='set')group.sets.push({index,original:clean(cell.split(',')[index]),replacement});
   else if(kind==='reps')group.reps.push([index,replacement]);
   else throw Error('Unknown correction type.');
  }
  const resolved=[];
  for(const group of cells.values()){
   let next=group.original;
   if(group.whole.length){
    if(group.whole.length!==1||group.sets.length||group.reps.length)throw Error('For a cell, use either the whole-cell editor or the individual set and rep fields, not both.');
    next=group.whole[0];
    if(/[|\t\r\n]/.test(next))throw Error('Enter just the cell value, without column separators.');
   }else{
    if(group.sets.length)next=correctEntries(next,group.sets);
    if(group.reps.length)next=applyActualReps(next,group.reps);
   }
   resolved.push({...group,next});
  }
  for(const {line,column,next} of resolved){
   const raw=lines[line-1],sep=raw.includes('\t')?'\t':'|',row=raw.split(sep);
   while(row.length<=column)row.push('');
   row[column]=next;lines[line-1]=row.join(sep);
  }
  return lines.join('\n');
 }
 const gridTemplate='Day\tLift\tRep Scheme\tStarting Weight\tWeek 1\tWeek 2';
 const gridText=rows=>rows.map(row=>row.map(value=>clean(value).replace(/[\r\n\t]/g,' ')).join('\t')).join('\n');
 const dayNumber=value=>clean(value).match(/^(?:day\s*#?\s*)?([1-7])\s*:?$/i)?.[1]||'';
 const skipped=value=>/^(?:no|skip|skipped|not done|—|-)$/i.test(value);
 const weekdays=['mon','tue','wed','thu','fri','sat','sun'];
 const fullDays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
 function gridRows(value){
  if(String(value).length>maxText)throw Error('Use a shorter grid.');
  const entries=String(value).split('\n').map((line,i)=>({line:line.replace(/\r$/,''),number:i+1})).filter(x=>x.line.trim());
  const split=x=>x.line.split(x.line.includes('\t')?'\t':'|').map(clean);
  const header=entries.shift();
  const head=header?split(header):[];
  if(head.length<5||head.length>56||!/^day$/i.test(head[0])||!/^(?:lifts?|exercises?)$/i.test(head[1])||
   !/^(?:rep scheme|sets\s*(?:[x×/]|and)\s*reps)$/i.test(head[2])||!/^(?:starting|start) (?:weight|load)$/i.test(head[3])||
   head.slice(4).some((w,i)=>!new RegExp('^week\\s*#?\\s*'+(i+1)+'$','i').test(w)))throw Error('Keep the source header: Day | Lift | Rep Scheme | Starting Weight | Week 1 | Week 2 …');
  const rows=[],rowLines=new Map(),issues=[];
  let activeDay='',previousLine=header.number,continued=0;
  for(const entry of entries){
   const row=split(entry),explicit=dayNumber(row[0]),line=entry.number;
   // Blank Day cells can inherit only a visible, valid day from the same
   // contiguous section. Never infer a leading day or cross a blank line.
   if(line!==previousLine+1)activeDay='';
   previousLine=line;
   if(row[0])activeDay=explicit;
   else if(activeDay&&row[1]){row[0]=activeDay;continued++;}
   if(explicit)row[0]=explicit;
   // A clearly labeled day-only separator is not an exercise row.
   if(explicit&&/^day\b/i.test(split(entry)[0])&&row.slice(1).every(v=>!v)&&row.length<=head.length)continue;
   rows.push(row);rowLines.set(row,line);
   const day=/^[1-7]$/.test(row[0])?'Day '+row[0]+' · ':'',where=day+'exercise row '+rows.length+' (grid line '+line+')';
   if(!day)issues.push({line,column:0,message:where+': enter a Day number from 1 to 7, or continue a clearly labeled day.'});
   if(row.length>head.length)issues.push({line,column:head.length,message:where+': extra column after '+head.at(-1)+'. Check the separators.'});
   if(!row[1])issues.push({line,column:1,message:where+': lift name missing. Enter the exercise in the Lift column.'});
   else if(row[1].length>120||!/[\p{L}\p{N}]/u.test(row[1]))issues.push({line,column:1,message:where+': lift name unreadable. Correct the Lift column.'});
  }
  if(issues.length){const error=Error(issues[0].message);error.gridIssues=issues;throw error;}
  if(!rows.length||rows.length>120)throw Error('Add 1–120 exercise rows, one per line.');
  return {head,rows,rowLines,continued};
 }

 // Local, exact OCR name suggestions only. Never learn loads, reps, dates or
 // silently apply a mapping. Keep storage bounded and tolerate unavailable storage.
 const nameMemoryKey='loadnote-screenshot-name-memory-v1',nameMemoryLimit=60;
 function memoryName(value){
  if(typeof value!=='string'||/[|\t\r\n\x00-\x1f\x7f]/.test(value))return '';
  const name=clean(value);
  return name.length<=120&&/\p{L}/u.test(name)?name:'';
 }
 function readNameMemory(storage){
  try{
   const raw=storage.getItem(nameMemoryKey);
   if(!raw||raw.length>40000)return [];
   const rows=JSON.parse(raw);
   if(!Array.isArray(rows))return [];
   const entries=new Map();
   for(const row of rows.slice(-nameMemoryLimit)){
    const from=memoryName(row?.from),to=memoryName(row?.to);
    if(from&&to&&from!==to)entries.set(from,{from,to});
   }
   return [...entries.values()];
  }catch{return [];}
 }
 function nameMemorySuggestion(entries,source){
  const from=memoryName(source);
  return entries.find(row=>row.from===from)?.to||'';
 }
 function saveNameMemory(storage,changes){
  const entries=new Map(readNameMemory(storage).map(row=>[row.from,row]));
  for(const change of changes){
   const from=memoryName(change?.from),to=memoryName(change?.to);
   if(!from||!to||from===to)continue;
   entries.delete(from);entries.set(from,{from,to});
  }
  storage.setItem(nameMemoryKey,JSON.stringify([...entries.values()].slice(-nameMemoryLimit)));
 }
 function forgetNameMemory(storage,source){
  if(source===undefined){storage.removeItem(nameMemoryKey);return;}
  const entries=readNameMemory(storage).filter(row=>row.from!==source);
  if(entries.length)storage.setItem(nameMemoryKey,JSON.stringify(entries));
  else storage.removeItem(nameMemoryKey);
 }
 // Keep OCR text literal. Similar catalog names are review choices, not matches.
 const liftKey=name=>clean(name).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const reviewKey=(line,name)=>line+':'+clean(name);
 function editDistance(a,b){
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=0;i<a.length;i++){
   const next=[i+1];
   for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,prev[j+1]+1,prev[j]+(a[i]===b[j]?0:1)));
   prev=next;
  }
  return prev[b.length];
 }
 // Compare common OCR substitutions for ranking only. A digit in the
 // actual exercise name can be intentional, so this never confirms a match.
 const visualKey=key=>key.replace(/0/g,'o').replace(/[1il]/g,'l').replace(/5/g,'s').replace(/8/g,'b');
 function correctGridNames(value,targets,replacement){
  const name=clean(replacement);
  if(!name||name.length>120||/[|\t\r\n]/.test(name)||!/[\p{L}\p{N}]/u.test(name))throw Error('Enter one exercise name.');
  const lines=value.split('\n'),keys=[];
  const {rows,rowLines}=gridRows(value);
  const byLine=new Map(rows.map(row=>[rowLines.get(row),row]));
  for(const target of targets){
   const index=target.line-1,row=lines[index]??'',sep=row.includes('\t')?'\t':'|',cells=row.split(sep);
   if(target.column!==1||target.name!==targets[0].name||byLine.get(target.line)?.[0]!==target.day||clean(cells[1])!==target.name)
    throw Error('The grid changed. Preview it again before correcting names.');
   cells[1]=name;lines[index]=cells.join(sep);keys.push(reviewKey(target.line,name));
  }
  const text=lines.join('\n');
  if(text.length>maxText)throw Error('The corrected grid is too long. Try fewer rows.');
  return {text,keys};
 }
 function checkGridNames(value,catalog,confirmed=new Set()){
  const {rows,rowLines}=gridRows(value),known=new Map(),issues=[];
  for(const {name,aliases=[]} of catalog){
   for(const label of [name,...aliases]){
    const key=liftKey(label);if(key&&!known.has(key))known.set(key,name);
   }
  }
  for(const row of rows){
   const [day,name]=row,line=rowLines.get(row),label=liftKey(name);
   if(known.has(label)||confirmed.has(reviewKey(line,name))||!row.slice(4).some(x=>x&&!skipped(x)))continue;
   const scores=new Map(),limit=Math.min(4,Math.max(1,Math.floor(label.length/3)));
   if(label.length>=3&&label.length<=64)for(const [candidate,display] of known){
    if(visualKey(label)===visualKey(candidate)){
     scores.set(display,0);continue;
    }
    if(label.length<5||Math.abs(candidate.length-label.length)>limit)continue;
    const score=editDistance(label,candidate);
    if(score<=limit&&score<(scores.get(display)??Infinity))scores.set(display,score);
   }
   const suggestions=[...scores].sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0])).slice(0,3).map(x=>x[0]);
   issues.push({line,column:1,day,name,suggestions,message:'Day '+day+' · grid line '+line+': check the exercise name “'+name+'”.'});
  }
  return issues;
 }
 const load=/^(\d{1,4}(?:\.\d{1,3})?)\s*(lbs?|kg)?(?:\s*[x×]\s*(\d{1,3}))?(?:\s*(lbs?|kg))?(?:\s+RPE\s*(\d{1,2}(?:\.\d)?))?$/i;
 // Only interpret @ as effort after an explicit load × reps expression.
 // A bare load @ number, percentages and out-of-range effort remain unclear.
 function historyLoad(fragment){
  const explicit=fragment.match(load);
  if(explicit)return explicit;
  const shorthand=fragment.match(/^(.+?)\s*@\s*(\d{1,2}(?:\.\d)?)$/);
  if(!shorthand)return null;
  const parsed=(shorthand[1]+' RPE '+shorthand[2]).match(load);
  return parsed?.[3]&&Number(parsed[5])>=1&&Number(parsed[5])<=10?parsed:null;
 }
 // An unexplained label can change the identity or execution of every set
 // in that week cell (substitution, different machine, tempo, band, drop set).
 // Do not split such a cell into a rejected label and apparently valid loads.
 // Numeric OCR mistakes such as 2O5x4 remain individual corrections; units,
 // actual-effort markers and timed notation are not identity labels.
 function contextualFragment(fragment){
  if(!fragment||skipped(fragment)||historyLoad(fragment)||holdPattern.test(fragment)||/^(\d{1,4})\s*(?:min|minutes)$/i.test(fragment))return false;
  // OCR glyph substitutions next to the x separator are numeric damage,
  // not a contextual note (e.g. 13Sx5). Only allow a number-led shape.
  const glyphNumber='[0-9OIlSsBb]+(?:\\.[0-9OIlSsBb]+)?',unitShape='(?:lbs?|kg)';
  const numericShape=new RegExp('^'+glyphNumber+'(?:\\s*'+unitShape+')?(?:\\s*[xX×]\\s*'+glyphNumber+')?(?:\\s*'+unitShape+')?(?:\\s*(?:RPE|@)\\s*'+glyphNumber+')?$','i');
  if(/^(?:\d|[OIlSsBb](?=\d))/.test(fragment)&&numericShape.test(fragment))return false;
  const words=fragment.replace(/\b(?:lbs?|kg|rpe|secs?|seconds?|mins?|minutes?)\b/gi,'').match(/\p{L}{2,}/gu);
  return !!words?.length;
 }
 // Review-only evidence is deliberately separate from CSV/workout history.
 // Neither a numeric value without confirmed reps nor a note can become a
 // completed set just because the athlete parks it for later review.
 const evidenceKey='loadnote-screenshot-unresolved-evidence-v1',evidenceLimit=20;
 function readUnresolvedEvidence(storage){
  try{
   const raw=storage.getItem(evidenceKey);
   if(!raw)return [];
   if(raw.length>1200000)throw Error('Saved evidence is too large.');
   const rows=JSON.parse(raw);
   if(!Array.isArray(rows)||rows.length>evidenceLimit||rows.some(row=>!row||typeof row.id!=='string'||typeof row.savedAt!=='string'||!['history','program'].includes(row.mode)||!Array.isArray(row.cells)||row.cells.length>6720||row.cells.some(c=>!c||typeof c.sourceExercise!=='string'||typeof c.sourceCell!=='string'||typeof c.reason!=='string'||!Number.isInteger(c.week)||!Number.isInteger(c.day)||!Array.isArray(c.readableLoads)||c.readableLoads.some(x=>!x||!Number.isInteger(x.set)||typeof x.weight!=='string'||!['lb','kg'].includes(x.unit)))))throw Error('Saved evidence is invalid.');
   return rows;
  }catch(e){throw Error('Could not read saved unresolved evidence. No evidence was changed.');}
 }
 function saveUnresolvedEvidence(storage,mode,cells,now=new Date().toISOString()){
  if(!['history','program'].includes(mode)||!Array.isArray(cells)||!cells.length||cells.length>6720)throw Error('Preview at least one unresolved cell first.');
  const rows=readUnresolvedEvidence(storage),signature=JSON.stringify([mode,cells]);
  const existing=rows.find(row=>JSON.stringify([row.mode,row.cells])===signature);
  if(existing)return existing;
  if(rows.length>=evidenceLimit)throw Error('Saved evidence is full. Download or remove an older review before saving another.');
  let suffix=rows.length;while(rows.some(row=>row.id==='review-'+now+'-'+suffix))suffix++;
  const id='review-'+now+'-'+suffix;
  const item={id,savedAt:now,mode,cells};
  const next=JSON.stringify([...rows,item]);
  if(next.length>1200000)throw Error('Saved evidence is full. Download or remove an older review before saving another.');
  storage.setItem(evidenceKey,next);
  return item;
 }
 function removeUnresolvedEvidence(storage,id){
  const rows=readUnresolvedEvidence(storage);
  storage.setItem(evidenceKey,JSON.stringify(rows.filter(row=>row.id!==id)));
 }
 const holdPattern=/^(?::\s*(\d{1,3})|(\d{1,2}):\s*(\d{2})|(\d{1,4})\s*(?:s|sec|seconds))$/i;
 function expandScheme(text){
  const groups=text.replace(/\s+(?:ea\.?|each)$/i,'').split(',').map(v=>v.trim().match(/^(\d{1,2})\s*[x×]\s*(\d{1,2})$/i));
  if(groups.some(g=>!g||Number(g[1])<1||Number(g[1])>12||Number(g[2])<1||Number(g[2])>50))return [];
  const reps=groups.flatMap(g=>Array(Number(g[1])).fill(g[2]));
  return reps.length<=24?reps:[];
 }
 function convertGrid(value,mode,{weekStart='',dayMap='',unit='',useScheme=false,weekStartsOn=0}={}){
  if(!['history','program'].includes(mode))throw Error('Choose Program or Workout History.');
  if(!['lb','kg'].includes(unit))throw Error('Choose the default load unit; explicit units in cells take precedence.');
  const {head,rows,rowLines,continued}=gridRows(value);
  // A screenshot's starting RPE is not the target for every subsequent
  // week. Only an explicitly reviewed "RPE by week" sequence supplies it.
  const weekTargets=new Map();
  if(mode==='history')for(const row of rows){
   const target=clean(row[3]);
   if(!/^RPE by week\b/i.test(target))continue;
   const pieces=target.replace(/^RPE by week\s*:\s*/i,'').split('/').map(clean);
   if(!/^RPE by week\s*:/i.test(target)||pieces.length!==head.length-4||pieces.some(v=>v!=='-'&&(!/^\d+(?:\.\d+)?$/.test(v)||Number(v)<1||Number(v)>10))){
    const message='Grid line '+rowLines.get(row)+': enter one prescribed RPE (1–10) or - for unknown per week, e.g. RPE by week: 6.5 / 7 / 7.5 / 8.';
    const error=Error(message);error.gridIssues=[{line:rowLines.get(row),column:3,message}];throw error;
   }
   weekTargets.set(row,pieces.map(v=>v==='-'?'':v));
  }
  const aliases={tues:'tue',weds:'wed',thur:'thu',thurs:'thu'};
  const map=dayMap.split(',').map(v=>{const key=clean(v).toLowerCase().replace(/\.$/,'');return fullDays.findIndex((d,i)=>key===d.toLowerCase()||(aliases[key]||key)===weekdays[i]);});
  const maxDay=Math.max(...rows.map(r=>Number(r[0])));
  if(map.length!==maxDay)throw Error('Training weekdays: enter '+maxDay+' weekdays, one for each Day. Found '+map.length+'.');
  const badDay=map.findIndex(d=>d<0);
  if(badDay!==-1)throw Error('Training weekdays: Day '+(badDay+1)+' needs a weekday such as Mon, Tue, or Sun.');
  if(!Number.isInteger(weekStartsOn)||weekStartsOn<0||weekStartsOn>6)throw Error('Choose a valid training week start.');
  const offsets=map.map(d=>(d-weekStartsOn+7)%7);
  const badOrder=offsets.findIndex((d,i)=>i&&d<=offsets[i-1]);
  if(badOrder!==-1)throw Error('Training weekdays: Day '+(badOrder+1)+' ('+fullDays[map[badOrder]]+') must come after Day '+badOrder+' ('+fullDays[map[badOrder-1]]+') in a '+fullDays[weekStartsOn]+'–'+fullDays[(weekStartsOn+6)%7]+' week. Check the training week start and Day mapping.');
  let start;
  if(mode==='history'){
   start=new Date(weekStart+'T12:00:00Z');
   if(!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)||!Number.isFinite(+start)||start.toISOString().slice(0,10)!==weekStart||(start.getUTCDay()+6)%7!==weekStartsOn)throw Error('Enter the '+fullDays[weekStartsOn]+' date of Week 1.');
  }
  const fields=mode==='history'?['Date','Exercise','Actual reps','Actual weight','Unit','Actual RPE','Type','Actual hold sec','Cardio minutes']:['Week','Day','Exercise','Sets','Reps','Weight','Unit','RPE','Type','Minutes'];
  if(mode==='history'&&weekTargets.size)fields.push('Prescribed RPE');
  const results=[],groups=[],warnings=[],issues=[],weekReview=[],reviewEvidence=[],previousLoads=new Map(),previousUnits=new Map();
  for(let w=0;w<head.length-4;w++){
   const summary={week:w+1,sessions:0,included:0,skippedCells:0,skippedEntries:0,blankCells:0,omitted:0,firstIssue:null};
   weekReview.push(summary);
   for(let day=1;day<=maxDay;day++){
    const weekday=map[day-1];
    const date=start?new Date(+start+((w*7+offsets[day-1])*86400000)).toISOString().slice(0,10):'';
    const group={label:'Week '+(w+1)+' · Day '+day+' · '+fullDays[weekday]+(date?' · '+date:''),lines:[]};
    const names=new Set();
    for(const row of rows.filter(r=>Number(r[0])===day)){
     const [,name,scheme='',target='',...weeks]=row;
     const cell=weeks[w]??'';
     const warn=(m,extra)=>{const line=rowLines.get(row),message=group.label+' · '+name+' (grid line '+line+'): '+m+(cell?' ['+cell+']':'');warnings.push(message);summary.firstIssue??={line,column:w+4};issues.push({line,column:w+4,message,...extra});};
     if(!cell){
      summary.blankCells++;
      if(weeks.slice(0,w).some(Boolean)&&weeks.slice(w+1).some(Boolean))warn('blank week cell; no entry was imported. Leave blank if intentional.');
      continue;
     }
     if(skipped(cell)){summary.skippedCells++;continue;}
     const key=name.toLowerCase().replace(/\s+/g,' ');
     if(names.has(key)){
      const line=rowLines.get(row),message=group.label+' · '+name+' (grid line '+line+'): repeated lift. Combine the entries or give them distinct names.';
      const error=Error(message);error.gridIssues=[{line,column:1,message}];throw error;
     }
     names.add(key);
     const fragments=cell.split(',').map(clean),prescribed=expandScheme(scheme),sets=[];
     const expected=prescribed.length;
     const schemeAligned=expected===fragments.length||new Set(prescribed).size===1;
     let kind='';
     const unclear=[];
     const missingReps=[];
     // A bare number alongside explicit holds, or in a timed prescription,
     // is ambiguous. Preserve good holds without inventing a missing colon.
     const timedContext=mode==='history'&&(fragments.some(v=>holdPattern.test(v))||/(:\s*\d|\b\d+\s*(?:s|sec|seconds)\b)/i.test(scheme));
     const park=(reason,loads=[])=>reviewEvidence.push({date:date||null,week:w+1,day,sourceExercise:name,sourceCell:cell,repScheme:scheme,plannedTarget:target,defaultUnit:unit,reason,readableLoads:loads});
     if(fragments.some(contextualFragment)){
      const omitted=fragments.filter(v=>!skipped(v)).length;
      summary.skippedEntries+=fragments.filter(skipped).length;
      summary.omitted+=omitted;
      // Keep all original fragments together, including otherwise valid
      // numeric tokens. Identity/tempo cannot be inferred from the row.
      warn('whole cell withheld: possible exercise substitution, execution note or unrecognized text. Review the entire cell; if the movement changed, move only this week to a separate correctly named exercise row.',{omitted,contextual:true});
      park('Exercise or execution needs review');
      continue;
     }
     const plannedRpe=target.match(/^RPE\s*(\d{1,2}(?:\.\d)?)\s*(?:\(All Sets\))?$/i)?.[1]||'';
     for(const [i,fragment] of fragments.entries()){
      if(skipped(fragment)){summary.skippedEntries++;continue;}
      const flag=extra=>unclear.push({index:i,original:fragment,...extra});
      const hold=fragment.match(holdPattern);
      const minutes=fragment.match(/^(\d{1,4})\s*(?:min|minutes)$/i);
      const numeric=mode==='history'?historyLoad(fragment):fragment.match(load);
      if(timedContext&&/^\d{1,4}(?:\.\d{1,3})?$/.test(fragment)){flag({duration:true});continue;}
      if(hold&&mode==='history'){
       const sec=hold[1]||hold[4]||Number(hold[2])*60+Number(hold[3]);
       if(Number(sec)<1||Number(sec)>3600||Number(hold[3])>=60){flag();continue;}
       sets.push({kind:'timed',sec,weight:'0',unit});continue;
      }
      if(minutes&&fragments.length===1&&Number(minutes[1])>=1&&Number(minutes[1])<=(mode==='history'?1440:360)){sets.push({kind:'cardio',minutes:minutes[1]});continue;}
      if(!numeric||numeric[2]&&numeric[4]){flag();continue;}
      if(mode==='history'&&!numeric[3]&&(!useScheme||!schemeAligned||!prescribed[i])){
       const u=(numeric[2]||numeric[4]||unit).toLowerCase().replace(/^lbs$/,'lb');
       if(Number(numeric[1])<=(u==='kg'?1000:2205)&&(!numeric[5]||Number(numeric[5])>=1&&Number(numeric[5])<=10)){
        missingReps.push({index:i,weight:numeric[1],unit:u});
       }
       flag();continue;
      }
      const reps=mode==='history'?(numeric[3]||prescribed[i]):schemeAligned?prescribed[i]:null;
      if(!reps||mode==='program'&&numeric[3]&&Number(numeric[3])!==Number(reps)){flag();continue;}
      const u=(numeric[2]||numeric[4]||unit).toLowerCase().replace(/^lbs$/,'lb');
      const rpe=mode==='history'?(numeric[5]||''):plannedRpe;
      if(Number(reps)<1||Number(numeric[1])>(u==='kg'?1000:2205)||rpe&&(Number(rpe)<1||Number(rpe)>10)){flag();continue;}
      sets.push({kind:'strength',reps,weight:numeric[1],unit:u,rpe});
     }
     for(const set of sets){if(kind&&kind!==set.kind){kind='mixed';break;}kind=set.kind;}
     if(kind==='mixed'){const omitted=fragments.filter(v=>!skipped(v)).length;summary.omitted+=omitted;warn('mixed activity types; nothing imported for this cell',{omitted});park('Mixed activity types');continue;}
     summary.omitted+=unclear.length;
     summary.included+=sets.length;
     if(unclear.length){
      if(missingReps.length)park('Readable loads; actual reps not confirmed',missingReps.map(x=>({set:x.index+1,weight:x.weight,unit:x.unit})));
      else park('Unresolved result');
      const repsOnly=new Set(missingReps.map(m=>m.index));
      warn(unclear.length+' unclear entr'+(unclear.length===1?'y':'ies')+' omitted; '+(mode==='history'?'enter actual results':'check planned targets')+' to include them',
       {missingReps,unclear:unclear.filter(entry=>!repsOnly.has(entry.index)),omitted:unclear.length});
     }
     if(expected&&fragments.length<expected)warn('only '+fragments.length+' of '+expected+' prescribed sets listed; no sets added to fill the gap');
     if(!sets.length)continue;
     if(kind==='strength'){
      const units=[...new Set(sets.map(set=>set.unit))].sort().join('/');
      const prior=previousUnits.get(rowLines.get(row));
      if(units.includes('/')||prior&&prior.week===w-1&&prior.units!==units)
       warn('load units differ '+(units.includes('/')?'within this cell':'from the previous week')+'; check default and explicit units (values are unchanged).',{suspect:true});
      previousUnits.set(rowLines.get(row),{week:w,units});
     }
     if(kind==='strength'&&!unclear.length){
      // Flag unusually large changes only for equivalent, positive loads
      // in adjacent weeks. A warning is not a guessed correction.
      const bySignature=new Map();
      for(const x of sets){
       const weight=Number(x.weight);if(!(weight>0))continue;
       const signature=x.unit+':'+x.reps;
       if(!bySignature.has(signature))bySignature.set(signature,[]);
       bySignature.get(signature).push(weight);
      }
      for(const [signature,weights] of bySignature){
       const median=sorted=>{sorted.sort((a,b)=>a-b);const m=Math.floor(sorted.length/2);return sorted.length%2?sorted[m]:(sorted[m-1]+sorted[m])/2;};
       const mid=median(weights),key=rowLines.get(row)+':'+signature,prior=previousLoads.get(key);
       if(prior&&prior.week===w-1&&prior.count===weights.length&&Math.max(mid/prior.weight,prior.weight/mid)>=1.8){
        const [loadUnit,reps]=signature.split(':');
        warn('large load change from '+prior.weight+' to '+mid+' '+loadUnit+' at '+reps+' reps; verify against the source (values are unchanged).',{suspect:true});
       }
       previousLoads.set(key,{week:w,count:weights.length,weight:mid});
      }
     }
     const targetRpe=weekTargets.get(row)?.[w]||'';
     group.lines.push(name+': '+sets.map(x=>(x.kind==='timed'?x.sec+' sec':x.kind==='cardio'?x.minutes+' min':x.weight+' '+x.unit+' × '+x.reps+(x.rpe?' @RPE '+x.rpe:''))+(targetRpe&&x.kind!=='cardio'?' (prescribed RPE '+targetRpe+(x.rpe?'':'; actual unknown')+')':'')).join(', '));
     if(mode==='history'){
      for(const x of sets)results.push([date,name,x.reps||'',x.weight||'',x.unit||'',x.rpe||'',x.kind,x.sec||'',x.minutes||'',...(weekTargets.size?[x.kind==='cardio'?'':targetRpe]:[])]);
     }else{
      // Collapse only consecutive identical targets. Distinct loads stay in order.
      const compact=[];
      for(const x of sets){
       const signature=JSON.stringify(x),previous=compact.at(-1);
       if(previous?.signature===signature&&previous.count<12)previous.count++;
       else compact.push({x,signature,count:1});
      }
      for(const {x,count} of compact)results.push([w+1,fullDays[weekday],name,x.kind==='cardio'?'':count,x.reps||'',x.weight||'',x.unit||'',x.rpe||'',x.kind,x.minutes||'']);
     }
    }
    if(group.lines.length){summary.sessions++;groups.push(group);}
   }
  }
  if(results.length>(mode==='history'?3000:1500))throw Error('Too many sets. Import a smaller grid at a time.');
  return {value:results.length?csv([fields,...results]):'',count:results.length,groups,warnings,issues,weekReview,continued,reviewEvidence};
 }
 return {prepare,maxText,readNameMemory,nameMemorySuggestion,saveNameMemory,forgetNameMemory,readGrid,readGridTiles,combineDenseReadings,noteDetailEligible,noteDetailCandidate,chooseNoteDetail,numericDetailEligible,preferRawNumericLine,numericReviewParts,compareGridReadings,gridReadCoverage,correctEntries,applyActualReps,applyGridCorrections,checkGridNames,correctGridNames,reviewKey,gridTemplate,gridText,convertGrid,readUnresolvedEvidence,saveUnresolvedEvidence,removeUnresolvedEvidence,fullDays:Object.freeze(fullDays)};
});
