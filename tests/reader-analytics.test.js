import test from 'node:test';
import { getEventListeners } from 'node:events';
import assert from 'node:assert/strict';
import { startReaderAnalytics } from '../web/reader-analytics.js';

function visit({ hostname = 'kynetra.in', pathname = '/', referrer = '', hidden = false, prerendering = false, ...navigator } = {}) {
  const document = Object.assign(new EventTarget(), {
    referrer, visibilityState: hidden ? 'hidden' : 'visible', prerendering
  });
  let count = 0, timer;
  startReaderAnalytics(() => count++, {
    location: { hostname, pathname }, navigator: { userAgent: 'Chrome Mobile', ...navigator }, document,
    setTimeout(fn, ms) { assert.equal(ms, 3000); timer = fn; return 1; },
    clearTimeout() { timer = undefined; }
  });
  return {
    count: () => count,
    listeners: type => getEventListeners(document, type),
    elapsed() { timer?.(); },
    trigger(name, change = {}) {
      Object.assign(document, change);
      document.dispatchEvent(new Event(name));
    }
  };
}

test('only the public hostname can initialise analytics and privacy signals are respected', () => {
  for (const opts of [
    { hostname: 'preview.vercel.app' }, { hostname: 'localhost' }, { hostname: 'kynetra.in.example.org' },
    { doNotTrack: '1' }, { globalPrivacyControl: true }, { webdriver: true },
    { userAgent: 'Googlebot/2.1' }, { userAgent: 'Chrome-Lighthouse' }, { userAgent: 'HeadlessChrome/140' }
  ]) {
    const page = visit(opts);
    page.trigger('visibilitychange');
    page.elapsed();
    assert.equal(page.count(), 0);
  }
});

test('ordinary reading, subject listings and referred subject links start once', () => {
  for (const opts of [
    { pathname: '/notice/some-notice' }, { pathname: '/phd-admissions/' }, { pathname: '/research-projects' },
    { pathname: '/research-projects/geography', referrer: 'https://www.google.com/' },
    { pathname: '/phd-admissions/geography/', referrer: 'https://kynetra.in/' }
  ]) {
    const page = visit(opts);
    assert.equal(page.count(), 1);
    page.trigger('visibilitychange');
    assert.equal(page.count(), 1);
  }
});

test('background and prerendered pages wait for activation', () => {
  const page = visit({ hidden: true, prerendering: true });
  page.trigger('visibilitychange', { visibilityState: 'visible' });
  assert.equal(page.count(), 0);
  page.trigger('prerenderingchange', { prerendering: false });
  assert.equal(page.count(), 1);
});

test('direct subject views wait for visible reading and ignore simulated clicks', () => {
  for (const pathname of ['/research-projects/geography/', '/phd-admissions/geography']) {
    const page = visit({ pathname });
    page.trigger('click');
    assert.equal(page.count(), 0);
    page.trigger('visibilitychange', { visibilityState: 'hidden' });
    page.elapsed();
    assert.equal(page.count(), 0);
    page.trigger('visibilitychange', { visibilityState: 'visible' });
    assert.equal(page.count(), 0);
    page.elapsed();
    page.elapsed();
    assert.equal(page.count(), 1);
  }
});

test('trusted input starts immediately and removes timers and listeners', () => {
  for (const type of ['keydown', 'pointerdown', 'touchstart', 'wheel', 'click']) {
    const page = visit({ pathname: '/research-projects/geography' });
    page.listeners(type)[0]({ isTrusted: true });
    assert.equal(page.count(), 1);
    assert.equal(page.listeners(type).length, 0);
    assert.equal(page.listeners('visibilitychange').length, 0);
    page.elapsed();
    assert.equal(page.count(), 1);
  }
});
