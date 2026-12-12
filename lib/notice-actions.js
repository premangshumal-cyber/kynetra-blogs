export function safeNoticeUrl(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}catch{return null}}
export function attachedPdfUrl(value) {
 if (/^[a-f0-9]{64}\.pdf$/.test(value || '')) return '/api/media?id=' + value;
 const url = safeNoticeUrl(value);
 return url && /\.pdf$/i.test(new URL(url).pathname) ? url : null;
}
export function noticeLinks(n){
 const source=safeNoticeUrl(n.source_url),direct=source&&/\.pdf(?:$|[?#])/i.test(source);
 const application=safeNoticeUrl(n.application_url||n.metadata?.application);
 return {official:source&&!direct?source:application||(direct?new URL(source).origin+'/':null),pdf:attachedPdfUrl(n.pdf)||(direct?source:null),application};
}
