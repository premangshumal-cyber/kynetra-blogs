// Optional isolated Workers Static Assets candidate. Never deploys or contacts Cloudflare.
// Reuses the sealed Pages release and worker; leaves existing Pages workflow intact.
import {cp,mkdir,readFile,writeFile,readdir,stat} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {categories} from '../lib/seo.js';
import {verifyReleaseSeal} from './release-seal.mjs';

const prefixRules=path=>[path,path+'/*'];
// Searchable listing paths keep server-side rendering for legacy query strings and no-JS users.
// Private paths and media compatibility remain Worker-first; canonical public notices are asset-first.
export const workerFirstRules=['/',...['/search','/notifications','/archive',...Object.values(categories).map(s=>'/'+s),
 '/api','/_data','/studio','/draft','/preview','/media','/notification','/articles'].flatMap(prefixRules)];
export function workerFirst(path){
 return workerFirstRules.some(rule=>rule.endsWith('/*')?path.startsWith(rule.slice(0,-1)):path===rule);
}
export async function prepareWorkerCandidate(source,destination){
 const root=resolve(source),out=resolve(destination);
 if(root===out||out.startsWith(root+'/')||root.startsWith(out+'/'))throw Error('Candidate must be separate from the sealed release');
 const receipt=await verifyReleaseSeal(root);
 if(receipt.audience!=='staging')throw Error('Only isolated staging release allowed');
 const headers=await readFile(join(root,'_headers'),'utf8');
 if(!/^  X-Robots-Tag: noindex, nofollow$/m.test(headers))throw Error('Staging noindex required');
 const map=JSON.parse(await readFile(join(root,'_data/notices.json'),'utf8'));
 for(const path of Object.values(map)){
  if(!path.startsWith('/notice/')||workerFirst(path)||!(await stat(join(root,path.slice(1),'index.html'))).isFile())throw Error('Canonical notice cannot use asset-first delivery');
 }
 await mkdir(out,{recursive:false});
 const assets=join(out,'assets');await mkdir(assets);
 const special=new Set(['_worker.js','_routes.json']);
 for(const entry of await readdir(root,{withFileTypes:true})){
  if(special.has(entry.name))continue;
  await cp(join(root,entry.name),join(assets,entry.name),{recursive:entry.isDirectory(),errorOnExist:true,force:false});
 }
 await cp(join(root,'_worker.js'),join(out,'worker.mjs'),{errorOnExist:true,force:false});
 // No custom domains, no workers.dev or preview URLs; local qualification only by default.
 const config={name:'kynetra-asset-first-staging',main:'worker.mjs',compatibility_date:'2026-12-01',
  workers_dev:false,preview_urls:false,assets:{directory:'./assets',binding:'ASSETS',html_handling:'auto-trailing-slash',
   not_found_handling:'none',run_worker_first:workerFirstRules}};
 await writeFile(join(out,'wrangler.json'),JSON.stringify(config,null,2)+'\n');
 await writeFile(join(out,'candidate.json'),JSON.stringify({sourceRevision:receipt.revision,publicIdSha256:receipt.publicIdSha256,
  canonicalAssetFirst:Object.keys(map).length,workerFirstRuleCount:workerFirstRules.length,qualification:'local-only'},null,2)+'\n');
 return {canonicalAssetFirst:Object.keys(map).length,workerFirstRuleCount:workerFirstRules.length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(process.argv.length!==4)throw Error('Specify sealed staging source and a new candidate directory');
 console.log(JSON.stringify(await prepareWorkerCandidate(process.argv[2],process.argv[3])));
}
