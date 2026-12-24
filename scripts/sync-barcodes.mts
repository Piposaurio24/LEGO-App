// Copies box barcodes from Brickset into the Supabase table set_barcodes.
// The first run takes every set since FIRST_YEAR; later runs only what changed. Run it about once a week.
// Brickset returns nothing after page 5 of a query (seen December 2026), so big downloads go year by year.
// If Brickset's daily limit is reached it saves its place: run it again the next day.
// Usage: node --env-file=supabase/.env scripts/sync-barcodes.mts [--download-only]
// Needs `npx supabase login` and `npx supabase link` done before.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';

import { toSetBarcodes, toSql, type BricksetSet, type SetBarcodes } from './barcode-rows.ts';

const KEY = process.env.BRICKSET_KEY;
if (!KEY) throw new Error('BRICKSET_KEY missing: copy supabase/.env.example to supabase/.env');

const DIR = new URL('../supabase/.barcodes/', import.meta.url); // ignored by Git
const DOWNLOAD = new URL('download.json', DIR);
const LAST_SYNC = new URL('last-sync.json', DIR);
const PAGE_SIZE = 500; // Brickset's maximum
const MAX_PER_QUERY = 5 * PAGE_SIZE;
const EVERYTHING = '1990-01-01';
const FIRST_YEAR = 2000; // only 1 in 4 sets of that year has a barcode on Brickset, and fewer before
const LAST_YEAR = new Date().getFullYear() + 1; // next year's sets are listed early
const SETS_PER_UPLOAD = 5000;

/** What is kept between runs while a download is unfinished. */
type Download = { since: string; startedOn: string; nextYear: number; sets: SetBarcodes[] };

type Page = { matches: number; sets: BricksetSet[] };

const today = () => new Date().toISOString().slice(0, 10);

function save(file: URL, data: unknown) {
  // Write then rename, so stopping halfway never leaves a damaged file.
  const tmp = new URL(`${file.href}.tmp`);
  writeFileSync(tmp, JSON.stringify(data));
  renameSync(tmp, file);
}

/** Without a year: every year. */
async function getPage(year: number | null, since: string, pageNumber: number): Promise<Page> {
  const res = await fetch('https://brickset.com/api/v3.asmx/getSets', {
    method: 'POST',
    body: new URLSearchParams({
      apiKey: KEY!,
      userHash: '',
      params: JSON.stringify({ ...(year && { year: String(year) }), updatedSince: since, pageSize: PAGE_SIZE, pageNumber, orderBy: 'Number' }),
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`Brickset answered ${res.status}`);
  const body = await res.json();
  if (body.status !== 'success') throw new Error(`Brickset: ${body.message}`);
  return body;
}

async function getSets(year: number | null, since: string, first?: Page): Promise<BricksetSet[]> {
  first ??= await getPage(year, since, 1);
  const sets = first.sets;
  for (let page = 2; sets.length < first.matches; page++) {
    const next = await getPage(year, since, page);
    // Brickset calls this a success, but the list would be missing sets.
    if (!next.sets.length) throw new Error(`${year ?? 'The update'} has ${first.matches} sets but Brickset gave only ${sets.length}`);
    sets.push(...next.sets);
  }
  return sets;
}

mkdirSync(DIR, { recursive: true });
const d: Download = existsSync(DOWNLOAD)
  ? JSON.parse(readFileSync(DOWNLOAD, 'utf8'))
  : {
      since: existsSync(LAST_SYNC) ? JSON.parse(readFileSync(LAST_SYNC, 'utf8')).date : EVERYTHING,
      startedOn: today(),
      nextYear: LAST_YEAR, // newest first: those are the likeliest to be scanned
      sets: [],
    };

try {
  if (d.since !== EVERYTHING && d.nextYear === LAST_YEAR) {
    // A week of changes normally fits in one query, which saves a request per year.
    const first = await getPage(null, d.since, 1);
    if (first.matches <= MAX_PER_QUERY) {
      d.sets = (await getSets(null, d.since, first)).map(toSetBarcodes);
      d.nextYear = FIRST_YEAR - 1; // nothing left to ask
    }
  }
  for (; d.nextYear >= FIRST_YEAR; d.nextYear--) {
    const sets = (await getSets(d.nextYear, d.since)).map(toSetBarcodes);
    d.sets.push(...sets);
    console.log(`${d.nextYear}: ${sets.length} sets, ${sets.filter((s) => s.barcodes.length).length} with a barcode`);
  }
} catch (e) {
  save(DOWNLOAD, d);
  console.error(`Stopped: ${(e as Error).message}`);
  console.error('What was downloaded is saved. Run this again to continue (tomorrow, if the daily limit was reached).');
  process.exit(1);
}
save(DOWNLOAD, d);

const withCode = d.sets.filter((s) => s.barcodes.length).length;
console.log(`${d.sets.length} sets, ${withCode} with a barcode`);
if (process.argv.includes('--download-only')) process.exit(0);

// The Supabase CLI does the writing with your own login, so no database key is kept on disk.
const sqlFile = new URL('upload.sql', DIR);
for (let i = 0; i < d.sets.length; i += SETS_PER_UPLOAD) {
  const sql = toSql(d.sets.slice(i, i + SETS_PER_UPLOAD));
  if (!sql) continue;
  writeFileSync(sqlFile, sql);
  const run = spawnSync('npx supabase db query --remote --yes --file supabase/.barcodes/upload.sql', {
    shell: true,
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
  });
  if (run.status !== 0) {
    console.error(run.stdout, run.stderr);
    console.error('The upload failed. Run this again: the download is saved, and repeating an upload is safe.');
    process.exit(1);
  }
  console.log(`uploaded ${Math.min(i + SETS_PER_UPLOAD, d.sets.length)} of ${d.sets.length}`);
}

// Next time, ask from the day this download STARTED, so nothing changed meanwhile is missed.
save(LAST_SYNC, { date: d.startedOn });
rmSync(DOWNLOAD);
rmSync(sqlFile, { force: true });
console.log('Done.');
