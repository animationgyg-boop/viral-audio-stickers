// Puente en AudioStickers.lat para recibir la sesión de Google del usuario
window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  const msg = event.data;
  if (!msg || msg.type !== "AUDIOSTICKERS_AUTH_SYNC") return;

  chrome.storage.local.set(
    {
      as_auth: {
        accessToken: msg.accessToken || "",
        email: msg.email || "",
        apiBase: msg.apiBase || window.location.origin,
        syncedAt: Date.now(),
      },
    },
    () => {
      window.postMessage({ type: "AUDIOSTICKERS_AUTH_SYNC_ACK" }, window.location.origin);
    }
  );
});
