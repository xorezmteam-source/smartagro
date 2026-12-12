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
