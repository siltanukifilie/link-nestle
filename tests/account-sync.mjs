import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const drafts=new Map();globalThis.localStorage={getItem:key=>drafts.get(key)||null,setItem:(key,value)=>drafts.set(key,value),removeItem:key=>drafts.delete(key)};
const initial={folders:[],relations:[],settings:{darkMode:false}};
let server={data:structuredClone(initial),version:0};let writes=0,hold=null;
globalThis.syncMocks={request:async(path,options)=>{
 if(path==='/login')return {user:{id:'user',email:'test@example.com'}};
 if(path==='/data'&&!options){if(hold)return hold;return structuredClone(server);}
 if(path==='/data'){const body=JSON.parse(options.body);if(body.version!==server.version)throw Object.assign(new Error('Conflict'),{status:409});server={data:body.data,version:server.version+1};writes++;return {version:server.version};}
 throw new Error('Unexpected request '+path);
}};
let source=fs.readFileSync('src/lib/account.ts','utf8').replace(/^import .*;\n/gm,'');
source=`const isMobileApp=false,hostedAccounts=true,accountServerId='https://test.example';const useSyncExternalStore=(_subscribe,get)=>get();const accountRequest=(...args)=>globalThis.syncMocks.request(...args);const window={addEventListener(){}};const document={visibilityState:'hidden'};const setInterval=()=>0;const setTimeout=()=>0;const clearTimeout=()=>{};\n`+source;
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const account=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
await account.signIn('test@example.com','password');
account.saveAccount(structuredClone(initial));await account.flushAccount();assert.equal(writes,0,'Loading unchanged data must not echo a write');
server={data:{...initial,notes:[{id:'remote'}]},version:1};await account.refreshAccount();assert.equal(account.useAccount().data.notes[0].id,'remote');
let release;hold=new Promise(r=>release=r);const refresh=account.refreshAccount();
const local={...initial,notes:[{id:'local'}]};account.saveAccount(local);release({data:{...initial,notes:[{id:'late-remote'}]},version:2});await refresh;hold=null;
assert.equal(account.useAccount().data.notes[0].id,'remote','A late refresh must not replace a local edit');
await account.flushAccount();assert.equal(server.data.notes[0].id,'local');
account.saveAccount({...initial,notes:[{id:'unsaved'}]});server.version++;
await assert.rejects(account.flushAccount(),/Conflict/);assert.ok([...drafts.values()].some(value=>value.includes('unsaved')),'Conflicting edits survive in device storage');assert.match(account.useAccount().error,/Conflict/);
await account.refreshAccount();assert.match(account.useAccount().error,/Conflict/,'Background refresh preserves unsaved conflicting data');
await account.refreshAccount(true);assert.equal(account.useAccount().data.notes[0].id,'local');assert.equal(account.useAccount().error,'');assert.equal(drafts.size,0);
console.log('PASS: cross-device refresh, no echo writes, stale response protection and explicit conflict resolution.');
