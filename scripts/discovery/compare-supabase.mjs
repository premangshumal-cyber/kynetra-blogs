// Offline comparisons only. No environment variables, migrations or network clients.
// Run with a read-only transaction on a disposable publishing fixture and a
// separate restricted Supabase snapshot. Production readers never import this.
import {rankCandidates,ranking} from '../../lib/discovery/search.js';
import {noticeFilters,listNotices} from '../../lib/opportunities.js';
import {parseIntent} from '../../lib/discovery/intent.js';
import {model} from '../../lib/discovery/model.js';
import assert from 'node:assert/strict';

export const cases=[
 ...['PhD in Geography','ভূগোলে পিএইচডি','भूगोल में पीएचडी','PhD in Geograpy',
  'doctoral in geography','government jobs for postgraduates','environmental science research',
  'academic vacancies closing soon','remote sensing','GIS research assistant','fully funded PhD',
  'computer science','chemistry','physics','hydrology'].map(q=>({q})),
 {q:'environmental science research',kind:'project',region:'Uttar Pradesh'},
 {q:'PhD in Geography',archive:'1'}, {q:'remote sensing',sort:'newest'}
];
export async function compare(preview,shadow,inputs=cases){
 const [a,b]=await Promise.all([
  preview('SELECT current_database() db,model FROM discovery.settings WHERE singleton'),
  shadow("SELECT current_database() db,model,enabled,current_schema() scope FROM discovery.settings WHERE singleton")
 ]);
 assert.equal(a.rows[0]?.db,'kynetra_search');
 assert.equal(a.rows[0].model,model);
 assert.deepEqual(b.rows[0],{db:'postgres',model,enabled:false,scope:'discovery'});
 const results=[];
 for(const input of inputs){
  const pair=await Promise.all([preview,shadow].map(async read=>{
   const {ranks,candidates}=await rankCandidates(read,input,noticeFilters);
   const filters={...input,[ranking]:ranks};
   if(parseIntent(input.q).academicClosing&&!input.sort)filters.sort='closing';
   // Never trust the shadow to authorize a listing or supply its metadata.
   const page=await listNotices(preview,filters);
   return {ranks,candidates,page};
  }));
  const [reference,trial]=pair;
  const signature=({ranks})=>ranks.map(({id,revision,reason,excerpt,verification,caution})=>
   ({id,revision,reason,excerpt,verification,caution}));
  assert.deepEqual(signature(trial),signature(reference));
  const ids=({page})=>page.items.map(x=>x.id);
  assert.deepEqual(ids(trial),ids(reference));
  assert.equal(trial.page.total,reference.page.total);
  results.push({input,total:trial.page.total,ids:ids(trial),candidates:trial.candidates.rows.length});
 }
 return results;
}
