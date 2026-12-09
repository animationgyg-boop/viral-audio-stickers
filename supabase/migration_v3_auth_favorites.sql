-- Migración v3: Autenticación Google + Favoritos sincronizados + Compras VIP
-- Ejecutar en el SQL Editor de tu proyecto Supabase

create table if not exists public.user_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  sticker_id uuid not null references public.stickers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, sticker_id)
);

create table if not exists public.user_purchases (
  user_id uuid not null references auth.users(id) on delete cascade,
  sticker_id uuid not null references public.stickers(id) on delete cascade,
  payment_ref text,
  created_at timestamptz not null default now(),
  primary key (user_id, sticker_id)
);

create index if not exists idx_user_favorites_user on public.user_favorites (user_id, created_at desc);
create index if not exists idx_user_purchases_user on public.user_purchases (user_id, created_at desc);

alter table public.user_favorites enable row level security;
alter table public.user_purchases enable row level security;

create policy "Users read own favorites"
  on public.user_favorites for select
  using (auth.uid() = user_id);

create policy "Users insert own favorites"
  on public.user_favorites for insert
  with check (auth.uid() = user_id);

create policy "Users delete own favorites"
  on public.user_favorites for delete
  using (auth.uid() = user_id);

create policy "Users read own purchases"
  on public.user_purchases for select
  using (auth.uid() = user_id);
