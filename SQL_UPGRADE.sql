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
