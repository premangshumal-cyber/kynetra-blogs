import test from 'node:test';
import assert from 'node:assert/strict';
import {stagingRef} from '../lib/staging-target.js';
test('staging publisher accepts only the expected infrastructure branch',()=>{
 for(const branch of ['infra/performance-upgrade','integration/infra-experience'])assert.equal(stagingRef(branch,branch),branch);
 for(const invalid of [undefined,'','main','refs/heads/main','other'])assert.throws(()=>stagingRef(invalid),/authorised/);
 assert.throws(()=>stagingRef('integration/infra-experience','main'),/does not match/);
 assert.throws(()=>stagingRef('integration/infra-experience','infra/performance-upgrade'),/does not match/);
});
