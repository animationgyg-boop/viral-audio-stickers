# Viral Audio Stickers (Next.js + Supabase + FFmpeg)

Plataforma web para catalogar, reproducir y distribuir **stickers con sonido virales para WhatsApp**, con pipeline local automatizado para convertir cualquier video en los archivos exactos (`sticker.webp` con metadatos `sound-sha256` + `audio.ogg` Opus + `extension_clip.mp4`) y publicarlos en Supabase.

## Estructura

- `src/` — Aplicación Next.js (App Router + Tailwind CSS) conectada a Supabase.
- `scripts/make_sticker.mjs` — Convierte cualquier video en WebP animado (`<= 1 MB` con EXIF `0x5741`), audio Ogg/Opus (`48 kHz`), miniatura y clip MP4.
- `scripts/upload_to_supabase.mjs` — Sube los archivos al bucket `stickers-media` y registra el sticker en la tabla `stickers`.
- `scripts/video_to_web.mjs` — Ejecuta todo en un solo comando (`make_sticker` + `upload_to_supabase`).
- `supabase/schema.sql` — Tablas, RLS, funciones RPC y bucket de Storage.

## Requisitos locales

- Node.js 20+
- `ffmpeg` y `ffprobe` en el `PATH`
- Proyecto Supabase configurado con `supabase/schema.sql`

## Configuración

1. Copia `.env.example` a `.env.local` y completa tus claves de Supabase.
2. Instala dependencias:
   ```bash
   npm install
   ```
3. Inicia el servidor local:
   ```bash
   npm run dev
   ```

## Automatizar cualquier video → Web

```bash
npm run sticker:publish -- --input "ruta/al/video.mp4" --title "Nombre Viral" --tags "meme,viral" --category viral --crop square
```

## Despliegue

Compatible directamente con **Vercel**: importa este repositorio y agrega `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (nunca expongas `SUPABASE_SERVICE_ROLE_KEY` en variables públicas).
