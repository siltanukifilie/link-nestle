import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
const root=dirname(fileURLToPath(import.meta.url));
const dataDir=process.env.ORGANIZEME_DATA_DIR||join(process.env.XDG_DATA_HOME||join(homedir(),'.local/share'),'organizeme');
mkdirSync(dataDir,{recursive:true,mode:0o700});
const log=openSync(join(dataDir,'desktop.log'),'a',0o600);
const run=(file,env={})=>{const child=spawn(process.execPath,[join(root,file)],{cwd:root,env:{...process.env,...env},detached:true,stdio:['ignore',log,log]});child.unref();};
async function health(url,key){try{const result=await fetch(url,{signal:AbortSignal.timeout(1500)});const body=await result.json();return key?body.app===key:body.ok===true;}catch{return false;}}
async function wait(url,key){for(let n=0;n<30;n++){if(await health(url,key))return;await new Promise(r=>setTimeout(r,200));}throw new Error('OrganizeMe could not start. Check '+join(dataDir,'desktop.log'));}
try{
 if(!await health('http://127.0.0.1:8787/api/health')){
  const config=JSON.parse(readFileSync(join(root,'config.json'),'utf8'));
  const database=process.env.ORGANIZEME_DB||(existsSync(config.existingDatabase)?config.existingDatabase:join(dataDir,'organizeme.sqlite'));
  run('server/index.mjs',{ORGANIZEME_DB:database});await wait('http://127.0.0.1:8787/api/health');
 }
 if(!await health('http://127.0.0.1:8082/desktop-health','OrganizeMe Desktop')){run('serve.mjs');await wait('http://127.0.0.1:8082/desktop-health','OrganizeMe Desktop');}
 const chrome=['google-chrome','chromium','chromium-browser'].find(cmd=>spawnSync('which',[cmd],{stdio:'ignore'}).status===0);
 if(!chrome)throw new Error('Install Google Chrome or Chromium to open OrganizeMe Desktop.');
 const browser=spawn(chrome,['--app=http://127.0.0.1:8082/','--class=OrganizeMe','--name=OrganizeMe'],{detached:true,stdio:'ignore'});browser.unref();
}catch(error){console.error(error.message);spawnSync('notify-send',['OrganizeMe',error.message]);process.exitCode=1;}
