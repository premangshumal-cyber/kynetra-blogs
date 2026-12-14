import test from 'node:test';
import assert from 'node:assert/strict';
import {publicAction} from '../edge/public-actions.js';
const url='https://staging.example/api/management';
const env={PUBLIC_ACTIONS_DB:'unused'};
test('public action boundary rejects foreign origins, non-JSON bodies and administrative actions before connecting',async()=>{
 const request=(origin,type,body)=>new Request(url,{method:'POST',headers:{Origin:origin,'Content-Type':type},body});
 for(const [args,status] of [[['https://other.example','application/json','{}'],403],[['https://staging.example','text/plain','{}'],415],[['https://staging.example','application/json','{"action":"inbox"}'],400],[['https://staging.example','application/json','x'.repeat(24577)],413]]){
  const result=await publicAction(request(...args),env);assert.equal(result.status,status);assert.match(result.headers.get('Cache-Control'),/no-store/);
 }
});
