// Validate local navigation/resources from the controlled HTML renderer before deployment.
const runtimePaths = new Set(['/studio', '/api/management', '/api/public-notices']);
export function collectLocalLinks(targets, html, page, origin) {
 const base = new URL('/' + page, origin);
 for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
  const url = new URL(match[1].replaceAll('&amp;', '&'), base);
  if (url.origin !== origin) continue;
  const path = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';
  if (runtimePaths.has(path)) continue;
  const file = path === '/api/media' ? 'media/' + (url.searchParams.get('id') || '') : path.slice(1);
  targets.add(file);
 }
}
export function verifyLocalLinks(targets, files) {
 for (const file of targets) {
  const index = file ? file + '/index.html' : 'index.html';
  if (!Object.hasOwn(files, file) && !Object.hasOwn(files, index)) {
   throw Error('Missing internal release target: /' + file);
  }
 }
}
