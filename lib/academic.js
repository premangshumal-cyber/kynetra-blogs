export const brand = 'Kynetra Academic & Careers';
export const tagline = 'Discover Opportunities. Build Your Future.';
export const seoTitle = 'Kynetra – PhD Admissions, Research Projects and Government Jobs in India';
export const kinds = {phd:'PhD admissions',project:'Research projects',central:'Central government jobs',state:'State and UT government jobs'};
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
