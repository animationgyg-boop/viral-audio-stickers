// Content script en mundo aislado dentro de WhatsApp Web:
// descarga los binarios desde Supabase (evitando el CSP de WhatsApp) y los pasa al mundo MAIN.
if (!window.__AS_WA_BRIDGE_READY__) {
  window.__AS_WA_BRIDGE_READY__ = true;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.action !== "SEND_AUDIO_STICKER") return false;

    (async () => {
      try {
        const { sticker, mode } = message;
        const [webpRes, oggRes] = await Promise.all([
          fetch(sticker.webpUrl),
          fetch(sticker.oggUrl),
        ]);
        if (!webpRes.ok || !oggRes.ok) {
          throw new Error("No se pudieron descargar los archivos del sticker.");
        }

        const webpBuffer = await webpRes.arrayBuffer();
        const oggBuffer = await oggRes.arrayBuffer();
        const requestId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;

        const result = await new Promise((resolve) => {
          const timer = setTimeout(() => {
            window.removeEventListener("message", onReply);
            resolve({ ok: false, error: "Tiempo agotado esperando respuesta de WhatsApp Web." });
          }, 45000);

          function onReply(ev) {
            if (ev.source !== window) return;
            const d = ev.data;
            if (!d || d.type !== "AS_WA_SEND_RESULT" || d.requestId !== requestId) return;
            clearTimeout(timer);
            window.removeEventListener("message", onReply);
            resolve({ ok: Boolean(d.ok), error: d.error || null });
          }

          window.addEventListener("message", onReply);
          window.postMessage(
            {
              type: "AS_WA_SEND_STICKER",
              requestId,
              mode: mode || "forward",
              sticker: {
                title: sticker.title,
                width: Number(sticker.width || 512),
                height: Number(sticker.height || 512),
                seconds: Math.max(1, Math.round(Number(sticker.duration_sec || 3))),
              },
              webpBytes: Array.from(new Uint8Array(webpBuffer)),
              oggBytes: Array.from(new Uint8Array(oggBuffer)),
            },
            "*"
          );
        });

        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: err && err.message ? err.message : String(err) });
      }
    })();

    return true;
  });
}
