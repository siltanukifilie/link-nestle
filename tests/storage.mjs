import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const records=new Map([['link-organizer-data','{broken']]);
globalThis.localStorage={getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value),removeItem:key=>records.delete(key)};
let source=fs.readFileSync('src/lib/storage.ts','utf8').replace(/^import .*;\n/gm,'');
source='const persistMobileStorage=async()=>{};const localMode=true;\n'+source;
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {storage,defaultData}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const originalError=console.error;console.error=()=>{};
try{
 storage.get();
 assert.throws(()=>storage.set(defaultData),/preserved/);
 assert.equal(records.get('link-organizer-data'),'{broken','Corrupted data must not be silently overwritten');
 storage.set(defaultData,'different@example.com');
 assert.ok(records.has('link-organizer-data-different@example.com'));
 globalThis.localStorage.setItem=()=>{throw new Error('Quota exceeded');};
 assert.throws(()=>storage.set(defaultData,'different@example.com'),/Export a backup/);
}finally{console.error=originalError;}
console.log('PASS: unreadable saved data is preserved and storage-full errors are surfaced.');
