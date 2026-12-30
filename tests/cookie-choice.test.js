// In Europe, Google Analytics may only run after a yes. Elsewhere it runs until a no. Each test gets a fresh page.
import './typescript.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const DAY = 24 * 60 * 60 * 1000;
let pages = 0;

// A stand-in for the browser, with cookies that live on a name and a domain, as real ones do
// `rule` is what the site answers about the visitor's country: 'ask', 'count', or something broken
async function visit({ saved, cookies = [], blocked = false, rule = 'ask', wait } = {}) {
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
  let asked = 0;
  globalThis.fetch = async (path) => {
    asked++;
    assert.equal(path, '/cookie-rule');
    await wait;
    if (rule === 'offline') throw new TypeError('Failed to fetch');
    return { json: async () => JSON.parse(rule === 'page' ? '<!DOCTYPE html>' : rule === 'odd' ? '{}' : readFileSync(new URL(`../public/cookies/${rule}.json`, import.meta.url), 'utf8')) };
  };
  const analytics = await import('../src/utils/analytics.ts?page=' + ++pages);
  const started = analytics.startAnalytics();
  if (!wait) await started;
  return { ...analytics, started, asked: () => asked, scripts, jar, store, sent: () => (window.dataLayer ?? []).map((a) => [...a]) };
}
const answered = (answer, daysAgo) => JSON.stringify({ answer, at: Date.now() - daysAgo * DAY });

test('in Europe, nothing from Google loads before an answer', async () => {
  const page = await visit();
  page.trackEvent('dice_rolled', 'gameplay');
  assert.deepEqual(page.scripts, []);
  assert.deepEqual(page.sent(), []);
  assert.deepEqual(page.getChoice(), { on: false, open: true, reopened: false });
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
  assert.deepEqual(page.getChoice(), { on: true, open: false, reopened: false });
});

test('a no loads nothing, clears old Google cookies and leaves the others', async () => {
  const page = await visit({ cookies: [['_ga', 'boredknightly.com'], ['_ga_T0J4BJWZSK', 'boredknightly.com'], ['_ga', ''], ['other', '']] });
  assert.deepEqual([...page.jar.values()], ['other']);
  page.answerCookies('no');
  assert.deepEqual(page.scripts, []);
  assert.deepEqual(page.getChoice(), { on: false, open: false, reopened: false });
  assert.equal(window['ga-disable-' + page.MEASUREMENT_ID], true);
});

test('in Europe, both answers are remembered for six months, then asked again', async () => {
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
  assert.deepEqual(page.getChoice(), { on: true, open: true, reopened: true });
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

test('outside Europe it counts without asking, and keeps the cookies it has', async () => {
  const page = await visit({ rule: 'count', cookies: [['_ga', 'boredknightly.com']] });
  assert.deepEqual(page.getChoice(), { on: true, open: false, reopened: false });
  assert.deepEqual([page.scripts.length, page.jar.size], [1, 1]);
  assert.equal(page.store.size, 0);
});

test('outside Europe a no stops it, and stays', async () => {
  let page = await visit({ rule: 'count', cookies: [['_ga', 'boredknightly.com']] });
  page.askCookiesAgain();
  assert.deepEqual(page.getChoice(), { on: true, open: true, reopened: true });
  page.answerCookies('no');
  assert.deepEqual([page.getChoice().on, page.getChoice().open, page.jar.size], [false, false, 0]);
  for (const days of [1, 181, 500]) {
    page = await visit({ rule: 'count', saved: answered('no', days) });
    assert.deepEqual([page.scripts.length, page.getChoice().open], [0, false]);
  }
});

test('when the country can’t be told, it asks', async () => {
  for (const rule of ['offline', 'page', 'odd']) {
    const page = await visit({ rule });
    assert.deepEqual([page.scripts.length, page.getChoice().open], [0, true], rule);
  }
});

test('a fresh answer needs no word of the country', async () => {
  for (const answer of ['yes', 'no']) assert.equal((await visit({ saved: answered(answer, 3) })).asked(), 0);
});

test('what happens while we find out is counted outside Europe and dropped in it', async () => {
  for (const [rule, sent] of [['count', 1], ['ask', 0]]) {
    let go;
    const page = await visit({ rule, wait: new Promise((r) => { go = r; }) });
    page.trackEvent('game_started', 'dicemarch', 'day');
    assert.deepEqual([page.scripts.length, page.getChoice().open], [0, false]);
    go();
    await page.started;
    assert.equal(page.sent().filter(([kind]) => kind === 'event').length, sent, rule);
  }
});

test('an answer given while we find out wins', async () => {
  let go;
  const page = await visit({ rule: 'count', wait: new Promise((r) => { go = r; }) });
  page.askCookiesAgain();
  page.answerCookies('no');
  go();
  await page.started;
  assert.deepEqual([page.scripts.length, page.getChoice().on], [0, false]);
});

test('the site asks in the EU, the rest of the EEA, the UK and Switzerland, and nowhere else', () => {
  const rules = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).rewrites.filter((r) => r.source === '/cookie-rule');
  const count = new RegExp(`^${rules[0].has[0].value}$`);
  const eu = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE', parts = 'AX GF GP MF MQ RE YT';
  for (const code of `${eu} ${parts} IS LI NO GB CH`.split(' ')) assert.ok(!count.test(code), code);
  for (const code of 'US CA MX BR JP AU IN KR NZ ZA'.split(' ')) assert.ok(count.test(code), code);
  // Codes that stand for no country
  for (const code of ['', 'EU', 'XX', 'T1', 'us']) assert.ok(!count.test(code), code);
  assert.match(rules[0].destination, /count/);
  assert.deepEqual([rules[1].has, rules[1].destination], [undefined, '/cookies/ask.json']);
});
