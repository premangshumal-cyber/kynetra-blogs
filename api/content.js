import {get,put,BlobPreconditionFailedError} from '@vercel/blob';
import {randomUUID,timingSafeEqual,createHash} from 'node:crypto';
import mammoth from 'mammoth';
import content from '../lib/content.bundle.cjs';
const {blank,article,ad,publicState,safeHtml}=content;
const key='kynetra-v2/state.json';
const hash=v=>createHash('sha256').update(v).digest();
const auth=req=>{const secret=process.env.KYNETRA_ADMIN_TOKEN||'',given=String(req.headers.authorization||'').replace(/^Bearer /,'');return secret.length>=32&&given.length>=32&&timingSafeEqual(hash(secret),hash(given))};
async function read(){const b=await get(key,{access:'private',useCache:false});if(!b)return {state:blank(),etag:null};if(b.statusCode!==200)throw Error('Storage unavailable');return {state:JSON.parse(await new Response(b.stream).text()),etag:b.blob.etag}}
async function save(state,etag){const body=JSON.stringify(state);if(Buffer.byteLength(body)>3000000)throw Error('Initial storage limit reached');await put(key,body,{access:'private',contentType:'application/json',addRandomSuffix:false,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{})})}
export default async function handler(req,res){res.setHeader('Cache-Control','no-store');try{
 if(req.method==='GET'){const {state}=await read();return res.json(publicState(state))}
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 if(!auth(req))return res.status(401).json({error:'Administrator token invalid or not configured'});
 const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
 if(b.action==='import'){if(typeof b.data!=='string'||b.data.length>3800000)return res.status(413).json({error:'Word file too large'});const result=await mammoth.convertToHtml({buffer:Buffer.from(b.data,'base64')},{convertImage:mammoth.images.imgElement(async image=>({src:'data:'+image.contentType+';base64,'+await image.read('base64')}))});return res.json({html:safeHtml(result.value),warnings:result.messages.map(m=>m.message)})}
 if(b.action==='sanitize')return res.json({html:safeHtml(b.html)});
 const {state,etag}=await read();if(b.action==='list')return res.json(state);
 if(b.version!==state.version)return res.status(409).json({error:'Content changed. Reload.'});
 if(b.action==='saveArticle'){let a;try{a=article(b.article||{})}catch(e){return res.status(400).json({error:e.message})}a.id=a.id||randomUUID();if(state.articles.some(x=>x.slug===a.slug&&x.id!==a.id))return res.status(409).json({error:'URL slug already exists'});state.articles=[...state.articles.filter(x=>x.id!==a.id),a]}
 else if(b.action==='deleteArticle')state.articles=state.articles.filter(x=>x.id!==b.id);
 else if(b.action==='saveAd'){let a;try{a=ad(b.ad||{})}catch{return res.status(400).json({error:'Enter a valid HTTPS advertisement link and choose a supported banner image.'})}a.id=a.id||randomUUID();state.ads=[...state.ads.filter(x=>x.id!==a.id),a]}
 else if(b.action==='deleteAd')state.ads=state.ads.filter(x=>x.id!==b.id);
 else return res.status(400).json({error:'Unknown action'});
 state.version++;await save(state,etag);return res.json(state);
 }catch(e){if(e instanceof BlobPreconditionFailedError)return res.status(409).json({error:'Concurrent update. Reload.'});if(e.message==='Initial storage limit reached')return res.status(413).json({error:'Total content exceeds the current 3 MB storage limit. Reduce image sizes or export your content.'});console.error('Content request failed',e.name, String(e.code||''), String(e.status||''));return res.status(500).json({error:'The server could not complete the request. Your editor content has not been cleared. Export the unsaved article and retry.'})}}
