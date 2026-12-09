const userLabel = document.getElementById("user-label");
const statusBar = document.getElementById("status-bar");
const connectView = document.getElementById("connect-view");
const listView = document.getElementById("list-view");
const favList = document.getElementById("favorites-list");
const emptyMsg = document.getElementById("empty-msg");
const refreshBtn = document.getElementById("refresh-btn");
const logoutBtn = document.getElementById("logout-btn");
const openFavsBtn = document.getElementById("open-favs-btn");
const siteUrlInput = document.getElementById("site-url-input");
const previewAudio = document.getElementById("preview-audio");
const DEFAULT_SITE_URL = "https://viral-audio-stickers.vercel.app";

function showStatus(text, isError = false) {
  statusBar.textContent = text;
  statusBar.classList.remove("hidden", "error");
  if (isError) statusBar.classList.add("error");
}

function hideStatus() {
  statusBar.classList.add("hidden");
}

async function getStoredAuth() {
  return new Promise((resolve) => {
    chrome.storage.local.get(["as_auth"], (res) => resolve(res.as_auth || null));
  });
}

async function sendStickerToWhatsApp(sticker, mode, buttonEl) {
  hideStatus();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !(tab.url || "").startsWith("https://web.whatsapp.com")) {
    showStatus("Abre https://web.whatsapp.com en la pestaña activa para enviar.", true);
    return;
  }

  buttonEl.disabled = true;
  showStatus("Subiendo sticker con audio a WhatsApp Web...");

  chrome.tabs.sendMessage(
    tab.id,
    { action: "SEND_AUDIO_STICKER", sticker, mode },
    (resp) => {
      buttonEl.disabled = false;
      if (chrome.runtime.lastError) {
        showStatus("Recarga WhatsApp Web (F5) e intenta de nuevo.", true);
        return;
      }
      if (!resp || !resp.ok) {
        showStatus((resp && resp.error) || "Error enviando el sticker.", true);
        return;
      }
      showStatus(
        mode === "forward"
          ? "¡Listo! Selecciona el contacto en la ventana de Reenviar."
          : "¡Sticker con audio enviado al chat abierto!"
      );
    }
  );
}

function renderFavorites(items) {
  favList.innerHTML = "";
  if (!items || items.length === 0) {
    emptyMsg.classList.remove("hidden");
    return;
  }
  emptyMsg.classList.add("hidden");

  for (const st of items) {
    const card = document.createElement("div");
    card.className = "item";

    const img = document.createElement("img");
    img.className = "thumb";
    img.src = st.thumbUrl;
    img.alt = st.title;

    const meta = document.createElement("div");
    meta.className = "meta";

    const h3 = document.createElement("h3");
    h3.textContent = st.title;

    const span = document.createElement("span");
    span.textContent = `${st.category} · ${Number(st.duration_sec).toFixed(1)}s`;

    const btns = document.createElement("div");
    btns.className = "btns";

    const playBtn = document.createElement("button");
    playBtn.className = "btn-sm btn-play";
    playBtn.textContent = "▶";
    playBtn.title = "Escuchar audio";
    playBtn.onclick = () => {
      previewAudio.src = st.oggUrl;
      previewAudio.play().catch(() => {});
    };

    const sendHereBtn = document.createElement("button");
    sendHereBtn.className = "btn-sm btn-active";
    sendHereBtn.textContent = "Enviar aquí";
    sendHereBtn.onclick = () => sendStickerToWhatsApp(st, "active", sendHereBtn);

    const chooseBtn = document.createElement("button");
    chooseBtn.className = "btn-sm btn-forward";
    chooseBtn.textContent = "Elegir contacto";
    chooseBtn.onclick = () => sendStickerToWhatsApp(st, "forward", chooseBtn);

    btns.append(playBtn, sendHereBtn, chooseBtn);
    meta.append(h3, span, btns);
    card.append(img, meta);
    favList.append(card);
  }
}

async function getStoredSiteUrl() {
  return new Promise((resolve) => {
    chrome.storage.local.get(["as_site_url"], (res) => resolve(res.as_site_url || DEFAULT_SITE_URL));
  });
}

async function loadFavorites() {
  hideStatus();
  const [auth, savedSiteUrl] = await Promise.all([getStoredAuth(), getStoredSiteUrl()]);
  if (siteUrlInput && !siteUrlInput.value) {
    siteUrlInput.value = (auth && auth.apiBase) || savedSiteUrl;
  }
  if (!auth || !auth.accessToken) {
    userLabel.textContent = "Cuenta no conectada";
    connectView.classList.remove("hidden");
    listView.classList.add("hidden");
    logoutBtn.classList.add("hidden");
    return;
  }

  userLabel.textContent = auth.email || "Sesión activa";
  connectView.classList.add("hidden");
  listView.classList.remove("hidden");
  logoutBtn.classList.remove("hidden");

  try {
    const base = (auth.apiBase || savedSiteUrl || DEFAULT_SITE_URL).replace(/\/+$/, "");
    const res = await fetch(`${base}/api/user/favorites`, {
      headers: { Authorization: `Bearer ${auth.accessToken}` },
    });
    const data = await res.json();
    if (!res.ok) {
      showStatus(data.error || "Sesión expirada. Vuelve a conectar en /favoritos.", true);
      if (res.status === 401) {
        connectView.classList.remove("hidden");
      }
      return;
    }
    renderFavorites(data.favorites || []);
  } catch (err) {
    showStatus("No se pudo conectar con la web (" + err.message + ")", true);
  }
}

openFavsBtn.addEventListener("click", () => {
  const base = ((siteUrlInput && siteUrlInput.value) || DEFAULT_SITE_URL).trim().replace(/\/+$/, "");
  chrome.storage.local.set({ as_site_url: base });
  chrome.tabs.create({ url: `${base}/favoritos` });
});

refreshBtn.addEventListener("click", loadFavorites);

logoutBtn.addEventListener("click", () => {
  chrome.storage.local.remove(["as_auth"], loadFavorites);
});

loadFavorites();
