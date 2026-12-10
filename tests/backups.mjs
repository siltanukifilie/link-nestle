import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, utimesSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../server/database.mjs';
import { createBackup } from '../server/backup.mjs';
const directory=mkdtempSync(join(tmpdir(),'organizeme-backup-'));const db=openDatabase(join(directory,'source.sqlite'));
try {
 db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run('id','test@example.com','hash','salt','approved','now');
 const old=join(directory,'backup-2020-01-01T00-00-00-000Z.sqlite');writeFileSync(old,'expired');utimesSync(old,new Date(0),new Date(0));
 const unrelated=join(directory,'keep.sqlite');writeFileSync(unrelated,'unrelated');
 const path=await createBackup(db,directory);
 assert.equal(existsSync(old),false);assert.equal(existsSync(unrelated),true);
 const restored=new DatabaseSync(path,{readOnly:true});
 try{assert.equal(restored.prepare('SELECT email FROM users').get().email,'test@example.com');assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check,'ok');}finally{restored.close();}
 console.log('PASS: online database backup, integrity verification, restore read and safe retention.');
}finally{db.close();rmSync(directory,{recursive:true,force:true});}
