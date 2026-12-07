import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {authorised,sessionCookie} from '../lib/session.js';
test('owner session expires and restricts cross-origin writes',()=>{
 process.env.KYNETRA_ADMIN_TOKEN=randomBytes(32).toString('hex');
 const cookie=sessionCookie(1000).split(';')[0],req={method:'POST',headers:{cookie,host:'studio.test',origin:'https://studio.test'}};
 assert.equal(authorised(req,2000),true);
 assert.equal(authorised({...req,headers:{...req.headers,origin:'https://other.test'}},2000),false);
 assert.equal(authorised(req,30_000_000),false);
 assert.equal(authorised({...req,headers:{...req.headers,cookie:cookie+'X'}},2000),false);
});
