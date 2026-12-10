import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openDatabase } from './database.mjs';
import { createBackup } from './backup.mjs';
const directory=process.env.ORGANIZEME_BACKUP_DIR || '/backups';
const interval=24*60*60*1000;
const run=async()=>{
 const db=openDatabase();
 try{await createBackup(db,directory,Number(process.env.ORGANIZEME_BACKUP_DAYS||7));writeFileSync(join(directory,'last-success'),String(Date.now()),{mode:0o600});console.log('Scheduled database backup verified.');}
 catch(error){console.error('Scheduled backup failed:',error.message);}
 finally{db.close();}
};
await run();setInterval(run,interval);
