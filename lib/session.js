import {createHmac,createHash,timingSafeEqual,randomBytes} from 'node:crypto';
export const cookieName='__Host-kynetra';
const hash=v=>createHash('sha256').update(v).digest();
const equal=(a,b)=>timingSafeEqual(hash(a),hash(b));
const secret=()=>process.env.KYNETRA_ADMIN_TOKEN || '';
const sign=data=>createHmac('sha256',secret()).update('studio-session/v1/'+data).digest('base64url');
export function validBearer(req) {
  const header=req.headers.authorization || '';
  return secret().length>=32 && header.startsWith('Bearer ') && equal(header.slice(7),secret());
}
export function sessionCookie(now=Date.now()){
  const payload=(now+8*3600000)+'.'+randomBytes(24).toString('hex');
  return cookieName+'='+payload+'.'+sign(payload)+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800';
}
export function authorised(req,now=Date.now()){
  if(validBearer(req))return true;
  if(secret().length<32)return false;
  if(!['GET','HEAD'].includes(req.method)){
    const origin=req.headers.origin;
    try{if(!origin || new URL(origin).host!==req.headers.host)return false}catch{return false}
  }
  const entry=(req.headers.cookie||'').split(/;\s*/).find(c=>c.startsWith(cookieName+'='));
  const value=entry?.slice(cookieName.length+1)||'';
  const [expires,nonce,mac,...extra]=value.split('.');
  return !extra.length && /^\d+$/.test(expires) && Number(expires)>now && /^[a-f0-9]{48}$/.test(nonce||'') && equal(mac||'',sign(expires+'.'+nonce));
}

