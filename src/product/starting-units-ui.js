/* v7.2 — first-run display choice; conversion and persistence stay in units.js. */
(function(){
 'use strict';
 const selector='[data-start-unit],[data-first-workout-unit],[data-logger-unit]';
 function unitOf(button){return button.dataset.startUnit||button.dataset.firstWorkoutUnit||button.dataset.loggerUnit;}
 function refresh(){
  if(typeof currentUnit!=='function')return;
  for(const button of document.querySelectorAll(selector)){
   const selected=unitOf(button)===currentUnit();
   button.setAttribute('aria-pressed',String(selected));button.classList.toggle('profile-choice-active',selected);
  }
 }
 function init(){for(const button of document.querySelectorAll(selector))button.addEventListener('click',()=>{if(button.dataset.startUnit||unitOf(button)!==currentUnit())setUnit(unitOf(button));refresh();});refresh();}
 window.LoadnoteStartingUnitsUI={refresh};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
