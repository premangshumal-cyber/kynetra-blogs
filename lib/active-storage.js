import {database} from './database.js';
import {readLegacy} from './storage.js';

let activated;
export async function activeDatabase(){
 if(process.env.DATABASE_URL || process.env.VERCEL_ENV!=='production' || !process.env.KYNETRA_CANDIDATE_DATABASE_URL)return database();
 if(activated)return activated;
 const {state}=await readLegacy();
 if(!state.kynetraCutover)return null;
 const db=database(process.env.KYNETRA_CANDIDATE_DATABASE_URL);
 const {rows}=await db.query('SELECT source_sha FROM publishing_cutover WHERE singleton=1');
 if(!rows[0] || rows[0].source_sha!==state.kynetraCutover)throw Error('Database identity mismatch');
 activated=db;
 return db;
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
