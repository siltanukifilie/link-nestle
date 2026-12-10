import { randomBytes, createHash } from 'node:crypto';
export const tokenHash=value=>createHash('sha256').update(value).digest('hex');
export function issueRecovery(db,email,now=Date.now()) {
 const user=db.prepare("SELECT id FROM users WHERE email=? AND status='approved'").get(email.trim().toLowerCase());
 if(!user) throw new Error('Approved account not found.');
 const code=randomBytes(32).toString('base64url');
 db.prepare('INSERT INTO recovery_tokens(user_id,token_hash,expires) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash,expires=excluded.expires').run(user.id,tokenHash(code),now+1800000);
 return code;
}
