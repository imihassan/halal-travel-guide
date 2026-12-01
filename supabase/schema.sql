-- Halal Travel Guide database (Supabase / Postgres)
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Traveller',
  avatar_url text,
  -- 'premium' is granted by the server from an active subscription (see below)
  plan text not null default 'free' check (plan in ('free', 'premium')),
  premium_until timestamptz,
  created_at timestamptz not null default now()
);

-- One row per purchase/subscription, from Stripe (web) or the App Store / Play Store.
-- Only the server (service role key, in webhooks) writes here. Users can read their own.
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('stripe', 'apple', 'google')),
  product_id text not null,
  external_id text not null,
  status text not null check (status in ('active', 'trialing', 'past_due', 'canceled', 'expired')),
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, external_id)
);

-- Keep profiles.plan in sync with subscriptions.
create or replace function public.refresh_plan(p_user uuid) returns void
language sql security definer set search_path = public as $$
  update profiles p set
    premium_until = s.until,
    plan = case when s.until > now() then 'premium' else 'free' end
  from (
    select max(current_period_end) as until from subscriptions
    where user_id = p_user and status in ('active', 'trialing')
  ) s
  where p.id = p_user;
$$;

create or replace function public.on_subscription_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform refresh_plan(coalesce(new.user_id, old.user_id));
  return null;
end $$;

drop trigger if exists subscriptions_refresh_plan on subscriptions;
create trigger subscriptions_refresh_plan after insert or update or delete on subscriptions
  for each row execute function on_subscription_change();

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1), 'Traveller'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------------------
-- Places
-- ---------------------------------------------------------------------------
-- A row exists for every place added in the app ("c/<id>") and for every
-- OpenStreetMap place someone has interacted with ("osm/node/123").
create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  kind text not null check (kind in ('restaurant', 'fast_food', 'cafe', 'shop', 'butcher', 'mosque', 'prayer_room')),
  name text not null,
  lat double precision not null,
  lon double precision not null,
  address text,
  cuisine text,
  phone text,
  website text,
  opening_hours text,
  muslim_owned boolean,
  -- What is halal here
  halal_level text not null default 'unknown' check (halal_level in ('fully_halal', 'halal_options', 'unknown')),
  halal_meats text[] not null default '{}',
  alcohol_served boolean,
  pork_served boolean,
  details_note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists places_latlon on places (lat, lon);

-- Who says it is halal
create table if not exists public.halal_sources (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places (id) on delete cascade,
  type text not null check (type in ('certifier', 'owner', 'community', 'import')),
  certifier text,
  certificate_number text,
  valid_until date,
  document_path text, -- file in the "certificates" storage bucket
  note text,
  -- certifier/owner claims can be checked by a moderator later
  status text not null default 'submitted' check (status in ('submitted', 'verified', 'rejected')),
  submitted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists halal_sources_place on halal_sources (place_id);

create table if not exists public.confirmations (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  verdict text not null check (verdict in ('halal', 'not_halal', 'changed')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists confirmations_place on confirmations (place_id);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  rating int not null check (rating between 1 and 5),
  body text not null default '',
  created_at timestamptz not null default now(),
  unique (place_id, user_id)
);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  storage_path text not null, -- file in the "photos" storage bucket
  caption text,
  created_at timestamptz not null default now()
);

create table if not exists public.jummah_times (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references places (id) on delete cascade,
  khutbah text not null, -- "13:15"
  iqamah text,
  language text,
  note text,
  submitted_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_places (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  place_id uuid not null references places (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

create or replace view public.place_stats with (security_invoker = true) as
select
  p.id as place_id,
  p.key,
  (select avg(rating)::float from reviews r where r.place_id = p.id) as rating,
  (select count(*) from reviews r where r.place_id = p.id)::int as review_count,
  (select count(*) from confirmations c where c.place_id = p.id and c.verdict = 'halal')::int as confirm_count,
  (select count(*) from confirmations c where c.place_id = p.id and c.verdict <> 'halal')::int as dispute_count,
  (select max(created_at) from confirmations c where c.place_id = p.id and c.verdict = 'halal') as last_confirmed_at
from places p;

-- Create (or find) the row for a place, so it can receive reviews etc.
create or replace function public.ensure_place(
  p_key text, p_kind text, p_name text, p_lat double precision, p_lon double precision,
  p_address text default null, p_cuisine text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  insert into places (key, kind, name, lat, lon, address, cuisine, created_by)
  values (p_key, p_kind, p_name, p_lat, p_lon, p_address, p_cuisine, auth.uid())
  on conflict (key) do update set name = excluded.name
  returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Row level security: anyone can read, signed-in users can contribute.
-- ---------------------------------------------------------------------------
alter table profiles enable row level security;
alter table subscriptions enable row level security;
alter table places enable row level security;
alter table halal_sources enable row level security;
alter table confirmations enable row level security;
alter table reviews enable row level security;
alter table photos enable row level security;
alter table jummah_times enable row level security;
alter table saved_places enable row level security;

drop policy if exists "profiles read" on profiles;
create policy "profiles read" on profiles for select using (true);
drop policy if exists "profiles update own name" on profiles;
create policy "profiles update own name" on profiles for update using (auth.uid() = id)
  with check (auth.uid() = id);
-- stop users from making themselves premium
revoke update on profiles from authenticated;
grant update (display_name, avatar_url) on profiles to authenticated;

drop policy if exists "subscriptions read own" on subscriptions;
create policy "subscriptions read own" on subscriptions for select using (auth.uid() = user_id);

drop policy if exists "places read" on places;
create policy "places read" on places for select using (true);
drop policy if exists "places insert" on places;
create policy "places insert" on places for insert to authenticated with check (created_by = auth.uid());
drop policy if exists "places update" on places;
create policy "places update" on places for update to authenticated using (true) with check (true);

drop policy if exists "sources read" on halal_sources;
create policy "sources read" on halal_sources for select using (status <> 'rejected');
drop policy if exists "sources insert" on halal_sources;
create policy "sources insert" on halal_sources for insert to authenticated
  with check (submitted_by = auth.uid() and status = 'submitted' and type <> 'import');

drop policy if exists "confirmations read" on confirmations;
create policy "confirmations read" on confirmations for select using (true);
drop policy if exists "confirmations insert" on confirmations;
create policy "confirmations insert" on confirmations for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "reviews read" on reviews;
create policy "reviews read" on reviews for select using (true);
drop policy if exists "reviews write" on reviews;
create policy "reviews write" on reviews for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "reviews update" on reviews;
create policy "reviews update" on reviews for update to authenticated using (user_id = auth.uid());
drop policy if exists "reviews delete" on reviews;
create policy "reviews delete" on reviews for delete to authenticated using (user_id = auth.uid());

drop policy if exists "photos read" on photos;
create policy "photos read" on photos for select using (true);
drop policy if exists "photos insert" on photos;
create policy "photos insert" on photos for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "jummah read" on jummah_times;
create policy "jummah read" on jummah_times for select using (true);
drop policy if exists "jummah insert" on jummah_times;
create policy "jummah insert" on jummah_times for insert to authenticated with check (submitted_by = auth.uid());

drop policy if exists "saved own" on saved_places;
create policy "saved own" on saved_places for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- File storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('certificates', 'certificates', true) on conflict (id) do nothing;

drop policy if exists "upload own folder" on storage.objects;
create policy "upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('photos', 'certificates') and (storage.foldername(name))[1] = auth.uid()::text);
