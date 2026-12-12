import {attachedPdfUrl} from './notice-actions.js';
import {hero,searchForm} from './portal-components.js';
import {escape as e,decorate} from './reader.js';
import {frame} from './portal.js';
import {pages,policyPage,validPage,topics} from './editorial.js';
import {institutions,institutionPath,origin,breadcrumbs,categoryPath,noticePath} from './seo.js';
import {kinds,brand} from './academic.js';
import {visible} from './opportunities.js';
import {publicWhere,problem} from './repository.js';

const links=Object.entries(kinds).map(([k,v])=>'<a href="'+categoryPath(k)+'">'+e(v)+'</a>').join('');
const contactForm=()=>`<form class="enquiry" id="enquiry">
<h2>Send an enquiry</h2>
<div class="pair"><label>Name<input name="name" autocomplete="name" maxlength="90" required></label><label>Email address<input name="email" type="email" autocomplete="email" maxlength="254" required></label></div>
<label>Enquiry type<select name="topic">${topics.map(t=>'<option>'+e(t)+'</option>').join('')}</select></label>
<label>Subject<input name="subject" maxlength="160" required></label>
<label>Related notification URL (optional)<input name="url" type="url" maxlength="1500" placeholder="https://kynetra.in/notice/…"></label>
<label hidden>Leave blank<input name="website" tabindex="-1" autocomplete="off"></label>
<label>Message<textarea name="message" rows="5" maxlength="4000" required></textarea></label>
<label class="agree"><input type="checkbox" name="consent" required> I agree to Kynetra storing these details to handle my enquiry. <a href="/privacy">Privacy policy</a></label>
<button class="btn" disabled>Send enquiry</button><p role="status" id="response"></p>
<noscript>Enable JavaScript to send this form.</noscript></form>`;
export function errorPage(status){
 const [title,note]=({400:['Invalid request','Check your filters and try again.'],403:['Access denied','This page requires permission.'],404:['Page not found','Check the address or look for a closed notice in the archive.'],410:['Page retired','This section has been retired. Browse current notifications below.'],500:['Internal server error','Please try again shortly.'],503:['Service temporarily unavailable','Please try again shortly.']})[status]||['Request unavailable','Please try again.'];
 return frame(title+' | Kynetra',note,'/','<section class="info error-panel"><p>'+note+'</p>'+searchForm()+'<div class="linklist"><a href="/">Home</a>'+links+'<a href="/archive/">Archive</a><a href="/contact">Contact</a></div></section>',false,null,null,true,'',hero('<small>'+status+'</small><h1>'+title+'</h1>',true));
}
function info(title,heading,description,path,body,date){
 const schema={'@context':'https://schema.org','@graph':[breadcrumbs([[heading,path]]),{'@type':path==='/contact'?'ContactPage':path==='/about'?'AboutPage':'WebPage',url:origin+path,name:heading,description,dateModified:date,inLanguage:'en-IN'}]};
 const nav=Object.keys(pages).filter(k=>'/'+k!==path).map(k=>'<a href="/'+k+'">'+e(pages[k][0])+'</a>').join('');
 return frame(title,description,path,'<div class="art"><article class="info">'+(date?'<small>Last updated '+e(date)+'</small>':'')+body+'</article><aside><div class="side"><h2>Explore notifications</h2><div class="linklist">'+links+'</div></div><div class="side"><h2>Information</h2><div class="linklist">'+nav+'</div></div></aside></div>',false,null,schema,false,'',hero('<nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / '+e(heading)+'</nav><h1>'+e(heading)+'</h1>',true));
}
export async function support(db,route){
 const key=route.slice(1);
 if(validPage(key)){
  const p=await policyPage(db.query,key);
  const sections=[];
  let body=p.body.split(/\n\s*\n/).map(part=>{
   const [first,...rest]=part.split('\n');
   if(!first.startsWith('## '))return '<p>'+e(part)+'</p>';
   const id='section-'+(sections.length+1),heading=e(first.slice(3));
   sections.push('<a href="#'+id+'">'+heading+'</a>');
   return '<h2 id="'+id+'">'+heading+'</h2><p>'+e(rest.join('\n'))+'</p>';
  }).join('');
  if(['privacy','terms'].includes(key)&&sections.length>1)body='<nav class="linklist" aria-label="On this page">'+sections.join('')+'</nav>'+body;
  if(key==='contact')body+=contactForm()+(p.email?'<p>Email <a href="mailto:'+e(p.email)+'">'+e(p.email)+'</a></p>':'');
  else body+='<a class="btn alt" href="/contact">'+(key==='advertising'?'Enquire about advertising':'Contact Kynetra')+'</a>';
  return {body:info(p.seoTitle||p.title,p.heading||p.title,p.description,route,body,p.updated)};
 }
 if(route.startsWith('/institutions/')){
  const school=(await institutions(db.query)).find(t=>institutionPath(t.name)===route+'/');
  if(!school)throw problem(404,'Institution unavailable');
  const {rows}=await db.query(`SELECT o.id,o.kind,o.title,o.closes::text,o.source_url,(o.state='archived' OR o.closes<(now() AT TIME ZONE 'Asia/Kolkata')::date) AS closed,
  (SELECT array_agg(t.name ORDER BY t.id) FROM opportunity_links k JOIN opportunity_terms t ON t.id=k.term_id WHERE k.notice_id=o.id AND t.kind='subject') subjects
  FROM opportunities o JOIN opportunity_links l ON l.notice_id=o.id WHERE l.term_id=$1 AND ${visible} ORDER BY o.publish_at DESC`,[school.id]);
  const sections=[false,true].map(closed=>{
   const items=rows.filter(n=>!!n.closed===closed);
   if(!items.length)return '';
   return '<h2>'+(closed?'Previous notices':'Current notices')+'</h2>'+items.map(n=>'<p><a href="'+noticePath(n)+'">'+e(n.title)+'</a><br>'+e([kinds[n.kind],...(n.subjects||[]),closed?'Closed':n.closes?'Apply by '+n.closes:'See official dates'].join(' · '))+(n.source_url?' · <a rel="external" href="'+e(n.source_url)+'">Official source</a>':'')+'</p>').join('');
  }).join('');
  const heading=school.name+' opportunities';
  return {body:info(heading+' | Kynetra',heading,'Current and previous '+school.name+' notices, application dates and institutional sources.',route+'/','<p>Independent listings. Check the official advertisement for eligibility and amendments.</p>'+sections)};
 }
 if(route==='/categories')return {body:info('Browse notifications | Kynetra','Browse notifications','Explore academic and government opportunities across India.',route,'<div class="linklist">'+links+'</div>')};
 if(route==='/articles')throw problem(410,'Retired');
 if(route.startsWith('/article/')){
  const slug=decodeURIComponent(route.slice(9));
  const a=(await db.query('SELECT document FROM articles WHERE slug=$1 AND '+publicWhere,[slug])).rows[0]?.document;
  if(a)return {body:info(a.title+' | Kynetra',a.title,a.summary||a.title,route,decorate(a).html)};
  const r=(await db.query('SELECT a.slug FROM article_redirects r JOIN articles a ON a.id=r.article_id WHERE r.slug=$1 AND '+publicWhere,[slug])).rows[0];
  if(r)return {location:'/article/'+encodeURIComponent(r.slug)};
 }
 throw problem(404,'Page not found');
}
export async function feed(db){
 const {rows}=await db.query(`SELECT o.id,o.title,o.kind,o.source_url,o.pdf,o.metadata,o.publish_at,o.closes::text,left(o.description,480) AS summary,
 (SELECT string_agg(t.name,', ' ORDER BY t.name) FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id WHERE l.notice_id=o.id AND t.kind='institution') org
 FROM opportunities o WHERE ${visible} AND o.state='published' AND (o.closes IS NULL OR o.closes>=(now() AT TIME ZONE 'Asia/Kolkata')::date) ORDER BY o.publish_at DESC,o.id LIMIT 50`);
 const items=rows.map(n=>{
  const pdf=attachedPdfUrl(n.pdf);
  const description=[n.org,n.summary,n.closes&&'Deadline (IST) '+n.closes,n.source_url,n.metadata?.application,n.metadata?.amendment,pdf&&new URL(pdf,origin).href].filter(Boolean).join('\n');
  return '<item><title>'+e(n.title)+'</title><link>'+e(origin+noticePath(n))+'</link><guid isPermaLink="false">urn:uuid:'+e(n.id)+'</guid><category>'+e(kinds[n.kind])+'</category><description>'+e(description)+'</description><pubDate>'+new Date(n.publish_at).toUTCString()+'</pubDate></item>';
 });
 return ('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>'+e(brand)+'</title><link>'+origin+'/</link><description>PhD admissions, research fellowships and government recruitment across India</description><language>en-IN</language>'+items.join('')+'</channel></rss>').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'');
}
