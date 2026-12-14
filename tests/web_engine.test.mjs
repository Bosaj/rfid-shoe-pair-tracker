// web/engine.js must agree with the Python engine. Fixtures: scripts/make_fixtures.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeEpc, encodeEpcHex, exportCsv, parseShelfCsv, reconcileInventory, renderBanner, verifyBoxReads } from '../web/engine.js';

const fx = JSON.parse(readFileSync(new URL('./fixtures/engine_cases.json', import.meta.url)));

test('EPC encode and decode match Python', async () => {
  for (const c of fx.epcs) {
    assert.equal(await encodeEpcHex(c), c.epc, c.sku);
    assert.deepEqual(decodeEpc(c.epc), c.decoded);
  }
});

test('rejects bad tags and EPCs', async () => {
  await assert.rejects(encodeEpcHex({ sku: 'X', size_eu: 14, side: 'L', serial: 1 }), /between 15 and 55/);
  await assert.rejects(encodeEpcHex({ sku: 'X', size_eu: 40, side: 'B', serial: 1 }), /'L' or 'R'/);
  assert.throws(() => decodeEpc('ABC'), /24 characters/);
});

for (const [name, c] of Object.entries(fx.verdicts)) {
  test(`pair check "${name}" matches Python`, () => {
    const r = verifyBoxReads(c.events);
    assert.deepEqual(r, c.result);
    assert.deepEqual(renderBanner(r), c.banner);
  });
}

test('shelf report and CSV match Python', () => {
  const reports = reconcileInventory(fx.inventory.tags);
  assert.deepEqual(reports, fx.inventory.reports);
  assert.equal(exportCsv(reports), fx.inventory.csv);
});

test('parses a pasted shelf list and reports bad lines', () => {
  const { tags, errors } = parseShelfCsv('location,sku,size,side\naisle-1, RUN-100, 42, l\naisle-1,RUN-100,99,R\n\naisle-2;TRAIL-500;38;R');
  assert.equal(tags.length, 2);
  assert.equal(tags[0].side, 'L');
  assert.deepEqual(errors.map((e) => e.line), [3]);
});
