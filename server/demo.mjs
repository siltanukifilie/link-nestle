import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
const groups = JSON.parse(readFileSync(new URL('../src/data/demo-links.json', import.meta.url)));
const credential = JSON.parse(readFileSync(new URL('./demo-credential.json', import.meta.url)));
export function seedDesktopDemo(db) {
 const now = new Date().toISOString();
 db.exec('CREATE TABLE IF NOT EXISTS demo_seeds(user_id TEXT PRIMARY KEY REFERENCES users(id),version INTEGER NOT NULL)');
 db.exec('BEGIN IMMEDIATE');
 try {
  let user = db.prepare('SELECT id FROM users WHERE email=?').get('demo@gmail.com');
  if (!user) {
   user = {id:randomUUID()};
   db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(user.id,'demo@gmail.com',credential.digest,credential.salt,'approved',now);
  }
  if (!db.prepare('SELECT 1 FROM demo_seeds WHERE user_id=?').get(user.id)) {
   const row = db.prepare('SELECT body,version FROM app_data WHERE user_id=?').get(user.id);
   const data = row ? JSON.parse(row.body) : {folders:[],relations:[],settings:{darkMode:false,email:null,syncEnabled:false,showNameInsteadOfEmail:false}};
   const ids = new Set(data.folders.map(folder=>folder.id));
   for (const [i,group] of groups.entries()) {
    if(ids.has(`demo-folder-${i}`)) continue;
    data.folders.push({id:`demo-folder-${i}`,name:group.name,parentId:null,createdAt:now,updatedAt:now,isExpanded:false,subfolders:[],links:group.links.map(([name,url,description],j)=>({id:`demo-link-${i}-${j}`,name,url,description,importance:'normal',reminderMinutes:null,createdAt:now,updatedAt:now}))});
   }
   db.prepare('INSERT INTO app_data VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET body=excluded.body,version=excluded.version,updated_at=excluded.updated_at').run(user.id,JSON.stringify(data),(row?.version||0)+1,now);
   db.prepare('INSERT INTO demo_seeds VALUES(?,1)').run(user.id);
  }
  db.exec('COMMIT');
 } catch(error) { db.exec('ROLLBACK'); throw error; }
}
