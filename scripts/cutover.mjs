import {readFile} from 'node:fs/promises';
import * as store from '@vercel/blob';
import {database} from '../lib/database.js';
import {cutover} from '../lib/cutover.js';
const mode=process.argv[2];
if(!['prepare','activate'].includes(mode) || process.env.VERCEL_ENV!=='production' ||
   process.env.VERCEL_GIT_COMMIT_REF!=='main' || !process.env.KYNETRA_CANDIDATE_DATABASE_URL)throw Error('Production main and its dedicated database are required.');
const db=database(process.env.KYNETRA_CANDIDATE_DATABASE_URL);
try{
 await db.query(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
 await cutover({db,store,path:'kynetra-v2/state.json',recoveryPrefix:'kynetra-recovery/legacy/',mode});
}finally{await db.close()}
