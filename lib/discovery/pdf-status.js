import {noticeLinks,safeNoticeUrl} from '../notice-actions.js';
// Public-source audit observations, not an extraction database or a claim
// that OCR text has been published. Bind each observation to its exact source
// and public notice revision; later revisions require fresh verification.
const checked=new Map([
 ['31d6d750-e757-4912-869f-aba878ffa4d5',{revision:1,source:'https://nta.ac.in/Download/Notice/Notice_20261216132607.pdf',sha:'f68d31e98d8f1a8ce7e9c8ab3f7273fd3f35c9a7fb45fde3eabc4677d56923b0',pages:1,state:'ocr-reviewed'}],
 ['3f5d1960-04a1-4d93-b8e5-0db268e6d340',{revision:1,source:'https://www.mpa.gov.in/static/uploads/2026/12/3e831f69aba5ba5ba3b36b2471bafbc6.pdf',sha:'6337214ed3e6161dfadd50d34330bbc3276b9879105f2ace59236c8876e6221d',pages:1,state:'ocr-reviewed'}],
 ['986db6dc-fb24-4f03-a621-982975f5cae5',{revision:1,source:'https://www.cci.gov.in/images/whatsnew/en/filling-up-of-posts-in-the-office-of-director-general-cci-on-deputation-basis-advt-dt-121020261792830289.pdf',sha:'c58c64b920b09104ba9e88d63fbbee10ba81d46c271e0dcdce69d5df64a37a7c',pages:10,state:'ocr-reviewed'}],
 ['168c4b7c-1cf9-407f-a7a3-eda96b43b6df',{revision:1,source:'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-198-2026.pdf',state:'unavailable'}],
 ['1dc2bc03-67ee-4bc0-9d24-b6cf179dfc46',{revision:1,source:'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-204-26.pdf',state:'unavailable'}]
]);
export function documentStatus(record,{source=record.source_url,pdf=record.pdf,text=record.extracted_text,attempt=null,sourceChanged=false}={}){
 const link=noticeLinks({source_url:source,pdf}).pdf;
 if(attempt==='pending')return 'PDF extraction pending.';
 if(attempt==='failed')return 'PDF extraction failed. Review the official document manually.';
 if(attempt==='scanned')return 'No selectable text. This PDF may be scanned; manual review or OCR is needed.';
 if(sourceChanged)return 'Source changed. Previous PDF evidence is superseded; verify the document and text again.';
 if(!link)return safeNoticeUrl(source)?'Official source link only; no direct PDF detected.':'No official source or PDF supplied.';
 if(String(text||'').trim())return 'Searchable PDF text present. Review accuracy and eligibility separately.';
 const review=record.document_review;
 if(review?.date==='2026-12-29'){
  if(review.state==='indexed'&&Number.isInteger(review.pages)&&review.pages>0)return 'Verified PDF page search available ('+review.pages+' page'+(review.pages===1?'':'s')+'); full text is not stored. Review eligibility separately.';
  if(review.state==='ocr-index'&&Number.isInteger(review.pages)&&review.pages>0)return 'Possible OCR page matches ('+review.pages+' pages); scanned text may be misread or incomplete. Verify the original.';
  if(review.state==='scanned')return 'Official PDF bytes verified; complete selectable text unavailable. OCR or manual review pending.';
  if(review.state==='failed')return 'Official PDF source verification did not pass. Retry only after confirming the source.';
  if(review.state==='pending')return 'Official PDF source/extraction verification pending.';
  if(review.state==='excluded')return 'Excluded from phrase indexing to protect personal result or admit-card data.';
  if(review.state==='superseded')return 'Previous PDF evidence is superseded; review this revision again.';
  // The manually checked OCR pilot below retains its explanatory text.
 }
 const evidence=checked.get(record.id);
 if(evidence){
  if(evidence.revision!==record.revision||evidence.source!==link)return 'Previous PDF evidence is superseded; extraction review pending for this revision.';
  if(evidence.state==='ocr-reviewed')return 'Scanned PDF: local OCR recovered '+evidence.pages+' page'+(evidence.pages===1?'':'s')+' in the 29 Dec audit; full text is not published to search.';
  if(evidence.state==='unavailable')return 'PDF could not be downloaded in the 29 Dec audit; source availability and extraction need review.';
 }
 return 'Direct PDF linked; searchable text not recorded. Extraction review pending.';
}
