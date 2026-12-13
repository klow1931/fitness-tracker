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
 function add(target,mode,receive){
  const launcher=document.createElement('button');
  launcher.type='button';launcher.className='btn-secondary';launcher.textContent='Import from screenshot';
  target.after(launcher);
  launcher.onclick=()=>{
   if(document.getElementById('screenshot-import-dialog'))return;
   const dialog=document.createElement('dialog');
   dialog.id='screenshot-import-dialog';dialog.className='card schedule-dialog custom-program-dialog';
   dialog.setAttribute('aria-labelledby','screenshot-import-title');
   dialog.innerHTML='<h2 id="screenshot-import-title">Import from screenshot</h2><p>Choose one PNG or JPEG. The image stays on this device. Compare the recognized text with the original before continuing.</p><label>Choose screenshot<input type="file" class="input" accept="image/png,image/jpeg,.png,.jpg,.jpeg"></label><p role="status"></p><details class="more-details" hidden><summary>View original screenshot</summary><canvas width="0" height="0" role="img" aria-label="Original import screenshot" style="max-width:100%;max-height:22rem;object-fit:contain"></canvas></details><label>Review and correct recognized text<textarea class="input" rows="6" maxlength="16000"></textarea></label><p class="more-hint" data-example></p><p role="alert"></p><label><input type="checkbox"> I checked the exercises, numbers, and units against the screenshot.</label><div class="programming-workspace-actions"><button type="button" class="btn-primary" disabled>Continue to import review</button><button type="button" class="btn-secondary">Cancel</button></div>';
   const [file,confirm]=dialog.querySelectorAll('input');
   const [submit,cancel]=dialog.querySelectorAll('button');
   const draft=dialog.querySelector('textarea'),status=dialog.querySelector('[role=status]'),error=dialog.querySelector('[role=alert]');
   const preview=dialog.querySelector('canvas'),original=dialog.querySelector('details');
   dialog.querySelector('[data-example]').textContent=mode==='history'?'Completed workouts: use the actual date (YYYY-MM-DD) followed by one set per line, e.g. Squat 5 reps @ 225 lb RPE 7. Leave RPE off if unknown. CSV with actual values also works.':'Plans: include Week 1, Monday and lines like Squat 3x5 @ 225 lb RPE 7, or a CSV with Week, Day and Exercise headers.';
   let worker=null,token=0,busy=false;
   function sync(){submit.disabled=busy||!confirm.checked||!draft.value.trim();}
   function stop(){
    token++;busy=false;
    if(worker){worker.terminate().catch(()=>{});worker=null;}
    preview.width=0;preview.height=0;
   }
   draft.oninput=()=>{confirm.checked=false;error.textContent='';sync();};
   confirm.onchange=sync;
   cancel.onclick=()=>dialog.close();
   dialog.addEventListener('close',()=>{stop();dialog.remove();if(launcher.isConnected)launcher.focus();});
   file.onchange=async()=>{
    const image=file.files?.[0];if(!image)return;
    stop();const id=token;
    original.hidden=true;original.open=false;draft.value='';confirm.checked=false;error.textContent='';
    busy=true;sync();
    const active=()=>id===token&&dialog.open;
    let timer;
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
      const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
      preview.width=Math.max(1,Math.round(bitmap.width*scale));
      preview.height=Math.max(1,Math.round(bitmap.height*scale));
      preview.getContext('2d').drawImage(bitmap,0,0,preview.width,preview.height);
     }finally{bitmap.close();}
     original.hidden=false;status.textContent='Reading the screenshot on this device…';
     timer=setTimeout(()=>{if(active()){token++;busy=false;if(worker){worker.terminate().catch(()=>{});worker=null;}status.textContent='';error.textContent='The reader took too long. Try a smaller screenshot or paste corrected text.';sync();}},60000);
     const ocr=await engine();if(!active())return;
     let failWorker;
     const failure=new Promise((_,reject)=>{failWorker=reject;});
     const localWorker=await Promise.race([failure,ocr.createWorker('eng',1,{workerPath:local('ocr-worker.min.js'),corePath:local('ocr-core.wasm.js'),langPath:local('ocr-lang'),workerBlobURL:false,cacheMethod:'none',errorHandler:()=>failWorker(Error('The local reader could not start or read this image. Try a clearer crop.'))})]);
     if(!active()){await localWorker.terminate();return;}
     worker=localWorker;
     await worker.setParameters({preserve_interword_spaces:'1'});
     if(!active())return;
     const {data}=await worker.recognize(decoded);
     if(!active())return;
     const recognized=String(data.text||'').trim();
     if(!recognized||recognized.length>16000)throw Error('No usable text detected. Try a clearer crop.');
     draft.value=recognized;
     status.textContent='Text ready. Open the original to check it before continuing.';
    }catch(e){if(active()){error.textContent=e.message||'Could not read this screenshot.';status.textContent='';}}
    finally{clearTimeout(timer);if(active()){if(worker){worker.terminate().catch(()=>{});worker=null;}busy=false;sync();file.value='';}}
   };
   submit.onclick=()=>{
    if(submit.disabled)return;
    try{const value=window.LoadnoteScreenshotImport.prepare(draft.value,mode);receive(value);dialog.close();}
    catch(e){error.textContent=e.message;}
   };
   document.body.append(dialog);dialog.showModal();file.focus();
  };
 }
 window.LoadnoteScreenshotImportUI={add};
})();
