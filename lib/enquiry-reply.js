// Shared by Studio and the Zoho draft handler. Never quote the incoming message.
export const brand='Kynetra Academic & Careers';
export const sender='support@kynetra.in';
export const tagline='Discover Opportunities. Build Your Future.';
export const thanks='Thank you for contacting Kynetra Academic & Careers.';
export const closing='If you need further assistance, please reply to this email with your enquiry reference.';
export const team='Kynetra Support Team';
export const notice='Kynetra is an independent information platform. Please verify eligibility, deadlines and application details in the official notification.';
const line=value=>String(value??'').toWellFormed().replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]+/gu,' ').replace(/\s+/gu,' ').trim();
const yearIST=date=>new Date(new Date(date).getTime()+19800000).getUTCFullYear();

export function enquiryReply({id,created_at,document:d},now=Date.now()){
 const to=String(d.email??'').trim();
 if(!/^[A-Za-z0-9_+.'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(to)||to.length>254||to.includes('..')||/^\.|\.@/.test(to))return null;
 const year=yearIST(created_at);
 if(!year||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(id))return null;
 const ref='KYN-'+year+'-'+id.replaceAll('-','').toUpperCase();
 const name=line(d.name)||'Reader';
 const topic=line(d.subject).replace(/^(?:re\s*:\s*)+/i,'')||'Your enquiry';
 const copyright='© '+yearIST(now)+' '+brand+'. All rights reserved.';
 return {to,ref,name,topic,copyright,subject:'Re: '+topic+' | '+brand+' ['+ref+']'};
}

export function desktopLink(reply){
 const {to,ref,name,topic,copyright,subject}=reply;
 const address='mailto:'+encodeURIComponent(to).replace('%40','@');
 const body=[brand,tagline,'','Enquiry reference: '+ref,'','Dear '+name+',','',thanks,'','','',closing,'',
  'Warm regards,',team,brand,sender+' | https://kynetra.in/','',notice,'https://kynetra.in/contact | https://kynetra.in/privacy',copyright];
 const link=(title,lines)=>address+'?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(lines.join('\r\n'));
 const full=link(subject,body);
 if(full.length<=2000)return full;
 // Keep the complete address and reference even for long multibyte form entries.
 const shortName=Array.from(name).slice(0,38).join('').trim();
 const compact=[brand,'Enquiry reference: '+ref,'','Dear '+(shortName===name?name:'Reader')+',','',thanks,'','','',closing,'',
  'Warm regards,',team,sender+' | https://kynetra.in/','',notice,'https://kynetra.in/contact | https://kynetra.in/privacy',copyright];
 const chars=Array.from(topic);
 let href=link(subject,compact);
 while(href.length>2000&&chars.length){
  chars.pop();
  href=link('Re: '+chars.join('').trimEnd()+'… ['+ref+']',compact);
 }
 return href;
}
