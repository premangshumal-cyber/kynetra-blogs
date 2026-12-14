export const states=['Unread','Open','In progress','Awaiting reply','Awaiting user response','Replied','Resolved','Spam','Trash'];
export const categories=['Incorrect notification','Missing notification','Eligibility enquiry','PhD admission enquiry','Research project enquiry','Government job enquiry','Examination enquiry','Advertisement enquiry','Technical issue','Feedback and suggestions','General enquiry'];
export const address=s=>typeof s==='string'&&s.length<=254&&/^[A-Za-z0-9_+.-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(s)&&!s.includes('..')&&!/^\.|\.@/.test(s);
export const safeURL=s=>{
 try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}
};
export const ist=(date,clock=true)=>new Date(date).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',...(clock?{timeStyle:'short'}:{})})+(clock?' IST':'');
export const brand='Kynetra Academic & Careers';
// Keep stable IDs for saved preferences created before review flags existed.
const reviewedIds=new Set(['t2','t19','t20','t21']);
export const requiresReview=t=>Boolean(t.confirm)||reviewedIds.has(t.id);
export const library=[
 ['General enquiry','We appreciate your interest in our platform.\n\n{{Your response}}\n\nPlease let us know if you need clarification.'],
 ['Incorrect notification','Thank you for bringing **{{Notification Title}}** to our attention. We will check the details against the official notification and make any necessary corrections. We appreciate your help in keeping Kynetra accurate.','Editorial'],
 ['Correction completed','We have reviewed and corrected **{{Notification Title}}**.\n\n**Correction details**\n{{Verified correction}}\n\n[View updated notification]({{Notification URL}})\n\nThank you for helping us improve this listing.','Editorial',true],
 ['Additional information required','To help us investigate, please share the following where available.\n\n- Institution or organisation\n- Notification title and Kynetra link\n- Description of the issue\n- Official notice or screenshot\n\nPlease avoid sharing passwords, banking details or sensitive identity documents. We can review the issue once we receive these details.'],
 ['Eligibility enquiry','Thank you for your interest in **{{Notification Title}}**.\n\n{{Eligibility explanation}}\n\nThe institution or recruiting organisation makes the final eligibility decision. Please review the [official notification]({{Official URL}}) before applying.','Academic Support'],
 ['New opportunity submission','We have received your submission regarding **{{Notification Title}}**. We will review the official sources. Publication depends on verification, relevance and our editorial requirements. Thank you for contributing.','Editorial'],
 ['Advertisement enquiry','To help us evaluate your advertising enquiry, please share the following.\n\n- Organisation and official website\n- Campaign objective and target audience\n- Preferred placement\n- Start date and duration\n\nAfter review, we can provide information on available placements and applicable conditions.','Advertising'],
 ['Technical issue','Please share the affected page URL, your device, browser and a short description of what happened. A screenshot with sensitive information concealed may help us investigate. Thank you for your patience.','Technical Support'],
 ['Feedback acknowledgement','Thank you for taking the time to share your experience. Your feedback helps us identify where Kynetra can be clearer and easier to use.'],
 ['Suggestion received','We appreciate your suggestion. We will consider it when reviewing improvements to the platform.'],
 ['Application deadline enquiry','The deadline listed in the official notice is {{Deadline and time zone}}. Please check the [official source]({{Official URL}}) for extensions before submitting.'],
 ['Missing notification','Please share the institution, notice title and official link. Our editorial team will review the listing against the source.','Editorial'],
 ['Expired notification','The application period for {{Notification Title}} has ended. Please check the issuing institution’s website for any extension or new application cycle.'],
 ['PhD admission enquiry','For **{{Notification Title}}**, please review the department requirements, admission process and dates in the [official admission notice]({{Official URL}}).\n\n{{Admission details}}','Academic Support'],
 ['Research project enquiry','Please check the project duration, required qualifications and application instructions in the [official project notice]({{Official URL}}).\n\n{{Project details}}','Academic Support'],
 ['Government recruitment enquiry','For recruitment details, please refer to the issuing authority’s [official advertisement]({{Official URL}}). Check the applicable category, age cut-off and closing date before applying.'],
 ['Examination enquiry','Please consult the examination authority’s [official notice]({{Official URL}}) for the timetable and instructions.\n\n{{Examination details}}'],
 ['PDF download problem','Please send the affected notification link and the error message you see. In the meantime, try the issuing institution’s official website for the document.','Technical Support'],
 ['Incorrect subject mapping','Thank you for flagging the subject classification. We will compare it with the disciplines named in the official notice. Please share any relevant page number.','Editorial'],
 ['Notification already correct','We checked the listing against the [official source]({{Official URL}}). The published details match the following provision.\n\n{{Verified provision}}\n\nPlease share any later amendment so we can review it.','Editorial'],
 ['Issue successfully resolved','We have addressed the reported issue.\n\n{{Resolution details}}\n\nPlease try again and let us know if the problem continues.'],
 ['Unable to verify information','We could not independently confirm the information from an official source. Please share an institutional link or signed notice so we can review it again.'],
 ['Follow-up reminder','We are following up on your enquiry. Please send {{Missing details}} if you still need assistance.'],
 ['Enquiry closure','We are closing this enquiry for now. If you need further assistance, reply with your reference number and any new information.'],
 ['Custom blank reply','']
].map(([name,body,team='Support',confirm=false],i)=>({id:'t'+i,name,body,team,confirm:requiresReview({id:`t${i}`,confirm})}));
export const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function fill(text,values){
 return text.replace(/\{\{([^{}]+)\}\}/g,(match,key)=>Object.hasOwn(values,key)&&typeof values[key]==='string'&&values[key].trim()||match);
}
function rich(text){
 return text.split('\n').map(line=>{
  const result=line.split(/(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|_[^_]+_|~[^~]+~)/g).map((part,i)=>{
   if(i%2===0)return escapeHTML(part);
   if(part.startsWith('[')){
    const n=part.indexOf(']('),url=safeURL(part.slice(n+2,-1));
    return url?'<a style="color:#2447C0" href="'+escapeHTML(url)+'">'+escapeHTML(part.slice(1,n))+'</a>':escapeHTML(part);
   }
   const [tag,n]=part[0]==='*'?['strong',2]:part[0]==='_'?['em',1]:['u',1];
   return '<'+tag+'>'+escapeHTML(part.slice(n,-n))+'</'+tag+'>';
  }).join('');
  return result.replace(/^- /,'• ');
 }).join('<br>');
}
export function formatMail(d){
 const esc=escapeHTML,year=new Date(Date.now()+19800000).getUTCFullYear();
 const thanks=d.subject?.startsWith('Fwd: ')?'Forwarded enquiry for your review.':'Thank you for contacting '+brand+' regarding your enquiry.';
 const help=d.subject?.startsWith('Fwd: ')?'Please keep the enquiry details confidential.':'We hope this answers your question. Please reply to this email if you need further assistance.';
 const note='Kynetra Academic & Careers is an independent academic and career information platform. Applicants are advised to verify eligibility criteria, application deadlines and other requirements through the respective institution’s official notification.';
 const heading='Enquiry reference: '+d.ref;
 const signature=d.signature||'Kynetra Support Team';
 const copyright='© '+year+' '+brand+'. All rights reserved.';
 const contact='https://kynetra.in/'+(d.from?' · '+d.from:'');
 const tagline='Discover Opportunities. Build Your Future.';
 const text=[brand,tagline,heading,d.greeting,thanks,d.body.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,'$1 ($2)').replace(/\*\*([^*]+)\*\*/g,'$1'),help,'Warm regards,\n'+signature+'\n'+brand,contact,d.footer,d.disclaimer?'Important information\n'+note:'','https://kynetra.in/contact · https://kynetra.in/privacy',copyright].filter(Boolean).join('\n\n');
 const html=`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F3F5FB"><tr><td align="center" style="padding:12px 4px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#FFFFFF;color:#26334D;border:1px solid #DDE2EF;border-top:4px solid #2447C0;font:16px/1.6 'Work Sans',Arial,sans-serif;text-align:left;overflow-wrap:anywhere"><tr><td style="padding:22px 6%;border-bottom:1px solid #DDE2EF;color:#131B36"><img src="https://kynetra.in/apple-touch-icon.png" alt="Kynetra K" width="36" height="36" style="vertical-align:middle"> <strong>${esc(brand)}</strong><br><span style="color:#59637F;font-size:14px">${tagline}</span></td></tr><tr><td style="padding:22px 6%"><small style="color:#2447C0">${esc(heading)}</small><p>${esc(d.greeting)}</p><p>${esc(thanks)}</p><p>${rich(d.body)}</p><p>${help}</p>Warm regards,<br><strong>${esc(signature)}</strong><br>${esc(brand)}<br><a href="https://kynetra.in/">kynetra.in</a>${d.from?' · '+esc(d.from):''}<br>${esc(d.footer||'')}</td></tr><tr><td style="padding:16px 6%;color:#59637F;border-top:1px solid #DDE2EF;font-size:13px">${d.disclaimer?'<strong>Important information</strong><p>'+note+'</p>':''}<a href="https://kynetra.in/">Visit website</a> · <a href="https://kynetra.in/contact">Contact us</a> · <a href="https://kynetra.in/privacy">Privacy policy</a><br>${esc(copyright)}</td></tr></table></td></tr></table>`;
 return {text,html};
}
