import {build} from 'esbuild';
import {mkdir,mkdtemp,readFile,readdir,writeFile,rm,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {modelFiles} from './preview.mjs';
import {target} from '../../lib/discovery/background.js';

export async function pack(dir,request){
 const common={bundle:true,format:'esm',platform:'node',target:'node22',
  banner:{js:"import {createRequire as nodeRequire} from 'node:module';const require=nodeRequire(import.meta.url);"}};
 await build({...common,entryPoints:['scripts/discovery/runtime.mjs'],outfile:join(dir,'runtime.mjs'),
  external:['onnxruntime-node','sharp']});
 await build({...common,entryPoints:['scripts/discovery/extract.mjs'],outfile:join(dir,'extract.mjs'),
  external:['pdfjs-dist/legacy/build/pdf.mjs']});
 const vendor=async(path,root='scripts/discovery/')=>cp(root+'node_modules/'+path,join(dir,'node_modules',path),{recursive:true,dereference:true});
 for(const path of ['onnxruntime-common','onnxruntime-node/dist','onnxruntime-node/package.json',
  'sharp','@img/colour','@img/sharp-linux-x64','@img/sharp-libvips-linux-x64','detect-libc','semver'])await vendor(path);
 for(const file of ['libonnxruntime.so.1','libonnxruntime_providers_shared.so','onnxruntime_binding.node'])
  await vendor('onnxruntime-node/bin/napi-v3/linux/x64/'+file);
 for(const path of ['pdfjs-dist/package.json','pdfjs-dist/legacy/build/pdf.mjs','pdfjs-dist/legacy/build/pdf.worker.mjs',
  '@napi-rs/canvas','@napi-rs/canvas-linux-x64-gnu'])await vendor(path,'');
 await mkdir(join(dir,'model'));
 await modelFiles(join(dir,'model'),request);
 // Exercise the exact native libraries and model before accepting a build.
 execFileSync(process.execPath,['runtime.mjs','--check'],{cwd:dir,env:{PATH:process.env.PATH},timeout:45000,stdio:'ignore'});
 const files=[];
 let size=0;
 for(const name of (await readdir(dir,{recursive:true,withFileTypes:true})).filter(f=>f.isFile())){
  const path=join(name.parentPath,name.name);
  if(/\.(map|ts|md)$/.test(path))continue;
  const data=gzipSync(await readFile(path),{level:5});
  if((size+=data.length)>175000000)throw Error('Private worker too large');
  await writeFile('worker-private/'+files.length+'.gz',data);
  files.push(path.slice(dir.length+1));
 }
 await writeFile('worker-private/files.json',JSON.stringify(files));
 console.log('Private discovery worker bytes',size);
}
export async function packageWorker(){
 await rm('worker-private',{recursive:true,force:true});
 await mkdir('worker-private');
 await writeFile('worker-private/files.json','[]');
 if(!target(process.env))return;
 const dir=await mkdtemp(join(tmpdir(),'worker-'));
 try{
  execFileSync('npm',['ci','--ignore-scripts','--no-audit','--no-fund','--prefix','scripts/discovery'],
   {env:{PATH:process.env.PATH,HOME:process.env.HOME},timeout:120000,stdio:'ignore'});
  await pack(dir);
  // Temporary bounded preview rehearsal, remove after collecting results.
  const env=process.env, plan=target(env);
  if(env.VERCEL_ENV==='preview'&&env.VERCEL_GIT_REPO_OWNER==='premangshumal-cyber'&&
    env.VERCEL_GIT_REPO_SLUG==='kynetra-blogs'&&plan?.name==='kynetra_search'&&
    env.VERCEL_GIT_COMMIT_REF==='feature/hybrid-ai-search'&&Date.now()<Date.parse('2026-12-30T00:00:00Z')){
   const stop=Date.now()+120000;
   for(const id of ["ab552234-2d0e-4e87-b370-27ea79fadf16","168c4b7c-1cf9-407f-a7a3-eda96b43b6df","1dc2bc03-67ee-4bc0-9d24-b6cf179dfc46","4aa4e359-2f59-49e6-98cc-527040ad6363","0d020d83-47e0-4903-9510-1d723e95d5d1"]){
    if(Date.now()>stop-20000)break;
    try{
     execFileSync(process.execPath,['scripts/discovery/run.mjs','1'],{
      timeout:Math.min(50000,stop-Date.now()),killSignal:'SIGKILL',stdio:'ignore',
      env:{PATH:env.PATH,DISCOVERY_MODEL_DIR:join(dir,'model'),DISCOVERY_DATABASE_NAME:plan.name,
       DISCOVERY_DATABASE_URL:plan.url,DISCOVERY_NOTICE_ID:id}});
    }catch{console.warn('Targeted preview indexing incomplete')}
   }
  }
  if(process.env.VERCEL_ENV==='preview'&&process.env.KYNETRA_SEAL_ONCE){
   const {capture}=await import('./seal.mjs');
   await capture(process.env);
  }
 }catch{throw Error('Discovery worker package failed')}
 finally{await rm(dir,{recursive:true,force:true})}
}
