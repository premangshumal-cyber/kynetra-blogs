// Studio-only source audit states; no private data, no query of preview on request.
import {documentReviewRows} from './pdf-review-data.js';
const entries=new Map(documentReviewRows.map(r=>[r[0],r]));
export function documentReview(record){
 const r=entries.get(record.id);if(!r)return null;
 if(r[1]!==record.revision||r[2]!==String(record.source_url||'')||r[3]!==String(record.pdf||''))return {state:'superseded',pages:0,date:'2026-12-29'};
 return {state:r[4],pages:r[5],date:'2026-12-29'};
}
