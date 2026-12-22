-- مخطط قاعدة بيانات حاسبة أجرة الميكروباص (الخطوط والرحلات والدفعات)
-- هذا السكربت آمن لإعادة التشغيل: كل خطوة تستخدم if not exists أو drop policy if exists.

-- الجداول الأساسية كما في PRD §6.2
create table if not exists public.routes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  fare_amount numeric(10, 2) not null check (fare_amount >= 0),
  currency text not null default 'EGP',
  created_at timestamptz not null default now()
);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  route_id uuid references public.routes(id) on delete set null,
  fare_snapshot numeric(10, 2) not null check (fare_snapshot >= 0),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  passengers_count integer not null check (passengers_count > 0),
  amount_paid numeric(10, 2) not null check (amount_paid >= 0),
  expected_fare numeric(10, 2) not null check (expected_fare >= 0),
  change_due numeric(10, 2) not null,
  created_at timestamptz not null default now()
);

-- أعمدة إضافية على الرحلات: اسم الخط المحفوظ وقت الرحلة وحالتها وتاريخ انتهائها
alter table public.trips add column if not exists route_name text not null default '';
alter table public.trips add column if not exists currency text not null default 'EGP';
alter table public.trips add column if not exists status text not null default 'active' check (status in ('active', 'archived'));
alter table public.trips add column if not exists ended_at timestamptz;

-- أعمدة إضافية على الدفعات: لقطة الخط وسعر الفرد وقت الدفعة والدافع والملحوظة
alter table public.payments add column if not exists route_id uuid references public.routes(id) on delete set null;
alter table public.payments add column if not exists route_name text not null default '';
alter table public.payments add column if not exists fare_amount numeric(10, 2) not null default 0 check (fare_amount >= 0);
alter table public.payments add column if not exists currency text not null default 'EGP';
alter table public.payments add column if not exists payer_name text;
alter table public.payments add column if not exists note text;

-- فهارس بسيطة لتسريع جلب بيانات كل مستخدم ورحلاته
create index if not exists routes_user_id_idx on public.routes (user_id);
create index if not exists trips_user_id_idx on public.trips (user_id);
create index if not exists payments_trip_id_idx on public.payments (trip_id);

-- تفعيل Row Level Security على الجداول الثلاثة
alter table public.routes enable row level security;
alter table public.trips enable row level security;
alter table public.payments enable row level security;

-- سياسات routes: كل مستخدم يرى ويعدّل بياناته فقط
drop policy if exists routes_select_own on public.routes;
create policy routes_select_own on public.routes
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists routes_insert_own on public.routes;
create policy routes_insert_own on public.routes
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists routes_update_own on public.routes;
create policy routes_update_own on public.routes
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists routes_delete_own on public.routes;
create policy routes_delete_own on public.routes
  for delete to authenticated
  using (auth.uid() = user_id);

-- سياسات trips: كل مستخدم يرى ويعدّل رحلاته فقط
drop policy if exists trips_select_own on public.trips;
create policy trips_select_own on public.trips
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists trips_insert_own on public.trips;
create policy trips_insert_own on public.trips
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists trips_update_own on public.trips;
create policy trips_update_own on public.trips
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists trips_delete_own on public.trips;
create policy trips_delete_own on public.trips
  for delete to authenticated
  using (auth.uid() = user_id);

-- سياسات payments: الوصول عبر الرحلة المالكة فقط
drop policy if exists payments_select_own_trip on public.payments;
create policy payments_select_own_trip on public.payments
  for select to authenticated
  using (exists (select 1 from public.trips t where t.id = payments.trip_id and t.user_id = auth.uid()));

drop policy if exists payments_insert_own_trip on public.payments;
create policy payments_insert_own_trip on public.payments
  for insert to authenticated
  with check (exists (select 1 from public.trips t where t.id = payments.trip_id and t.user_id = auth.uid()));

drop policy if exists payments_update_own_trip on public.payments;
create policy payments_update_own_trip on public.payments
  for update to authenticated
  using (exists (select 1 from public.trips t where t.id = payments.trip_id and t.user_id = auth.uid()))
  with check (exists (select 1 from public.trips t where t.id = payments.trip_id and t.user_id = auth.uid()));

drop policy if exists payments_delete_own_trip on public.payments;
create policy payments_delete_own_trip on public.payments
  for delete to authenticated
  using (exists (select 1 from public.trips t where t.id = payments.trip_id and t.user_id = auth.uid()));
