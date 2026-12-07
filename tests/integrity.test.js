import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import {verifyStream} from '../lib/media-integrity.js';
test('streamed assets verify digest, declared format and byte budget',async()=>{
 const data=Buffer.from('%PDF-1.4\nfixture'),id=createHash('sha256').update(data).digest('hex')+'.pdf';
 const stream=()=>Readable.from([data.subarray(0,3),data.subarray(3)]);
 assert.equal(await verifyStream(stream(),id,100),data.length);
 await assert.rejects(verifyStream(stream(),id.replace('.pdf','.gif'),100));
 await assert.rejects(verifyStream(stream(),id,4));
 await assert.rejects(verifyStream(stream(),'0'.repeat(64)+'.pdf',100));
});
