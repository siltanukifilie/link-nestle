import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { deadlineJobs } from '../extension/deadlines.js';
let pending=[], scheduled=[], ledger=new Map();
globalThis.localStorage={getItem:key=>ledger.get(key)||null,setItem:(key,value)=>ledger.set(key,value)};
globalThis.mobileMocks={deadlineJobs,persistMobileStorage:async()=>{},LocalNotifications:{
 checkPermissions:async()=>({display:'granted'}),requestPermissions:async()=>({display:'granted'}),
 getPending:async()=>({notifications:pending}),cancel:async({notifications})=>{const ids=new Set(notifications.map(n=>n.id));pending=pending.filter(n=>!ids.has(n.id));},
 schedule:async({notifications})=>{scheduled.push(...notifications);pending.push(...notifications);}
}};
let source=fs.readFileSync('src/lib/mobile-reminders.ts','utf8').replace(/^import .*;\n/gm,'');
source='const { LocalNotifications, deadlineJobs, persistMobileStorage } = globalThis.mobileMocks;\n'+source;
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const mobile=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
await mobile.updateMobileDaily(true,'09:30');assert.equal(pending[0].id,1);assert.equal(pending[0].schedule.on.minute,30);
const data={settings:{reminderEnabled:true,reminderTime:'09:30',deadlineReminders:true,deadlineLeadMinutes:30},folders:[{links:[{id:'one',name:'Read',dueDate:new Date(Date.now()+3600000).toISOString(),reminderMinutes:15}],subfolders:[]}]};
await mobile.syncMobileDeadlines(data);assert.equal(pending.length,2);assert.equal(pending[1].extra.jobId.includes(':15'),true);
pending=pending.filter(n=>n.id===1); // simulate OS delivering the deadline alert
await mobile.syncMobileDeadlines(data);assert.equal(pending.length,1); // no repeated alert
await mobile.updateMobileDaily(false,'09:30');assert.equal(pending.length,0);
console.log('PASS: native daily schedule, individual deadline lead, preserving daily alerts, once-only delivery and cancellation.');

await mobile.syncMobileDeadlines({...data,settings:{...data.settings,reminderEnabled:false}},'other-user');
assert.ok(!pending.some(item=>item.id===1),'Switching to a profile with daily reminders off cancels the old daily alert');
await mobile.syncMobileDeadlines({...data,settings:{...data.settings,reminderTime:'14:15'}},'other-user');
assert.equal(pending.find(item=>item.id===1).schedule.on.hour,14);
console.log('PASS: daily reminder settings are reconciled across profiles.');
