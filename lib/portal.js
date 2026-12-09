import {brand,seoTitle,tagline,kinds,termKinds,regions} from './academic.js';
import {listNotices,getNotice,termList} from './opportunities.js';
import {shell,escape as e,banner} from './reader.js';
import {themeCSS,design} from './preferences.js';
import {publicWhere} from './repository.js';
import content from './content.bundle.cjs';

const path=id=>'/notification/'+id;
const desc='Find PhD admissions, funded research projects and government recruitment across India. Search by subject, qualification, institution or state and check official notices and application dates.';
const formatDate=s=>s?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z')):'';
const labels={upcoming:'Opening soon',open:'Open',archived:'Archived'};
const option=(value,name,current)=>'<option value="'+e(value)+'"'+(String(value)===String(current)?' selected':'')+'>'+e(name)+'</option>';
function filterForm(f,terms){
 const select=(key,label,pairs)=>'<label>'+label+'<select name="'+key+'">'+option('','All',f[key])+pairs.map(([v,n])=>option(v,n,f[key])).join('')+'</select></label>';
 return '<form class="op-filters" action="'+(f.archive==='1'?'/archive':'/notifications')+'"><label class="op-keywords">Keywords<input type="search" name="q" maxlength="250" placeholder="Title, subject or PDF text" value="'+e(f.q)+'"></label>'+select('kind','Opportunity type',Object.entries(kinds))+select('region','State or UT',regions.map(r=>[r,r]))+termKinds.filter(k=>terms.some(t=>t.kind===k)).map(k=>select(k,k[0].toUpperCase()+k.slice(1),terms.filter(t=>t.kind===k).map(t=>[t.id,t.name]))).join('')+'<button>Search notifications</button></form>';
}
function notificationEmail(n){
 const subject=brand+' | '+n.title;
 const body=[n.title,kinds[n.kind],n.closes?'Last date to apply: '+formatDate(n.closes)+' (India time)':'', 'https://kynetra.in'+path(n.id),brand,tagline].filter(Boolean).join('\n');
 return 'mailto:?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
function card(n){
 const institution=n.terms.filter(t=>t.kind==='institution').map(t=>t.name).join(', ');
 return '<article class="op-row"><div><span class="meta">'+e(kinds[n.kind])+'</span><h3><a href="'+path(n.id)+'">'+e(n.title)+'</a></h3><p>'+e([institution,n.region].filter(Boolean).join(' · '))+'</p></div><div class="op-deadline"><strong>'+e(labels[n.status])+'</strong><span>'+(n.status==='upcoming'&&n.opens?'Opens '+formatDate(n.opens):n.closes?'Closes '+formatDate(n.closes):'No closing date specified')+'</span></div></article>';
}
function linkPage(f,n){const query=new URLSearchParams();for(const k of ['q','kind','region',...termKinds])if(f[k])query.set(k,f[k]);query.set('page',n);return (f.archive==='1'?'/archive':'/notifications')+'?'+e(query.toString())}
const commonSql="SELECT (SELECT live FROM appearance WHERE singleton=1) AS theme,(SELECT coalesce(jsonb_agg(document),'[]') FROM campaigns) AS ads";
const homeSql=", (SELECT coalesce(jsonb_agg(article),'[]') FROM (SELECT jsonb_build_object('title',document->>'title','slug',slug,'category',document->>'category') AS article FROM articles WHERE "+publicWhere+" ORDER BY document->>'publishedAt' DESC NULLS LAST LIMIT 4) latest) AS articles";
const ttlSql=",least(30,extract(epoch FROM (date_trunc('day',now() AT TIME ZONE 'Asia/Kolkata')+interval '1 day') AT TIME ZONE 'Asia/Kolkata'-now()),coalesce((SELECT extract(epoch FROM min(scheduled_at)-now()) FROM articles WHERE status='scheduled' AND scheduled_at>now()),30),coalesce((SELECT extract(epoch FROM min(publish_at)-now()) FROM opportunities WHERE state='published' AND publish_at>now()),30)) AS ttl";
export async function portal(db,route,input={}){
 const home=route==='/',detail=route.startsWith('/notification/'),f={...input,archive:route==='/archive'?'1':''};
 const [{rows:[common]},record,terms]=await Promise.all([
  db.query(commonSql+(home?homeSql+ttlSql:'')),
  detail?getNotice(db.query,route.slice(14)):listNotices(db.query,f),
  detail?Promise.resolve([]):termList(db.query,true)
 ]);
 const ads=(common.ads||[]).filter(a=>content.activeAd(a,Date.now()));
 const theme=design(common.theme||{});
 let title=seoTitle,description=desc,body=banner(ads,'header')+banner(ads,'navigation'),canonical=route;
 if(detail){
  const n=record;title=n.title+' | '+brand;description=n.description.slice(0,220);
  body+='<article class="op-detail" data-notification="'+e(n.id)+'"><a href="/notifications">All notifications</a><p class="meta">'+e(kinds[n.kind])+' · '+e(labels[n.status])+'</p><h1>'+e(n.title)+'</h1><dl class="op-facts">'+[['State or UT',n.region],['Applications open',formatDate(n.opens)],['Last date to apply',formatDate(n.closes)],...termKinds.map(k=>[k[0].toUpperCase()+k.slice(1),n.terms.filter(t=>t.kind===k).map(t=>t.name).join(', ')])].filter(([,v])=>v).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+e(v)+'</dd></div>').join('')+'</dl><div class="op-description">'+e(n.description)+'</div><div class="op-actions">'+(n.source_url?'<a class="read" href="'+e(n.source_url)+'" rel="external noopener">Official website</a>':'')+(n.pdf?'<a href="/api/media?id='+e(n.pdf)+'">Official notification PDF</a>':'')+'<a href="'+e(notificationEmail(n))+'">Share by email</a></div></article>';
 }else{
  const heading=home?tagline:f.archive?'Archived notifications':'Find opportunities';
  if(!home)title=heading+' | '+brand;
  body+='<section class="op-hero"><h1>'+heading+'</h1>'+(home?'<p>Explore PhD admissions, research projects and government jobs across India.</p>'+(theme.sections.includes('featured')?'<nav aria-label="Opportunity types">'+Object.entries(kinds).map(([k,name])=>'<a href="/notifications?kind='+k+'">'+name+'</a>').join('')+'</nav>':''):'')+'</section>';
  if(!home||theme.sections.includes('search'))body+=filterForm(f,terms);
  body+='<section><h2 class="section-title">'+(home?'Latest notifications':f.archive?'Past opportunities':'Matching notifications')+'</h2>'+(record.items.map(card).join('')||'<p>'+((f.q||f.kind||f.region||termKinds.some(k=>f[k]))?'No notifications match these filters.':f.archive?'No archived notifications yet.':'No notifications have been published yet.')+'</p>')+'</section>';
  body+='<nav class="op-pages" aria-label="Results pages">'+(record.page>1?'<a href="'+linkPage(f,record.page-1)+'">Previous page</a>':'')+(record.more?'<a href="'+linkPage(f,record.page+1)+'">Next page</a>':'')+'</nav>';
  if(home&&theme.sections.includes('latest')&&common.articles?.length)body+='<section><h2 class="section-title">Educational articles</h2>'+common.articles.map(a=>'<p><a href="/article/'+encodeURIComponent(a.slug)+'">'+e(a.title)+'</a></p>').join('')+'</section>';
  body+=banner(ads,'feed');
  if(!home){const args=new URLSearchParams();for(const k of ['q','kind','region',...termKinds,'page'])if(f[k])args.set(k,f[k]);if(args.size)canonical+='?'+args}
 }
 const html=shell(title,description,canonical,body+banner(ads,'mobile')+banner(ads,'footer'),home?{'@context':'https://schema.org','@type':'WebSite',name:brand,url:'https://kynetra.in/'}:null).replace('</head>',themeCSS(theme)+(theme.analytics?'<meta name="kynetra-counts" content="enabled">':'')+'</head>');
 const transitions=(common.ads||[]).flatMap(a=>[a.start,a.end]).map(Date.parse).filter(t=>t>Date.now()).map(t=>(t-Date.now())/1000);
 return {body:html,type:'text/html',status:200,ttl:home&&!Object.keys(input).some(k=>k!=='route')?Math.max(0,Math.floor(Math.min(Number(common.ttl),...transitions))-1):0};
}
