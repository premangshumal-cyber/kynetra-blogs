import {createHmac,randomBytes} from 'node:crypto';
// Per-instance pressure relief. No visitor identity or query leaves this process.
const salt=randomBytes(32);
export function limiter(cap=40){
 const bucket=new Map();let expires=0;
 return (address,now=Date.now())=>{
  if(now>=expires){bucket.clear();expires=now+60000}
  if(!address)return true;
  const key=createHmac('sha256',salt).update(String(address).slice(0,80)).digest('hex');
  const used=bucket.get(key)||0;
  if(used>=cap||(!used&&bucket.size>=5000))return false;
  bucket.set(key,used+1);return true;
 };
}
export const allowSearch=limiter();
