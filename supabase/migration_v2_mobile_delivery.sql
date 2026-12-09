-- Migración v2: entrega móvil directa por WhatsApp + precios y enlaces de pago
-- Ejecutar en el SQL Editor de tu proyecto Supabase

alter table public.stickers
  add column if not exists price_cents integer not null default 0,
  add column if not exists whatsapp_delivery_url text,
  add column if not exists checkout_url text;
