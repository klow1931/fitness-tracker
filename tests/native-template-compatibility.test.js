'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createRequire}=require('node:module');

// The scoped tar security override crosses a major version. Exercise the real
// Capacitor extraction helper and shipped templates rather than only its version.
const cliRoot=path.dirname(require.resolve('@capacitor/cli/package.json'));
const cliRequire=createRequire(path.join(cliRoot,'package.json'));
const {extractTemplate}=require(path.join(cliRoot,'dist/util/template.js'));
const tar=cliRequire('tar');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'loadnote-native-templates-'));

(async()=>{
 try{
  for(const name of ['android-template.tar.gz','ios-spm-template.tar.gz']){
   const archive=path.join(cliRoot,'assets',name);
   const files=[];
   await tar.t({file:archive,onentry:entry=>{
    if(entry.type==='File')files.push(entry.path);
   }});
   assert.ok(files.length>0,`${name} contains actual template files`);
   const target=path.join(temp,name);
   await extractTemplate(archive,target);
   for(const file of files){
    const extracted=path.resolve(target,file);
    assert.ok(extracted.startsWith(target+path.sep),'template remains in its temporary target');
    assert.ok(fs.statSync(extracted).isFile(),`Capacitor extracted ${file}`);
   }
  }
  console.log('Patched tar remains compatible with actual Capacitor Android and iOS template extraction');
 }finally{
  fs.rmSync(temp,{recursive:true,force:true});
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
