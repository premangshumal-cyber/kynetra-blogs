import test from 'node:test';
import assert from 'node:assert/strict';
import {reader} from '../lib/reader.js';
test('unpublished policy templates stay private and published plain text is escaped',()=>{
 assert.equal(reader({route:'/privacy'}).status,404);
 const r=reader({route:'/privacy',policy:{title:'Reader privacy',body:'We use <examples> in this policy.'}});
 assert.equal(r.status,200);assert.match(r.body,/&lt;examples&gt;/);
});
