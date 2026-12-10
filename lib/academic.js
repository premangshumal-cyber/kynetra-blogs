export const brand = 'Kynetra Academic & Careers';
export const tagline = 'Discover Opportunities. Build Your Future.';
export const seoTitle = 'Kynetra – PhD Admissions, Research Projects and Government Jobs in India';
export const kinds = {phd:'PhD admissions',project:'Research projects',central:'Central government jobs',state:'State and UT government jobs',exam:'Entrance & eligibility exams',admit:'Admit cards',merit:'Merit lists & results'};
export const termKinds = ['subject','institution','qualification','category'];
export const regions = ['Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal'];
export const slugify=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
export const noticePath=n=>'/notice/'+(slugify(n.title).slice(0,100).replace(/-$/,'')||'notification')+'-'+(n.id||'{id}')+'/';
export function metadata(n){
 const date=n.closes?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(n.closes+'T00:00:00Z')):'';
 const title=n.metadata?.title||n.title+(date?' – Last Date '+date:'')+' | Kynetra';
 const description=n.metadata?.description||(n.description||n.title||'').replace(/\s+/g,' ').trim().slice(0,220);
 return {title,description,path:noticePath(n)};
}

// Keep the preview and the public JSON-LD eligibility checks identical.
export function jobFacts(n){
 const description=n.description||'';
 const posted=description.match(/^Original posting date:[ \t]*(\d{4}-\d{2}-\d{2})[ \t]*$/mi)?.[1];
 const city=description.match(/^Job location:[ \t]*([^\n\r]+)$/mi)?.[1]?.trim();
 const employers=(n.terms||[]).filter(t=>t.kind==='institution');
 const single=/^Single job posting:[ \t]*yes[ \t]*$/mi.test(description);
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
 const valid=posted&&Number.isFinite(Date.parse(posted))&&new Date(posted).toISOString().slice(0,10)===posted&&posted<=today&&posted<=n.closes;
 const missing=[
  [n.status==='open'&&(!n.opens||n.opens<=today),'open application window'],
  [n.closes&&n.closes>=today,'current closing date'],
  [n.region,'state or UT'],[city,'Job location'],[employers.length===1,'one institution'],
  [single,'Single job posting: yes'],[valid,'Original posting date (YYYY-MM-DD)'],[n.source_url,'official URL']
 ].filter(([ok])=>!ok).map(([,name])=>name);
 return {posted,city,employers,missing,eligible:['project','central','state'].includes(n.kind)&&!missing.length};
}
