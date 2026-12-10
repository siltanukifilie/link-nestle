import { issueRecovery } from './recovery.mjs';
import { openDatabase } from './database.mjs';
const db=openDatabase();const [command,email]=process.argv.slice(2);
if(command==='list')console.table(db.prepare('SELECT email,status,created_at FROM users ORDER BY created_at').all());
else if(command==='recover'&&email){console.log('Verify the account owner’s identity before sharing this one-time code. It expires in 30 minutes.');console.log(issueRecovery(db,email));}
else if(['approve','suspend'].includes(command)&&email){const result=db.prepare('UPDATE users SET status=? WHERE email=?').run(command==='approve'?'approved':'pending',email.trim().toLowerCase());if(!result.changes)throw new Error('Account not found. Ask the user to request an account first.');if(command==='suspend')db.prepare('DELETE FROM sessions WHERE user_id=(SELECT id FROM users WHERE email=?)').run(email.trim().toLowerCase());console.log(command==='approve'?'Account approved.':'Account suspended; sessions revoked.');}
else console.log('Usage: npm run accounts -- list | approve email@example.com | suspend email@example.com | recover email@example.com');
db.close();
