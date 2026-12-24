-- Which set a box barcode belongs to. Filled by scripts/sync-barcodes.mts from Brickset.
-- A barcode can belong to several sets: every figure of a surprise minifigure series shares one.
create table public.set_barcodes (
  barcode text not null check (barcode ~ '^[0-9]{13}$'), -- a 12-digit UPC is stored with a 0 in front
  set_num text not null,
  primary key (barcode, set_num)
);
create index set_barcodes_set_num on public.set_barcodes (set_num);

-- Nobody can list the table: it is Brickset's data, not ours to hand out in bulk.
alter table public.set_barcodes enable row level security;
revoke all on table public.set_barcodes from anon, authenticated;

-- What the app may do instead: ask about one barcode.
create function public.sets_for_barcode(code text)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select b.set_num from public.set_barcodes b where b.barcode = code order by b.set_num limit 50;
$$;
revoke execute on function public.sets_for_barcode(text) from public;
grant execute on function public.sets_for_barcode(text) to anon, authenticated;
