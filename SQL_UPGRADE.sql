-- ============================================================
-- SMART AGRO AI — DATABASE UPGRADE
-- Lokatsiya + Xavfsizlik (rate limiting) qo'shilishi
-- ============================================================
-- Bu faylni Supabase Dashboard → SQL Editor → New Query da ishlating

-- ====== 1. PROFILES jadvaliga lokatsiya columnlari ======
alter table profiles add column if not exists lat double precision;
alter table profiles add column if not exists lng double precision;

-- Bo'sh profillar uchun default location
update profiles set location = 'Toshkent viloyati' where location is null;

-- ====== 2. RATE LIMITS jadvali ======
create table if not exists rate_limits (
  id bigserial primary key,
  identifier text not null,        -- user_id yoki IP
  endpoint text not null,          -- agronom | diagnose | auth | general
  created_at timestamptz default now()
);

-- Tezroq qidirish uchun index
create index if not exists idx_rate_limits_lookup 
  on rate_limits(identifier, endpoint, created_at desc);

-- ====== 3. RLS — rate_limits faqat backendga ochiq ======
alter table rate_limits enable row level security;

-- Hech kim ko'ra olmaydi (faqat service_role)
create policy "service only rate limits read" on rate_limits 
  for select using (false);
create policy "service only rate limits insert" on rate_limits 
  for insert with check (false);

-- ====== 4. Eski rate_limit ma'lumotlarini avtomatik o'chirish ======
-- 24 soatdan eski log'larni har kuni tozalash uchun (CRON funksiya)
create or replace function cleanup_old_rate_limits()
returns void as $$
begin
  delete from rate_limits where created_at < now() - interval '24 hours';
end;
$$ language plpgsql security definer;

-- ====== 5. Profil avtomatik lokatsiyani ko'rsatish ======
-- (oldindan bor edi, lekin yangilangan versiyasini ham qo'yamiz)
create or replace function handle_new_user() returns trigger as $$
begin
  insert into public.profiles (id, full_name, location)
  values (
    new.id, 
    coalesce(new.raw_user_meta_data->>'full_name', 'Fermer'),
    coalesce(new.raw_user_meta_data->>'location', 'Toshkent viloyati')
  );
  return new;
end;
$$ language plpgsql security definer;

-- Trigger qayta yaratish
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- ====== TAYYOR! ======
-- "Success" chiqsa, hammasi o'rnatildi.

-- ====== MARKETPLACE: location va min_order columnlari ======
alter table marketplace_listings add column if not exists location text;
alter table marketplace_listings add column if not exists lat double precision;
alter table marketplace_listings add column if not exists lng double precision;
alter table marketplace_listings add column if not exists min_order integer default 1;
alter table marketplace_listings add column if not exists min_order_unit text default 'kg';
alter table marketplace_listings add column if not exists phone text;
alter table marketplace_listings add column if not exists telegram_username text;
alter table marketplace_listings add column if not exists seller_chat_id bigint;
alter table marketplace_listings add column if not exists is_active boolean default true;

-- ====== ORDERS jadvali (Telegram bot uchun) ======
create table if not exists marketplace_orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references marketplace_listings(id) on delete set null,
  buyer_chat_id bigint not null,
  buyer_name text,
  buyer_phone text,
  quantity text,
  quantity_unit text,
  status text default 'pending', -- pending | accepted | rejected | completed
  created_at timestamptz default now()
);

-- RLS
alter table marketplace_orders enable row level security;
create policy "Users see own orders" on marketplace_orders
  for select using (true);
create policy "Anyone insert order" on marketplace_orders
  for insert with check (true);

-- ====== SMART AGRO MAXIMUM: MARKETPLACE + RADAR + IOT + QR ======
alter table marketplace_listings add column if not exists category text default 'Sabzavot';
alter table marketplace_listings add column if not exists is_forward boolean default false;
alter table marketplace_listings add column if not exists harvest_month text;
alter table marketplace_listings add column if not exists qr_batch_id text;

-- IoT tuproq sensorlari jadvali (ESP32 + namlik/sho'rlanish)
create table if not exists sensor_readings (
  id bigserial primary key,
  device_id text not null default 'esp32-xorazm-01',
  region text default 'Xorazm',
  soil_moisture double precision not null,
  soil_temp double precision,
  ec_salinity double precision,
  ph double precision,
  battery_pct integer,
  created_at timestamptz default now()
);

alter table sensor_readings enable row level security;
create policy "Public read sensors" on sensor_readings for select using (true);
create policy "Anyone insert sensors" on sensor_readings for insert with check (true);

-- ====== 6. SQL RAG: AGRO KNOWLEDGE BASE (FULL-TEXT SEARCH) ======
create table if not exists agro_knowledge (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  category text not null, -- disease | crop | soil | pesticide | calendar
  crop text,
  region text,
  title_uz text not null,
  scientific_name text,
  summary_uz text not null,
  treatments_json jsonb default '[]'::jsonb,
  source_name text not null, -- GBIF | SoilGrids | Wikipedia | FAO | CABI | Local
  source_url text,
  verified_by text default 'open-source-pipeline',
  created_at timestamptz default now(),
  search_tsv tsvector generated always as (
    to_tsvector('simple',
      coalesce(title_uz, '') || ' ' ||
      coalesce(crop, '') || ' ' ||
      coalesce(region, '') || ' ' ||
      coalesce(scientific_name, '') || ' ' ||
      coalesce(summary_uz, '')
    )
  ) stored
);

create index if not exists idx_agro_knowledge_tsv on agro_knowledge using gin(search_tsv);
create index if not exists idx_agro_knowledge_crop on agro_knowledge(crop);
create index if not exists idx_agro_knowledge_region on agro_knowledge(region);

alter table agro_knowledge enable row level security;
drop policy if exists "Public read agro knowledge" on agro_knowledge;
create policy "Public read agro knowledge" on agro_knowledge for select using (true);

-- ====== 7. O'ZBEKISTON PREPARATLAR REYESTRI ======
create table if not exists pesticide_registry (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  active_ingredient text not null,
  ptype text not null, -- chemical | biological | organic
  target_pests text[] default '{}',
  crops text[] default '{}',
  dose_per_liter text,
  dose_per_hectare text,
  waiting_days integer default 7, -- hosil yig'ishdan oldingi kutish muddati (PHI)
  notes_uz text,
  created_at timestamptz default now()
);

alter table pesticide_registry enable row level security;
drop policy if exists "Public read pesticides" on pesticide_registry;
create policy "Public read pesticides" on pesticide_registry for select using (true);

-- ====== 8. HUDUDIY TUPROQ PROFILLARI (ISRIC SoilGrids) ======
create table if not exists soil_profiles (
  region text primary key,
  lat double precision not null,
  lng double precision not null,
  ph_water double precision,
  clay_pct double precision,
  sand_pct double precision,
  organic_carbon_g_kg double precision,
  salinity_risk text default 'moderate',
  source_name text default 'ISRIC SoilGrids v2.0',
  updated_at timestamptz default now()
);

alter table soil_profiles enable row level security;
drop policy if exists "Public read soil profiles" on soil_profiles;
create policy "Public read soil profiles" on soil_profiles for select using (true);

-- ====== 9. AI TRENING DATASET JADVALI (Fine-tuning / Audit) ======
create table if not exists training_samples (
  id uuid primary key default gen_random_uuid(),
  sample_hash text unique not null,
  topic text not null,
  instruction text not null,
  input_context text default '',
  output_uz text not null,
  source_name text not null,
  quality_score numeric(3,2) default 0.90,
  verified_by text default 'rule+open-api', -- claude | ollama | rule+open-api
  created_at timestamptz default now()
);

alter table training_samples enable row level security;
drop policy if exists "Public read training samples" on training_samples;
create policy "Public read training samples" on training_samples for select using (true);

-- ====== 10. SQL RAG QIDIRUV FUNKSIYASI ======
create or replace function search_agro_knowledge(
  query_text text,
  crop_filter text default null,
  max_rows integer default 5
)
returns table (
  slug text,
  category text,
  crop text,
  region text,
  title_uz text,
  scientific_name text,
  summary_uz text,
  treatments_json jsonb,
  source_name text,
  rank real
) as $$
begin
  return query
  select
    k.slug,
    k.category,
    k.crop,
    k.region,
    k.title_uz,
    k.scientific_name,
    k.summary_uz,
    k.treatments_json,
    k.source_name,
    ts_rank(k.search_tsv, plainto_tsquery('simple', coalesce(query_text, ''))) as rank
  from agro_knowledge k
  where (crop_filter is null or crop_filter = '' or lower(coalesce(k.crop, '')) = lower(crop_filter))
    and (
      coalesce(trim(query_text), '') = ''
      or k.search_tsv @@ plainto_tsquery('simple', query_text)
      or k.title_uz ilike '%' || query_text || '%'
      or k.summary_uz ilike '%' || query_text || '%'
    )
  order by rank desc, k.created_at desc
  limit greatest(1, least(max_rows, 25));
end;
$$ language plpgsql stable;

-- ====== 11. EPIDEMIYA RADARI STATISTIKA VIEW ======
create or replace view regional_outbreak_summary as
select
  region,
  count(*) as total_reports,
  count(*) filter (where severity = 'high') as high_severity_reports,
  max(created_at) as last_report_at
from pest_reports
where created_at >= now() - interval '14 days'
group by region
order by total_reports desc;

-- ====== 12. 2-BOSQICH: PGVECTOR + TARIXIY DATA JADVALLARI ======
create extension if not exists vector;

create table if not exists weather_daily (
  id bigserial primary key,
  point text not null,
  date date not null,
  temperature_2m_max double precision,
  temperature_2m_min double precision,
  temperature_2m_mean double precision,
  precipitation_sum double precision,
  et0_fao_evapotranspiration double precision,
  shortwave_radiation_sum double precision,
  windspeed_10m_max double precision,
  unique(point, date)
);
create index if not exists idx_weather_daily_point_date on weather_daily(point, date desc);

create table if not exists soil_points (
  id bigserial primary key,
  point text not null,
  lat double precision not null,
  lon double precision not null,
  property text not null,
  depth text not null,
  mean_value double precision,
  unique(point, property, depth)
);
create index if not exists idx_soil_points_point on soil_points(point);

create table if not exists crop_stats_uz (
  id bigserial primary key,
  domain text default 'production',
  item text not null,
  element text not null,
  year integer not null,
  unit text,
  value double precision,
  unique(domain, item, element, year)
);
create index if not exists idx_crop_stats_item_year on crop_stats_uz(item, year desc);

-- ====== 13. 3-BOSQICH: DISEASE REFERENCE + PGVECTOR EMBEDDINGS ======
create table if not exists disease_reference (
  id bigserial primary key,
  slug text unique not null,
  crop text,
  disease_name text not null,
  chunk_index integer default 0,
  content text not null,
  verified_dose text,
  source_name text default 'EPPO/Plantwise/UzAgro',
  verified_by_agronom boolean default false,
  embedding vector(384),
  created_at timestamptz default now()
);
create index if not exists idx_disease_reference_crop on disease_reference(crop);

alter table disease_reference enable row level security;
drop policy if exists "Public read disease reference" on disease_reference;
create policy "Public read disease reference" on disease_reference for select using (true);

create or replace function match_documents(
  query_embedding vector(384),
  match_count integer default 5,
  crop_filter text default null
)
returns table (
  id bigint,
  slug text,
  crop text,
  disease_name text,
  content text,
  verified_dose text,
  source_name text,
  verified_by_agronom boolean,
  similarity double precision
) as $$
begin
  return query
  select
    d.id,
    d.slug,
    d.crop,
    d.disease_name,
    d.content,
    d.verified_dose,
    d.source_name,
    d.verified_by_agronom,
    1 - (d.embedding <=> query_embedding) as similarity
  from disease_reference d
  where d.embedding is not null
    and (crop_filter is null or crop_filter = '' or lower(coalesce(d.crop, '')) = lower(crop_filter))
  order by d.embedding <=> query_embedding
  limit greatest(1, least(match_count, 20));
end;
$$ language plpgsql stable;

-- ====== 14. 4-BOSQICH: FERMER FIKRI ("TASHXIS TO'G'RIMI?") ======
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  diagnosis_id uuid references diagnoses(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  source text default 'web', -- web | telegram
  crop text,
  predicted_disease text,
  is_correct boolean not null,
  correct_disease text,
  region text,
  notes text,
  created_at timestamptz default now()
);
create index if not exists idx_feedback_created on feedback(created_at desc);

alter table feedback enable row level security;
drop policy if exists "Users read own feedback" on feedback;
create policy "Users read own feedback" on feedback for select using (auth.uid() = user_id or user_id is null);
drop policy if exists "Users insert feedback" on feedback;
create policy "Users insert feedback" on feedback for insert with check (true);

-- ====== 15. MONSTER APP: AGRONOM ADMIN + PAYME / CLICK TO'LOVLAR ======
alter table profiles add column if not exists role text default 'farmer';
alter table profiles add column if not exists plan text default 'free';
alter table profiles add column if not exists telegram_username text;

alter table feedback add column if not exists verified_by_agronom boolean default false;
alter table feedback add column if not exists agronom_note text;

drop policy if exists "Agronom read all feedback" on feedback;
create policy "Agronom read all feedback" on feedback for select
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role in ('admin', 'agronom')));
drop policy if exists "Agronom update feedback" on feedback;
create policy "Agronom update feedback" on feedback for update
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role in ('admin', 'agronom')));

create table if not exists payment_orders (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  provider text not null, -- payme | click
  plan text not null,
  amount_uzs integer not null,
  status text default 'pending', -- pending | paid | canceled
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
alter table payment_orders enable row level security;
drop policy if exists "Users manage own orders" on payment_orders;
create policy "Users manage own orders" on payment_orders for all using (auth.uid() = user_id);
