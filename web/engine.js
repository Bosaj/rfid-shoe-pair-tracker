// Browser port of the rfid_shoe_tracker engine (src/rfid_shoe_tracker/core.py):
// EPC encode/decode, the 500 ms pair check, the station banner and the shelf report.
// tests/web_engine.test.mjs checks it against fixtures written by the Python code.

export const WINDOW_MS = 500;
const SIDES = ['L', 'R'];

export function validateTag({ size_eu: size, side, serial }) {
  if (!SIDES.includes(side)) throw new Error("Shoe side must be 'L' or 'R'.");
  if (!Number.isInteger(size) || size < 15 || size > 55) throw new Error('EU shoe size must be between 15 and 55.');
  if (!Number.isInteger(serial) || serial < 0) throw new Error('Serial number must be non-negative.');
}

async function skuDigest(sku) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sku));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return BigInt(`0x${hex.slice(0, 6)}`);
}

// Header 0x30 | 24-bit SKU hash | 8-bit EU size | side byte | 48-bit serial = 96 bits.
export async function encodeEpcHex(tag) {
  validateTag(tag);
  const payload = (0x30n << 88n)
    | ((await skuDigest(tag.sku)) << 64n)
    | (BigInt(tag.size_eu) << 56n)
    | (BigInt(tag.side === 'L' ? 0 : 1) << 48n)
    | (BigInt(tag.serial) & 0xFFFFFFFFFFFFn);
  return payload.toString(16).toUpperCase().padStart(24, '0');
}

export function decodeEpc(epcHex) {
  if (typeof epcHex !== 'string' || epcHex.length !== 24 || !/^[0-9a-fA-F]+$/.test(epcHex)) {
    throw new Error('EPC-96 hex string must be 24 characters.');
  }
  const raw = BigInt(`0x${epcHex}`);
  return {
    size_eu: Number((raw >> 56n) & 0xFFn),
    side: ((raw >> 48n) & 0xFFn) === 0n ? 'L' : 'R',
    serial: Number(raw & 0xFFFFFFFFFFFFn),
  };
}

const tagOf = (t) => (t ? { sku: t.sku, size_eu: t.size_eu, side: t.side, serial: t.serial, location_id: t.location_id ?? 'aisle-running-01' } : null);

function result(status, sku, size, left, right, delta, reason, alarm) {
  return { status, sku, expected_size_eu: size, left_tag: tagOf(left), right_tag: tagOf(right), window_delta_ms: delta, reason, alarm_active: alarm };
}

// events: [{ sku, size_eu, side, serial, timestamp_ms, location_id? }]
export function verifyBoxReads(events, windowMs = WINDOW_MS) {
  if (!(windowMs > 0)) throw new Error('Correlation window_ms must be positive.');
  if (!events.length) return result('INCOMPLETE_YELLOW', '', null, null, null, 0, 'No RFID tags detected on packing pad.', false);
  const ordered = [...events].sort((a, b) => a.timestamp_ms - b.timestamp_ms);
  const first = ordered[0].timestamp_ms;
  const inWindow = ordered.filter((e) => e.timestamp_ms - first <= windowMs);
  const delta = ordered[ordered.length - 1].timestamp_ms - first;
  if (inWindow.length < ordered.length) {
    return result('MISMATCH_RED', ordered[0].sku, ordered[0].size_eu, null, null, delta, `Dual reads exceeded ${windowMs}ms correlation window (${delta}ms).`, true);
  }
  const lefts = inWindow.filter((e) => e.side === 'L');
  const rights = inWindow.filter((e) => e.side === 'R');
  if (lefts.length !== 1 || rights.length !== 1) {
    return result('MISMATCH_RED', inWindow[0].sku, inWindow[0].size_eu, lefts[0], rights[0], delta, `Invalid foot count detected: ${lefts.length} Left, ${rights.length} Right.`, true);
  }
  const [left, right] = [lefts[0], rights[0]];
  if (left.sku !== right.sku) return result('MISMATCH_RED', left.sku, left.size_eu, left, right, delta, `SKU mismatch: Left=${left.sku} vs Right=${right.sku}.`, true);
  if (left.size_eu !== right.size_eu) return result('MISMATCH_RED', left.sku, left.size_eu, left, right, delta, `Size mismatch: Left EU ${left.size_eu} vs Right EU ${right.size_eu}.`, true);
  return result('MATCH_GREEN', left.sku, left.size_eu, left, right, delta, `Verified complete pair: ${left.sku} EU ${left.size_eu} (L+R).`, false);
}

const PALETTE = {
  MATCH_GREEN: { bg: '#15803d', fg: '#ffffff', banner: 'PASS — SEAL CARTON' },
  MISMATCH_RED: { bg: '#b91c1c', fg: '#ffffff', banner: 'HALT — PAIR MISMATCH' },
  INCOMPLETE_YELLOW: { bg: '#ca8a04', fg: '#111827', banner: 'SCAN SECOND SHOE' },
};

export function renderBanner(r) {
  const p = PALETTE[r.status];
  return { status: r.status, background_hex: p.bg, foreground_hex: p.fg, headline: p.banner, detail: r.reason, play_buzzer: r.alarm_active };
}

// Python sorts tuples by code point, so compare strings with < rather than localeCompare.
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function reconcileInventory(tags) {
  const buckets = new Map();
  for (const t of tags) {
    validateTag({ ...t, serial: t.serial ?? 0 });
    const key = JSON.stringify([t.location_id, t.sku, t.size_eu]);
    if (!buckets.has(key)) buckets.set(key, { location_id: t.location_id, sku: t.sku, size_eu: t.size_eu, L: 0, R: 0 });
    buckets.get(key)[t.side] += 1;
  }
  return [...buckets.values()]
    .sort((a, b) => cmp(a.location_id, b.location_id) || cmp(a.sku, b.sku) || a.size_eu - b.size_eu)
    .map((b) => ({
      location_id: b.location_id,
      sku: b.sku,
      size_eu: b.size_eu,
      left_count: b.L,
      right_count: b.R,
      sellable_pairs: Math.min(b.L, b.R),
      orphan_side: b.L > b.R ? 'L' : b.R > b.L ? 'R' : null,
      orphan_count: Math.abs(b.L - b.R),
    }));
}

const csvCell = (v) => {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function exportCsv(reports) {
  const head = ['location_id', 'sku', 'size_eu', 'left_count', 'right_count', 'sellable_pairs', 'orphan_side', 'orphan_count'];
  const rows = reports.map((r) => [r.location_id, r.sku, r.size_eu, r.left_count, r.right_count, r.sellable_pairs, r.orphan_side ?? '', r.orphan_count]);
  return [head, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// "location, sku, size, side" per line (header optional). Returns { tags, errors }.
export function parseShelfCsv(text) {
  const tags = [];
  const errors = [];
  String(text).replace(/\r/g, '').split('\n').forEach((line, i) => {
    const cells = line.split(/[,;\t]/).map((c) => c.trim());
    if (!line.trim() || /^location/i.test(cells[0])) return;
    const [location_id, sku, size, side] = cells;
    const tag = { location_id, sku, size_eu: Number(size), side: (side || '').toUpperCase(), serial: 0 };
    try {
      if (!location_id || !sku) throw new Error('Missing location or SKU.');
      validateTag(tag);
      tags.push(tag);
    } catch (e) {
      errors.push({ line: i + 1, message: e.message });
    }
  });
  return { tags, errors };
}
