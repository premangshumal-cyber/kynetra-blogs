import {scrypt,randomBytes,createHash,timingSafeEqual,randomUUID} from 'node:crypto';
import {promisify} from 'node:util';
import {authorised} from './session.js';
import {problem} from './repository.js';
const derive=promisify(scrypt);
const digest=s=>createHash('sha256').update(s).digest('hex');
const cookie='__Host-kynetra-user';
const sameOrigin=req=>{try{return new URL(req.headers.origin).host===req.headers.host}catch{return false}};
const normal=s=>String(s||'').trim().toLowerCase();
export async function createUser(db,{username,password,role}){
 username=normal(username);
 if(!/^[\p{L}\p{M}\p{N}._@+-]{3,150}$/u.test(username)||!['administrator','editor','author'].includes(role))throw problem(400,'Enter a valid username and role.');
 if(typeof password!=='string'||password.length<14||password.length>256)throw problem(400,'Choose a password of 14–256 characters.');
 const salt=randomBytes(16).toString('hex'),hash=await derive(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
 try{await db.query('INSERT INTO studio_users(id,username,role,salt,password_hash) VALUES($1,$2,$3,$4,$5)',[randomUUID(),username,role,salt,hash.toString('hex')])}
 catch(e){if(e.code==='23505')throw problem(409,'Username is already assigned');throw e}
}
export async function identity(req,db){
 if(authorised(req))return {id:null,role:'administrator'};
 if(!db || (!['GET','HEAD'].includes(req.method)&&!sameOrigin(req)))return null;
 const match=/(?:^|;\s*)__Host-kynetra-user=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'');if(!match)return null;
 const {rows}=await db.query('SELECT u.id,u.role,u.username FROM studio_sessions s JOIN studio_users u ON u.id=s.user_id WHERE s.digest=$1 AND s.expires_at>now() AND u.enabled',[digest(match[1])]);
 return rows[0]||null;
}
export async function passwordLogin(req,res,db){
 if(!sameOrigin(req))throw problem(403,'Same-origin sign-in required');
 const username=normal(req.body.username).slice(0,150),password=req.body.password;
 if(typeof password!=='string'||password.length>256)throw problem(400,'Invalid credentials.');
 // Store a bounded number of buckets, shared across all function instances.
 const addr=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0];
 const bucket='address-'+digest(addr).slice(0,5);
 const attempt=await db.query("INSERT INTO login_attempts(bucket,began,count) VALUES($1,now(),1) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN login_attempts.began<now()-interval '10 minutes' THEN 1 ELSE login_attempts.count+1 END,began=CASE WHEN login_attempts.began<now()-interval '10 minutes' THEN now() ELSE login_attempts.began END RETURNING count",[bucket]);
 if(attempt.rows[0].count>15)throw problem(429,'Too many attempts. Try again in ten minutes.');
 const {rows:[user]}=await db.query('SELECT * FROM studio_users WHERE username=$1 AND enabled',[username]);
 const hash=await derive(password,user?.salt||'unassigned-user-login',64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
 if(!user||!timingSafeEqual(hash,Buffer.from(user.password_hash,'hex')))throw problem(401,'Invalid credentials.');
 const token=randomBytes(32).toString('hex');
 await db.transaction(async q=>{
  await q('DELETE FROM studio_sessions WHERE expires_at<=now()');
  await q("INSERT INTO studio_sessions(digest,user_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",[digest(token),user.id]);
 });
 res.setHeader('Set-Cookie',cookie+'='+token+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800');return {role:user.role};
}
export async function revoke(req,db){
 const match=/(?:^|;\s*)__Host-kynetra-user=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'');
 if(match&&db)await db.query('DELETE FROM studio_sessions WHERE digest=$1',[digest(match[1])]);
 return cookie+'=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0';
}
export function projectState(state,user){
 if(user.role==='administrator')return {...state,role:user.role};
 const docs=user.role==='author'?state.articles.filter(a=>a.ownerId===user.id):state.articles;
 return {version:state.version,storage:state.storage,savedId:state.savedId,articles:docs,ads:[],role:user.role};
}

