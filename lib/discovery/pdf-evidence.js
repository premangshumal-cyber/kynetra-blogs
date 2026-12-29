// Small audited page-topic pilot, derived from visually checked official PDF
// pages with byte digests matched against the isolated inventory, 2026-12-29.
// No raw OCR bodies or private records; no eligibility conclusions.
import {noticeLinks} from '../notice-actions.js';
const entries=[
 {id:'31d6d750-e757-4912-869f-aba878ffa4d5',revision:1,source:'https://nta.ac.in/Download/Notice/Notice_20261216132607.pdf',page:1,topics:['digilocker','aadhaar','udid','re kyc','janparichay'],summary:'Registration advisory covers identity documents and DigiLocker verification.'},
 {id:'986db6dc-fb24-4f03-a621-982975f5cae5',revision:1,source:'https://www.cci.gov.in/images/whatsnew/en/filling-up-of-posts-in-the-office-of-director-general-cci-on-deputation-basis-advt-dt-121020261792830289.pdf',page:5,topics:['competition law','economics','commerce','business administration'],summary:'The deputation notice discusses competition-law experience and relevant academic backgrounds. Check the official requirements.'},
 {id:'3f5d1960-04a1-4d93-b8e5-0db268e6d340',revision:1,source:'https://www.mpa.gov.in/static/uploads/2026/12/3e831f69aba5ba5ba3b36b2471bafbc6.pdf',page:1,topics:['joint secretary','deputation','parliamentary affairs'],summary:'The ministry notice extends the application deadline for the deputation post; other conditions remain unchanged.'}
];
const topicSet=new Set(entries.flatMap(e=>e.topics));
function eligible(p){return !p.profile&&!p.conflict&&!p.funded&&!p.date&&!p.payment&&!p.netOnly&&!p.professorNet&&topicSet.has(p.topic)}
export function hasPageTopic(p){return eligible(p)}
export function pageEvidence(row,p){
 if(!eligible(p))return null;
 const link=noticeLinks(row).pdf;
 const e=entries.find(e=>e.id===row.id&&e.revision===row.revision&&e.source===link&&e.topics.includes(p.topic));
 return e?{page:e.page,snippet:e.summary+' (Source checked 29 Dec 2026.)'}:null;
}
