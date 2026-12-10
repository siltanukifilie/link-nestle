import { backup, DatabaseSync } from 'node:sqlite';
import { chmodSync, mkdirSync, readdirSync, statSync, renameSync, rmSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openDatabase } from './database.mjs';
export async function createBackup(db, directory, retentionDays=7) {
 if(!Number.isInteger(retentionDays)||retentionDays<1||retentionDays>365)throw new Error('Retention must be 1–365 days.');
 mkdirSync(directory,{recursive:true,mode:0o700});
 const file=join(directory,`backup-${new Date().toISOString().replace(/[:.]/g,'-')}.sqlite`);
 const temporary=`${file}.partial`;
 try {
  await backup(db,temporary);chmodSync(temporary,0o600);
  const check=new DatabaseSync(temporary,{readOnly:true});
  try{if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw new Error('Backup integrity check failed.');}finally{check.close();}
  renameSync(temporary,file);
 }catch(error){rmSync(temporary,{force:true});throw error;}
 const cutoff=Date.now()-retentionDays*86400000;
 for(const name of readdirSync(directory)) {
  if(/^backup-[\dT-]+Z\.sqlite$/.test(name)) {const candidate=join(directory,name);if(candidate!==file&&statSync(candidate).mtimeMs<cutoff)rmSync(candidate);}
 }
 return file;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const db=openDatabase();
 try{console.log(`Database backup saved: ${await createBackup(db,resolve(process.env.ORGANIZEME_BACKUP_DIR || dirname(process.env.ORGANIZEME_DB || 'server/data/organizeme.sqlite')),Number(process.env.ORGANIZEME_BACKUP_DAYS || 7))}`);}finally{db.close();}
}
