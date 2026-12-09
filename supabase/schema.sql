-- Esquema base en Supabase para plataforma web de Stickers con Audio Virales
-- Ejecutar en el SQL Editor de tu proyecto Supabase

create extension if not exists pgcrypto;

create table if not exists public.stickers (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  tags text[] not null default '{}',
  category text not null default 'viral',
  pack_name text not null default 'Viral Audio Stickers',
  publisher text not null default 'WA Sticker Hub',
  duration_sec numeric(5,2) not null,
  width integer not null default 512,
  height integer not null default 512,
  fps integer not null default 20,
  webp_bytes integer not null,
  ogg_bytes integer not null,
  sound_sha256 text not null,
  webp_path text not null,
  ogg_path text not null,
  thumb_path text not null,
  preview_mp4_path text not null,
  extension_clip_path text not null,
  is_premium boolean not null default false,
  price_cents integer not null default 0,
  whatsapp_delivery_url text,
  checkout_url text,
  is_published boolean not null default true,
  plays_count bigint not null default 0,
  downloads_count bigint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.packs (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text,
  cover_thumb_path text,
  is_premium boolean not null default false,
  price_cents integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.pack_stickers (
  pack_id uuid not null references public.packs(id) on delete cascade,
  sticker_id uuid not null references public.stickers(id) on delete cascade,
  position integer not null default 0,
  primary key (pack_id, sticker_id)
);

create index if not exists idx_stickers_tags on public.stickers using gin (tags);
create index if not exists idx_stickers_category on public.stickers (category);
create index if not exists idx_stickers_popular on public.stickers (is_published, downloads_count desc, created_at desc);

alter table public.stickers enable row level security;
alter table public.packs enable row level security;
alter table public.pack_stickers enable row level security;

create policy "Public read published stickers"
  on public.stickers for select
  using (is_published = true);

create policy "Public read published packs"
  on public.packs for select
  using (is_published = true);

create policy "Public read pack_stickers"
  on public.pack_stickers for select
  using (true);

create or replace function public.increment_sticker_play(target_slug text)
returns void
language sql
security definer
as $$
  update public.stickers
  set plays_count = plays_count + 1
  where slug = target_slug and is_published = true;
$$;

create or replace function public.increment_sticker_download(target_slug text)
returns void
language sql
security definer
as $$
  update public.stickers
  set downloads_count = downloads_count + 1
  where slug = target_slug and is_published = true;
$$;

insert into storage.buckets (id, name, public)
values ('stickers-media', 'stickers-media', true)
on conflict (id) do nothing;

create policy "Public read stickers-media"
  on storage.objects for select
  using (bucket_id = 'stickers-media');
