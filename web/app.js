// Packing-station simulator: all logic runs in the page; no reader, no network.
import { WINDOW_MS, decodeEpc, encodeEpcHex, exportCsv, parseShelfCsv, reconcileInventory, renderBanner, verifyBoxReads } from './engine.js';

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...kids);
  return n;
};

const PRESETS = {
  good: { l: ['RUN-100', 42], r: ['RUN-100', 42], gap: 180, right: true },
  size: { l: ['RUN-100', 42], r: ['RUN-100', 43], gap: 120, right: true },
  model: { l: ['RUN-100', 42], r: ['TRAIL-500', 42], gap: 90, right: true },
  one: { l: ['RUN-100', 42], r: ['RUN-100', 42], gap: 0, right: false },
  slow: { l: ['RUN-100', 42], r: ['RUN-100', 42], gap: 650, right: true },
};

const SHELF_SAMPLE = `location,sku,size,side
aisle-1,RUN-100,42,L
aisle-1,RUN-100,42,L
aisle-1,RUN-100,42,R
aisle-1,RUN-100,43,R
aisle-2,TRAIL-500,38,L
aisle-2,TRAIL-500,38,R
aisle-2,KIDS-SCRATCH,30,L`;

let audio = null;
let serial = 1000;
let lastReports = null;

function beep(mismatch) {
  if (!$('sound').checked) return;
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  const t0 = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.connect(gain).connect(audio.destination);
  if (mismatch) {
    // Same cue as MismatchAudioAlert: square buzz alternating 880 / 620 Hz for 0.25 s.
    osc.type = 'square';
    for (let i = 0; i < 4; i++) osc.frequency.setValueAtTime(i % 2 ? 620 : 880, t0 + i / 16);
    gain.gain.setValueAtTime(0.15, t0);
  } else {
    // Short C6 chime that fades out.
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, t0);
    gain.gain.setValueAtTime(0.25, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
  }
  osc.start(t0);
  osc.stop(t0 + 0.25);
}

async function scan() {
  const events = [];
  const start = 10_000;
  const err = $('station-error');
  err.textContent = '';
  try {
    if ($('l-on').checked) events.push({ sku: $('l-sku').value.trim(), size_eu: Number($('l-size').value), side: 'L', serial: serial++, timestamp_ms: start });
    if ($('r-on').checked) events.push({ sku: $('r-sku').value.trim(), size_eu: Number($('r-size').value), side: 'R', serial: serial++, timestamp_ms: start + Math.max(0, Number($('gap').value) || 0) });
    const epcs = await Promise.all(events.map((e) => encodeEpcHex(e)));
    const r = verifyBoxReads(events);
    const b = renderBanner(r);
    const screen = $('screen');
    screen.style.background = b.background_hex;
    screen.style.color = b.foreground_hex;
    $('headline').textContent = b.headline;
    $('detail').textContent = b.detail;
    $('reads').replaceChildren(...events.map((e, i) => el('li', {}, `${e.side === 'L' ? 'Left' : 'Right'} · ${e.sku} EU ${e.size_eu} · +${e.timestamp_ms - start} ms · `, el('code', {}, epcs[i]))));
    beep(b.play_buzzer);
  } catch (e) {
    err.textContent = e.message;
  }
}

function preset(name) {
  const p = PRESETS[name];
  [$('l-sku').value, $('l-size').value] = p.l;
  [$('r-sku').value, $('r-size').value] = p.r;
  $('gap').value = p.gap;
  $('l-on').checked = true;
  $('r-on').checked = p.right;
  scan();
}

async function encodeTag() {
  const out = $('epc-out');
  try {
    const epc = await encodeEpcHex({ sku: $('t-sku').value.trim(), size_eu: Number($('t-size').value), side: $('t-side').value, serial: Number($('t-serial').value) });
    out.textContent = epc;
    $('epc-in').value = epc;
  } catch (e) {
    out.textContent = e.message;
  }
}

function decodeTag() {
  const out = $('decode-out');
  try {
    const d = decodeEpc($('epc-in').value.trim());
    out.textContent = `EU ${d.size_eu} · ${d.side === 'L' ? 'Left' : 'Right'} · serial ${d.serial}. The SKU is stored only as a hash, so it can't be read back from the tag.`;
  } catch (e) {
    out.textContent = e.message;
  }
}

function shelf() {
  const { tags, errors } = parseShelfCsv($('shelf').value);
  const reports = reconcileInventory(tags);
  lastReports = reports;
  const total = reports.reduce((n, r) => n + r.sellable_pairs, 0);
  const orphans = reports.reduce((n, r) => n + r.orphan_count, 0);
  $('shelf-summary').textContent = `${tags.length} shoes counted: ${total} sellable pairs and ${orphans} single shoes without a partner.`;
  const rows = reports.map((r) => el('tr', { class: r.orphan_count ? 'bad' : '' },
    el('td', {}, r.location_id), el('td', {}, r.sku), el('td', {}, String(r.size_eu)),
    el('td', {}, String(r.left_count)), el('td', {}, String(r.right_count)), el('td', {}, String(r.sellable_pairs)),
    el('td', {}, r.orphan_side ? `${r.orphan_count} ${r.orphan_side === 'L' ? 'left' : 'right'}` : '—')));
  $('shelf-rows').replaceChildren(...rows);
  $('shelf-table').hidden = !reports.length;
  $('dl-csv').hidden = !reports.length;
  $('shelf-errors').replaceChildren(...errors.map((e) => el('li', {}, `Line ${e.line}: ${e.message}`)));
}

function download() {
  if (!lastReports) return;
  const url = URL.createObjectURL(new Blob([exportCsv(lastReports)], { type: 'text/csv' }));
  const a = el('a', { href: url, download: 'shelf-mismatch-report.csv' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function init() {
  $('window').textContent = String(WINDOW_MS);
  $('scan').addEventListener('click', scan);
  document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => preset(b.dataset.preset)));
  $('encode').addEventListener('click', encodeTag);
  $('decode').addEventListener('click', decodeTag);
  $('shelf-run').addEventListener('click', shelf);
  $('shelf-sample').addEventListener('click', () => { $('shelf').value = SHELF_SAMPLE; shelf(); });
  $('dl-csv').addEventListener('click', download);
  const sound = $('sound');
  sound.checked = false;
  preset('good');
}

init();
