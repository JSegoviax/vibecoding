// Google Analytics may only run after a yes. Each test gets a fresh page.
import './typescript.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const DAY = 24 * 60 * 60 * 1000;
let pages = 0;

// A stand-in for the browser, with cookies that live on a name and a domain, as real ones do
async function visit({ saved, cookies = [], blocked = false } = {}) {
  const jar = new Map(cookies.map(([name, domain]) => [name + '|' + domain, name]));
  const scripts = [], store = new Map(saved === undefined ? [] : [['boredknightly:analytics', saved]]);
  globalThis.window = { location: { hostname: 'www.boredknightly.com' } };
  globalThis.localStorage = {
    getItem: (k) => { if (blocked) throw new Error('blocked'); return store.get(k) ?? null; },
    setItem: (k, v) => { if (blocked) throw new Error('blocked'); store.set(k, v); },
  };
  globalThis.document = {
    createElement: () => ({}),
    head: { appendChild: (s) => scripts.push(s.src) },
    get cookie() { return [...jar.values()].map((n) => n + '=1').join('; '); },
    set cookie(line) {
      assert.match(line, /max-age=0/);
      jar.delete(line.split('=')[0] + '|' + (line.match(/domain=([^;]+)/)?.[1] ?? ''));
    },
  };
  const analytics = await import('../src/utils/analytics.ts?page=' + ++pages);
  analytics.startAnalytics();
  return { ...analytics, scripts, jar, store, sent: () => (window.dataLayer ?? []).map((a) => [...a]) };
}
const answered = (answer, daysAgo) => JSON.stringify({ answer, at: Date.now() - daysAgo * DAY });

test('nothing from Google loads before an answer', async () => {
  const page = await visit();
  page.trackEvent('dice_rolled', 'gameplay');
  assert.deepEqual(page.scripts, []);
  assert.deepEqual(page.sent(), []);
  assert.deepEqual(page.getChoice(), { answer: null, open: true });
});

test('a yes loads it once, for counting only', async () => {
  const page = await visit();
  page.answerCookies('yes');
  assert.equal(page.scripts.length, 1);
  assert.equal(new URL(page.scripts[0]).searchParams.get('id'), page.MEASUREMENT_ID);
  const consent = page.sent()[0];
  assert.deepEqual(consent, ['consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }]);
  assert.equal(page.sent()[2][2].allow_google_signals, false);
  // Google's script ignores plain arrays
  assert.equal(Object.prototype.toString.call(window.dataLayer[0]), '[object Arguments]');
  page.trackEvent('dice_rolled', 'gameplay', 'sum_7', 7);
  assert.deepEqual(page.sent().at(-1), ['event', 'dice_rolled', { event_category: 'gameplay', event_label: 'sum_7', value: 7 }]);
  assert.deepEqual(page.getChoice(), { answer: 'yes', open: false });
});

test('a no loads nothing, clears old Google cookies and leaves the others', async () => {
  const page = await visit({ cookies: [['_ga', 'boredknightly.com'], ['_ga_T0J4BJWZSK', 'boredknightly.com'], ['_ga', ''], ['other', '']] });
  assert.deepEqual([...page.jar.values()], ['other']);
  page.answerCookies('no');
  assert.deepEqual(page.scripts, []);
  assert.deepEqual(page.getChoice(), { answer: 'no', open: false });
  assert.equal(window['ga-disable-' + page.MEASUREMENT_ID], true);
});

test('both answers are remembered for six months, then asked again', async () => {
  let page = await visit({ saved: answered('yes', 181) });
  assert.equal(page.scripts.length, 1);
  assert.equal(page.getChoice().open, false);
  page = await visit({ saved: answered('no', 181) });
  assert.deepEqual([page.scripts.length, page.getChoice().open], [0, false]);
  for (const answer of ['yes', 'no']) {
    page = await visit({ saved: answered(answer, 183), cookies: [['_ga', 'boredknightly.com']] });
    assert.deepEqual([page.scripts.length, page.getChoice().open, page.jar.size], [0, true, 0]);
  }
});

test('changing a yes to a no stops it at once, and back again works', async () => {
  const page = await visit({ saved: answered('yes', 1), cookies: [['_ga', 'boredknightly.com']] });
  assert.equal(page.jar.size, 1);
  page.askCookiesAgain();
  assert.deepEqual(page.getChoice(), { answer: 'yes', open: true });
  page.answerCookies('no');
  assert.equal(window['ga-disable-' + page.MEASUREMENT_ID], true);
  assert.equal(page.jar.size, 0);
  const before = page.sent().length;
  page.trackEvent('dice_rolled', 'gameplay');
  assert.equal(page.sent().length, before);
  assert.equal(JSON.parse(page.store.get(page.CHOICE_KEY)).answer, 'no');
  page.answerCookies('yes');
  assert.equal(window['ga-disable-' + page.MEASUREMENT_ID], false);
  assert.equal(page.scripts.length, 1);
  page.trackEvent('dice_rolled', 'gameplay');
  assert.equal(page.sent().at(-1)[0], 'event');
});

test('odd saved data counts as no answer, and a browser that saves nothing still works', async () => {
  for (const saved of ['oops', '{"answer":"maybe","at":1}', '{"answer":"yes"}', 'null']) {
    const page = await visit({ saved });
    assert.deepEqual([page.scripts.length, page.getChoice().open], [0, true]);
  }
  const page = await visit({ blocked: true });
  page.answerCookies('no');
  assert.deepEqual([page.scripts.length, page.getChoice().open], [0, false]);
});
