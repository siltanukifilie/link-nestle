import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
export function clientAddress(req,trustProxy=false) {
 // Only enable behind the supplied private Caddy proxy, which replaces this header.
 const forwarded=req.headers['x-organizeme-client-ip'];
 return trustProxy && typeof forwarded==='string' && isIP(forwarded) ? forwarded : req.socket.remoteAddress || 'unknown';
}
export function consumeAttempt(db,key,limit=20,now=Date.now()) {
 const digest=createHash('sha256').update(key).digest('hex');
 db.prepare('DELETE FROM auth_attempts WHERE expires<=?').run(now);
 const result=db.prepare(`INSERT INTO auth_attempts(key,count,expires) VALUES(?,1,?)
 ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count`).get(digest,now+600000);
 return result.count<=limit;
}
