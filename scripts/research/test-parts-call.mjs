// Fetch a set and its full parts list from the Rebrickable API.
// Usage: node --env-file=.env scripts/research/test-parts-call.mjs 42678-1
const KEY = process.env.EXPO_PUBLIC_REBRICKABLE_API_KEY;
if (!KEY) throw new Error('EXPO_PUBLIC_REBRICKABLE_API_KEY missing: copy .env.example to .env');

const setNum = process.argv[2] ?? '42678-1';
const BASE = 'https://rebrickable.com/api/v3/lego';

async function get(url) {
  const res = await fetch(url, { headers: { Authorization: `key ${KEY}`, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url.replace(BASE, '')}`);
  return res.json();
}

const t0 = performance.now();
const set = await get(`${BASE}/sets/${encodeURIComponent(setNum)}/`);

// The parts list is paged; follow `next` until done.
const parts = [];
let calls = 1;
for (let url = `${BASE}/sets/${encodeURIComponent(setNum)}/parts/?page_size=1000&inc_part_details=1`; url; ) {
  const page = await get(url);
  calls++;
  parts.push(...page.results);
  url = page.next;
}
const ms = Math.round(performance.now() - t0);

const real = parts.filter((p) => !p.is_spare);
const pieces = real.reduce((n, p) => n + p.quantity, 0);
const colors = new Set(real.map((p) => p.color.name));
const noImg = real.filter((p) => !p.part.part_img_url).length;

console.log(`${set.set_num} · ${set.name} (${set.year}) · box says ${set.num_parts} pcs`);
console.log(`API: ${calls} calls in ${ms} ms`);
console.log(`Rows: ${parts.length} (${parts.length - real.length} spares) · pieces: ${pieces} · colours: ${colors.size} · rows without image: ${noImg}`);
console.log('\nSample rows (fields the checklist will use):');
for (const p of real.slice(0, 5)) {
  console.log(`  ${p.quantity} × ${p.part.name} | part ${p.part.part_num} | ${p.color.name} #${p.color.rgb} | img ${p.part.part_img_url ? 'yes' : 'no'} | element ${p.element_id ?? '-'}`);
}
