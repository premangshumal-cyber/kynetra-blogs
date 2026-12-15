// Only start Web Analytics on the public site. This never controls access.
const automated = /(?:google|bing|duckduck|yandex|apple|gpt|claude|twitter|telegram|slack|discord|linkedin|amazon|semrush|ahrefs)bot\b|crawler|spider|headless|chrome-lighthouse|pagespeed insights|google-inspectiontool|facebookexternalhit|meta-externalagent|prerender|slurp\b/i;
const subject = /^\/(?:research-projects|phd-admissions)\/[^/]+\/?$/;
const inputs = ['pointerdown', 'touchstart', 'keydown', 'wheel', 'click'];

export function startReaderAnalytics(inject, { location, navigator, document, setTimeout, clearTimeout }) {
  if (location.hostname !== 'kynetra.in' || navigator.webdriver || automated.test(navigator.userAgent)) return;
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;

  // Direct subject landings can be automated sweeps. Allow passive reading
  // as well as trusted input. No cross-page storage or country checks.
  const waitForReading = !document.referrer && subject.test(location.pathname);
  const events = new AbortController();
  const options = { capture: true, passive: true, signal: events.signal };
  let timer;
  const visible = () => document.visibilityState === 'visible' && !document.prerendering;
  function start() {
    if (!visible() || events.signal.aborted) return;
    events.abort();
    clearTimeout(timer);
    inject();
  }
  function onInput(event) {
    if (event.isTrusted) start();
  }
  function onVisibility() {
    clearTimeout(timer);
    if (!visible()) return;
    if (waitForReading) timer = setTimeout(start, 3000);
    else start();
  }
  document.addEventListener('visibilitychange', onVisibility, options);
  document.addEventListener('prerenderingchange', onVisibility, options);
  if (waitForReading) {
    for (const type of inputs) document.addEventListener(type, onInput, options);
  }
  onVisibility();
}
