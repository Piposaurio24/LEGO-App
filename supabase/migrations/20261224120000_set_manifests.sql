-- One row per LEGO set: the parts list as Rebrickable gave it, shared by all users.
create table public.set_manifests (
  set_num text primary key,
  payload jsonb not null,
  fetched_at timestamptz not null default now()
);

-- Only the set-manifest function (which uses the secret key) may touch this table.
-- Row Level Security with no policies, plus no privileges, keeps the app's public key out.
alter table public.set_manifests enable row level security;
revoke all on table public.set_manifests from anon, authenticated;
grant select, insert, update on table public.set_manifests to service_role;
