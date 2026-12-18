/* Training-week display and defaults only. Never rewrites stored dates or weekdays. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(null);
 else root.LoadnoteWeekStart=factory(root);
})(globalThis,function(root){
 'use strict';
 const key='loadnote-screenshot-week-start'; // Reuse the earlier on-device import preference.
 const days=Object.freeze(['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']);
 const valid=n=>Number.isInteger(n)&&n>=0&&n<7;
 let current=null;
 function getPreferred(){
  if(current!==null)return current;
  try{const value=root?.localStorage.getItem(key);return /^[0-6]$/.test(value??'')?Number(value):null;}catch{return null;}
 }
 const get=()=>getPreferred()??0;
 const offset=(weekday,start)=>valid(weekday)&&valid(start)?(weekday-start+7)%7:NaN;
 function dayIndex(iso){
  if(typeof iso!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(iso))return NaN;
  const date=new Date(iso+'T12:00:00Z');
  return Number.isFinite(+date)&&date.toISOString().slice(0,10)===iso?(date.getUTCDay()+6)%7:NaN;
 }
 function onOrAfter(iso,start=get()){
  const delta=offset(start,dayIndex(iso));
  if(!Number.isFinite(delta))return '';
  const date=new Date(iso+'T12:00:00Z');
  date.setUTCDate(date.getUTCDate()+delta);
  return date.toISOString().slice(0,10);
 }
 function announce(){
  if(!root?.document?.querySelectorAll)return;
  root.document.querySelectorAll('select[data-training-week-preference]').forEach(select=>{select.value=String(get());});
  if(root.CustomEvent)root.dispatchEvent?.(new root.CustomEvent('loadnote-training-week-start'));
 }
 function set(n){
  if(!valid(n))return false;
  current=n;
  let saved=false;
  try{root.localStorage.setItem(key,String(n));saved=true;}catch{}
  announce();
  return saved;
 }
 function renderPicker({id,label='Training week starts on',onChange}={}){
  const doc=root.document,field=doc.createElement('div'),caption=doc.createElement('label'),select=doc.createElement('select'),status=doc.createElement('p');
  field.className='training-week-picker';caption.textContent=label;caption.htmlFor=id;
  select.id=id;select.className='input';select.dataset.trainingWeekPreference='';
  days.forEach((name,i)=>select.append(new root.Option(name,String(i))));
  select.value=String(get());
  status.className='more-hint';status.setAttribute('role','status');
  select.addEventListener('change',()=>{
   const saved=set(Number(select.value));
   status.textContent=saved?'':'Changed for this session. This browser could not remember it.';
   onChange?.(get());
  });
  field.append(caption,select,status);
  return field;
 }
 if(root){
  root.addEventListener?.('storage',event=>{if(event.key!==key)return;current=null;announce();});
  root.document.addEventListener('DOMContentLoaded',()=>{
   root.document.getElementById('calendar-week-start-slot')?.append(renderPicker({id:'calendar-week-start'}));
   root.document.getElementById('tools-week-start')?.append(renderPicker({id:'device-week-start'}));
  });
 }
 return {days,get,getPreferred,set,offset,dayIndex,onOrAfter,renderPicker};
});
