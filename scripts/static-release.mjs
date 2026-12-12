import {mkdir,readFile,writeFile,readdir,rename,mkdtemp} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {verifyRelease} from './release-integrity.mjs';
import {releaseRevision,verifyReleaseSeal} from './release-seal.mjs';
import {build,transform} from 'esbuild';
import {collectLocalLinks,verifyLocalLinks} from './static-links.mjs';
import {versionedHtml} from '../lib/versioned-assets.js';
import {portal,listingContext} from '../lib/portal.js';
import {sitemap,isPortal,origin,categories,noticePath,categoryPath,subjects,publicRegionFacets} from '../lib/seo.js';
import {support,feed} from '../lib/support.js';
import {detail} from '../lib/public-notice-view.js';
import {publishedDetailMap,visible} from '../lib/opportunities.js';
import {searchPage} from '../lib/static-search.js';
import {normalizeSearch} from '../lib/search-vocabulary.js';
import {examGroups} from '../lib/eligibility.js';
import {database} from '../lib/database.js';
import {pathToFileURL} from 'node:url';

const hash=b=>createHash('sha256').update(b).digest('hex');
const norm=value=>' '+normalizeSearch(value)+' ';
const allowedMedia=/^[a-f0-9]{64}\.(pdf|png|jpg|webp|gif)$/;
export async function createRelease(db,out,{getMedia,includeEmptyFacets=true,audience='staging'}={}){
 if(!['staging','production'].includes(audience))throw Error('Unknown release audience');
 // The caller supplies a repeatable-read snapshot. Cache identical SQL only for this build.
 const queries=new Map();
 const snapshot={query(sql,params=[]){
  const key=JSON.stringify([sql,params]);
  if(!queries.has(key))queries.set(key,db.query(sql,params));
  return queries.get(key);
 }};
 const root=await mkdtemp(resolve(dirname(out),'release-'));
 const files={},media=new Set(),redirects={},linkedFiles=new Set();
 async function put(path,data){
  if(!/^[a-zA-Z0-9_./%-]+$/.test(path)||path.includes('..')||path.startsWith('/'))throw Error('Unsafe release path');
  const bytes=Buffer.from(data);
  if(path.endsWith('.html'))collectLocalLinks(linkedFiles,bytes.toString('utf8'),path,origin);
  if(bytes.length>25*1024*1024)throw Error('Pages file limit exceeded: '+path);
  if(Object.keys(files).length>=19000)throw Error('Pages file budget exceeded');
  await mkdir(join(root,dirname(path)),{recursive:true});
  await writeFile(join(root,path),bytes);files[path]=hash(bytes);
 }
 const assetNames=['404.html','brand.svg','social-card.png','site.webmanifest','version.json','robots.txt','site.js','subject-finder.js','eligibility-client.js','style.css','assets/theme.css','assets/notice-detail.css','assets/experience.css','assets/theme.interaction.css','assets/notice-detail.interaction.css','favicon.ico','favicon.svg','favicon-32.png','apple-touch-icon.png','icon-192.png','icon-512.png'];
 const versions={};
 for(const name of [...assetNames,...(await readdir('public/fonts')).map(f=>'fonts/'+f)]) {
  const bytes=await readFile('public/'+name);
  await put(name,bytes);
  if(!/\.(css|js)$/.test(name)) continue;
  const loader=name.endsWith('.css')?'css':'js';
  const {code}=await transform(bytes.toString('utf8'),{loader,minify:true,target:'es2022',legalComments:'eof'});
  const versioned='immutable/'+hash(code)+'/'+name.split('/').pop();
  versions['/'+name]='/'+versioned;
  await put(versioned,code);
 }
 // Keep the worker at the root for the registered public scope. Never fingerprint its URL.
 const publicShell=['/site.js','/style.css','/assets/theme.css','/assets/notice-detail.css','/assets/experience.css','/assets/theme.interaction.css','/assets/notice-detail.interaction.css'];
 const serviceWorker=await readFile('public/studio-sw.js','utf8');
 const marker='const IMMUTABLE_PUBLIC_SHELL=[];';
 if(!serviceWorker.includes(marker))throw Error('Missing public service worker manifest marker');

 const xml=await sitemap(snapshot);
 await put('sitemap.xml',xml);await put('feed.xml',await feed(snapshot));
 const routes=new Set(['/','/notifications','/archive','/search',...Object.keys(categories).map(k=>categoryPath(k))]);
 for(const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)){
  const u=new URL(match[1].replaceAll('&amp;','&'));
  if(u.origin!==origin||u.search)throw Error('Unexpected sitemap URL');
  routes.add(u.pathname);
 }
 const ctx=await listingContext(snapshot);
 const publishedDetails=await publishedDetailMap(snapshot.query);
 if(includeEmptyFacets){
  const names=new Set([...subjects,...ctx.terms.filter(t=>t.kind==='subject').map(t=>t.name)]);
  for(const kind of ['phd','project'])for(const name of names)routes.add(categoryPath(kind,name));
  for(const region of publicRegionFacets)routes.add(categoryPath('state',region));
  for(const group of Object.keys(examGroups))routes.add(categoryPath('exam',group));
 }
 const {rows}=await snapshot.query(`SELECT o.id,o.title,o.kind,o.region,o.opens::text,o.closes::text,o.publish_at,o.state,
  o.updated_at,o.source_url,o.pdf,o.metadata->>'application' application_url,o.metadata->>'exam_group' exam_group,
  o.metadata->>'exam_name' exam_name,o.metadata->>'exam_stage' exam_stage,o.description,
  o.metadata->>'research_specialisations' specialisations,o.metadata->>'reference' reference,
  CASE WHEN EXISTS(SELECT 1 FROM verified_documents v WHERE v.id=o.pdf) THEN o.extracted_text ELSE '' END AS public_document,
  coalesce((SELECT jsonb_agg(jsonb_build_object('kind',t.kind,'name',t.name,'id',t.id) ORDER BY t.kind,t.name)
  FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id WHERE l.notice_id=o.id),'[]') terms
  FROM opportunities o WHERE ${visible} ORDER BY o.id`);
 if(audience==='production'){
  if(!rows.length)throw Error('Refuse empty production release');
  if(rows.some(r=>/^(?:synthetic |kynetra (?:acceptance|rehearsal|test fixture)\b)/i.test(r.title)))throw Error('Review suspected fixture before promotion');
 }
 const shards=new Map([['context',ctx]]);
 for(const k of ctx.kinds){
  const shard=rows.filter(r=>r.kind===k).map(({description,specialisations,reference,public_document,...r})=>{
   const names=r.terms.map(t=>t.name).join(' ');
   redirects[r.id]=noticePath(r);
   return {...r,publish_at:new Date(r.publish_at).toISOString(),heading:norm([r.title,names].join(' ')),
    core:norm([r.title,names,specialisations,r.exam_name,reference,r.region,r.closes].join(' ')),context:norm(description),document:norm(public_document)};
  });
  shards.set(k,shard);
  await put('_data/'+k+'.json',JSON.stringify(shard));
 }
 await put('_data/context.json',JSON.stringify(ctx));await put('_data/notices.json',JSON.stringify(redirects));
 for(const path of new Set([...routes].map(p=>p.replace(/\/+$/,'')||'/'))){
  const page=!isPortal(path)?await support(snapshot,path):path.startsWith('/notice/')?await portal(snapshot,path,{},publishedDetails):{body:await searchPage(path,{},key=>shards.get(key))};
  if(!page.body)throw Error('Expected public HTML at '+path);
  for(const match of page.body.matchAll(/(?:href|src)="\/api\/media\?id=([a-f0-9]{64}\.(?:pdf|png|jpg|webp|gif))"/g))media.add(match[1]);
  if(path.startsWith('/notice/')){
   const n=publishedDetails.get(path.slice(-36));
   await put('_data/item-'+n.id+'.json',JSON.stringify(detail(n)));
  }
  const name=path==='/'?'index.html':path.slice(1)+'/index.html';
  await put(name,versionedHtml(page.body,versions));
 }
 const getPublic=getMedia??(async id=>{
  const res=await fetch(origin+'/api/media?id='+id,{redirect:'error',signal:AbortSignal.timeout(45000)});
  if(res.status!==200)throw Error('Public media unavailable: '+id);
  const chunks=[];let size=0;
  for await(const chunk of res.body){size+=chunk.length;if(size>25*1024*1024)throw Error('Public media exceeds Pages file limit');chunks.push(chunk)}
  return Buffer.concat(chunks);
 });
 const mediaSizes={};
 for(const id of media){
  if(!allowedMedia.test(id))throw Error('Invalid public media identifier');
  const data=await getPublic(id);
  if(hash(data)!==id.split('.')[0])throw Error('Public asset checksum mismatch');
  await put('media/'+id,data);
  mediaSizes[id]=data.byteLength;
 }
 // Pages matches paths without looking at query parameters. Keep every searchable
 // listing on the renderer, including the home page and all subject pages.
 const direct = new Set(['/immutable/*', '/assets/*', '/fonts/*', '/institutions/*']);
 for (const name of assetNames) {
  if (!name.includes('/')) direct.add('/' + name);
 }
 for (const name of ['studio-sw.js', 'feed.xml', 'sitemap.xml', '_release.json']) direct.add('/' + name);
 for (const path of routes) {
  if (isPortal(path.replace(/\/+$/, '') || '/') || path.startsWith('/institutions/')) continue;
  const clean = path.replace(/\/+$/, '');
  if (!clean || !Object.hasOwn(files, clean.slice(1) + '/index.html')) continue;
  direct.add(clean);
  direct.add(clean + '/');
 }
 // Keep aliases and unknown slugs on the UUID redirect handler. Exact public
 // detail URLs can use the remaining space in the Pages routing manifest.
 const exclusions = [...direct].filter(path => path.length <= 100);
 if (exclusions.length > 99) throw Error('Public asset routes exceed the Pages rule budget');
 for (const path of Object.values(redirects).sort()) {
  if (exclusions.length === 99) break;
  if (path.length <= 100) exclusions.push(path);
 }
 await put('_routes.json', JSON.stringify({version: 1, include: ['/*'], exclude: exclusions}));
 const config=JSON.parse(await readFile('vercel.json','utf8'));
 const headers=config.headers[0].headers.map(h=>'  '+h.key+': '+h.value).join('\n');
 const robots=audience==='staging'?'  X-Robots-Tag: noindex, nofollow\n':'';
 await put('_headers','/*\n'+headers+'\n'+robots+'/immutable/*\n  Cache-Control: public, max-age=31536000, immutable\n');
 const worker=await build({entryPoints:['edge/worker.js'],bundle:true,format:'esm',platform:'browser',define:{KYNETRA_ASSET_VERSIONS:JSON.stringify(versions),KYNETRA_PUBLIC_MEDIA_SIZES:JSON.stringify(mediaSizes)},conditions:['worker','browser'],plugins:[{name:'server-imports',setup(b){b.onResolve({filter:/^node:/},args=>({path:args.path,external:true,sideEffects:false}))}}],minify:true,write:false});
 if(/from[\s]*["']node:/.test(worker.outputFiles[0].text))throw Error('Public Worker imports a server-only module');
 await put('_worker.js',worker.outputFiles[0].contents);
 // Change the offline namespace on content-only publishes as well as code changes.
 const suffix='-'+releaseRevision(files).slice(0,24);
 if(!serviceWorker.includes("''/*RELEASE_SUFFIX*/"))throw Error('Missing public cache version marker');
 await put('studio-sw.js',serviceWorker.replace("''/*RELEASE_SUFFIX*/",JSON.stringify(suffix)).replace(marker,'const IMMUTABLE_PUBLIC_SHELL='+JSON.stringify(publicShell.map(p=>versions[p]).filter(Boolean))+';'));
 verifyLocalLinks(linkedFiles,files);
 const verified=await verifyRelease(root,publishedDetails);
 const revision=releaseRevision(files);
 await put('_release.json',JSON.stringify({sealVersion:1,revision,audience,notices:rows.length,media:media.size,files:Object.keys(files).length+1,publicIdSha256:verified.publicIdSha256}));
 await verifyReleaseSeal(root);
 // A new directory is required. No operation overlays or prunes a previous good release.
 await rename(root,out);
 return {revision,files:Object.keys(files).length,notices:rows.length,media:media.size,uniqueQueries:queries.size,verified};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const db=database(process.env.KYNETRA_PUBLISH_DATABASE_URL);
 if(!db)throw Error('Missing read-only publishing connection');
 try{const summary=await db.transaction(async query=>{
  await query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  return createRelease({query},resolve(process.argv[2]||'dist'));
 });console.log(JSON.stringify(summary));}finally{await db.close()}
}
