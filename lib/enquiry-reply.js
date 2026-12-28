import {address,formatMail} from './mail-format.js';

// Reuse the recovered original email design. Only the operator's response is unfinished.
export const sender='support@kynetra.in';
export const zohoDrafts='https://mail.zoho.in/zm/#mail/folder/drafts';
export const replyMarker='[Write your response here]';
export const validEnquiryId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export function enquiryReply(id,doc){
 if(!validEnquiryId(id)||!address(doc?.email))throw Error('Choose an enquiry with a valid recipient.');
 const oneLine=(s,max)=>String(s||'').replace(/[\u0000-\u001f\u007f]+/g,' ').trim().slice(0,max);
 const name=oneLine(doc.name,90), original=oneLine(doc.subject,160);
 const subject='Re: '+original+' | Kynetra Academic & Careers ['+id+']';
 const d={ref:id,to:doc.email,from:sender,subject,greeting:name?'Dear '+name+',':'Hello,',body:replyMarker,signature:'Kynetra Support Team',disclaimer:true};
 const mail=formatMail(d);
 return {to:d.to,subject,...mail,mailto:'mailto:'+encodeURIComponent(d.to).replace('%40','@')+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(mail.text.replace(/\n/g,'\r\n'))};
}
