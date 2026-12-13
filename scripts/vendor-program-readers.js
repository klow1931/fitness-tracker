/* Copy audited, pinned local program readers into the static offline asset bundle. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'assets/vendor');
const files=[
 ['jszip/dist/jszip.min.js','jszip.min.js'],
 ['jszip/LICENSE.markdown','jszip-LICENSE.txt'],
 ['pdfjs-dist/build/pdf.mjs','pdf.mjs'],
 ['pdfjs-dist/build/pdf.worker.mjs','pdf.worker.mjs'],
 ['pdfjs-dist/LICENSE','pdfjs-LICENSE.txt'],
 ['tesseract.js/dist/tesseract.min.js','tesseract.min.js'],
 ['tesseract.js/dist/tesseract.min.js.LICENSE.txt','tesseract.min.js.LICENSE.txt'],
 ['tesseract.js/dist/worker.min.js','ocr-worker.min.js'],
 ['tesseract.js/dist/worker.min.js.LICENSE.txt','ocr-worker.min.js.LICENSE.txt'],
 ['tesseract.js-core/tesseract-core-lstm.wasm.js','ocr-core.wasm.js'],
 ['tesseract.js/LICENSE.md','tesseract-LICENSE.txt'],
 ['tesseract.js-core/LICENSE','ocr-core-LICENSE.txt'],
 ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz','ocr-lang/eng.traineddata.gz']
];
fs.mkdirSync(out,{recursive:true});
for(const [source,name] of files){
 const from=path.join(root,'node_modules',source);
 if(!fs.existsSync(from))throw Error('Missing offline program reader: '+source+'. Run npm ci before packaging Loadnote.');
 const destination=path.join(out,name);
 fs.mkdirSync(path.dirname(destination),{recursive:true});
 fs.copyFileSync(from,destination);
}
console.log('Bundled local XLSX, PDF and screenshot readers with licenses');

require('./vendor-local-coach')();
