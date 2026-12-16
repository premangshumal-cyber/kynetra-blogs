import {discover,ranking} from './discovery/search.js';
import {parseIntent} from './discovery/intent.js';
import {problem as queryProblem} from './repository.js';
import {sprite,icon,hero,subjectSidebar,categories,examFilters,searchForm,closingSoon,noticeCard,descriptions,dateFormat,fmt,labels,documentKinds,isExamUpdate,deadline} from './portal-components.js';
import {noticeLinks} from './notice-actions.js';
import {eligibilityPanel,eligibilityForm} from './eligibility-panel.js';
import {examGroups} from './eligibility.js';
import {metadata,kinds,regions} from './academic.js';
import {listNotices,getNotice,termList,visible,subjectCounts,noticeFilters} from './opportunities.js';
import {shell,escape as e,banner} from './reader.js';
import {design,defaults} from './preferences.js';
import content from './content.bundle.cjs';
import {institutions,institutionPath,subjects,homeTitle,noticePath,categoryPath,parsePortal,filterPath,homeSchema,listSchema,noticeSchema} from './seo.js';

const headline='PhD admissions, research posts and government jobs in India';
const desc='Find the latest PhD admissions, JRF and research project vacancies, fellowships, central and state government jobs across India. Check official notification PDFs, eligibility and application deadlines.';
const path=noticePath;
const term=(n,k)=>(n.terms||[]).filter(t=>t.kind===k).map(t=>t.name).join(', ');
const href=filterPath;
const email=n=>'mailto:?subject='+encodeURIComponent(n.title)+'&body='+encodeURIComponent('https://kynetra.in'+path(n));
export function noticeActions(n,compact=false){
 const {official,pdf}=noticeLinks(n),cls=compact?'notice-actions compact':'notice-actions';
 const link=(url,label,primary=false)=>url?'<a class="notice-action'+(primary?' primary':'')+'" href="'+e(url)+'" rel="noopener">'+e(label)+'</a>':'<details class="notice-action missing"><summary>'+e(label)+'</summary><div role="status">Not available. '+(label.includes('PDF')?'No official PDF is attached to this notice. Please check the official website.':'No official website link is attached.')+'</div></details>';
 return '<div class="'+cls+'" aria-label="Notification actions">'+link(official,compact?'Official website':'Open official website',true)+link(pdf,compact?'Notification PDF':'Read the notification PDF')+'<a class="notice-action" href="'+e(email(n))+'">Email this</a></div>';
}

const commonSql="SELECT (SELECT live FROM appearance WHERE singleton=1) AS theme,(SELECT coalesce(jsonb_agg(document),'[]') FROM campaigns) AS ads";
const ttlSql=",least(60,extract(epoch FROM (date_trunc('day',now() AT TIME ZONE 'Asia/Kolkata')+interval '1 day') AT TIME ZONE 'Asia/Kolkata'-now()),coalesce((SELECT extract(epoch FROM min(publish_at)-now()) FROM opportunities WHERE state='published' AND publish_at>now()),60)) AS ttl";

export function frame(title,description,canonical,body,analytics,archive,schema,noindex=false,custom='',top='',detail=false){
 const sheet=detail?'notice-detail':'theme';
 const head=shell(title,description,canonical,'',schema).split('</head>')[0].replace('<link rel="stylesheet" href="/style.css">','<link rel="stylesheet" href="/assets/'+sheet+'.css"><link rel="stylesheet" href="/assets/'+sheet+'.interaction.css" media="print" data-kynetra-deferred><noscript><link rel="stylesheet" href="/assets/'+sheet+'.interaction.css"></noscript>');
 // Fetch the module in parallel with site.js only on narrow screens.
 const mobileHint='<link rel="preload" as="script" crossorigin href="/mobile-portal.js" media="screen and (max-width:767px)">';
 return head+mobileHint+(body.includes('id="subject-filter"')?'<script type="module" src="/subject-finder.js"></script>':'')+(body.includes('id="eligibility-form"')?'<script defer src="/eligibility-client.js"></script>':'')+(noindex?'<meta name="robots" content="noindex,follow">':'')+(custom?'<style>'+custom+'</style>':'')+(analytics?'<meta name="kynetra-counts" content="enabled">':'')+'</head><body data-portal'+(detail?' data-page="notice-detail"':'')+'>'+sprite+(detail?'<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="i-link" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M10 14l4-4M8 16l-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M16 8l1-1a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0"/></symbol><symbol id="i-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></symbol></svg>':'')+'<a class="skip" href="#main">Skip to content</a><header class="site"><div class="wrap"><a class="logo" href="/"><img src="/brand.svg" width="30" height="30" alt="Kynetra logo">Kynetra<small>Academic &amp; Careers</small></a><nav aria-label="Main"><a href="/notifications"'+(archive===false?' aria-current="page"':'')+'>Notifications</a><a href="/archive/"'+(archive?' aria-current="page"':'')+'>Archive</a><a href="/about"'+(canonical==='/about'?' aria-current="page"':'')+'>About</a></nav><button class="themebtn" id="theme" type="button">Dark mode</button></div></header><main id="main">'+top+'<div class="wrap">'+body+'</div></main><footer><div class="wrap"><span>© '+new Date().getFullYear()+' Kynetra Academic &amp; Careers</span><a href="/contact">Contact</a><a href="/feed.xml">RSS</a><a href="/accessibility">Accessibility</a><a href="/editorial-policy">Editorial policy</a><a href="/disclaimer">Disclaimer</a><a href="/advertising">Advertising</a><span class="r"><a href="/privacy">Privacy</a> and <a href="/terms">Terms</a></span></div></footer></body></html>';
}
export async function portal(db,route,input={},measure=false){
 if(input.q!=null&&(typeof input.q!=='string'||input.q.length>250))throw queryProblem(400,'Use up to 250 characters.');
 if(input.q && ['/search','/notifications'].includes(route)&&parseIntent(input.q).archive)route='/archive';
 const home=route==='/'&&!input.q&&!input.kind&&!input.subject&&!input.region&&!input.page,detail=route.startsWith('/notification/')||route.startsWith('/notice/'),archive=route==='/archive';
 const [{rows:[common]},terms,soon,schools]=await Promise.all([
 db.query(commonSql+ttlSql),
 detail?Promise.resolve([]):termList(db.query,true),
 detail||archive?Promise.resolve({rows:[]}):db.query("SELECT id,title,kind,closes::text FROM opportunities o WHERE "+visible+" AND state='published' AND kind NOT IN ('admit','merit') AND NOT (kind='exam' AND coalesce(metadata->>'exam_stage','application')<>'application') AND (opens IS NULL OR opens<=(now() AT TIME ZONE 'Asia/Kolkata')::date) AND closes BETWEEN (now() AT TIME ZONE 'Asia/Kolkata')::date AND (now() AT TIME ZONE 'Asia/Kolkata')::date+21 ORDER BY closes,publish_at DESC,id LIMIT 3"),detail?institutions(db.query):[]
 ]);
 const f=detail?{}:parsePortal(route,input,terms);
 const id=detail?(route.startsWith('/notification/')?route.slice(14):route.slice(-36)):null;
 let discovery;
 if(f.q){
  try{discovery=await discover(db.query,f,noticeFilters,measure&&design(common.theme||{}).analytics)}
  catch(err){if(err.httpStatus)throw err; /* Existing PostgreSQL search remains available. */}
 }
 const readListing=()=>Promise.all([detail?getNotice(db.query,id):listNotices(db.query,f),!detail&&['phd','project'].includes(f.kind)?subjectCounts(db.query,f):null]);
 const [record,facets]=await readListing().catch(err=>{
  if(!f[ranking]||err.httpStatus)throw err;
  delete f[ranking];discovery=undefined;
  return readListing();
 });
 const ads=(common.ads||[]).filter(a=>content.activeAd(a,Date.now())),theme=design(common.theme||{});
 let title=homeTitle,description=desc,canonical=route,schema,top='',body='';
 const above=banner(ads,'header')+banner(ads,'navigation');
 if(detail){
 const n=record,category=kinds[n.kind],org=term(n,'institution'),sub=term(n,'subject'),facts=[['Status',labels[n.status]],[documentKinds.includes(n.kind)?'Available from':'Applications opened',fmt(n.opens)],[documentKinds.includes(n.kind)?'Notice deadline':'Last date to apply',fmt(n.closes)],['State or UT',n.region||'All India'],['Subject / discovery categories',sub],['Other subjects / classification notes',n.metadata?.other_subjects],['Research specialisations (not eligibility requirements)',Array.isArray(n.metadata?.research_specialisations)?n.metadata.research_specialisations.join(', '):''],['Qualification',term(n,'qualification')],['Category',category],['Examination',n.metadata?.exam_name||examGroups[n.metadata?.exam_group]],['Notice type',isExamUpdate(n)?'Examination update':n.kind==='exam'?'Application notification':''],['Last updated',n.updated_at?dateFormat.format(new Date(n.updated_at)):'']];
 ({path:canonical,title,description}=metadata(n));
 const school=schools.find(s=>n.terms.some(t=>t.kind==='institution'&&t.id===s.id));
 facts.push(['Advertisement',n.metadata?.reference],['Last verified',fmt(n.metadata?.verified)],['Published',n.publish_at?dateFormat.format(new Date(n.publish_at)):'']);
 schema=noticeSchema(n,canonical);
 // Detail pages retain the original notice status and official links.
 const status=documentKinds.includes(n.kind)||isExamUpdate(n)?deadline(n):labels[n.status];
 top=hero('<nav class="crumb" aria-label="Breadcrumb"><a href="/notifications">Notifications</a><span class="sep" aria-hidden="true">/</span><a href="'+categoryPath(n.kind)+'">'+e(category)+'</a><span class="sep" aria-hidden="true">/</span><span class="cur" aria-current="page">'+e(n.title)+'</span></nav><div class="tags"><span class="tag'+(n.status==='archived'?' closed':'')+'">'+e(status)+'</span><span class="tag n">'+e(category)+'</span></div><h1>'+e(n.title)+'</h1><p class="org">'+(school?'<a href="'+institutionPath(school.name)+'">'+e(school.name)+'</a>':e(org||n.region||''))+'</p>',true);
 const links=noticeLinks(n);
 const applicationOpen=n.status==='open'&&!documentKinds.includes(n.kind)&&!isExamUpdate(n);
 const quickActions=n.closes&&applicationOpen?'<nav id="sticky-deadline" class="sticky-deadline" aria-label="Quick actions" hidden><span>Last date: '+e(fmt(n.closes))+' (IST)</span>'+(links.application?'<a class="btn" href="'+e(links.application)+'" rel="noopener">Apply officially</a>':links.official?'<a class="btn" href="'+e(links.official)+'" rel="noopener">Official website</a>':'')+(links.pdf?'<a class="btn alt" href="'+e(links.pdf)+'" rel="noopener">Read PDF</a>':'')+'</nav>':'';
 const eligibility=eligibilityPanel(n),contents='<nav class="on-this-page" aria-label="On this notice"><b>On this notice</b><div><a href="#about-h">About</a><a href="#key-facts">Key facts</a>'+(eligibility.includes('id="eligibility-criteria"')?'<a href="#eligibility-criteria">Eligibility criteria</a>':'')+'<a href="#rel-h">Related opportunities</a></div></nav>';
 const due=deadline(n),tone=n.status==='archived'?'closed':due==='Closes today'?'today':due==='1 day left'?'soon':n.status==='upcoming'?'mid':'';
 body+='<div class="art" data-notification="'+e(n.id)+'"><article>'+(n.closes?'<p class="deadline '+tone+'">'+icon('clock')+'<span><b>'+e(due)+'.</b><span>'+ (documentKinds.includes(n.kind)?'Notice deadline: ':'Last date to apply: ')+e(fmt(n.closes))+' (IST).</span></span></p>':'')+contents+'<section class="panel" aria-labelledby="about-h"><div class="panel-head"><span class="ico">'+icon('doc')+'</span><div><h2 id="about-h">About this notice</h2></div></div><div class="body">'+n.description.split(/\n\s*\n/).map(p=>'<p>'+e(p)+'</p>').join('')+'</div></section>'+banner(ads,'inline')+noticeActions(n).replace('class="notice-actions"','class="notice-actions detail"')+'<div class="acts extra">'+(n.metadata?.application&&n.metadata.application!==noticeLinks(n).official?'<a class="btn alt" href="'+e(n.metadata.application)+'" rel="external noopener">Official application page</a>':'')+(n.metadata?.amendment?'<a class="btn alt" href="'+e(n.metadata.amendment)+'">Official amendment</a>':'')+'</div>'+eligibility+eligibilityForm(n)+'</article><aside><div class="side"><h2 id="key-facts">Key facts</h2><dl>'+facts.filter(x=>x[1]).map(([k,v])=>'<div><dt>'+e(k)+'</dt><dd'+(k==='Status'?' class="pill'+(n.status==='archived'?' closed':'')+'"':'')+'>'+e(v)+'</dd></div>').join('')+'</dl></div><div class="side"><h2>Keep this</h2><div class="keep"><button class="btn alt" type="button" id="save-notice">Save for later</button></div></div>'+banner(ads,'sidebar');
 const related=await listNotices(db.query,{kind:n.kind,...(n.kind==='state'&&n.region?{region:n.region}:{})});const relatedRows=related.items.filter(x=>x.id!==n.id).slice(0,3);const topics=(n.terms||[]).filter(t=>t.kind==='subject'&&(n.kind==='phd'||n.kind==='project'));
 const chip=(url,label,ico)=>'<a href="'+e(url)+'">'+icon(ico)+e(label)+'</a>';
 body+='</aside></div><section class="panel related" aria-labelledby="rel-h"><div class="panel-head"><span class="ico">'+icon('link')+'</span><div><h2 id="rel-h">Related opportunities</h2><small>More notices like this one</small></div></div><h3>Explore by topic</h3><div class="topic-chips">'+topics.map(t=>chip(categoryPath(n.kind,t.name),t.name,'cap')).join('')+(n.region?chip(n.region==='All India'?categoryPath('central'):categoryPath('state',n.region),n.region+' government jobs','pin'):'')+chip(categoryPath(n.kind),category,'list')+'</div><h3>Similar notices <span class="count">'+relatedRows.length+'</span></h3><div class="similar-grid">'+relatedRows.map(x=>'<a class="sim-card" href="'+e(path(x))+'"><span class="sim-top"><span class="ico">'+icon('doc')+'</span><span class="sim-org">'+e(term(x,'institution'))+'</span></span><span class="sim-title">'+e(x.title)+'</span><span class="sim-more">View notice '+icon('chev')+'</span></a>').join('')+'</div></section><div class="spacer"></div>'+quickActions;
 }else{
 const ws=f.kind==='phd'||f.kind==='project',category=kinds[f.kind]||'All notifications',subName=f.subject_name||terms.find(t=>String(t.id)===String(f.subject))?.name||'';
 const facet=subName||(f.kind==='state'?f.region:f.kind==='exam'?examGroups[f.exam_group]:'')||'';const heading=route==='/search'?'Search notifications':archive?'Archived notifications':home?headline:category+(facet?' in '+facet:'');title=home?homeTitle:heading+(f.page&&Number(f.page)>1?' – Page '+Number(f.page):'')+' | Kynetra';description=home?desc:(heading+'. '+(descriptions[f.kind]||'Find closed notices and original official documents.')).slice(0,220);
 const subjectNames=[...new Set([...subjects,...terms.filter(t=>t.kind==='subject').map(t=>t.name)])].filter(s=>s!=='Others').sort((a,b)=>a.localeCompare(b)).concat('Others');
 const showSearch=!home||theme.sections.includes('search');
 top=hero('<h1>'+e(heading)+'</h1><p class="hero-sub">'+(archive?'Find closed notices and original official documents.':'Find open notices, check the last date, and read the official notification before you apply.')+'</p>'+(showSearch?searchForm(home?{...f,kind:''}:f,archive):''));
 if(!home||theme.sections.includes('featured'))body+=categories(f);
 if(!f.q&&(!home||theme.sections.includes('latest')))body+=closingSoon(soon.rows);
 body+='<div class="layout'+(ws?' withsub':'')+'" data-subject="'+e(subName)+'"'+(home?' data-home':'')+(ws?'':' data-subjects="'+e(JSON.stringify(subjectNames))+'"')+'>'+(ws?subjectSidebar(f,subName,subjectNames,facets):'')+'<section><div class="sechead"><h2>'+e(category+(subName?' in '+subName:''))+'</h2><span class="count">'+(facets?(subName?(facets.counts[subName]||0):facets.total):(record.total??(record.items.length+(record.more?'+':''))))+' notices'+(record.page>1?' · page '+record.page:'')+'</span></div>'+(f.q||!['phd','project','central','state'].includes(f.kind)?'<p class="secdesc">'+e(f.q?discovery?(discovery.semantic?(discovery.provider==='supabase'?'AI-assisted topic matches and notice text. Verify eligibility in the official notice. (Supabase preview)':'AI-assisted topic matches and notice text. Verify eligibility in the official notice.'):'Matches use notice text and filters. Verify eligibility in the official notice.'):'Results ranked by exact matches, alternate names and abbreviations, then related subjects. Related results are suggestions, not evidence of eligibility.':descriptions[f.kind]||'Browse official notifications.')+'</p>':'')+examFilters(f)+'<div class="list">'+(record.items.map(n=>noticeCard(n,!!f.q,noticeActions(n,true))).join('')||'<p class="empty">No notices match. <a href="'+(archive?'/archive/':'/notifications')+'">Clear the filters</a> or choose another subject or state.</p>')+'</div><nav class="pages" aria-label="Results pages">'+(record.page>1?'<a href="'+e(href(f,{page:record.page-1}))+'">Previous page</a>':'')+(record.more?'<a href="'+e(href(f,{page:record.page+1}))+'">Next page</a>':'')+'</nav></section></div>'+banner(ads,'feed');
 if(f.kind==='state'&&!archive)body+='<details class="side"><summary class="panel-pad">Browse government jobs by state or UT</summary><div class="linklist">'+regions.map(s=>'<a href="'+categoryPath('state',s)+'">'+e(s)+'</a>').join('')+'</div></details>';canonical=home?'/':href(f);schema=home?homeSchema():listSchema(heading,canonical,f.kind,facet,record.items);
 }
 const noindex=!detail&&(route==='/search'||['newest','closing'].includes(f.sort)||!!f.q||!!f.institution||!!f.qualification||!!f.category||!!f.recruitment_group||(!!f.exam_group&&f.kind!=='exam')||(!home&&!record.items.length)||(!!f.region&&f.kind!=='state')||(archive&&!!(f.kind||f.subject_name)));
 // Published non-default Studio preferences remain effective over the public defaults.
 const colours=(theme.accent!==defaults.accent?'--brand:'+theme.accent+';':'')+(theme.paper!==defaults.paper?'--bg:'+theme.paper+';':'');
 const type=(theme.articleSize!==defaults.articleSize?'font-size:'+theme.articleSize+'px;':'')+(theme.width!==defaults.width?'max-width:'+theme.width+'px;':'')+(theme.font!==defaults.font?'font-family:var(--sans);':'');
 const custom=(colours?`:root[data-theme="light"]{${colours}}@media(prefers-color-scheme:light){:root:not([data-theme="dark"]){${colours}}}`:'')+(type?`.art .body{${type}}`:'');
 const transitions=(common.ads||[]).flatMap(a=>[a.start,a.end]).map(Date.parse).filter(t=>t>Date.now()).map(t=>(t-Date.now())/1000);
 return {searchProvider:f.q?(discovery?.provider||'keyword'):undefined,body:frame(title,description,canonical,body+banner(ads,'mobile')+banner(ads,'footer'),theme.analytics&&!f.q,archive,schema,noindex,detail?'':custom,(above?'<div class="wrap">'+above+'</div>':'')+top,detail),type:'text/html',status:200,ttl:Math.max(0,Math.floor(Math.min(Number(common.ttl)||0,...transitions))-1)};
}
