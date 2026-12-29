export function safeNoticeUrl(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}catch{return null}}
// A verified official C-DAC document wrapper serves PDF bytes even when its
// pathname is an ASPX endpoint. Restrict this exception to that exact host,
// route and relative PDF parameter; never infer PDF from arbitrary query text.
export function isOfficialPdfSource(value){
 const safe=safeNoticeUrl(value);if(!safe)return false;
 if(/\.pdf(?:$|[?#])/i.test(safe))return true;
 const u=new URL(safe),file=u.searchParams.get('dynamicid');
 return u.protocol==='https:'&&!u.port&&['www.cdac.in','cdac.in'].includes(u.hostname)&&u.pathname.toLowerCase()==='/index.aspx'&&u.searchParams.get('id')==='acts_photo'&&typeof file==='string'&&/^PDF\/[A-Za-z0-9 _.-]+\.pdf$/i.test(file)&&!file.includes('..');
}
export function noticeLinks(n){
 const source=safeNoticeUrl(n.source_url),direct=source&&isOfficialPdfSource(source);
 const application=safeNoticeUrl(n.application_url||n.metadata?.application);
 return {official:source&&!direct?source:application||(direct?new URL(source).origin+'/':null),pdf:/^[a-f0-9]{64}\.pdf$/.test(n.pdf||'')?'/api/media?id='+n.pdf:direct?source:null,application};
}
