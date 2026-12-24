// Checks the server's Rebrickable client + the app's parser against the real API.
// Usage: node --env-file=supabase/.env scripts/check-manifest.mts [set numbers...]
import assert from 'node:assert/strict';

import { normalizeSetNum, parseManifest } from '../src/lib/parts.ts';
import { RebrickableError, fetchSet, fetchSetParts } from '../supabase/functions/set-manifest/rebrickable.ts';

const key = process.env.REBRICKABLE_KEY;
if (!key) throw new Error('REBRICKABLE_KEY missing: copy supabase/.env.example to supabase/.env');

// normalizeSetNum
assert.equal(normalizeSetNum('31058'), '31058-1');
assert.equal(normalizeSetNum(' 31058 - 2 '), '31058-2');
assert.equal(normalizeSetNum('10698-1'), '10698-1');
assert.equal(normalizeSetNum('ab'), null);
assert.equal(normalizeSetNum('31058/1'), null);
assert.equal(normalizeSetNum(''), null);
console.log('normalizeSetNum: ok');

// parseManifest merges spares and drops spare-only lines
const fakeSet = { set_num: 'x-1', name: 'X', year: 2026, num_parts: 3, set_img_url: null };
const row = (part: string, color: number, quantity: number, is_spare: boolean) => ({
  id: 0, quantity, is_spare, element_id: null,
  part: { part_num: part, name: `Part ${part}`, part_cat_id: 1, part_img_url: null },
  color: { id: color, name: `C${color}`, rgb: 'ff0000', is_trans: false },
});
const m = parseManifest(fakeSet, [row('3023', 1, 2, false), row('3023', 1, 1, true), row('3023', 2, 1, false), row('3024', 1, 1, true)]);
assert.equal(m.parts.length, 2);
assert.deepEqual(m.parts.map((l) => [l.key, l.quantity, l.spares]), [['3023:1', 2, 1], ['3023:2', 1, 0]]);
assert.equal(m.totalPieces, 3);
assert.equal(m.parts[0].color.hex, '#FF0000');
console.log('parseManifest: ok');

// Real API
const sets = process.argv.slice(2).length ? process.argv.slice(2) : ['42678', '31392', '11045'];
for (const input of sets) {
  const num = normalizeSetNum(input)!;
  const t0 = performance.now();
  const [set, rows] = await Promise.all([fetchSet(num, { key }), fetchSetParts(num, { key })]);
  const man = parseManifest(set, rows);
  const ms = Math.round(performance.now() - t0);
  const noImg = man.parts.filter((l) => !l.imageUrl).length;
  console.log(
    `${man.setNum} ${man.name}: ${rows.length} rows -> ${man.parts.length} lines, ${man.totalPieces} pcs ` +
      `(box ${set.num_parts}), ${man.colorCount} colours, ${noImg} without image, ${ms} ms`,
  );
}

// Errors
await assert.rejects(fetchSet('999999999-9', { key }), (e: unknown) => e instanceof RebrickableError && e.kind === 'not-found');
await assert.rejects(fetchSet('42678-1', { key: 'not-a-real-key' }), (e: unknown) => e instanceof RebrickableError && e.kind === 'auth');
console.log('errors (not-found, auth): ok');
