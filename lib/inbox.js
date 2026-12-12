export async function privateBucket(value){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
import {topics,defaultPage,validPage} from './editorial.js';
import {problem} from './repository.js';
function field(value,max,optional=false){
 if(optional&&value==null)return '';
 if(typeof value!=='string'||value.length>max||(!optional&&!value.trim())||value.includes('\0'))throw problem(400,'Check all required fields and their lengths.');
 return value.trim();
}
function email(value){
 const address=field(value,254);
 if(!/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(address))throw problem(400,'Enter a valid email address.');
 return address;
}
export async function submitEnquiry(req,q){
 const b=req.body;
 let host;
 try{host=new URL(req.headers.origin).host}catch{}
 if(!host||host!==req.headers.host)throw problem(403,'Submit from the Kynetra contact page.');
 if(!topics.includes(b.topic)||b.consent!=='on'||b.website)throw problem(400,'Please select an enquiry type and give consent.');
 const doc={name:field(b.name,90),email:email(b.email),subject:field(b.subject,160),message:field(b.message,4000),url:field(b.url,1500,true),topic:b.topic};
 if(doc.url){
  let u;try{u=new URL(doc.url)}catch{}
  if(!u||!['http:','https:'].includes(u.protocol)||u.username||u.password)throw problem(400,'Use an HTTP or HTTPS notification link.');
 }
 const addr=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0];
 const bucket='enquiry-'+(await privateBucket(addr)).slice(0,16);
 const limit=await q("INSERT INTO login_attempts(bucket,began,count) VALUES($1,now(),1) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN login_attempts.began<now()-interval '1 hour' THEN 1 ELSE login_attempts.count+1 END,began=CASE WHEN login_attempts.began<now()-interval '1 hour' THEN now() ELSE login_attempts.began END RETURNING count",[bucket]);
 if(limit.rows[0].count>5)throw problem(429,'Please try again in an hour.');
 await q('INSERT INTO enquiries(id,document) VALUES($1,$2::text::jsonb)',[crypto.randomUUID(),JSON.stringify(doc)]);
 return {ok:true};
}
export async function inbox(b,q){
 if(b.action==='resolve'||b.action==='removeEnquiry'){
  if(!/^[0-9a-f-]{36}$/.test(b.id))throw problem(400,'Choose a message.');
  if(b.action==='resolve')await q('UPDATE enquiries SET resolved=$2 WHERE id=$1',[b.id,b.resolved===true]);
  else await q('DELETE FROM enquiries WHERE id=$1',[b.id]);
 }
 const offset=Math.max(0,parseInt(b.offset)||0);
 return (await q('SELECT * FROM enquiries WHERE resolved=$1 ORDER BY created_at DESC,id LIMIT 26 OFFSET $2',[b.folder==='resolved',offset])).rows;
}
export async function pageAction(b,q){
 if(!validPage(b.slug))throw problem(400,'Invalid page');
 const fallback=defaultPage(b.slug);
 if(b.action==='page'){
  const {rows:[r]}=await q('SELECT revision,draft,live,history FROM editorial_pages WHERE slug=$1',[b.slug]);
  return {revision:0,live:null,...r,draft:{...fallback,...r?.draft},history:r?.history||[]};
 }
 const doc={title:field(b.title,200),heading:field(b.heading,200),body:field(b.body,50000),seoTitle:field(b.seoTitle,240),description:field(b.description,350),updated:new Date(Date.now()+19800000).toISOString().slice(0,10)};
 if(b.slug==='contact'&&b.email)doc.email=email(b.email);
 const saved=await q(`INSERT INTO editorial_pages(slug,revision,draft,live,history)
 VALUES($1,1,$2::text::jsonb,CASE WHEN $3 THEN $2::text::jsonb ELSE NULL END,jsonb_build_array($5::text::jsonb))
 ON CONFLICT(slug) DO UPDATE SET draft=excluded.draft,live=CASE WHEN $3 THEN excluded.draft ELSE editorial_pages.live END,
 history=(jsonb_build_array(editorial_pages.draft)||coalesce(editorial_pages.history,'[]'::jsonb)) - 20,
 revision=editorial_pages.revision+1 WHERE editorial_pages.revision=$4 RETURNING revision,draft,live,history`,[b.slug,JSON.stringify(doc),b.publish===true,b.revision,JSON.stringify(fallback)]);
 if(!saved.rows.length)throw problem(409,'This page changed. Reload it before saving.');
 return saved.rows[0];
}
