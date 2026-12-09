/* Offline-only text/CSV/JSON parsing for reviewed custom program uploads. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.LoadnoteCustomProgramImport=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const HEADERS={
   week:['week','wk','training week','week number','week #','microcycle'],
   day:['day','weekday','training day','session day','day of week','day of the week'],
   exercise:['exercise','movement','lift','exercise name','movement name','lift name','exercise/movement'],
   sets:['sets','set count','working sets','number of sets'],reps:['reps','repetitions','rep count','target reps','rep range'],
   setsReps:['sets x reps','set x rep','sets/reps','set/rep','set and rep scheme','sets and reps','set/rep scheme'],
   weight:['weight','load','planned load','target load','weight (kg)','weight (lb)','weight (lbs)','load (kg)','load (lb)','load (lbs)','target load (kg)','target load (lb)','target load (lbs)','planned load (kg)','planned load (lb)','planned load (lbs)'],
   unit:['unit','units','weight unit','load unit','load units'],
   percent:['percent','percentage','intensity %','% of max','% max','%1rm','% 1rm','% of 1rm','% of tested 1rm','% tested 1rm','%tm','% tm','% of tm','% of training max','% training max'],
   percentBasis:['percent basis','percentage basis','basis','max basis','load basis','percentage of'],
   reference:['reference','reference load','reference max','reference max (kg)','reference max (lb)','reference max (lbs)','training max','training max (kg)','training max (lb)','training max (lbs)','tm','tm (kg)','tm (lb)','tm (lbs)','tested 1rm','tested 1rm (kg)','tested 1rm (lb)','tested 1rm (lbs)'],
   referenceUnit:['reference unit','max unit','reference max unit'],roundTo:['round to','rounding','plate increment','rounding increment'],
   rpe:['rpe','target rpe','rpe cap','effort'],rest:['rest','rest seconds','rest (sec)','rest (s)','rest (seconds)'],
   type:['type','training type','exercise type'],minutes:['minutes','duration','duration (min)','cardio minutes'],
   notes:['notes','description','coach notes','program notes','exercise notes','instructions','comments'],
   block:['block','block name','phase','training block','training phase'],tempo:['tempo','lifting tempo','rep tempo'],
   setRole:['set type','set role','set designation'],
   mixedDesign:['top set','top sets','backoff','backoff set','backoff sets','back off set','back off sets','top set prescription','backoff set prescription']
 };
 const title=x=>String(x??'').trim().toLowerCase().replace(/[×✕]/g,'x').replace(/[-_]+/g,' ').replace(/\s+/g,' ');
 const alias=Object.fromEntries(Object.entries(HEADERS).flatMap(([k,rows])=>rows.map(x=>[x,k])));
 const column=x=>Object.hasOwn(alias,title(x))?alias[title(x)]:null;
 const explicitUnit=x=>{const u=title(x);return ['lb','lbs','pound','pounds'].includes(u)?'lb':['kg','kilogram','kilograms'].includes(u)?'kg':'';};
 const explicitBasis=x=>{const v=title(x);return ['tm','%tm','% tm','training max','% of tm','% training max','% of training max'].includes(v)?'training-max':['1rm','%1rm','% 1rm','tested 1rm','% tested 1rm','% of 1rm','tested 1 rep max'].includes(v)?'tested-1rm':'';};
 const headerUnit=x=>explicitUnit(String(x||'').match(/\((kg|lbs?)\)$/i)?.[1]);
 const NUMBER='(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
 const loadWithUnit=new RegExp('^('+NUMBER+')\\s*(kg|lbs?|kilograms?|pounds?)$','i');
 const percentage=new RegExp('^('+NUMBER+')\\s*%\\s*(?:(?:of\\s+)?(TM|training[ -]max|(?:tested[ -]+)?1RM))?$','i');
 const setRep=/^(\d{1,2})\s*[x×✕]\s*(\d{1,2}(?:\s*(?:[-–—]|to)\s*\d{1,2})?)$/i;
 function repNotation(x){const v=String(x||'').trim(),range=v.match(/^(\d{1,2})\s*(?:[-–—]|to)\s*(\d{1,2})$/i);return range?range[1]+'-'+range[2]:v;}
 function checkedDeclaration(row,field,values,normalize,rowNumber,label){
   const claims=values.filter(Boolean);
   const declared=normalize(row[field]);
   if(row[field]&&!declared&&claims.length)throw Error('Row '+rowNumber+': unrecognized '+label+' conflicts with an explicit header or target. Correct the spreadsheet before importing.');
   if(new Set([declared,...claims].filter(Boolean)).size>1)throw Error('Row '+rowNumber+': conflicting '+label+' declarations. Correct the spreadsheet before importing.');
   if(declared||claims.length)row[field]=declared||claims[0];
 }
 function parseDelimited(text,separator=','){
   const rows=[];let row=[],cell='',quoted=false;const input=String(text||'').replace(/^\uFEFF/,'');
   for(let i=0;i<input.length;i++){
     const c=input[i];if(c==='"'){
       if(quoted&&input[i+1]==='"'){cell+='"';i++;}else if(!quoted&&!cell.trim()||quoted){quoted=!quoted;}else throw Error('Unexpected quote in delimited row');
     }else if(c===separator&&!quoted){row.push(cell.trim());cell='';}
     else if((c==='\n'||c==='\r')&&!quoted){row.push(cell.trim());if(row.some(x=>x!==''))rows.push(row);row=[];cell='';if(c==='\r'&&input[i+1]==='\n')i++;}
     else cell+=c;
   }
   if(quoted)throw Error('Unclosed quoted field in uploaded file');row.push(cell.trim());if(row.some(x=>x!==''))rows.push(row);
   return rows;
 }
 function fromTable(table,{source='csv',sheetName=''}={}){
   if(!Array.isArray(table)||!table.length)throw Error('No table rows found in the file');
   const isHeader=cells=>['week','day','exercise'].every(k=>cells?.map(column).includes(k));
   const headerIndex=table.slice(0,15).findIndex(isHeader);
   if(headerIndex<0)throw Error('Expected header columns Week, Day and Exercise. Download or follow the Loadnote CSV format.');
   const head=table[headerIndex].map(title),columns=head.map(column);
   const duplicates=columns.filter((key,i)=>key&&key!=='mixedDesign'&&columns.indexOf(key)!==i);
   if(duplicates.length)throw Error('Repeated column(s): '+[...new Set(duplicates)].join(', ')+'. Keep only one column per target so values are not overwritten.');
   const unknownTargets=head.filter((h,i)=>h&&!columns[i]&&/(?:%|\b(?:sets?|reps?|repetitions?|weights?|loads?|rpe|rir|amrap|intensity|effort|rest|duration|minutes|percentage|percent|reference|rounding|1rm|tm|topset|backoff|back down)\b)/i.test(h));
   if(unknownTargets.length)throw Error('Unrecognized training target column(s): '+unknownTargets.join(', ')+'. Rename to the Loadnote example headers so prescriptions are not silently discarded.');
   const result=[],warnings=[],ambiguous=[],scales=[];
   if(!columns.includes('type')&&!columns.includes('setsReps')&&!columns.includes('mixedDesign')&&(!columns.includes('sets')||!columns.includes('reps')))throw Error('Expected Sets and Reps columns for strength programs');
   if(headerIndex)warnings.push('Skipped '+headerIndex+' line(s) before the program headers. Compare the original for instructions or target units above the table.');
   if(columns.filter(Boolean).length<head.filter(Boolean).length)warnings.push('Unrecognized spreadsheet columns were ignored; check the review before saving.');
   const heading=key=>head[columns.indexOf(key)]||'';
   const loadUnit=headerUnit(heading('weight')),referenceUnit=headerUnit(heading('reference'));
   const headingBasis=explicitBasis(heading('percent')),referenceBasis=explicitBasis(heading('reference').replace(/\s*\([^)]*\)$/,''));
   for(let i=headerIndex+1;i<table.length;i++){
     const cells=table[i];if(!cells?.some(x=>String(x??'').trim()))continue;
     const displayRow=i+1,row={},notes=[],complex=[];
     if(cells.slice(columns.length).some(x=>String(x??'').trim()))throw Error('Row '+displayRow+': extra values beyond the headers. Check separators, notes and targets before importing.');
     for(let k=0;k<columns.length;k++)if(columns[k]){
       const text=String(cells[k]??'').trim(),key=columns[k];
       if(key==='mixedDesign'){if(text)complex.push(head[k]+': '+text);}
       else if(['block','setRole','tempo'].includes(key)){if(text)notes.push(({block:'Block: ',setRole:'Set role: ',tempo:'Tempo: '})[key]+text);}
       else row[key]=text;
     }
     const explicitWeek=row.week.match(/^(?:week|wk)\s*#?\s*(\d{1,2})$/i);if(explicitWeek)row.week=explicitWeek[1];
     const combined=row.setsReps;delete row.setsReps;
     if(combined){
       const parsed=combined.match(setRep);
       if(!parsed)complex.push('Sets × reps: '+combined);
       else{
         const reps=repNotation(parsed[2]);
         if((row.sets&&Number(row.sets)!==Number(parsed[1]))||(row.reps&&repNotation(row.reps)!==reps))throw Error('Row '+displayRow+': conflicting Sets or Reps fields and Sets × Reps notation.');
         row.sets=parsed[1];row.reps=reps;
       }
     }
     if(row.reps)row.reps=repNotation(row.reps);
     const weight=row.weight?.match(loadWithUnit),reference=row.reference?.match(loadWithUnit);
     const declaredWeightPct=row.weight?.match(percentage),declaredPercent=row.percent?.match(percentage);
     if(declaredWeightPct&&row.percent)throw Error('Row '+displayRow+': choose a single percentage target');
     if(declaredWeightPct){row.percent=declaredWeightPct[1];row.weight='';}
     if(declaredPercent)row.percent=declaredPercent[1];
     if(weight)row.weight=weight[1];if(reference)row.reference=reference[1];
     checkedDeclaration(row,'unit',[loadUnit,explicitUnit(weight?.[2])],explicitUnit,displayRow,'load unit');
     checkedDeclaration(row,'referenceUnit',[referenceUnit,explicitUnit(reference?.[2])],explicitUnit,displayRow,'reference unit');
     checkedDeclaration(row,'percentBasis',[row.percent&&headingBasis,explicitBasis(declaredWeightPct?.[2]||declaredPercent?.[2])],explicitBasis,displayRow,'percentage basis');
     if(row.percentBasis&&referenceBasis&&row.reference&&row.percentBasis!==referenceBasis)throw Error('Row '+displayRow+': declared percentage basis does not match the reference max column.');
     if(row.percent&&row.weight)throw Error('Row '+displayRow+': choose either a fixed load or a percentage target, not both');
     if(row.percent&&!declaredPercent&&!declaredWeightPct&&Number(row.percent)>0&&Number(row.percent)<1){
       notes.push('Percentage as entered: '+row.percent+' (confirm percentage points)');scales.push(displayRow);
     }
     if(complex.length){
       if(title(row.type)==='cardio')throw Error('Row '+displayRow+': mixed strength targets conflict with a Cardio row. Separate the targets before importing.');
       if(row.sets||row.reps)notes.push('Other Sets/Reps entered: '+[row.sets||'unspecified',row.reps||'unspecified'].join(' / '));
       notes.push(...complex);
       // Mixed prescriptions remain incomplete and cannot be saved until manually reviewed.
       row.sets='';row.reps='';ambiguous.push(displayRow);
     }
     if(notes.length)row.notes=[row.notes,...notes].filter(Boolean).join(' | ');
     result.push(row);
   }
   if(ambiguous.length)warnings.push('Spreadsheet row(s) '+ambiguous.slice(0,10).join(', ')+': unresolved prescriptions kept in Notes. Manually enter explicit Sets and Reps (split distinct top/backoff prescriptions into separate rows).');
   if(scales.length)warnings.push('Percentage fractions were not scaled. Confirm the source percentage and enter percentage points (e.g. 80 for 80%).');
   if(result.some(row=>row.weight&&!row.unit))warnings.push('Some fixed loads have no explicit unit. Choose the file’s unit in Studio or enter it for each affected row.');
   if(result.length>1500)throw Error('Uploaded program exceeds 1500 exercise rows');
   if(!result.length)throw Error('No exercise rows found after the header');
   if(sheetName)warnings.push('Imported worksheet: '+sheetName+'.');
   return {rows:result,warnings,source};
 }
 function csv(text,separator=','){return fromTable(parseDelimited(text,separator),{source:separator==='\t'?'tsv':'csv'});}
 function pasted(text){
   const source=String(text||'').replace(/^\uFEFF/,'');
   if(source.length>1024*1024)throw Error('Pasted program exceeds the 1 MB limit. Try uploading a CSV instead.');
   const lead=source.split(/\r?\n/).filter(line=>line.trim()).slice(0,15);
   // Recognize tabs or CSV anywhere in a short title/preamble without
   // interpreting the preamble's prose as a default weight or max basis.
   for(const separator of ['\t',',']){
     for(const [i,line] of lead.entries()){
       if(!line.includes(separator))continue;
       let fields;try{fields=parseDelimited(line,separator)[0]||[];}catch{continue;}
       const recognized=fields.map(column);
       if(['week','day','exercise'].every(key=>recognized.includes(key))||i===0&&(recognized.includes('week')||['day','exercise'].every(key=>recognized.includes(key))))return csv(source,separator);
     }
   }
   return plainText(source);
 }
 const WEEK=/^\s*(?:week|wk)\s*#?\s*(\d{1,2})\s*[:\-–]?\s*$/i;
 const DAY=/^\s*(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\s*[:\-–]?\s*$/i;
 const EXERCISE=/^\s*(?:[-•*]\s*)?(.+?)\s*[:–-]?\s+(\d{1,2})\s*[x×]\s*(\d{1,2})(?!\d)(.*)$/i;
 function plainText(text){
   const raw=String(text||'').replace(/\u00a0/g,' ').split(/\r?\n/),rows=[],ignored=[];let week=1,day='';
   for(let i=0;i<raw.length;i++){
     const line=raw[i].trim();if(!line||/^#|^program\s*:/i.test(line))continue;
     const w=line.match(WEEK);if(w){week=Number(w[1]);continue;}
     const d=line.match(DAY);if(d){day=d[1];continue;}
     const e=line.match(EXERCISE);if(e&&day){
       const originalTail=e[4],range=originalTail.match(/^\s*(?:[-–—]\s*|to\s+)(\d{1,2})(?!\d)/i);
        const reps=range?e[3]+'-'+range[1]:e[3],tail=range?originalTail.slice(range[0].length):originalTail;
        if(/^\s*(?:[-–—/]\s*\d|to\s+\d|\+|[.,]\d)/i.test(tail)||/\d\s*[-–—]\s*\d+\s*(?:kg|lbs?)\b|\bAMRAP\b|(?:@|RPE|rest)\s*-\s*\d|^\s*\+\b/i.test(tail))
          throw Error('Line '+(i+1)+': unsupported AMRAP, negative load or load range. Use a fixed load or a reviewed rep range (e.g. 3x8-12). Original: '+line.slice(0,160));
        const percent=tail.match(/(?:@|\bat\b)?\s*(\d+(?:\.\d+)?)\s*(?:%|percent\b)/i);
        const load=percent?null:tail.match(/@?\s*(\d+(?:\.\d+)?)\s*(kg|lbs?)\b/i);
        const rpe=tail.match(/\bRPE\s*[:@]?\s*(\d+(?:\.\d+)?)/i),rest=tail.match(/\brest\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(seconds?|secs?|s|minutes?|mins?|m)\b/i);
        let notes=tail;for(const target of [percent,load,rpe,rest])if(target)notes=notes.replace(target[0],'');
        notes=notes.replace(/^[\s,;:@|–—-]+|[\s,;|]+$/g,'').trim();
        rows.push({week,day,exercise:e[1],sets:e[2],reps,weight:load?.[1]||'',unit:load?.[2]||'',percent:percent?.[1]||'',rpe:rpe?.[1]||'',...(rest?{rest:String(Number(rest[1])*(/^m/i.test(rest[2])?60:1))}:{}),notes});
     }else ignored.push('Line '+(i+1)+': '+line.slice(0,80));
   }
   if(!rows.length)throw Error('No recognizable exercise rows. Use Week 1 / Monday headings and lines like Squat 4x5 @ 225 lb RPE 7, or import a CSV spreadsheet.');
   return {rows,source:'txt',warnings:[...(rows.some(r=>r.percent)?['Percentage rows need a confirmed training-max or tested-1RM basis, reference load, units and rounding in Studio before approval.']:[]),...(ignored.length?['Could not interpret '+ignored.length+' line(s): '+ignored.slice(0,6).join('; ')+'. Verify against your original file.']:[])]};
 }
 function json(text){
   let p;try{p=JSON.parse(text);}catch{throw Error('Invalid program JSON');}
   if(!p||p.format!=='loadnote-program-v1'||!Array.isArray(p.rows))throw Error('This is not a standalone Loadnote program JSON file. Full-app JSON backups belong in Tools → Restore, not Program Studio.');
   if(p.rows.length<1||p.rows.length>1500)throw Error('Program JSON must contain 1–1500 rows');
   return {rows:p.rows,name:p.name||'',weeks:p.weeks||null,startDate:p.startDate||'',source:'json',warnings:[]};
 }
 // Read only the cell values needed for a reviewed training table. JSZip has no
 // workbook formula evaluation, macros, or executable spreadsheet features.
 async function xlsx(bytes,JSZip,Parser,{rawTable=false}={}){
   if(!JSZip||!Parser)throw Error('Offline Excel reader is unavailable');
   const zip=await JSZip.loadAsync(bytes);
   if(Object.keys(zip.files).length>400)throw Error('Excel file contains too many embedded parts');
   const nodes=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
   const child=(node,name)=>Array.from(node.childNodes).find(n=>n.localName===name);
   const xml=async(path,optional=false)=>{
     const part=zip.file(path);if(!part){if(optional)return null;throw Error('Excel file is missing '+path);}
     if((part._data?.uncompressedSize||0)>8*1024*1024)throw Error('Excel worksheet is too large');
     const text=await part.async('string');
     if(text.length>8*1024*1024||/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('Unsupported or oversized Excel XML');
     const doc=new Parser().parseFromString(text,'application/xml');
     if(nodes(doc,'parsererror').length)throw Error('Invalid Excel XML in '+path);
     return doc;
   };
   const workbook=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels');
   const sheets=nodes(workbook,'sheet');if(!sheets.length)throw Error('No Excel worksheet found');
   const first=sheets[0],rid=first.getAttribute('r:id')||first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
   const relation=nodes(rels,'Relationship').find(n=>n.getAttribute('Id')===rid);
   if(!relation)throw Error('First Excel worksheet has no relationship');
   const target=relation.getAttribute('Target')||'';
   const segments=(target.startsWith('/')?target.slice(1):'xl/'+target).split('/'),normalized=[];
   for(const part of segments){if(!part||part==='.')continue;if(part==='..')normalized.pop();else normalized.push(part);}
   const sheetPath=normalized.join('/');
   if(!sheetPath.startsWith('xl/')||!sheetPath.endsWith('.xml'))throw Error('Invalid Excel worksheet path');
   const [sheet,strings]=await Promise.all([xml(sheetPath),xml('xl/sharedStrings.xml',true)]);
   const shared=strings?nodes(strings,'si').map(si=>nodes(si,'t').map(t=>t.textContent||'').join('')):[];
   const table=[],sheetRows=nodes(sheet,'sheetData').flatMap(d=>nodes(d,'row'));
   if(sheetRows.length>(rawTable?3001:1502))throw Error(rawTable?'Workout history exceeds 3000 spreadsheet rows. Split it at a workout boundary.':'Uploaded program exceeds 1500 exercise rows');
   let formulaResults=false;
   for(const row of sheetRows){
     const cells=[];
     for(const c of nodes(row,'c')){
       const addr=c.getAttribute('r')||'',letters=addr.match(/^[A-Z]+/i)?.[0]?.toUpperCase();
       if(!letters)throw Error('Excel cell is missing its column address');
       const col=[...letters].reduce((v,ch)=>v*26+ch.charCodeAt(0)-64,0)-1;
       if(col>=64)throw Error('Excel table has more than 64 columns');
       const formula=child(c,'f'),value=child(c,'v')?.textContent;
       if(formula){if(value==null||value==='')throw Error('An Excel formula has no saved value. Recalculate in Excel and save again, or export CSV.');formulaResults=true;}
       const type=c.getAttribute('t');let parsed=value??'';
       if(type==='s'){const index=Number(value);if(!Number.isInteger(index)||index<0||index>=shared.length)throw Error('Invalid Excel shared string reference');parsed=shared[index];}
       else if(type==='inlineStr')parsed=nodes(c,'is').flatMap(is=>nodes(is,'t')).map(t=>t.textContent||'').join('');
       else if(type==='b')parsed=value==='1'?'TRUE':'FALSE';
       cells[col]=parsed;
     }
     if(cells.some(v=>String(v??'').trim()))table.push(cells);
   }
   if(rawTable){const date1904=nodes(workbook,'workbookPr').some(p=>['1','true'].includes(p.getAttribute('date1904')));return {table,sheetName:first.getAttribute('name')||'Sheet 1',multipleSheets:sheets.length>1,formulaResults,date1904};}
   const parsed=fromTable(table,{source:'xlsx',sheetName:first.getAttribute('name')||'Sheet 1'});
   if(sheets.length>1)parsed.warnings.push('Only the first worksheet was imported.');
   if(formulaResults)parsed.warnings.push('Formula cells used their saved values; formulas were not executed. Check those targets against your workbook.');
   return parsed;
 }
 function pdfItemsToText(items){
   const lines=[];for(const item of items){if(!item.str?.trim())continue;const x=item.transform?.[4]||0,y=item.transform?.[5]||0;let line=lines.find(row=>Math.abs(row.y-y)<3);if(!line){line={y,parts:[]};lines.push(line);}line.parts.push({x,str:item.str});}
   return lines.sort((a,b)=>b.y-a.y).map(l=>l.parts.sort((a,b)=>a.x-b.x).map(x=>x.str).join(' ')).join('\n');
 }
 const sample='Week,Day,Exercise,Sets,Reps,Weight,Unit,RPE,Rest,Type,Minutes,Notes\n1,Monday,Competition Squat,4,5,315,lb,7,180,strength,,\n1,Monday,Pause Bench Press,3,6,205,lb,7,150,strength,,\n1,Wednesday,Easy Cycling,,,,,, ,cardio,20,Recovery\n2,Monday,Competition Squat,4,4,325,lb,8,180,strength,,\n';
 return {parseDelimited,fromTable,xlsx,pdfItemsToText,csv,pasted,plainText,json,sample};
});
