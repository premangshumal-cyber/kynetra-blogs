import test from 'node:test';
import assert from 'node:assert/strict';
import {stagingRef,stagingStudioOrigin} from '../lib/staging-target.js';
test('staging publisher accepts only the expected infrastructure branch',()=>{
 for(const branch of ['infra/performance-upgrade','integration/infra-experience'])assert.equal(stagingRef(branch,branch),branch);
 for(const invalid of [undefined,'','main','refs/heads/main','other'])assert.throws(()=>stagingRef(invalid),/authorised/);
 assert.throws(()=>stagingRef('integration/infra-experience','main'),/does not match/);
 assert.throws(()=>stagingRef('integration/infra-experience','infra/performance-upgrade'),/does not match/);
});

test('staging media origin matches its approved source branch and cannot target production',()=>{
 assert.equal(stagingStudioOrigin('integration/infra-experience'),'https://kynetra-blogs-git-integration-infra-experience-premangshu.vercel.app');
 assert.equal(stagingStudioOrigin('infra/performance-upgrade'),'https://kynetra-blogs-git-infra-performance-upgrade-premangshu.vercel.app');
 for(const ref of [undefined,'main','https://kynetra.in','https://attacker.example','integration/infra-experience/../main'])assert.throws(()=>stagingStudioOrigin(ref),/authorised/);
});
