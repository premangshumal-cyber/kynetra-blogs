import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { get } from '@vercel/blob';
import { makeBackup, verifyBackup, digest } from '../lib/backup.js';

const [command, target] = process.argv.slice(2);
if (!target || !['capture','verify'].includes(command)) throw Error('Use capture OUTPUT_DIRECTORY or verify BACKUP_FILE');
if (command === 'verify') {
  const state = verifyBackup(JSON.parse(await readFile(target,'utf8')));
  console.log('Verified',state.articles.length,'articles and',state.ads.length,'campaigns');
} else {
  const blob = await get('kynetra-v2/state.json', { access:'private', useCache:false });
  if (blob?.statusCode !== 200) throw Error('Existing private snapshot unavailable');
  const bytes = Buffer.from(await new Response(blob.stream).arrayBuffer());
  const backup = makeBackup(JSON.parse(bytes));
  const dir = resolve(target);
  await mkdir(dir, {recursive:true,mode:0o700});
  const prefix = join(dir,'kynetra-'+Date.now());
  await writeFile(prefix+'.raw.json',bytes,{flag:'wx',mode:0o600});
  await writeFile(prefix+'.backup.json',JSON.stringify(backup),{flag:'wx',mode:0o600});
  if (digest(await readFile(prefix+'.raw.json')) !== digest(bytes)) throw Error('Raw copy verification failed');
  verifyBackup(JSON.parse(await readFile(prefix+'.backup.json','utf8')));
  console.log('Read-back verified:',prefix+'.backup.json', 'source SHA-256', digest(bytes));
}

