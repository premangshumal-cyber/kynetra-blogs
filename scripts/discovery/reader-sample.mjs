// Disposable local sample. Count query calls and JSON bytes, not billed traffic.
import {testServer} from '../test-server.mjs';
import {portal} from '../../lib/portal.js';

import {createHash} from 'node:crypto';
const s=await testServer(),{db}=s;
try{
 await db.query(`INSERT INTO opportunities(id,title,kind,region,description,state,publish_at,source_url,closes)
 SELECT md5(i::text)::uuid,'Example geography doctoral call '||i,case when i<=130 then 'phd' else 'project' end,'West Bengal','Geography research','published','2026-01-01','https://example.org/',date '2099-01-01'+i FROM generate_series(1,267)i`);
 await db.query(`insert into opportunity_terms(kind,name) select case when i<=160 then 'subject' else 'institution' end,case when i=1 then 'Geography' else 'Example '||i end from generate_series(1,420)i`);
 await db.query(`insert into opportunity_links select o.id,case when n=0 then 161+i%260 else 1+(i+n)%160 end from (select id,row_number() over(order by id)i from opportunities)o cross join generate_series(0,5)n`);
 const id=(await db.query("select id from opportunities order by closes limit 1")).rows[0].id;
 let calls=0,bytes=0;
 const d={query:async(...args)=>{calls++;let r=await db.query(...args);bytes+=Buffer.byteLength(JSON.stringify(r.rows));return r}};
 for(const [route,input={}] of [['/'],['/phd-admissions/geography'],['/research-projects'],['/search',{sort:'newest'}],['/notification/'+id],['/notice/another-'+id],['/search',{q:'Geography'}]]){
 calls=bytes=0;
 let r=await portal(d,route,input);
 console.log(route+(!input.sort&&!input.q?'':'?'+new URLSearchParams(input)),calls,bytes,createHash('sha256').update(r.body).digest('hex'));
 }
}finally{await s.close()}
