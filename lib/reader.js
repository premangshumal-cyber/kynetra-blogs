import {brand} from './academic.js';
import {pages,publicDefaults,validPage} from './editorial.js';
import {mathHTML} from './math.js';
import {design,themeCSS} from './preferences.js';
import content from './content.bundle.cjs';
import {escape,banner,shell} from './reader-shell.js';
export {escape,banner,shell};
const plain=s=>String(s||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const path=a=>'/article/'+encodeURIComponent(a.slug);
const url=path=>'https://kynetra.in'+path;
const date=s=>s && Number.isFinite(Date.parse(s))?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(s)):'';
const enc=encodeURIComponent;
const types=['category','tag','author'];
export function decorate(a){
 let html=content.safeHtml(a.html),toc=[];
 const norm=s=>plain(s).toLocaleLowerCase().normalize('NFC');
 html=html.replace(/^(\s*)<h([1-6])(?:\s[^>]*)?>([\s\S]*?)<\/h\2>/i,(all,ws,l,title)=>norm(title)===norm(a.title)?'':all);
 html=html.replace(/<h([1-6])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi,(_,level,attrs,title)=>{
   const id='section-'+(toc.length+1),n=Math.min(6,Math.max(2,Number(level)));toc.push({id,title:plain(title)});return '<h'+n+(attrs||'')+' id="'+id+'">'+title+'</h'+n+'>';
 });
 html=html.replace(/<span data-equation="([^"]*)">[^<]*<\/span>/g,(_,tex)=>mathHTML(tex.replace(/&(amp|lt|gt|quot|#39);/g,(m,x)=>({amp:'&',lt:'<',gt:'>',quot:'"', '#39':"'"}[x]))));
 return {html,toc};
}
function entry(a){
 return '<article class="entry"><div class="meta"><a href="/category/'+enc(a.category)+'">'+escape(a.category)+'</a></div><h2><a href="'+path(a)+'">'+escape(a.title)+'</a></h2>'+(a.summary?'<p>'+escape(a.summary)+'</p>':'')+'<div class="byline">'+escape([a.author,date(a.publishedAt||a.updatedAt)].filter(Boolean).join(' · '))+'</div></article>';
}
const searchForm=q=>'<form class="search" action="/search" role="search"><label for="q">Search the journal</label><div><input type="search" id="q" name="q" value="'+escape(q)+'"><button>Search</button></div></form>';
export function reader({route,query='',articles=[],article,ads=[],redirect,appearance={},policy,comments=[],popular=[],noticePaths=[]}){
 const settings=design(appearance);
 const list=[...articles].sort((a,b)=>String(b.publishedAt||b.updatedAt).localeCompare(String(a.publishedAt||a.updatedAt)));
 const categories=[...new Set(list.map(a=>a.category).filter(Boolean))].sort();
 const sectionLinks=categories.map(c=>'<a href="/category/'+enc(c)+'">'+escape(c)+'</a>').join('');
 let title='Kynetra',desc='Educational articles from Kynetra Academic & Careers.',body='',schema,status=200,og='website';
 if(route==='/feed.xml'||route==='/sitemap.xml'){
  const xml=route==='/feed.xml'?'<rss version="2.0"><channel><title>Kynetra Academic &amp; Careers</title><link>https://kynetra.in</link><description>Published articles</description>'+list.map(a=>'<item><guid>'+url(path(a))+'</guid><title>'+escape(a.title)+'</title><link>'+url(path(a))+'</link><description>'+escape(a.summary)+'</description></item>').join('')+'</channel></rss>':'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['/','/notifications','/archive','/articles','/categories',...list.map(path),...noticePaths].map(p=>'<url><loc>'+escape(url(p))+'</loc></url>').join('')+'</urlset>';
  return {body:'<?xml version="1.0" encoding="UTF-8"?>'+xml,status:200,type:'application/xml'};
 }
 if(route==='/'){
  const lead=list.find(a=>a.featured)||list[0];
  body=banner(ads,'header')+'<div class="section-nav">'+sectionLinks+'</div>'+banner(ads,'navigation');
  if(lead){
   const others=list.filter(a=>a.id!==lead.id);
   const outline=others.length?[]:decorate(lead).toc.slice(0,4);
   const inside=outline.length?'<h2>Inside the article</h2>'+outline.map(h=>'<a href="'+path(lead)+'#'+h.id+'">'+h.title+'</a>').join(''):'<h2>In this edition</h2>'+[lead,...others].slice(0,4).map(a=>'<a href="'+path(a)+'"><small>'+escape(a.category)+'</small>'+escape(a.title)+'</a>').join('');
   const cover=content.assetUrl(lead.cover)?'<a class="lead-image" href="'+path(lead)+'"><img decoding="async" fetchpriority="high" src="'+escape(lead.cover)+'" alt="'+escape(lead.coverAlt)+'"></a>':'';

   if(settings.sections.includes('featured'))body+='<section class="front"><div class="lead">'+cover+'<div class="meta">Featured article</div><h1><a href="'+path(lead)+'">'+escape(lead.title)+'</a></h1><p class="dek">'+escape(lead.summary)+'</p><div class="byline">'+escape([lead.author,date(lead.publishedAt||lead.updatedAt)].filter(Boolean).join(' · '))+'</div><a class="read" href="'+path(lead)+'">Read article <span aria-hidden="true">→</span></a></div><aside class="contents">'+inside+'</aside></section>';
   if(settings.sections.includes('latest')&&(others.length||!settings.sections.includes('featured')))body+='<h2 class="section-title">Latest articles</h2><div class="entries">'+(settings.sections.includes('featured')?others:list).slice(0,12).map(entry).join('')+'</div>';
  }else body+='<h1>The journal</h1><p>There are no published articles yet.</p>';
  if(popular.length)body+='<h2 class="section-title">Most read in the last 30 days</h2>'+popular.map(entry).join('');
  body+=banner(ads,'feed')+(settings.sections.includes('search')?searchForm(''):'');
 }else if(route.startsWith('/article/')){
  if(!article && redirect)return {status:308,location:path(redirect)};
  if(!article){status=404;title='Article unavailable';body='<h1>Article unavailable</h1><p><a href="/articles">Browse published articles</a></p>'}
  else{
   const a=article;title=a.seoTitle||a.title;desc=a.seoDescription||a.summary;og='article';
   const cover=content.assetUrl(a.cover)?'<figure class="story-cover"><img decoding="async" fetchpriority="high" src="'+escape(a.cover)+'" alt="'+escape(a.coverAlt)+'"></figure>':'';
   const {html,toc}=decorate(a),index=list.findIndex(x=>x.id===a.id);
   const inline=banner(ads,'inline');
   // Place section advertising at a top-level boundary to preserve tables and lists.
   const segments=html.split(/(?=<h[2-6]\b)/);const mid=segments.length>1?Math.ceil(segments.length/2):segments.length;
   const articleBody=segments.slice(0,mid).join('')+inline+segments.slice(mid).join('');
   body='<progress id="reading" max="100" value="0" aria-label="Reading progress"></progress><span class="experience-sr-only" id="reading-milestone" aria-live="polite"></span>'+banner(ads,'before')+'<article class="story" data-story="'+escape(a.id)+'"><header class="story-head"><a class="meta" href="/category/'+enc(a.category)+'">'+escape(a.category)+'</a><h1>'+escape(a.title)+'</h1>'+(a.summary?'<p class="dek">'+escape(a.summary)+'</p>':'')+'<div class="byline">'+(a.author?'<a href="/author/'+enc(a.author)+'">'+escape(a.author)+'</a> · ':'')+escape(date(a.publishedAt||a.updatedAt))+' · '+(Number(a.readingMinutes)||Math.max(1,Math.ceil(plain(html).split(/\s+/).length/220)))+' min read</div>'+(a.publishedAt&&date(a.publishedAt)!==date(a.updatedAt)?'<small>Updated '+date(a.updatedAt)+'</small>':'')+'</header>'+cover+banner(ads,'title')+'<div class="reading-grid"><aside class="story-tools">'+(settings.showContents&&toc.length?'<details><summary>Contents</summary><ol>'+toc.map(h=>'<li><a href="#'+h.id+'">'+h.title+'</a></li>').join('')+'</ol></details>':'')+'<button id="bookmark">Bookmark</button><button id="share">Copy link</button><button id="print">Print or save PDF</button><span role="status" id="notice"></span></aside><div class="article" id="body">'+articleBody+'</div></div>'+banner(ads,'sidebar')+'</article>'+banner(ads,'after');
   if(content.attachment(a.originalPdf,'pdf'))body+='<p><a class="read" target="_blank" rel="noopener" href="'+escape(a.originalPdf)+'">Open original-layout PDF</a></p>';
   if(settings.comments)body+='<section class="comments"><h2>Reader comments</h2>'+comments.map(c=>'<p><strong>'+escape(c.display_name)+'</strong><br>'+escape(c.message)+'</p>').join('')+'<form id="comment-form"><label>Name<input name="name" required maxlength="80"></label><label>Comment<textarea name="message" required maxlength="2000"></textarea></label><button>Submit for review</button><span role="status"></span></form></section>';
   if(a.tags?.length)body+='<div class="section-nav">'+a.tags.map(t=>'<a href="/tag/'+enc(t)+'">'+escape(t)+'</a>').join('')+'</div>';
   const related=[list[index-1],list[index+1]].filter(Boolean);if(related.length)body+='<h2 class="section-title">More from the journal</h2>'+related.map(entry).join('');
   schema={'@context':'https://schema.org','@type':'BlogPosting',headline:a.title,description:desc,url:url(path(a)),datePublished:a.publishedAt||a.updatedAt,dateModified:a.updatedAt,...(a.author?{author:{'@type':'Person',name:a.author}}:{})};
  }
 }else if(['/articles','/search','/categories'].includes(route)||types.some(t=>route.startsWith('/'+t+'/'))){
  const [kind,key]=route.slice(1).split('/');let filtered=list;
  title=kind==='categories'?'Sections':kind==='search'?'Search':key?decodeURIComponent(key):'All articles';
  if(key)filtered=list.filter(a=>kind==='tag'?a.tags?.includes(title):a[kind]===title);
  if(kind==='search'&&query)filtered=list.filter(a=>[a.title,a.category,a.author,a.summary,...(a.tags||[])].join(' ').toLowerCase().includes(query.toLowerCase()));
  if(key&&!filtered.length)status=404;
  body='<h1 class="page-title">'+escape(title)+'</h1>'+(kind==='articles'?'<div class="section-nav"><a href="/categories">Browse sections</a><a href="/search">Search articles</a></div>':kind==='search'?searchForm(query):'')+(kind==='categories'?'<div class="section-nav">'+sectionLinks+'</div>':'<div class="entries">'+(filtered.map(entry).join('')||'<p>No matching articles.</p>')+'</div>')+banner(ads,kind==='search'?'search':'category');
 }else if(validPage(route.slice(1))&&(policy||publicDefaults.has(route.slice(1)))){
  const key=route.slice(1);title=policy?.title||pages[key][0];body='<h1 class="page-title">'+escape(title)+'</h1><div class="article">'+(policy?.body||pages[key][1]).split(/\n+/).filter(Boolean).map(p=>'<p>'+escape(p)+'</p>').join('')+'</div>';
 }else{status=404;title='Page unavailable';body='<h1>Page unavailable</h1><p><a href="/">Return to Kynetra</a></p>'}
 return {body:shell(title==='Kynetra'?brand:title.endsWith(brand)?title:title+' | '+brand,desc,route,body+banner(ads,'mobile')+banner(ads,'footer'),schema,og).replace('</head>',themeCSS(settings)+(settings.analytics?'<meta name="kynetra-counts" content="enabled">':'')+'</head>'),status,type:'text/html'};
}

