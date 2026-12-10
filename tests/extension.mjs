import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const root=process.cwd();
const { addCapture, webUrl, extractPage }=await import(pathToFileURL(`${root}/extension/capture.js`));
const { nextReminder }=await import(pathToFileURL(`${root}/extension/reminders.js`));
assert.equal(webUrl('javascript:alert(1)'),null);
assert.equal(webUrl('chrome://extensions'),null);
const data={folders:[],settings:{}};
addCapture(data,{url:'https://example.com',name:'Example',description:'Summary',importance:'high'},'new','Inbox');
assert.equal(data.folders[0].links[0].importance,'high');
assert.equal(data.folders[0].links[0].description,'Summary');
assert.throws(()=>addCapture(data,{url:'https://example.com/',name:'Duplicate',description:''},data.folders[0].id),/already saved/);
const child={id:'child',name:'Child',links:[],subfolders:[]};data.folders[0].subfolders.push(child);
addCapture(data,{url:'https://example.org',name:'Nested',description:'',importance:'low'},'child');
assert.equal(child.links[0].importance,'low');
assert.throws(()=>addCapture(data,{url:'data:text/html,bad',name:'Bad',description:''},'child'),/valid/);
const morning=new Date(2026,9,12,8,0);
assert.equal(new Date(nextReminder('09:00',morning)).getDate(),12);
assert.equal(new Date(nextReminder('07:00',morning)).getDate(),13);
assert.throws(()=>nextReminder('25:00',morning),/valid/);
globalThis.location={href:'https://example.com/article'};
globalThis.document={title:'Fallback title',querySelector:selector=>selector.includes('og:title')?{content:'Article title'}:selector.includes('name="description"')?{content:'Article description'}:null,querySelectorAll:()=>[{href:'https://example.org/',innerText:'A useful link'}]};
assert.equal(extractPage(null).description,'Article description');
assert.equal(extractPage('https://example.org/').name,'A useful link');
assert.equal(extractPage('https://example.org/').description,'');
console.log('PASS: capture metadata, nested save, importance, duplicate protection, URL validation, daily reminder scheduling.');

const { ensureInbox } = await import(pathToFileURL(`${root}/extension/capture.js`));
const inboxData = { folders: [], settings: {} };
const inbox = ensureInbox(inboxData);
assert.equal(ensureInbox(inboxData).id, inbox.id);
assert.equal(inboxData.folders.length, 1);
addCapture(inboxData, { name: 'Quick save', url: 'https://inbox.example', description: '' }, 'inbox-default');
assert.equal(inbox.links.length, 1);
const existingInbox = { folders: [{ id: 'old', name: 'INBOX', links: [], subfolders: [] }] };
assert.equal(ensureInbox(existingInbox).id, 'old');
const ts = await import('typescript');
const fs = await import('node:fs');
const compiled = ts.default.transpileModule(fs.readFileSync(`${root}/src/lib/filter-folders.ts`, 'utf8'), { compilerOptions: { module: ts.default.ModuleKind.ESNext } }).outputText;
const { filterFolders } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const tree = [{id:'root', name:'Work', links:[{name:'Urgent',url:'https://a.test',importance:'high'}, {name:'Old link',url:'https://b.test'}], subfolders:[{id:'sub',name:'Reading', links:[{name:'Article',url:'https://c.test',importance:'low'}],subfolders:[]}]}];
assert.equal(filterFolders(tree,'','high')[0].links.length,1);
assert.equal(filterFolders(tree,'','high')[0].subfolders.length,0);
assert.equal(filterFolders(tree,'','normal')[0].links[0].name,'Old link');
assert.equal(filterFolders(tree,'','low')[0].subfolders[0].links.length,1);
assert.equal(filterFolders(tree,'Urgent','low').length,0);
assert.equal(filterFolders(tree,'Work','high')[0].links.length,1);
assert.equal(tree[0].links.length,2);
assert.equal(filterFolders(tree,'','all'),tree);
console.log('PASS: default Inbox, existing Inbox reuse, importance filters, legacy defaults, search combinations, nested links, no source mutation.');

const { deadlineJobs, scheduleDeadlines, fireDeadlines } = await import(pathToFileURL(`${root}/extension/deadlines.js`));
const now = Date.now();
const due = now + 10 * 60000;
const jobs = deadlineJobs([{links:[{id:'future',name:'Read this',dueDate:new Date(due).toISOString()},{id:'past',dueDate:new Date(now-1000).toISOString()},{id:'invalid',dueDate:'bad'}],subfolders:[]}],30,now);
assert.equal(jobs.length,1);
assert.equal(jobs[0].when,due-30*60000);
let saved={deadlines:{enabled:true,jobs},deadlineSent:{}};
let notifications=[];let alarms=[];
globalThis.chrome={
 storage:{local:{get:async()=>saved,set:async update=>Object.assign(saved,update)}},
 permissions:{contains:async()=>true},
 alarms:{clear:async()=>{alarms=[];},create:async(name,opts)=>alarms.push({name,...opts})},
 notifications:{create:async(id,options)=>notifications.push({id,...options})}
};
await scheduleDeadlines();assert.equal(alarms.length,1);assert.ok(alarms[0].when>=now);
await fireDeadlines();assert.equal(notifications.length,1);
await fireDeadlines();assert.equal(notifications.length,1); // no repeats
saved.deadlines={enabled:false,jobs};await scheduleDeadlines();assert.equal(alarms.length,0);
saved={deadlines:{enabled:true,jobs:[]},deadlineSent:{}};await scheduleDeadlines();assert.equal(alarms.length,0);
saved={deadlines:{enabled:true,jobs:deadlineJobs([{links:[{id:'later',name:'Later',dueDate:new Date(now+3600000).toISOString()}],subfolders:[]}],5)},deadlineSent:{}};
await fireDeadlines();assert.equal(notifications.length,1);assert.equal(alarms.length,1);
console.log('PASS: deadline lead time, invalid/past dates, immediate upcoming reminders, once-only delivery, future scheduling, disable/delete cancellation.');

const perLink = deadlineJobs([{links:[
 {id:'custom',name:'Custom',dueDate:new Date(due).toISOString(),reminderMinutes:5},
 {id:'off',name:'Off',dueDate:new Date(due).toISOString(),reminderMinutes:null},
 {id:'default',name:'Default',dueDate:new Date(due).toISOString()}
],subfolders:[]}],30,now);
assert.equal(perLink.length,2);
assert.equal(perLink[0].when,due-5*60000);
assert.equal(perLink[1].when,due-30*60000);
const captureData={folders:[],settings:{}};
addCapture(captureData,{name:'Quiet',url:'https://quiet.example',description:'',reminderMinutes:null},'inbox-default');
assert.equal(captureData.folders[0].links[0].reminderMinutes,null);
console.log('PASS: individual reminder override, per-link off, default fallback and quick-save persistence.');
