import { seedDesktopDemo } from './demo.mjs';
import http from 'node:http';
import { consumeAttempt, clientAddress } from './rate-limit.mjs';
import { tokenHash } from './recovery.mjs';
import { validData } from './validate-data.mjs';
import { serverConfig } from './config.mjs';
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { openDatabase } from './database.mjs';
const derive = promisify(scrypt);
const hash = value => createHash('sha256').update(value).digest('hex');
const cookie = (token, age=604800, secure=false) => `organizeme_session=${token}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${age}${secure ? '; Secure' : ''}`;
const emptyData = () => ({folders:[],settings:{darkMode:false,syncEnabled:false,email:null,showNameInsteadOfEmail:false},relations:[]});
export function createServer(db = openDatabase(), options = {}) {
 const config = {...serverConfig(), ...options};
 if (config.production && config.demo) throw new Error('Demo accounts are prohibited in production.');
 if (config.production && db.prepare("SELECT id FROM users WHERE email='demo@gmail.com' AND status='approved'").get()) throw new Error('Suspend the existing demo account before production startup.');
 if (config.demo) seedDesktopDemo(db);
 let activeDerivations = 0;
 const passwordHash = async (...args) => {
  if (activeDerivations >= 2) { const error=new Error('Authentication busy. Retry shortly.'); error.status=503; throw error; }
  activeDerivations++;
  try { return await derive(...args); } finally { activeDerivations--; }
 };

 return http.createServer(async (req,res) => {
  const origin=req.headers.origin || '';
  const allowed=config.origins.includes(origin) || config.nativeOrigins.includes(origin) || (!config.production && (/^http:\/\/(localhost|127\.0\.0\.1):(8080|8081|8082|8787)$/.test(origin) || /^chrome-extension:\/\/[a-p]{32}$/.test(origin)));
  const extension=origin.startsWith('chrome-extension:') || config.nativeOrigins.includes(origin);
  const reply=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(JSON.stringify(body));};
  if (origin && !allowed) return reply(403,{error:'Origin not allowed.'});
  if (allowed) {res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Credentials','true');}
  if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');res.setHeader('Access-Control-Allow-Methods','GET, POST, PUT, OPTIONS');res.writeHead(204);return res.end();}
  if(!['GET','OPTIONS'].includes(req.method) && (!allowed || !req.headers['content-type']?.startsWith('application/json'))) return reply(403,{error:'Invalid request origin or content type.'});
  try {
   const path=new URL(req.url,'http://localhost').pathname;
   const token=req.headers.authorization?.replace(/^Bearer /,'') || (!extension ? /(?:^|; )organizeme_session=([^;]+)/.exec(req.headers.cookie||'')?.[1] : '');
   const session=token ? db.prepare('SELECT users.id,users.email FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires>? AND users.status=\'approved\'').get(hash(token),Date.now()):null;
   if(!session && ['/api/data','/api/account/password','/api/account/delete'].includes(path)) return reply(401,{error:'Please sign in.'});
   const bodyLimit=path==='/api/data' && session ? 11*1024*1024 : 16*1024;
   let body={};
   if(req.method!=='GET'){let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>bodyLimit)return reply(413,{error:'Request exceeds the allowed size.'});chunks.push(chunk);}try{body=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');}catch{return reply(400,{error:'Invalid JSON.'});}if(!body || typeof body!=='object' || Array.isArray(body))return reply(400,{error:'Expected a JSON object.'});}
   if(path==='/api/health'&&req.method==='GET'){db.prepare('SELECT 1').get();return reply(200,{ok:true});}
   if(path==='/api/session'&&req.method==='GET')return reply(200,{user:session||null});
   if(req.method==='POST' && ['/api/register','/api/login','/api/recover','/api/account/password','/api/account/delete'].includes(path)) {
    const ip=clientAddress(req,config.trustProxy);
    const email=String(body.email || session?.email || '').trim().toLowerCase().slice(0,254);
    if(!consumeAttempt(db,`ip:${ip}`,60) || !consumeAttempt(db,`account:${ip}:${email}`,20)) {
     res.setHeader('Retry-After','600'); return reply(429,{error:'Too many attempts. Try again in 10 minutes.'});
    }
   }
   if(path==='/api/recover' && req.method==='POST') {
    const email=String(body.email || '').trim().toLowerCase();
    if(typeof body.code!=='string' || body.code.length>200 || typeof body.password!=='string' || body.password.length<12 || body.password.length>256) return reply(400,{error:'Enter the recovery code and a password of 12–256 characters.'});
    const row=db.prepare("SELECT recovery_tokens.*,users.status FROM recovery_tokens JOIN users ON users.id=recovery_tokens.user_id WHERE users.email=? AND token_hash=? AND expires>?").get(email,tokenHash(body.code),Date.now());
    if(!row || row.status!=='approved') return reply(400,{error:'Recovery code is invalid or expired.'});
    const salt=randomBytes(16).toString('hex');
    const digest=await passwordHash(body.password,salt,64,{N:131072,r:8,p:1,maxmem:256*1024*1024});
    db.exec('BEGIN IMMEDIATE');
    try {
     const consumed=db.prepare("DELETE FROM recovery_tokens WHERE user_id=? AND token_hash=? AND expires>? AND user_id IN (SELECT id FROM users WHERE status='approved')").run(row.user_id,tokenHash(body.code),Date.now());
     if(!consumed.changes){db.exec('ROLLBACK');return reply(400,{error:'Recovery code is invalid or expired.'});}
     db.prepare('UPDATE users SET password_hash=?,salt=? WHERE id=?').run(digest.toString('hex'),salt,row.user_id);
     db.prepare('DELETE FROM sessions WHERE user_id=?').run(row.user_id);
     db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
    res.setHeader('Set-Cookie',cookie('',0,config.production));return reply(200,{message:'Password reset. Sign in with your new password.'});
   }
   if(['/api/register','/api/login'].includes(path)&&req.method==='POST'){
    const email=String(body.email||'').trim().toLowerCase();const password=body.password;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=='string'||password.length<12||password.length>256)return reply(400,{error:'Use a valid email and a password of 12–256 characters.'});
    if(path==='/api/register'){
     if(db.prepare('SELECT id FROM users WHERE email=?').get(email))return reply(200,{message:'If this account is new, it is now awaiting manual approval.'});
     const salt=randomBytes(16).toString('hex');const digest=await passwordHash(password,salt,64,{N:131072,r:8,p:1,maxmem:256*1024*1024});
     db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(randomUUID(),email,digest.toString('hex'),salt,'pending',new Date().toISOString());
     return reply(201,{message:'Account requested. The owner must approve it before you can sign in. Email ownership has not been verified automatically.'});
    }
    const user=db.prepare('SELECT * FROM users WHERE email=?').get(email);
    const digest=await passwordHash(password,user?.salt||'missing-account-salt',64,{N:131072,r:8,p:1,maxmem:256*1024*1024});
    if(!user||!timingSafeEqual(digest,Buffer.from(user.password_hash,'hex')))return reply(401,{error:'Email or password is incorrect.'});
    const latest=db.prepare('SELECT password_hash,status FROM users WHERE id=?').get(user.id);
    if(!latest || latest.password_hash!==user.password_hash)return reply(401,{error:'Credentials changed. Please sign in again.'});
    if(latest.status!=='approved')return reply(403,{error:'Your account is awaiting manual approval.'});
    const value=randomBytes(32).toString('hex');db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(value),user.id,Date.now()+604800000);
    if(!extension)res.setHeader('Set-Cookie',cookie(value,604800,config.production));
    return reply(200,{user:{id:user.id,email:user.email},...(extension?{token:value}:{})});
   }
   if(path==='/api/logout'&&req.method==='POST'){if(token)db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token));res.setHeader('Set-Cookie',cookie('',0,config.production));return reply(200,{ok:true});}
   if(!session)return reply(401,{error:'Please sign in.'});
   if(['/api/account/password','/api/account/delete'].includes(path) && req.method==='POST') {
    if(typeof body.password!=='string' || body.password.length>256) return reply(400,{error:'Enter your current password.'});
    if(path.endsWith('/password') && (typeof body.newPassword!=='string' || body.newPassword.length<12 || body.newPassword.length>256)) return reply(400,{error:'Use a new password of 12–256 characters.'});
    const user=db.prepare('SELECT * FROM users WHERE id=?').get(session.id);
    const digest=await passwordHash(body.password,user.salt,64,{N:131072,r:8,p:1,maxmem:256*1024*1024});
    if(!timingSafeEqual(digest,Buffer.from(user.password_hash,'hex'))) return reply(401,{error:'Current password is incorrect.'});
    let salt,newDigest;
    if(path.endsWith('/password')) {salt=randomBytes(16).toString('hex');newDigest=await passwordHash(body.newPassword,salt,64,{N:131072,r:8,p:1,maxmem:256*1024*1024});}
    db.exec('BEGIN IMMEDIATE');
    try {
     // Re-check after asynchronous hashing so a revoked session cannot mutate the account.
     const current=db.prepare("SELECT users.password_hash FROM users JOIN sessions ON sessions.user_id=users.id WHERE users.id=? AND sessions.token_hash=? AND sessions.expires>? AND users.status='approved'").get(session.id,hash(token),Date.now());
     if(!current || current.password_hash!==user.password_hash){db.exec('ROLLBACK');return reply(401,{error:'Please sign in again.'});}
     if(path.endsWith('/delete')) {
      if(body.confirmEmail!==session.email){db.exec('ROLLBACK');return reply(400,{error:'Type your email to confirm deletion.'});}
      if(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='demo_seeds'").get()) db.prepare('DELETE FROM demo_seeds WHERE user_id=?').run(session.id);
      db.prepare('DELETE FROM users WHERE id=?').run(session.id);
     } else {
      db.prepare('UPDATE users SET password_hash=?,salt=? WHERE id=?').run(newDigest.toString('hex'),salt,session.id);
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(session.id);
      db.prepare('DELETE FROM recovery_tokens WHERE user_id=?').run(session.id);
     }
     db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
    res.setHeader('Set-Cookie',cookie('',0,config.production));return reply(200,{ok:true});
   }
   if(path==='/api/data'&&req.method==='GET'){
    const row=db.prepare('SELECT * FROM app_data WHERE user_id=?').get(session.id);
    return reply(200,{data:row?JSON.parse(row.body):emptyData(),version:row?.version||0});
   }
   if(path==='/api/data'&&req.method==='PUT'){
    const data=body.data;
    if(!Number.isInteger(body.version) || body.version<0 || !validData(data)) return reply(400,{error:'Invalid organizer data.'});
    db.exec('BEGIN IMMEDIATE');
    try{const row=db.prepare('SELECT version FROM app_data WHERE user_id=?').get(session.id);if((row?.version||0)!==body.version){db.exec('ROLLBACK');return reply(409,{error:'Your data changed in another window. Reload before editing again.'});}
     const version=body.version+1;db.prepare('INSERT INTO app_data VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET body=excluded.body,version=excluded.version,updated_at=excluded.updated_at').run(session.id,JSON.stringify(data),version,new Date().toISOString());db.exec('COMMIT');return reply(200,{version});
    }catch(error){db.exec('ROLLBACK');throw error;}
   }
   reply(404,{error:'Not found.'});
  }catch(error){console.error('API error:',error.message);reply(error.status || 500,{error:error.status===503 ? error.message : 'Could not complete the request. Please try again.'});}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
 serverConfig(); // Fail before opening a database when deployment configuration is invalid.
 const db=openDatabase();
 const server=createServer(db);
 server.requestTimeout=30000;
 server.headersTimeout=15000;
 server.listen(Number(process.env.PORT || 8787),process.env.HOST || '127.0.0.1',()=>console.log('OrganizeMe account server ready'));
 for(const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>{server.close(()=>{db.close();process.exit(0);});setTimeout(()=>process.exit(1),10000).unref();});
}
