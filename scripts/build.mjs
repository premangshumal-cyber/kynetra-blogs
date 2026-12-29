import {cp,mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {splitInteractionCss} from './experience-css.mjs';
await mkdir('public/fonts',{recursive:true});
const releaseCommit=process.env.VERCEL_GIT_COMMIT_SHA||process.env.GITHUB_SHA||'';
await writeFile('public/release.json',JSON.stringify({commit:/^[a-f0-9]{40}$/i.test(releaseCommit)?releaseCommit.toLowerCase():null}));
for(const file of ['site.js','style.css','studio.html','studio-ui.css','brand.svg','social-card.png','robots.txt','ads.txt','version.json','BingSiteAuth.xml','948ed68e4abf4b56a6696e4abc74c741.txt'])await copyFile(file,'public/'+file);
await mkdir('public/assets',{recursive:true});
const toolLicences=['pdf-lib/LICENSE.md','@pdf-lib/standard-fonts/LICENSE.md','@pdf-lib/upng/LICENSE','pako/LICENSE','tslib/LICENSE.txt','pdfjs-dist/LICENSE','@zip.js/zip.js/LICENSE'];
await writeFile('public/tool-licenses.txt',(await Promise.all(toolLicences.map(async f=>f+'\n'+await readFile('node_modules/'+f,'utf8')))).join('\n'));
await copyFile('assets/kx.css','public/kx.css');
await import('./ocr-assets.mjs');
await build({entryPoints:['kx','papers','bench','pixels','documents','render','job','pack','redaction'].map(n=>'web/'+n+'.js'),bundle:true,external:['/documents.js','/render.js','/job.js','/pack.js','/bench.js','/redaction.js','/ocr.js'],outdir:'public',format:'esm',minify:true});
for(const file of ['theme','notice-detail']){
 const split=splitInteractionCss(await readFile('assets/'+file+'.css','utf8'));
 await writeFile('public/assets/'+file+'.css',split.critical);
 await writeFile('public/assets/'+file+'.interaction.css',split.deferred);
}
await copyFile('assets/experience.css','public/assets/experience.css');
await import('./brand-assets.mjs');

for(const [pkg,weight,out]of [['spectral',600,'spectral'],['work-sans',400,'work']]){
 await copyFile('node_modules/@fontsource/'+pkg+'/files/'+pkg+'-latin-'+weight+'-normal.woff2','public/fonts/'+out+'.woff2');
 await copyFile('node_modules/@fontsource/'+pkg+'/LICENSE','public/fonts/'+out+'-LICENSE.txt');
}
await build({entryPoints:['lib/content.js'],bundle:true,platform:'node',format:'cjs',target:'node22',outfile:'lib/content.bundle.cjs'});
const {errorPage}=await import('../lib/support.js');
await writeFile('public/404.html',errorPage(404));
await build({external:['/papers.js','/pdf-extract.js','/article-editor.js'],loader:{'.css':'text','.svg':'dataurl'},entryPoints:{'mobile-portal':'web/mobile-portal.js','subject-finder':'web/subject-finder.js','eligibility-client':'web/eligibility-client.js','article-editor':'web/editor.js','pdf-extract':'web/pdf-extract.js','studio-client':'studio-client.js','import-worker':'web/import-worker.js','analytics':'web/analytics.js'},outdir:'public',bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof'});
for(const dir of ['cmaps','standard_fonts'])await cp('node_modules/pdfjs-dist/'+dir,'public/pdf-assets/'+dir,{recursive:true});
await copyFile('node_modules/pdfjs-dist/build/pdf.worker.min.mjs','public/pdf-worker.js');
await writeFile('public/editor.css',(await readFile('node_modules/prosemirror-view/style/prosemirror.css','utf8'))+'\n'+await readFile('node_modules/prosemirror-tables/style/tables.css','utf8'));
const rev=createHash('sha256');
for(const f of ['studio-client.js','article-editor.js','import-worker.js','studio.html','style.css','studio-ui.css','editor.css','brand.svg','fonts/spectral.woff2','fonts/work.woff2','site.js','assets/theme.css','assets/notice-detail.css','assets/experience.css','assets/theme.interaction.css','assets/notice-detail.interaction.css','social-card.png','site.webmanifest'])rev.update(await readFile('public/'+f));
const sw=await readFile('studio-sw.js','utf8');rev.update(sw);
await writeFile('public/studio-sw.js',sw.replaceAll('__BUILD__',rev.digest('hex').slice(0,16)));
console.log('Kynetra Studio, import worker and reader assets built.');
// This module runs only on the dedicated backup-verification preview.
await import('./backup-preview.mjs');
const commit=process.env.VERCEL_GIT_COMMIT_SHA;
const activate=!!commit && process.env.KYNETRA_ACTIVATE_COMMIT===commit;
const prepare=!!commit && process.env.KYNETRA_PREPARE_COMMIT===commit;
if(process.env.VERCEL_ENV==='production' && process.env.KYNETRA_CANDIDATE_DATABASE_URL && (prepare||activate)){
 const {execFileSync}=await import('node:child_process');
 execFileSync(process.execPath,['scripts/cutover.mjs',activate?'activate':'prepare'],{stdio:'inherit'});
 if(activate)execFileSync(process.execPath,['scripts/check-live.mjs'],{stdio:'inherit'});
}
