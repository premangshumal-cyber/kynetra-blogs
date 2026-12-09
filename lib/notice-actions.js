export function safeNoticeUrl(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}catch{return null}}
export function noticeLinks(n){
 const source=safeNoticeUrl(n.source_url),direct=source&&/\.pdf(?:$|[?#])/i.test(source);
 const application=safeNoticeUrl(n.application_url||n.metadata?.application);
 return {official:source&&!direct?source:application||(direct?new URL(source).origin+'/':null),pdf:/^[a-f0-9]{64}\.pdf$/.test(n.pdf||'')?'/api/media?id='+n.pdf:direct?source:null,application};
}
