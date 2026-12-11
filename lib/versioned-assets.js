// Keep public URLs for direct callers and point rendered pages at immutable builds.
export function versionedHtml(html, versions) {
 return html.replace(/\b(src|href)="(\/[^"?#]+\.(?:css|js))"/g, (original, attribute, path) =>
  Object.hasOwn(versions, path) ? attribute + '="' + versions[path] + '"' : original);
}
