import { createHash } from 'node:crypto';

export function validateSnapshot(state) {
  if (!state || !Number.isSafeInteger(state.version) || state.version < 0 ||
      !Array.isArray(state.articles) || !Array.isArray(state.ads)) throw Error('Invalid content snapshot');
  for (const records of [state.articles, state.ads]) {
    const seen = new Set();
    for (const item of records) {
      if (!item || typeof item.id !== 'string' || !item.id || seen.has(item.id)) throw Error('Invalid or repeated record ID');
      seen.add(item.id);
    }
  }
  const slugs = new Set();
  for (const item of state.articles) {
    if (!item.slug || slugs.has(item.slug) || typeof item.html !== 'string' || !item.title ||
        !['draft','published','scheduled','archived','trash'].includes(item.status)) throw Error('Invalid article in snapshot');
    slugs.add(item.slug);
  }
  return state;
}

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export function makeBackup(state) {
  validateSnapshot(state);
  const snapshot = { version:state.version, articles:state.articles, ads:state.ads };
  return {format:'kynetra-content/1', createdAt:new Date().toISOString(), sha256:digest(JSON.stringify(snapshot)), snapshot};
}

export function verifyBackup(envelope) {
  if (envelope?.format !== 'kynetra-content/1' ||
      envelope.sha256 !== digest(JSON.stringify(envelope.snapshot))) throw Error('Backup verification failed');
  return validateSnapshot(envelope.snapshot);
}

