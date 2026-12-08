import { validateSnapshot } from './backup.js';

export const publicWhere = "(status='published' OR (status='scheduled' AND scheduled_at <= CURRENT_TIMESTAMP))";
export const assetsIn = a => [...new Set([...String(a.html || '').matchAll(/src="\/api\/media\?id=([a-f0-9]{64}\.(?:png|jpg|webp|gif))"/g)].map(match => match[1]).concat(/^\/api\/media\?id=[a-f0-9]{64}\.(png|jpg|gif|webp)$/.test(a.cover||'')?[a.cover.slice(14)]:[]).concat([a.originalPdf,a.sourceDocx].filter(v=>typeof v==='string'&&/^\/api\/media\?id=[a-f0-9]{64}\.(pdf|docx)$/.test(v)).map(v=>v.slice(14))))];
export async function putArticle(query, a) {
  await query('INSERT INTO articles(id,slug,status,scheduled_at,document) VALUES($1,$2,$3,$4,$5::text::jsonb) ON CONFLICT(id) DO UPDATE SET slug=excluded.slug,status=excluded.status,scheduled_at=excluded.scheduled_at,document=excluded.document',
    [a.id,a.slug,a.status,a.scheduledAt || null,JSON.stringify(a)]);
  await query('DELETE FROM article_media WHERE article_id=$1',[a.id]);
  const assets = assetsIn(a);
  if (assets.length) await query(
    'INSERT INTO article_media(article_id,asset_id) SELECT $1,jsonb_array_elements_text($2::text::jsonb)',
    [a.id,JSON.stringify(assets)]
  );
}
export async function snapshot(query, summaries=false) {
  const {rows:[clock]}=await query('SELECT version FROM content_clock WHERE singleton=1 FOR SHARE');
  const {rows:articles}=await query("SELECT "+(summaries?"document - 'html'":"document")+" AS doc FROM articles ORDER BY id");
  const {rows:ads}=await query('SELECT document AS doc FROM campaigns ORDER BY id');
  return {version:Number(clock.version),articles:articles.map(r=>r.doc),ads:ads.map(r=>r.doc)};
}
export async function migrateIntoEmpty(db,state) {
  validateSnapshot(state);
  return db.transaction(async q=>{
    await q('SELECT version FROM content_clock WHERE singleton=1 FOR UPDATE');
    const before=await snapshot(q);
    if(before.version || before.articles.length || before.ads.length) throw Error('Migration requires an empty database');
    for(const a of state.articles) await putArticle(q,a);
    for(const ad of state.ads) await q('INSERT INTO campaigns VALUES($1,$2::text::jsonb)',[ad.id,JSON.stringify(ad)]);
    await q('UPDATE content_clock SET version=$1 WHERE singleton=1',[state.version]);
    const result=await snapshot(q);
    const {isDeepStrictEqual}=await import('node:util');
    const sort=records=>[...records].sort((a,b)=>a.id.localeCompare(b.id));
    if(result.version!==state.version || !['articles','ads'].every(k=>isDeepStrictEqual(sort(result[k]),sort(state[k])))) throw Error('Migration verification failed');
    return result;
  });
}
export const problem=(code,message)=>Object.assign(Error(message),{httpStatus:code});
export async function mutate(db,version,action,id,makeRecord) {
  return db.transaction(async q=>{
    const {rows:[clock]}=await q('SELECT version FROM content_clock WHERE singleton=1 FOR UPDATE');
    if(Number(clock.version)!==version) throw problem(409,'Content changed. Reload before applying this edit.');
    const articleAction=['saveArticle','deleteArticle','purgeArticle','restoreRevision'].includes(action);
    const table=articleAction?'articles':'campaigns';
    const {rows:[row]}=await q('SELECT document FROM '+table+' WHERE id=$1',[id]);
    const old=row?.document;
    if(action==='saveArticle' || action==='restoreRevision' || action==='deleteArticle'){
      if(action!=='saveArticle' && !old) throw problem(404,'Article unavailable');
      const a=action==='deleteArticle'?{...old,status:'trash',updatedAt:new Date().toISOString()}:await makeRecord(old,q);
      const aliases=await q('SELECT article_id FROM article_redirects WHERE slug=$1 AND article_id<>$2',[a.slug,id]);
      if(aliases.rows.length) throw problem(409,'URL belongs to another article');
      if(old) await q('INSERT INTO article_revisions(article_id,document) VALUES($1,$2::text::jsonb)',[id,JSON.stringify(old)]);
      await putArticle(q,a);
      if(old && old.slug!==a.slug) await q('INSERT INTO article_redirects VALUES($1,$2) ON CONFLICT(slug) DO UPDATE SET article_id=excluded.article_id',[old.slug,id]);
    } else if(action==='purgeArticle'){
      if(old?.status!=='trash') throw problem(409,'Move the article to Trash first');
      await q('DELETE FROM article_revisions WHERE article_id=$1',[id]);
      await q('DELETE FROM articles WHERE id=$1',[id]);
    } else if(action==='saveAd'){
      const a=await makeRecord(old,q);
      await q('INSERT INTO campaigns VALUES($1,$2::text::jsonb) ON CONFLICT(id) DO UPDATE SET document=excluded.document',[id,JSON.stringify(a)]);
    } else if(action==='deleteAd') await q('DELETE FROM campaigns WHERE id=$1',[id]);
    else throw problem(400,'Unsupported action');
    await q('UPDATE content_clock SET version=version+1 WHERE singleton=1');
    await q('INSERT INTO activity(revision,action,record_id) VALUES($1,$2,$3)',[version+1,action,id]);
    return snapshot(q,true);
  });
}

