import {database} from './database.js';
import {readLegacy} from './storage.js';

let activated,checking;
async function verifyDatabase(){
 const db=database(process.env.KYNETRA_CANDIDATE_DATABASE_URL);
 // Both reads are independent. Coalesce simultaneous cold requests, retry failed checks.
 const [legacy,marker]=await Promise.allSettled([
  readLegacy(),db.query('SELECT source_sha FROM publishing_cutover WHERE singleton=1')
 ]);
 if(legacy.status==='rejected')throw legacy.reason;
 const expected=legacy.value.state.kynetraCutover;
 if(!expected)return null;
 if(marker.status==='rejected')throw marker.reason;
 if(marker.value.rows[0]?.source_sha!==expected)throw Error('Database identity mismatch');
 activated=db;
 return db;
}
export async function activeDatabase(){
 if(process.env.DATABASE_URL || process.env.VERCEL_ENV!=='production' || !process.env.KYNETRA_CANDIDATE_DATABASE_URL)return database();
 if(activated)return activated;
 checking??=verifyDatabase().finally(()=>{checking=undefined});
 return checking;
}
export function withDatabase(handler){
 return async(req,res)=>{
  let db;
  try{db=await activeDatabase()}catch{
   res.setHeader('Cache-Control','no-store');
   return res.status(503).json({error:'Publishing storage is temporarily unavailable.'});
  }
  return handler(req,res,db);
 };
}
