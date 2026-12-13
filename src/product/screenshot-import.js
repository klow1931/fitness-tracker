/* Screenshot text helpers. Never infer a performed set from a prescription. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.LoadnoteScreenshotImport=factory();
})(globalThis,function(){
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
  return csv([['Date','Exercise','Set index','Reps','Weight','Unit','RPE'],...sets]);
 }
 return {prepare,maxText};
});
