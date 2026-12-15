// The page text exists in Arabic, French and English, and the translated station
// message is rebuilt from the same checks as the engine (English must match it word for word).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, LANGS, errorText, explain, initialLang, saveLang } from '../web/i18n.js';
import { WINDOW_MS, decodeEpc, parseShelfCsv, validateTag, verifyBoxReads } from '../web/engine.js';

const keys = (o) => Object.keys(o).sort();
const read = (sku, size_eu, side, timestamp_ms) => ({ sku, size_eu, side, serial: 1, timestamp_ms });

const CASES = {
  none: [],
  good: [read('RUN-100', 42, 'L', 0), read('RUN-100', 42, 'R', 180)],
  size: [read('RUN-100', 42, 'L', 0), read('RUN-100', 43, 'R', 120)],
  model: [read('RUN-100', 42, 'L', 0), read('TRAIL-500', 42, 'R', 90)],
  one: [read('RUN-100', 42, 'L', 0)],
  two_left: [read('RUN-100', 42, 'L', 0), read('RUN-100', 42, 'L', 10)],
  slow: [read('RUN-100', 42, 'L', 0), read('RUN-100', 42, 'R', 650)],
};

test('ar, fr and en have the same keys', () => {
  for (const l of LANGS) {
    assert.deepEqual(keys(T[l]), keys(T.en), l);
    for (const k of ['presets', 'headline', 'why', 'errors']) assert.deepEqual(keys(T[l][k]), keys(T.en[k]), `${l}.${k}`);
    assert.equal(T[l].cols.length, T.en.cols.length);
  }
});

test('English explanation matches the engine reason for every case', () => {
  for (const [name, events] of Object.entries(CASES)) {
    const r = verifyBoxReads(events);
    assert.equal(explain(r, events, WINDOW_MS, T.en), r.reason, name);
    for (const l of LANGS) assert.ok(explain(r, events, WINDOW_MS, T[l]).length > 5, `${name} ${l}`);
    for (const l of LANGS) assert.ok(T[l].headline[r.status], `${name} ${l} headline`);
  }
});

test('engine errors are shown in each language', () => {
  const msgs = [];
  for (const bad of [{ size_eu: 42, side: 'X', serial: 0 }, { size_eu: 99, side: 'L', serial: 0 }, { size_eu: 42, side: 'L', serial: -1 }]) {
    assert.throws(() => validateTag(bad), (e) => { msgs.push(e.message); return true; });
  }
  assert.throws(() => decodeEpc('abc'), (e) => { msgs.push(e.message); return true; });
  msgs.push(parseShelfCsv(',RUN-100,42,L').errors[0].message);
  for (const m of msgs) {
    assert.equal(errorText(m, T.en), m);
    for (const l of ['ar', 'fr']) assert.notEqual(errorText(m, T[l]), m, `${l}: ${m}`);
  }
});

test('language choice: query, then saved, then browser, then English', () => {
  const mem = new Map();
  const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(initialLang('', store, 'de'), 'en');
  assert.equal(initialLang('', store, 'ar-MA'), 'ar');
  saveLang(store, 'fr');
  assert.equal(initialLang('', store, 'ar-MA'), 'fr');
  assert.equal(initialLang('?lang=ar', store, ''), 'ar');
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  saveLang(broken, 'ar');
  assert.equal(initialLang('', broken, ''), 'en');
});
