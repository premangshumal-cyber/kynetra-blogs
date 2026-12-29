import {recruitmentGroups} from './opportunities.js';
import {escape as e} from './reader.js';
import {kinds,regions} from './academic.js';
import {examGroups} from './eligibility.js';
import {filterPath,noticePath} from './seo.js';

export const sprite = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="i-cap" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5"/><path d="M22 9v6"/></symbol>
<symbol id="i-flask" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3"/><path d="M7.5 15h9"/></symbol>
<symbol id="i-landmark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-5 9 5"/><path d="M5 9v9M9.5 9v9M14.5 9v9M19 9v9"/><path d="M3 21h18M4 18h16"/></symbol>
<symbol id="i-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M8.5 13l2.5 2.5L15.500 11"/></symbol>
<symbol id="i-card" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.500 1.700-2.200 3-2.200s2.400.7 3 2.200M15 10h3M15 13.500h3"/></symbol>
<symbol id="i-list" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h12M8 12h12M8 20h12"/><path d="M3.500 4.500l1 1 2-2M3.500 12.500l1 1 2-2M3.500 20.500l1 1 2-2"/></symbol>
<symbol id="i-clock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
<symbol id="i-filter" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></symbol>
<symbol id="i-info" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></symbol>
</defs></svg>`;
export const descriptions={phd:'Doctoral programmes and fellowships open for application at Indian institutes and universities.',project:'Project-based posts such as research associate and fellowship positions, sorted by subject.',central:'Recruitment by ministries, councils and other central bodies.',state:'Recruitment by state and Union Territory departments and commissions.',exam:'GATE, UGC NET, CSIR NET, CUET UG, CUET PG and other entrance or eligibility examinations.',admit:'Official admit cards, hall tickets and exam-city notices. Check the original download instructions.',merit:'Official merit lists, selection lists, counselling lists and results. Check the institution’s published list.'};
export const dateFormat=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const dayFormat=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Kolkata'});
export const fmt=s=>s?dateFormat.format(new Date(s+'T00:00:00Z')):'';
const days=s=>s?Math.round((Date.parse(s+'T00:00:00Z')-Date.parse(dayFormat.format(new Date())+'T00:00:00Z'))/864e5):null;
export const labels={upcoming:'Opening soon',open:'Open',archived:'Closed'};
export const documentKinds=['admit','merit'];
export const isExamUpdate=n=>n.kind==='exam'&&['schedule','information','answer-key','scorecard'].includes(n.exam_stage||n.metadata?.exam_stage);
export const deadline=n=>isExamUpdate(n)?'Exam update':documentKinds.includes(n.kind)?n.status==='archived'?'Archived':n.status==='upcoming'?'Upcoming release':'Released':n.status==='upcoming'?'Opening soon':n.status==='archived'?'Closed':!n.closes?'No closing date':days(n.closes)===0?'Closes today':days(n.closes)===1?'1 day left':days(n.closes)+' days left';

const option=(v,label,current)=>'<option value="'+e(v)+'"'+(String(v)===String(current??'')?' selected':'')+'>'+e(label)+'</option>';

export const icon = name => `<svg aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
const examples=['PhD in Geography without JRF','Research projects related to river morphology','Government jobs for MSc graduates','Hydrology projects without GATE','PhD opportunities in West Bengal'];
export function searchForm(f={}, archive=false) {
  const options = (entries, current) => entries.map(([key,label]) => option(key,label,current)).join('');
  return `<div class="searchbar"><form class="search" action="${archive ? '/archive' : '/notifications'}" role="search">
    <select name="kind" aria-label="Search category">${option('','All notifications',f.kind)}${options(Object.entries(kinds),f.kind)}</select>
    ${['subject_name','institution','qualification','category','sort','exam_group','recruitment_group'].filter(k=>f[k]).map(k=>`<input type="hidden" name="${k}" value="${e(f[k])}">`).join('')}
    <input type="search" maxlength="250" name="q"  aria-label="Search notifications" placeholder="Search by subject, institute, qualification or research topic" value="${e(f.q)}">
    <select name="region" aria-label="State or UT">${option('','All states and UTs',f.region)}${regions.map(r=>option(r,r,f.region)).join('')}</select>
    <button type="submit" class="btn ai-search" aria-label="AI Search">
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
       <path d="M11.8 3.8A7.6 7.6 0 1 0 18 11.5M16 16l5.5 5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
       <path fill="currentColor" d="M17.8.4c.7 4 1.6 5 5.8 5.8-4.2.8-5.1 1.8-5.8 5.8-.8-4-1.7-5-5.8-5.8 4.1-.8 5-1.8 5.8-5.8ZM9.6 8l1.2 3.1 3.1 1.2-3.1 1.2-1.2 3.1-1.2-3.1-3.1-1.2 3.1-1.2Z"/>
      </svg><span>AI Search</span></button></form></div>
    <div class="discovery-examples">
     <div class="discovery-heading"><strong><b class="ai-mobile-label">AI Search</b>Try an example</strong><span>Topics &amp; keywords</span></div>
     <div class="discovery-links" role="group" aria-label="Example searches">${examples.map(q=>`<a data-example href="${e(filterPath(f,{q,page:''}))}">${e(q)}</a>`).join('')}</div>
    </div>`;
}
export function hero(content, slim=false) {
  return `<div class="hero${slim?' slim':''}"><div class="wrap">${content}</div></div>`;
}
export function categories(f) {
  const icons={phd:'cap',project:'flask',central:'landmark',state:'pin',exam:'check',admit:'card',merit:'list'};
  const card = k => {
    const url=filterPath(f,{kind:k,subject:'',subject_name:'',exam_group:'',recruitment_group:'',page:''});
    return `<a class="cat" href="${e(url)}" title="${e(descriptions[k])}"${k===f.kind?' aria-current="page"':''}><span class="cat-ico">${icon(icons[k])}</span><span class="cat-txt"><b>${e(kinds[k])}</b></span></a>`;
  };
  const group=(name,keys)=>`<div class="group"><h2>${name}</h2><div class="cats c${keys.length}">${keys.map(card).join('')}</div></div>`;
  return `<nav class="browse" aria-label="Opportunity categories">${group('Jobs and research',['phd','project','central','state'])}${group('Exams and results',['exam','admit','merit'])}</nav>`;
}
export function examFilters(f) {
  if (recruitmentGroups[f.kind]) {
    const links=['',...Object.keys(recruitmentGroups[f.kind])].map(k=>`<a href="${e(filterPath(f,{recruitment_group:k,exam_group:'',page:''}))}"${(f.recruitment_group||'')===k?' aria-current="page"':''}>${e(recruitmentGroups[f.kind][k]||'All opportunities')}</a>`);
    return `<nav class="exam-facets" aria-label="Recruitment category filters"><span class="facet-label">${icon('filter')} Recruitment category</span>${links.join('')}</nav>`;
  }
  if (!['exam','admit','merit'].includes(f.kind)) return '';
  const all=['exam','admit','merit'].includes(f.kind)?'All examinations':'All opportunities';
  const links=['',...Object.keys(examGroups)].map(k=>`<a href="${e(filterPath(f,{exam_group:k,page:''}))}"${(f.exam_group||'')===k?' aria-current="page"':''}>${e(examGroups[k]||all)}</a>`);
  return `<nav class="exam-facets" aria-label="Examination filters"><span class="facet-label">${icon('filter')} Examination</span>${links.join('')}</nav>`;
}
export function urgency(n) {
  if(n.status!=='open'||!n.closes||documentKinds.includes(n.kind)||isExamUpdate(n)) return 'neutral';
  const remaining=days(n.closes);
  if(remaining<0) return 'neutral';
  if(remaining===0) return 'today';
  if(remaining<=7) return 'soon';
  return remaining<=21?'mid':'later';
}
export function closingSoon(rows) {
  if(!rows.length) return '';
  const cards=rows.map(record=>{
    const n={...record,status:'open'};
    return `<a class="soon-card" data-urgency="${urgency(n)}" href="${e(noticePath(n))}"><span class="soon-meta"><span class="soon-cat">${e(kinds[n.kind])}</span><span class="soon-status">${e(deadline(n))}</span></span><span class="soon-title">${e(n.title)}</span><span class="soon-date">Last date: ${e(fmt(n.closes))} (IST)</span></a>`;
  });
  return `<section class="soon" aria-labelledby="closing-heading"><div class="soon-head"><h2 id="closing-heading">${icon('clock')}Closing soon</h2><small>Nearest application deadlines across all categories</small></div><div class="soon-grid">${cards.join('')}</div></section>`;
}
function subjectChips(n) {
  const subjects=(n.terms||[]).filter(t=>t.kind==='subject');
  if(!subjects.length) return '';
  const chip=t=>`<span class="chip">${e(t.name)}</span>`;
  const rest=subjects.slice(4),id='subjects-'+e(n.id);
  return `<div class="subs"><span class="sub-label">Subjects</span>${subjects.slice(0,4).map(chip).join('')}${rest.length?`<span class="extra-subjects" id="${id}">${rest.map(chip).join('')}</span><button type="button" class="chip more" aria-controls="${id}" aria-expanded="true" data-extra="${rest.length}" hidden>Show fewer</button>`:''}</div>`;
}
export function noticeCard(n,showMatch,actions) {
  const level=urgency(n),state=level==='soon'?'week':level,label=deadline(n);
  const parts=n.closes?fmt(n.closes).split(' '):[];
  const tile=`<div class="d ${state}">${parts.length?`<span class="dl">${documentKinds.includes(n.kind)||isExamUpdate(n)?'Notice deadline':'Last date'}</span><span class="dd">${e(parts[0])}</span><span class="dm">${e(parts.slice(1).join(' '))}</span>`:''}<b>${e(label)}</b></div>`;
  const org=(n.terms||[]).filter(t=>t.kind==='institution').map(t=>t.name).join(', ');
  const match={direct:'Direct match',alias:'Name / abbreviation match',text:'Notice text match',related:'Related subject match'};
  return `<div class="notice-entry ${state}" data-notice-card data-kind="${e(n.kind)}"><div class="row">${tile}<div class="body-col"><a class="t" href="${e(noticePath(n))}">${e(n.title)}</a>${showMatch&&n.search_match?`<span class="search-match-label">${e(n.discovery?.reason||match[n.search_match]||'Match')}</span>`:''}${n.discovery?.verification?`<small class="discovery-note">${e(n.discovery.verification)}</small>`:''}${n.discovery?.excerpt?`<details class="discovery-note"><summary>Read PDF excerpt</summary><p>${e(n.discovery.excerpt)}</p></details>`:''}${org?`<span class="o">${e(org)}</span>`:''}<div class="m"><span class="place">${icon('pin')}${e(n.region||'All India')}</span>${subjectChips(n)}</div></div></div>${actions}</div>`;
}

export function subjectSidebar(filters, selected, names, facets) {
  const links=['',...names].map(name=>{
    const count=name?(facets.counts[name]||0):facets.total;
    const url=filterPath(filters,{subject:'',subject_name:name,page:''});
    return `<li${name==='Others'?' class="sep"':''}><a href="${e(url)}"${name===selected?' aria-current="true"':''}${count===0?' class="zero"':''}><span class="subject-name">${e(name||'All subjects')}</span><span class="subject-count" aria-label="${count} notifications">${count}</span><small class="subject-match-label" hidden></small></a></li>`;
  });
  return `<details class="subj" open><summary>Subject <span>${e(selected||'All subjects')}</span></summary><div class="in">
    <input type="search" id="subject-filter" placeholder="Find a subject" aria-label="Find a subject">
    <small class="count-note">Matching notices, not individual seats or posts · one notice can cover several subjects</small>
    <p id="subject-search-status" class="count-note" role="status" aria-live="polite" hidden></p>
    <ul id="subject-links">${links.join('')}</ul></div></details>`;
}
