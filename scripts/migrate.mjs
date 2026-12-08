import { readFile } from 'node:fs/promises';
import { verifyBackup } from '../lib/backup.js';
import { database } from '../lib/database.js';
import { migrateIntoEmpty } from '../lib/repository.js';
const db=database();
if(!db || !process.argv[2]) throw Error('Set an isolated DATABASE_URL and supply a verified backup file');
try {
  const original=verifyBackup(JSON.parse(await readFile(process.argv[2],'utf8')));
  await db.query(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
  const result=await migrateIntoEmpty(db,original);
  console.log('Verified', result.articles.length,'articles and',result.ads.length,'campaigns.');
} finally { await db.close(); }

