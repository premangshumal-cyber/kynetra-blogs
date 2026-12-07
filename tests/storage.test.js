import test from 'node:test';
import assert from 'node:assert/strict';
import {readLegacy} from '../lib/storage.js';

test('conditional mutations use the validator captured before reading compressed JSON',async()=>{
 const calls=[];
 const provider={
  head:async()=>{calls.push('head');return {etag:'"one"'}},
  get:async()=>{calls.push('get');return {statusCode:200,blob:{etag:'W/"two"'},stream:new Response('{"version":2}').body}}
 };
 const {state,etag}=await readLegacy(true,provider);
 assert.deepEqual(calls,['head','get']);assert.equal(state.version,2);assert.equal(etag,'"one"');
 calls.length=0;await readLegacy(false,provider);assert.deepEqual(calls,['get']);
});
