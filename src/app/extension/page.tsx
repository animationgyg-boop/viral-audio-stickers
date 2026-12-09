import Link from "next/link";
import { ArrowLeft, Puzzle, CheckCircle2, MessageCircle } from "lucide-react";

export default function ExtensionGuidePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-8">
      <div>
        <Link href="/favoritos" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white mb-2">
          <ArrowLeft className="h-4 w-4" /> Volver a Mis Favoritos
        </Link>
        <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
          <Puzzle className="h-7 w-7 text-[#25D366]" />
          Extensión AudioStickers para WhatsApp Web
        </h1>
        <p className="mt-2 text-sm text-zinc-300">
          Envía tus stickers con audio favoritos directamente desde WhatsApp Web eligiendo a cualquier contacto o grupo.
        </p>
      </div>

      <ol className="space-y-4">
        <li className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5 space-y-2">
          <span className="text-xs font-bold text-[#25D366]">PASO 1 · CARGAR LA EXTENSIÓN EN CHROME / EDGE / BRAVE</span>
          <p className="text-sm text-zinc-200">
            Abre <code className="rounded bg-black/60 px-2 py-0.5 text-[#25D366]">chrome://extensions</code>, activa el{" "}
            <strong>Modo de desarrollador</strong> y haz clic en <strong>Cargar extensión sin empaquetar</strong> eligiendo la carpeta:
          </p>
          <code className="block rounded-xl bg-black/70 p-3 text-xs text-zinc-200">
            g:\TRANSACCIONES\viral-audio-stickers\chrome-extension
          </code>
        </li>

        <li className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5 space-y-2">
          <span className="text-xs font-bold text-[#25D366]">PASO 2 · CONECTAR TU CUENTA DE GOOGLE</span>
          <p className="text-sm text-zinc-200">
            Inicia sesión con Google desde tu web publicada en Vercel, ve a{" "}
            <Link href="/favoritos" className="underline font-semibold text-[#25D366]">
              Mis Favoritos
            </Link>{" "}
            y pulsa el botón <strong>Conectar con Extensión Chrome</strong> (la extensión detecta automáticamente el dominio de Vercel).
          </p>
        </li>

        <li className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5 space-y-2">
          <span className="text-xs font-bold text-[#25D366]">PASO 3 · ELEGIR CONTACTO Y ENVIAR EN WHATSAPP WEB</span>
          <p className="text-sm text-zinc-200">
            Abre <a href="https://web.whatsapp.com" target="_blank" rel="noopener noreferrer" className="underline text-[#25D366]">web.whatsapp.com</a>, abre el icono de la extensión en la barra superior y elige:
          </p>
          <div className="grid gap-2 sm:grid-cols-2 text-xs text-zinc-300 pt-1">
            <div className="flex items-center gap-2 rounded-xl bg-black/50 p-3">
              <MessageCircle className="h-4 w-4 text-[#25D366]" />
              <span><strong>Enviar al chat abierto:</strong> lo manda al chat que tengas en pantalla.</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-black/50 p-3">
              <CheckCircle2 className="h-4 w-4 text-violet-400" />
              <span><strong>Elegir contacto:</strong> abre el selector nativo de WhatsApp para elegir a quién enviarlo.</span>
            </div>
          </div>
        </li>
      </ol>
    </div>
  );
}
