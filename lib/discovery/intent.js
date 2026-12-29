import {regions} from '../academic.js';
import {evaluateEligibility} from '../eligibility.js';
import {normalizeSearch,searchPlan} from '../search-vocabulary.js';
import {concepts} from './model.js';

const translations=[
 ['কম্পিউটার বিজ্ঞান|कंप्यूटर विज्ञान|கணினி அறிவியல்','computer science'],['রসায়ন|रसायन विज्ञान|வேதியியல்','chemistry'],
 ['গণিত|गणित|கணிதம்','mathematics'],['জীবপ্রযুক্তি|जैव प्रौद्योगिकी','biotechnology'],['অর্থনীতি|अर्थशास्त्र','economics'],
 ['ইতিহাস|इतिहास','history'],['সমাজবিজ্ঞান|समाजशास्त्र','sociology'],['রাষ্ট্রবিজ্ঞান|राजनीति विज्ञान','political science'],
 ['কৃষি|कृषि','agriculture'],['জলবায়ু পরিবর্তন|जलवायु परिवर्तन','climate change'],
 ['ஆராய்ச்சி திட்டங்கள்','research projects'],['முனைவர் பட்டம்','phd'],
 ['સરકારી નોકરી|सरकारी नोकरी','government jobs'],['ભૂગોળ|भूगोल','geography'],

 ['পশ্চিমবঙ্গে|পশ্চিমবঙ্গ|पश्चिम बंगाल','west bengal'],['ভূগোলে|ভূগোল|भूगोल','geography'],
 ['পিএইচডি|पीएचडी','phd'],['গবেষণা প্রকল্প|शोध परियोजना|অনুসন্ধান|अनुसंधान|গবেষণা','research projects'],
 ['সরকারি চাকরি|सरकारी नौकरियां|सरकारी नौकरी|सरकारी नौकरियाँ','government jobs'],['চাকরি|नौकरी','jobs'],
 ['জলবিদ্যা|जल विज्ञान','hydrology'],['নদীর গতিবিদ্যা|নদীর আকৃতি|नदी आकृति विज्ञान','river morphology'],
 ['পরিবেশ বিজ্ঞান|पर्यावरण विज्ञान','environmental science'],['পদার্থবিদ্যা|भौतिकी','physics'],
 ['(?:জেআরএফ|jrf) ছাড়া|(?:जेआरएफ|jrf) के बिना','without jrf'],['(?:গেট|gate) ছাড়া|(?:गेट|gate) के बिना','without gate'],
 ['(?:নেট|net) ছাড়া|(?:नेट|net) के बिना','without net'],['করার সুযোগ',' '],
 ['এমএসসি|एमएससी','msc'],['জন্য|এর|में|के लिए|की|অবসর|সুযোগ|अवसर',' ']
];
const water=['river morphology','fluvial geomorphology','river dynamics','sediment transport','river hydraulics','watershed management','hydrology','river basin','river science','fluvial processes'];
export function parseIntent(raw){
 let s=raw.normalize('NFKC').toLowerCase().replace(/(\d),(?=\d)/g,'$1').replace(/\bph\.?\s*d\b/g,'phd').replace(/\b([mb])\.?\s*sc\b/g,'$1sc');
 for(const [pattern,term] of translations)s=s.replace(new RegExp(pattern,'gu'),' '+term+' ');
 s=s.replace(/\s+/g,' ').trim()
  .replace(/\bwithout (?:a )?(?:mandatory|required) (gate|net|jrf)\b/g,'without $1')
  .replace(/\bdoctoral\b/g,'phd')
  .replace(/\briver sediment transport\b/g,'sediment transport')
  .replace(/\bchirps or era5(?: data)?\b/g,'chirps or era5');
 const academicClosing=/\b(?:academic|faculty|teaching) (?:vacancies|posts?|jobs?|positions?)\b/.test(s)&&/\b(?:approaching deadlines?|closing soon|upcoming deadlines?)\b/.test(s);
 if(academicClosing)s=s.replace(/\b(?:academic|faculty|teaching) (?:vacancies|posts?|jobs?|positions?)\b|\b(?:approaching deadlines?|closing soon|upcoming deadlines?)\b/g,' ');
 const assistant=/\bresearch assistants?\b/.test(s);
 if(assistant)s=s.replace(/\bresearch assistants?\b/g,'research');
 const researchRequest=(assistant||/\bresearch (?:without|with|involving|positions?|fellowships?)\b/.test(s))&&!/\bphd\b/.test(s);
 const negative=[...s.matchAll(/\b(?:without|no) (?:a )?(jrf|gate|net|phd)\b/g)].map(x=>x[1]);
 s=s.replace(/\b(?:without|no) (?:a )?(jrf|gate|net|phd)\b/g,' ');
 const netOnly=/net.*phd admission(?: only)?|phd admission only.*net/.test(s);
 const professorNet=/net (?:qualified |qualification )?for assistant professor/.test(s);
 const degree=s.match(/\b(msc|bsc|mtech|btech|mba|bca|mca)\b/)?.[1];
 const pct=s.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)/)?.[1];
 const cgpa=s.match(/cgpa\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*cgpa/);
 const age=s.match(/\b(?:aged?|below|under)\s*(\d{1,2})\b(?: years)?/);
 const experience=s.match(/(\d+(?:\.\d+)?)\s*years?(?: of)? experience/);
 const payment=s.match(/(above|over|at least|minimum|below|under|more than)\s*(?:rs\.?|₹)?\s*(\d{4,7})/);
 const date=s.match(/(by|before|after|on)\s+(\d{4}-\d{2}-\d{2}|\d{1,2} [a-z]+ \d{4})/);
 const location=/\b(?:iit|university of|iim|nit) (?:delhi|goa|gujarat|kerala|punjab|tripura)\b/.test(s)?undefined:regions.find(r=>(' '+normalizeSearch(s)+' ').includes(' '+r.toLowerCase()+' '));
 const reservation=s.match(/\b(sc|st|obc|ews|pwd|general)\b/)?.[1];
 const jobs=/\b(?:govt|government|jobs?)\b/.test(s);
 const kind=academicClosing?['central','state','project']:jobs?['central','state']:researchRequest||/\b(?:projects?|research (?:posts?|opportunities|vacancies)|(?:jrf|srf) vacancies)\b/.test(s)?['project']:/\bphd\b/.test(s)?['phd']:null;
 const exams=[...new Set(s.match(/\b(?:gate|jrf|net)\b/g)||[])];
 const funded=/\bfellowships?\b/.test(s);
 const conflict=negative.some(x=>exams.includes(x))||!!(date&&!Number.isFinite(Date.parse(date[2])))||Number(pct)>100;
 for(const piece of [date?.[0],payment?.[0],age?.[0],experience?.[0],cgpa?.[0],location?.toLowerCase()])if(piece)s=s.replace(piece,' ');
 const topic=normalizeSearch(s.replace(/\d+(?:\.\d+)?\s*(?:%|percent)/g,' ').replace(/\b(?:but|involving|positions?|with|for|in|at|of|the|a|related to|opportunities|opportunity|phd|qualification|qualified|admissions?|only|graduates?|graduation|vacancies|govt|government|jobs?|projects?|research|posts?|accepting|marks|students?|gate|net|jrf|msc|bsc|mtech|btech|mba|bca|mca|indian?|fellowships?|salary|stipend|deadline|closing|applications?|experience|age|category|sc|st|obc|ews|pwd|general|archived|expired)\b/g,' '));
 const groups=searchPlan(topic).groups;
 if(topic==='chirps or era5')groups.splice(0,groups.length,{literal:topic,aliases:['chirps','era5'],related:[]});
 if(topic==='srf')groups[0].aliases.push('senior research fellow','senior research fellowship');
 if(topic==='associate'&&/\bproject associate\b/.test(s))groups.splice(0,groups.length,{literal:'project associate',aliases:['project associate'],related:[]});
 if(topic==='hydrology')groups[0].related=['hydrological modelling','hydrogeology','water resources','water security','watershed','river basin','river science','river hydraulics','fluvial geomorphology','runoff','rainfall','flood modelling'];
 if(water.includes(topic)&&topic!=='hydrology')groups.splice(0,groups.length,{literal:topic,aliases:[topic],related:water.filter(t=>t!==topic)});
 const mapped=concepts.includes(topic)?topic:concepts.find(x=>groups.length===1&&groups[0].aliases.includes(x));
 const profile=!!(degree||pct||age||experience||cgpa||negative.length||exams.length||reservation);
 return {topic,mapped,groups,kind,academicClosing,assistant,location,negative,exams,degree,pct,age,experience,cgpa,payment,date,netOnly,professorNet,reservation,profile,conflict,funded,
  archive:/\b(archived|expired)\b/.test(s),meaningful:!!(topic||profile||location||kind||date||payment||funded)};
}
const words=(text,term)=>(' '+text+' ').includes(' '+term+' ');
function checkPathways(config,p){
 if(!config?.verified||!config?.complete||!config.pathways?.length)return 'review';
 const answers=config.pathways.map(path=>({
  subject:p.degree&&p.mapped&&p.topic===p.mapped?p.topic:undefined,
  criteria:path.criteria.map(r=>{
   const label=r.label.toLowerCase(),unit=(r.unit||'').toLowerCase();
   if(r.type==='confirm'){
    // Complex alternatives, waivers and preferences are for the full checker.
    if(/\bor\b|\/|waiv|exempt|preferred|desirable|optional|not required/.test(label))return;
    if(p.negative.some(x=>new RegExp('^'+x+' (?:is )?(?:required|mandatory|qualified|valid)\\b').test(label)))return 'no';
   }
   if(r.type==='choice'&&/degree|qualification/.test(label)&&p.degree&&r.options.some(x=>x.toLowerCase().replaceAll('.','')===p.degree))return r.options.find(x=>x.toLowerCase().replaceAll('.','')===p.degree);
   if(!['minimum','maximum','range'].includes(r.type)||/waiv|relax|equivalent|\bor\b/.test(label)||p.reservation)return;
   if(/cgpa/.test(unit+' '+label)&&!/%|percent/.test(unit+' '+label))return p.cgpa?.[1]||p.cgpa?.[2];
   if(/%|percent/.test(unit+' '+label)&&!/cgpa|class|secondary|10th|12th/.test(label))return p.pct;
   if(/age\b/.test(label)&&/^age/.test(p.age?.[0]||'')&&/year/.test(unit))return p.age[1];
   if(/experience/.test(label)&&/year/.test(unit))return p.experience?.[1];
  })
 }));
 return evaluateEligibility(config,answers).status;
}
export function assess(row,p){
 if(p.conflict)return null;
 if(!row.exact_title&&(!p.meaningful||p.kind&&!p.kind.includes(row.kind)||p.location&&p.location!==row.region))return null;
 if(p.date){
  const due=new Date(p.date[2]).toISOString().slice(0,10);
  if(!row.closes||!({after:row.closes>due,before:row.closes<due,by:row.closes<=due,on:row.closes===due})[p.date[1]])return null;
 }
 const title=normalizeSearch(row.title),core=normalizeSearch(row.core),text=normalizeSearch(row.context);
 if(!row.exact_title&&p.academicClosing&&(!row.closes||!/\b(?:professors?|lecturers?|faculty|teaching fellows?)\b/.test(title)))return null;
 if(!row.exact_title&&p.assistant&&!/\bresearch assistants?\b/.test(title+' '+text))return null;
 const source=(row.context||'').toLowerCase(),all=core+' '+text;
 let support=0;
 if(p.funded&&/\b(?:jrf|srf|fellows?|fellowships?)\b/.test(title))support++;
 if(p.pct){
  const thresholds=[...source.matchAll(/\b(\d{2}(?:\.\d+)?)\s*%/g)].map(m=>Number(m[1]));
  if(thresholds.includes(Number(p.pct)))support++;
 }
 if(p.netOnly&&/net.{0,55}(?:category (?:3|iii)|categories 2 and 3|ph\.?d\.? admission only)/i.test(source))support++;
 if(p.professorNet&&/assistant professor/.test(source))support++;
 if(p.age&&/below|under/.test(p.age[0])){
  const limits=[...source.matchAll(/(?:upper age(?: limit)?|maximum age|age limit)\D{0,12}(\d{2})\b/g)].map(m=>Number(m[1]));
  if(limits.length&&Math.min(...limits)>=Number(p.age[1]))return null;
  if(limits.length)support++;
 }
 if(p.payment){
  const amounts=[...source.replaceAll(',','').matchAll(/(?:₹|rs\.?|inr)\s*(\d{4,7})\b/g)]
   .filter(m=>!/(?:application|registration|exam|course|tuition|processing) fee/.test(m.input.slice(Math.max(0,m.index-35),m.index+24)))
   .map(m=>Number(m[1]));
  const cut=Number(p.payment[2]);
  if(!amounts.some(n=>/below|under/.test(p.payment[1])?n<cut:/minimum|at least/.test(p.payment[1])?n>=cut:n>cut))return null;
 }else if(p.funded&&!/fellowship|stipend|assistantship|funded|\b(?:jrf|srf|research fellow)\b/.test(all))return null;
 if(p.degree&&!words(all.replace(/\b([mb]) sc\b/g,'$1sc'),p.degree)&&!(p.degree==='msc'&&/master s? (?:of|in) science|master of science/.test(all)))return null;
 for(const exam of p.exams)if(!words(all,exam)&&!(exam==='jrf'&&all.includes('junior research fellow')))return null;
 const eligibility=p.profile?checkPathways(row.eligibility,p):null;
 if(eligibility==='fail')return null;
 let caution=false;
 for(const exam of p.negative){
  const clause=new RegExp('(?:^|[.;\\n])\\s*(?:valid )?'+exam+' (?:is )?(?:strictly )?(?:mandatory|required|compulsory)(?:[.;\\n]|$)','i');
  if(clause.test(source))caution=true;
  if(new RegExp('\\b'+exam+' (?:is )?(?:optional|preferred|desirable|not mandatory|not required)\\b').test(source))support++;
 }
 const grades=p.groups.map(g=>words(title,g.literal)?6:words(core,g.literal)?5:g.aliases.some(x=>words(core,x))?4:g.aliases.some(x=>words(text,x))?3:g.related.some(x=>words(all,x))?1:0);
 const tagged=!!p.mapped&&row.subjects?.includes(p.mapped);
 // Broad calls can list dozens of subjects. Prefer a named topic in the
 // title while keeping an exact full title above all partial matches.
 const named=!!p.mapped&&words(title,p.mapped);
 const grade=row.exact_title?8:named?7.5:tagged?7:grades.length?Math.min(...grades):2;
 const evidence=row.page>0&&row.snippet;
 const lexical=Math.max(grade,evidence?(row.ocr?2:3):0);
 const semantic=Number(row.similarity||0);
 if(!lexical&&semantic<0.86)return null;
 const reason=row.exact_title?'Exact title':named?'Title match':evidence&&grade<=3?(row.ocr?'Possible PDF OCR match · page ':'Official PDF · page ')+row.page:tagged?'Subject match':grade>=5?'Direct match':grade===4?'Name / abbreviation match':grade===3?'Notice text match':grade===2?(support?'Matching notice text':p.location?'Location match':p.profile?'Related notice':'Matching filters'):grade===1?'Related subject match':'Related topic';
 return {id:row.id,revision:row.revision,lexical,semantic,support,reason,excerpt:evidence&&grade<=3?row.snippet:'',caution,
  verification:caution?'Possible mandatory requirement · verification required':p.profile?(eligibility==='pass'&&!caution&&!p.netOnly&&!p.reservation&&!p.negative.length&&!p.exams.length?'Potential match · verify eligibility':'Further eligibility verification required'):''};
}
export function fuse(rows){
 const order=(field)=>new Map(rows.filter(x=>x[field]>0).sort((a,b)=>b[field]-a[field]||a.id.localeCompare(b.id)).map((x,i)=>[x.id,1/(61+i)]));
 const lex=order('lexical'),semantic=order('semantic');
 for(const r of rows)r.score=(r.caution?-1:0)+(r.lexical===8?0.5:r.lexical===7.5?0.18:r.lexical===7?0.14:r.lexical>=4?0.1:r.lexical===3?0.035:0)+(r.support||0)*0.02+(lex.get(r.id)||0)+(semantic.get(r.id)||0);
 return rows.sort((a,b)=>b.score-a.score||b.lexical-a.lexical);
}
