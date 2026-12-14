import test from 'node:test';
import assert from 'node:assert/strict';
import {stagingRef,stagingStudioOrigin,stagingPagesOrigin,stagingSnapshot,publisherSnapshot,stagingMode} from '../lib/staging-target.js';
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

test('Pages publication verifies the moving alias of the exact staging branch',()=>{
 const info={name:'kynetra-infra-staging',subdomain:'kynetra-infra-staging.pages.dev',production_branch:'infra/performance-upgrade',domains:['kynetra-infra-staging.pages.dev']};
 assert.equal(stagingPagesOrigin('infra/performance-upgrade',info),'https://kynetra-infra-staging.pages.dev');
 assert.equal(stagingPagesOrigin('integration/infra-experience',info),'https://integration-infra-experience.kynetra-infra-staging.pages.dev');
 for(const wrong of [{...info,domains:['kynetra.in']},{...info,domains:['unrelated.pages.dev']},{...info,subdomain:'attacker.pages.dev'},{...info,production_branch:null}])assert.throws(()=>stagingPagesOrigin('integration/infra-experience',wrong),/isolated/);
 assert.throws(()=>stagingPagesOrigin('main',info),/authorised/);
});

test('publishing snapshot rejects production, missing version and invalid dates',()=>{
 const scope={database:'kynetra_staging',version:'17',day:'2026-12-13'};
 assert.equal(stagingSnapshot(scope),'17:2026-12-13');
 assert.notEqual(stagingSnapshot({...scope,version:'18'}),stagingSnapshot(scope));
 assert.notEqual(stagingSnapshot({...scope,day:'2026-12-14'}),stagingSnapshot(scope));
 for(const invalid of [{...scope,database:'kynetra'},{...scope,version:null},{...scope,day:''},null])assert.throws(()=>stagingSnapshot(invalid),/isolated/);
});

test('staging credentials must identify the dedicated Neon branch and a read-only reader',()=>{
 const row={project:'bold-snow-15844792',branch:'br-shy-lake-biuj76jy',database:'kynetra_staging',
  reader:'kynetra_integration_reader',writable:false,readonly:'on',version:'35',day:'2026-12-13'};
 assert.equal(publisherSnapshot(row),'35:2026-12-13');
 for(const change of [{project:null},{branch:'different'},{reader:'admin'},{writable:true},{writable:null},
   {readonly:'off'},{database:'kynetra'},{day:null},{version:undefined}]){
  assert.throws(()=>publisherSnapshot({...row,...change}));
 }
 assert.throws(()=>publisherSnapshot(null));
});
test('verification mode stays separate from an explicitly enabled upload',()=>{
 assert.equal(stagingMode('verify'),'verify');
 assert.equal(stagingMode('true'),'publish');
 for(const v of [undefined,false,'false','1','TRUE','',null])assert.throws(()=>stagingMode(v),/disabled/);
});

import {stagingRead,readCurrentReceipt} from '../scripts/staging-read.mjs';
test('preview Access stays on one origin and requires an anonymous Access challenge',async()=>{
 const host='https://integration-infra-experience.kynetra-infra-staging.pages.dev';
 const env={KYNETRA_PAGES_ACCESS_ID:'fixture-id',KYNETRA_PAGES_ACCESS_SECRET:'fixture-secret'};
 assert.throws(()=>stagingRead(host,{KYNETRA_PAGES_ACCESS_ID:'incomplete'}),/Incomplete/);
 for(const bad of ['https://kynetra.in','https://kynetra-infra-staging.pages.dev',host+'.example.org',host+':444'])
  assert.throws(()=>stagingRead(bad,env),/Unexpected/);
 const calls=[];
 const transport=stagingRead(host,env,async(url,opts)=>{
  calls.push(opts);
  return opts.headers?Response.json({sealVersion:1,audience:'staging',revision:'a'.repeat(64),publicIdSha256:'b'.repeat(64),files:4,media:1,notices:1}):
   Response.redirect('https://test.cloudflareaccess.com/cdn-cgi/access/login/preview',302);
 });
 for(const bad of [{redirect:'follow'},{method:'POST',redirect:'manual'}])
  await assert.rejects(transport(host,bad),/Unsafe/);
 await assert.rejects(transport('https://kynetra.in/',{redirect:'manual'}),/Unsafe/);
 assert.equal(calls.length,0);
 await readCurrentReceipt(host,transport);
 await transport(host+'/media/example',{redirect:'manual',headers:{Range:'bytes=0-63'}});
 assert.equal(calls.length,3);
 assert.equal(calls[0].headers,undefined);
 assert.equal(calls[1].headers.get('CF-Access-Client-Id'),'fixture-id');
 assert.equal(calls[2].headers.get('CF-Access-Client-Secret'),'fixture-secret');
 assert.equal(calls[2].headers.get('Range'),'bytes=0-63');
 await assert.rejects(readCurrentReceipt(host,stagingRead(host,env,async()=>new Response('public'))),/not enforced/);
});
test('missing, denied, or malformed staging receipts cannot trigger deployment',async()=>{
 const host='https://5967f457.kynetra-infra-staging.pages.dev';
 for(const status of [403,404,503])
  await assert.rejects(readCurrentReceipt(host,async()=>new Response(null,{status})),/unavailable/);
 await assert.rejects(readCurrentReceipt(host,async()=>Response.json({audience:'production'})),/Invalid/);
});
