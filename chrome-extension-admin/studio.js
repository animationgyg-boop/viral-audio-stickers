const DEFAULT_SITE = "https://viral-audio-stickers.vercel.app";
const MAX_STICKER_BYTES = 1_000_000;
const SAFE_WEBP_BYTES = 920_000;
const SAMPLE_RATE = 48000;
const SIDES = [512, 384, 320, 256, 192];
const FPS_LIST = [25, 20, 15, 12, 10];
const DEFAULT_CATEGORIES = [
  { id: "viral", label: "Virales" },
  { id: "memes", label: "Memes" },
  { id: "risas", label: "Risas" },
  { id: "familia-peluche", label: "Familia P. Luche" },
  { id: "anime", label: "Anime" },
  { id: "gaming", label: "Gaming" },
  { id: "futbol", label: "Fútbol" },
  { id: "musica", label: "Música" },
];
const te = new TextEncoder();

// --- Elementos UI ---
const authSubtitleEl = document.getElementById("auth-subtitle");
const syncAuthBtn = document.getElementById("sync-auth-btn");
const toggleCfgBtn = document.getElementById("toggle-cfg-btn");
const cfgPanel = document.getElementById("cfg-panel");
const siteUrlEl = document.getElementById("site-url");
const adminPwdEl = document.getElementById("admin-password");

const tabs = document.querySelectorAll(".tab");
const tabDescEl = document.getElementById("tab-desc");
const creatorView = document.getElementById("creator-view");
const bulkView = document.getElementById("bulk-view");
const manageView = document.getElementById("manage-view");

// --- Elementos Carga Masiva ---
const bulkUrlsEl = document.getElementById("bulk-urls");
const bulkCategoryEl = document.getElementById("bulk-category");
const bulkCropEl = document.getElementById("bulk-crop");
const bulkDurationEl = document.getElementById("bulk-duration");
const bulkTierEl = document.getElementById("bulk-tier");
const bulkPriceUsdEl = document.getElementById("bulk-price-usd");
const bulkCheckoutUrlEl = document.getElementById("bulk-checkout-url");
const bulkMakePackEl = document.getElementById("bulk-make-pack");
const bulkPackFieldsEl = document.getElementById("bulk-pack-fields");
const bulkPackNameEl = document.getElementById("bulk-pack-name");
const bulkPackTierEl = document.getElementById("bulk-pack-tier");
const bulkPackPriceEl = document.getElementById("bulk-pack-price");
const bulkStartBtn = document.getElementById("bulk-start-btn");
const bulkStopBtn = document.getElementById("bulk-stop-btn");
const bulkProgressLabelEl = document.getElementById("bulk-progress-label");
const bulkApproveBarEl = document.getElementById("bulk-approve-bar");
const bulkSelectAllBtn = document.getElementById("bulk-select-all-btn");
const bulkUnselectAllBtn = document.getElementById("bulk-unselect-all-btn");
const bulkApprovedCountEl = document.getElementById("bulk-approved-count");
const bulkPublishApprovedBtn = document.getElementById("bulk-publish-approved-btn");
const bulkStatusEl = document.getElementById("bulk-status");
const bulkResultsEl = document.getElementById("bulk-results");
let bulkCancelRequested = false;
let bulkDrafts = [];

const step1TitleEl = document.getElementById("step1-title");
const primaryBtnLabelEl = document.getElementById("primary-btn-label");
const primaryFileEl = document.getElementById("primary-file");
const primaryFileNameEl = document.getElementById("primary-file-name");
const sourceAudioRow = document.getElementById("source-audio-row");
const audioFileEl = document.getElementById("audio-file");
const audioFileNameEl = document.getElementById("audio-file-name");
const youtubeRowEl = document.getElementById("youtube-row");
const ytUrlInputEl = document.getElementById("yt-url-input");
const ytAnalyzeBtn = document.getElementById("yt-analyze-btn");
const ytStatusEl = document.getElementById("yt-status");
const smartMomentsBarEl = document.getElementById("smart-moments-bar");

const stageEl = document.getElementById("stage");
const previewVideoEl = document.getElementById("preview-video");
const previewImgEl = document.getElementById("preview-img");
const stageEmptyEl = document.getElementById("stage-empty");
const helperAudioEl = document.getElementById("helper-audio");

const cropOverlayEl = document.getElementById("crop-overlay");
const cropBoxEl = document.getElementById("crop-box");
const cropResizeEl = document.getElementById("crop-resize");
const cropInfoLabel = document.getElementById("crop-info-label");

const cropBtns = document.querySelectorAll("#crop-group .seg-btn");
const fitBtns = document.querySelectorAll("#fit-group .seg-btn");
const stereoCheckEl = document.getElementById("stereo-check");

const timelineTrack = document.getElementById("timeline-track");
const timelineRange = document.getElementById("timeline-range");
const timelineCursor = document.getElementById("timeline-cursor");
const handleStart = document.getElementById("handle-start");
const handleEnd = document.getElementById("handle-end");
const totalDurLabel = document.getElementById("total-dur-label");
const cursorLabel = document.getElementById("cursor-label");
const trimDurLabel = document.getElementById("trim-dur-label");

const startInputEl = document.getElementById("start-input");
const endInputEl = document.getElementById("end-input");
const startMinusBtn = document.getElementById("start-minus");
const startPlusBtn = document.getElementById("start-plus");
const startToCursorBtn = document.getElementById("start-to-cursor");
const endMinusBtn = document.getElementById("end-minus");
const endPlusBtn = document.getElementById("end-plus");
const endToCursorBtn = document.getElementById("end-to-cursor");

const playTrimBtn = document.getElementById("play-trim-btn");
const playCursorBtn = document.getElementById("play-cursor-btn");
const playEndBtn = document.getElementById("play-end-btn");

const calcBtn = document.getElementById("calc-btn");
const matrixWrap = document.getElementById("matrix-wrap");
const selectedComboLabel = document.getElementById("selected-combo-label");

const titleInputEl = document.getElementById("title-input");
const categorySelectEl = document.getElementById("category-select");
const newCategoryInputEl = document.getElementById("new-category-input");
const addCategoryBtn = document.getElementById("add-category-btn");
const tagsInputEl = document.getElementById("tags-input");
const tierSelectEl = document.getElementById("tier-select");
const priceUsdEl = document.getElementById("price-usd");
const checkoutUrlEl = document.getElementById("checkout-url");
const createBtn = document.getElementById("create-btn");
const statusBar = document.getElementById("status-bar");
const outputBox = document.getElementById("output-box");
const outWebpImg = document.getElementById("out-webp-img");
const outOggAudio = document.getElementById("out-ogg-audio");
const outStats = document.getElementById("out-stats");
const savePcBtn = document.getElementById("save-pc-btn");
const publishBtn = document.getElementById("publish-btn");
const publishedBanner = document.getElementById("published-banner");

// --- Elementos Vista Gestión (Stickers + Packs) ---
const manageStatusEl = document.getElementById("manage-status");
const packNameInputEl = document.getElementById("pack-name-input");
const packTierSelectEl = document.getElementById("pack-tier-select");
const packPriceUsdEl = document.getElementById("pack-price-usd");
const packDescInputEl = document.getElementById("pack-desc-input");
const packStickerPickerEl = document.getElementById("pack-sticker-picker");
const createPackBtn = document.getElementById("create-pack-btn");
const refreshManageBtn = document.getElementById("refresh-manage-btn");
const packsListEl = document.getElementById("packs-list");
const adminStickersListEl = document.getElementById("admin-stickers-list");

// --- Estado ---
let activeTab = "video"; // "video" | "image-audio" | "anim-audio" | "manage"
let cropMode = "none";   // "none" | "free" | "1:1"
let cropRect = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
let mediaNatW = 512;
let mediaNatH = 512;
let fitMode = "fit";     // "fit" | "crop"
let primaryFile = null;
let audioFile = null;
let primaryKind = "video"; // "video" | "image" | "gif"
let totalDuration = 0;
let startSec = 0;
let endSec = 0;
let cursorSec = 0;
let selectedSide = 512;
let selectedFps = 15;
let playStopTimer = null;
let generatedBundle = null;
let googleToken = "";
let googleEmail = "";
let customCategories = [];
let cachedAdminStickers = [];

// --- Categorías dinámicas ---
function renderCategories(extraNames = [], selectValue = null) {
  const prev = selectValue || categorySelectEl.value || "viral";
  const map = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c.label]));
  for (const name of [...customCategories, ...extraNames]) {
    const id = String(name || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");
    if (id && !map.has(id)) {
      const label = String(name).trim();
      map.set(id, label.charAt(0).toUpperCase() + label.slice(1));
    }
  }
  categorySelectEl.innerHTML = "";
  for (const [id, label] of map.entries()) {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = label;
    categorySelectEl.appendChild(opt);
  }
  if (map.has(prev)) categorySelectEl.value = prev;

  if (bulkCategoryEl) {
    const prevBulk = bulkCategoryEl.value || "auto";
    bulkCategoryEl.innerHTML = "";
    const autoOpt = document.createElement("option");
    autoOpt.value = "auto";
    autoOpt.textContent = "🤖 Automática (Inteligente)";
    bulkCategoryEl.appendChild(autoOpt);
    for (const [id, label] of map.entries()) {
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = label;
      bulkCategoryEl.appendChild(opt);
    }
    bulkCategoryEl.value = prevBulk === "auto" || map.has(prevBulk) ? prevBulk : "auto";
  }
}

chrome.storage.local.get(["as_admin_cfg", "as_custom_categories"], (res) => {
  const cfg = res.as_admin_cfg || {};
  siteUrlEl.value = cfg.siteUrl || DEFAULT_SITE;
  adminPwdEl.value = cfg.adminPassword || "";
  customCategories = Array.isArray(res.as_custom_categories) ? res.as_custom_categories : [];
  renderCategories();
  syncAdminSession(false);
});

addCategoryBtn.addEventListener("click", () => {
  const raw = (newCategoryInputEl.value || "").trim();
  if (!raw) return;
  if (!customCategories.includes(raw)) {
    customCategories.push(raw);
    chrome.storage.local.set({ as_custom_categories: customCategories });
  }
  const slug = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
  renderCategories([raw], slug);
  newCategoryInputEl.value = "";
  setStatus(`Categoría "${raw}" agregada y seleccionada.`);
});

function saveCfg() {
  chrome.storage.local.set({
    as_admin_cfg: {
      siteUrl: (siteUrlEl.value || DEFAULT_SITE).trim().replace(/\/+$/, ""),
      adminPassword: adminPwdEl.value || "",
    },
  });
}

siteUrlEl.addEventListener("change", saveCfg);
adminPwdEl.addEventListener("change", saveCfg);
toggleCfgBtn.addEventListener("click", () => cfgPanel.classList.toggle("hidden"));

// --- Auto-sincronización de sesión Google Admin (sin pedir contraseña) ---
async function tryReadGoogleSessionFromTabs() {
  try {
    const tabs = await chrome.tabs.query({
      url: ["https://*.vercel.app/*", "http://localhost:3000/*"],
    });
    for (const tab of tabs) {
      if (!tab.id) continue;
      try {
        const res = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              if (!k || !/^sb-.*-auth-token$/i.test(k)) continue;
              try {
                const parsed = JSON.parse(localStorage.getItem(k) || "null");
                const session = parsed?.currentSession || parsed?.session || parsed;
                if (session?.access_token) {
                  return {
                    token: session.access_token,
                    email: session.user?.email || "",
                    origin: window.location.origin,
                  };
                }
              } catch {
                // ignore
              }
            }
            return null;
          },
        });
        const hit = res && res[0] && res[0].result;
        if (hit && hit.token) return hit;
      } catch {
        // ignore tab error
      }
    }
  } catch {
    // ignore
  }
  return null;
}

async function syncAdminSession(showAlert = true) {
  const hit = await tryReadGoogleSessionFromTabs();
  if (hit && hit.token) {
    googleToken = hit.token;
    googleEmail = hit.email || "";
    if (hit.origin && (!siteUrlEl.value || siteUrlEl.value === DEFAULT_SITE)) {
      siteUrlEl.value = hit.origin;
      saveCfg();
    }
    authSubtitleEl.textContent = `Conectado sin contraseña como ${googleEmail || "Admin Google"} · máximo 1 MB por sticker`;
    if (showAlert) setStatus(`Sesión sincronizada con Google (${googleEmail}).`);
    return true;
  }
  authSubtitleEl.textContent = adminPwdEl.value
    ? "Usando clave Admin guardada · máximo 1 MB por sticker"
    : "Abre tu web en Vercel con tu cuenta Google (animationgyg@gmail.com) y pulsa ↻ Sincronizar Google";
  if (showAlert) {
    setStatus("No se detectó pestaña abierta con sesión de Google. Abre tu web e inicia sesión.", true);
  }
  return false;
}

syncAuthBtn.addEventListener("click", () => syncAdminSession(true));

async function adminFetch(path, options = {}) {
  const base = (siteUrlEl.value || DEFAULT_SITE).trim().replace(/\/+$/, "");
  const buildHeaders = () => {
    const h = new Headers(options.headers || {});
    if (googleToken) h.set("Authorization", `Bearer ${googleToken}`);
    if (adminPwdEl.value) h.set("x-admin-password", adminPwdEl.value);
    return h;
  };

  let res = await fetch(`${base}${path}`, { ...options, headers: buildHeaders() });
  if (res.status === 401) {
    const ok = await syncAdminSession(false);
    if (ok) {
      res = await fetch(`${base}${path}`, { ...options, headers: buildHeaders() });
    }
  }
  return res;
}

tierSelectEl.addEventListener("change", () => {
  const vip = tierSelectEl.value === "vip";
  priceUsdEl.disabled = !vip;
  checkoutUrlEl.disabled = !vip;
});

packTierSelectEl.addEventListener("change", () => {
  packPriceUsdEl.disabled = packTierSelectEl.value !== "vip";
});

function setStatus(msg, isError = false) {
  statusBar.textContent = msg;
  statusBar.classList.remove("hidden", "error");
  if (isError) statusBar.classList.add("error");
}

function setManageStatus(msg, isError = false) {
  manageStatusEl.textContent = msg;
  manageStatusEl.classList.remove("hidden", "error");
  if (isError) manageStatusEl.classList.add("error");
}

// --- Pestañas ---
const TAB_INFO = {
  video: {
    desc: "Un video con su propio sonido: se recorta el tramo y la imagen y el audio van juntos.",
    step1: "Video",
    btn: "Elegir video...",
    accept: "video/*",
    hint: "Cualquier video con sonido.",
    needAudioRow: false,
  },
  "image-audio": {
    desc: "Una imagen fija con el audio que elijas: el sticker dura lo que dure el tramo de audio.",
    step1: "Imagen y audio",
    btn: "Elegir imagen...",
    accept: "image/*",
    hint: "PNG, JPG o WebP.",
    needAudioRow: true,
  },
  "anim-audio": {
    desc: "Una animación (video o GIF) acompañada de otro audio independiente.",
    step1: "Video o GIF + audio",
    btn: "Elegir video o GIF...",
    accept: "video/*,image/gif,image/webp",
    hint: "Video MP4/WebM, GIF o WebP animado.",
    needAudioRow: true,
  },
  manage: {
    desc: "Administra tus stickers subidos (elimina los que no quieras) y arma Packs VIP o Gratis.",
  },
  bulk: {
    desc: "Pega múltiples enlaces de TikTok y YouTube: el sistema reconoce el mejor momento, título y categoría, crea cada sticker con audio y los publica en lote.",
  },
};

tabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabs.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeTab = btn.dataset.tab;
    const info = TAB_INFO[activeTab];
    tabDescEl.textContent = info.desc;

    creatorView.classList.add("hidden");
    bulkView.classList.add("hidden");
    manageView.classList.add("hidden");

    if (activeTab === "manage") {
      manageView.classList.remove("hidden");
      loadManageData();
      return;
    }

    if (activeTab === "bulk") {
      bulkView.classList.remove("hidden");
      return;
    }

    creatorView.classList.remove("hidden");
    step1TitleEl.textContent = info.step1;
    primaryBtnLabelEl.textContent = info.btn;
    primaryFileEl.accept = info.accept;
    primaryFileNameEl.textContent = info.hint;
    sourceAudioRow.classList.toggle("hidden", !info.needAudioRow);
    youtubeRowEl.classList.toggle("hidden", activeTab !== "video");
    resetSources();
  });
});

function resetSources() {
  primaryFile = null;
  audioFile = null;
  totalDuration = 0;
  startSec = 0;
  endSec = 0;
  cursorSec = 0;
  generatedBundle = null;
  previewVideoEl.classList.add("hidden");
  previewImgEl.classList.add("hidden");
  stageEmptyEl.classList.remove("hidden");
  cropOverlayEl.classList.add("hidden");
  smartMomentsBarEl.classList.add("hidden");
  ytStatusEl.classList.add("hidden");
  outputBox.classList.add("hidden");
  matrixWrap.classList.add("hidden");
  renderTimeline();
}

// --- Recuadro de recorte interactivo (1:1 / Libre) ---
function getDisplayedMediaRect() {
  const stageRect = stageEl.getBoundingClientRect();
  const sw = stageRect.width;
  const sh = stageRect.height;
  const aspect = mediaNatW / Math.max(1, mediaNatH);
  let w = sw;
  let h = w / aspect;
  if (h > sh) {
    h = sh;
    w = h * aspect;
  }
  return {
    left: (sw - w) / 2,
    top: (sh - h) / 2,
    width: w,
    height: h,
  };
}

function initSquareCrop() {
  const disp = getDisplayedMediaRect();
  const sidePx = Math.min(disp.width, disp.height) * 0.78;
  const wNorm = sidePx / disp.width;
  const hNorm = sidePx / disp.height;
  cropRect = {
    x: (1 - wNorm) / 2,
    y: (1 - hNorm) / 2,
    w: wNorm,
    h: hNorm,
  };
}

function renderCropOverlay() {
  if (!primaryFile || cropMode === "none") {
    cropOverlayEl.classList.add("hidden");
    cropInfoLabel.classList.add("hidden");
    return;
  }
  const disp = getDisplayedMediaRect();
  if (disp.width < 10 || disp.height < 10) return;

  cropOverlayEl.style.left = `${disp.left}px`;
  cropOverlayEl.style.top = `${disp.top}px`;
  cropOverlayEl.style.width = `${disp.width}px`;
  cropOverlayEl.style.height = `${disp.height}px`;
  cropOverlayEl.classList.remove("hidden");
  cropInfoLabel.classList.remove("hidden");

  cropBoxEl.style.left = `${cropRect.x * 100}%`;
  cropBoxEl.style.top = `${cropRect.y * 100}%`;
  cropBoxEl.style.width = `${cropRect.w * 100}%`;
  cropBoxEl.style.height = `${cropRect.h * 100}%`;
}

window.addEventListener("resize", renderCropOverlay);

cropBoxEl.addEventListener("mousedown", (e) => {
  if (e.target === cropResizeEl) return;
  e.preventDefault();
  e.stopPropagation();
  const overlayRect = cropOverlayEl.getBoundingClientRect();
  const startX = e.clientX;
  const startY = e.clientY;
  const orig = { ...cropRect };

  const onMove = (ev) => {
    const dx = (ev.clientX - startX) / overlayRect.width;
    const dy = (ev.clientY - startY) / overlayRect.height;
    cropRect.x = Math.max(0, Math.min(1 - orig.w, orig.x + dx));
    cropRect.y = Math.max(0, Math.min(1 - orig.h, orig.y + dy));
    renderCropOverlay();
  };
  const onUp = () => {
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
  };
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
});

cropResizeEl.addEventListener("mousedown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  const overlayRect = cropOverlayEl.getBoundingClientRect();
  const startX = e.clientX;
  const startY = e.clientY;
  const orig = { ...cropRect };

  const onMove = (ev) => {
    const dx = (ev.clientX - startX) / overlayRect.width;
    const dy = (ev.clientY - startY) / overlayRect.height;
    if (cropMode === "1:1") {
      const origPx = orig.w * overlayRect.width;
      const deltaPx = Math.max(ev.clientX - startX, ev.clientY - startY);
      const maxPx = Math.min(
        (1 - orig.x) * overlayRect.width,
        (1 - orig.y) * overlayRect.height
      );
      const nextPx = Math.max(40, Math.min(maxPx, origPx + deltaPx));
      cropRect.w = nextPx / overlayRect.width;
      cropRect.h = nextPx / overlayRect.height;
    } else {
      cropRect.w = Math.max(0.15, Math.min(1 - orig.x, orig.w + dx));
      cropRect.h = Math.max(0.15, Math.min(1 - orig.y, orig.h + dy));
    }
    renderCropOverlay();
  };
  const onUp = () => {
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
  };
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
});

cropBtns.forEach((b) => {
  b.addEventListener("click", () => {
    cropBtns.forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    cropMode = b.dataset.crop;
    if (cropMode === "1:1") {
      initSquareCrop();
    } else if (cropMode === "free") {
      cropRect = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
    }
    renderCropOverlay();
  });
});

fitBtns.forEach((b) => {
  b.addEventListener("click", () => {
    fitBtns.forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    fitMode = b.dataset.fit;
  });
});

// --- Carga de archivos ---
primaryFileEl.addEventListener("change", async () => {
  const f = primaryFileEl.files && primaryFileEl.files[0];
  if (!f) return;
  primaryFile = f;
  primaryFileNameEl.textContent = `${f.name} (${(f.size / 1024).toFixed(0)} KB)`;
  if (!titleInputEl.value) {
    titleInputEl.value = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  }

  const isImg = /^image\//i.test(f.type);
  const url = URL.createObjectURL(f);
  loadPrimaryMediaFile(f, url);
});

function loadPrimaryMediaFile(f, url, presetTrim = null) {
  primaryFile = f;
  primaryFileNameEl.textContent = `${f.name} (${(f.size / 1024).toFixed(0)} KB)`;
  if (!titleInputEl.value) {
    titleInputEl.value = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  }

  const isImg = /^image\//i.test(f.type);
  stageEmptyEl.classList.add("hidden");

  if (isImg) {
    primaryKind = activeTab === "anim-audio" ? "gif" : "image";
    previewVideoEl.classList.add("hidden");
    previewImgEl.src = url;
    previewImgEl.classList.remove("hidden");
    previewImgEl.onload = () => {
      mediaNatW = previewImgEl.naturalWidth || 512;
      mediaNatH = previewImgEl.naturalHeight || 512;
      if (cropMode === "1:1") initSquareCrop();
      renderCropOverlay();
    };
    if (activeTab === "anim-audio" && !audioFile) {
      totalDuration = 4;
      startSec = 0;
      endSec = 4;
      cursorSec = 0;
      renderTimeline();
    }
  } else {
    primaryKind = "video";
    previewImgEl.classList.add("hidden");
    previewVideoEl.src = url;
    previewVideoEl.classList.remove("hidden");
    previewVideoEl.onloadedmetadata = () => {
      mediaNatW = previewVideoEl.videoWidth || 512;
      mediaNatH = previewVideoEl.videoHeight || 512;
      if (cropMode === "1:1") initSquareCrop();
      renderCropOverlay();
      if (activeTab === "video" || !audioFile) {
        totalDuration = Number(previewVideoEl.duration || 4);
        if (presetTrim) {
          startSec = Math.max(0, Math.min(totalDuration - 0.3, presetTrim.startSec));
          endSec = Math.max(startSec + 0.3, Math.min(totalDuration, presetTrim.endSec));
          cursorSec = startSec;
        } else {
          startSec = 0;
          endSec = Math.min(totalDuration, 10);
          cursorSec = 0;
        }
        seekPreview(startSec);
        renderTimeline();
      }
    };
  }
}

function setYtStatus(msg, isError = false) {
  ytStatusEl.textContent = msg;
  ytStatusEl.classList.remove("hidden", "error");
  if (isError) ytStatusEl.classList.add("error");
}

async function youtubeFetch(path, options = {}) {
  const configuredBase = (siteUrlEl.value || DEFAULT_SITE).trim().replace(/\/+$/, "");
  const bases = Array.from(new Set(["http://localhost:3000", configuredBase]));
  let lastErr = null;
  for (const base of bases) {
    try {
      const h = new Headers(options.headers || {});
      if (googleToken) h.set("Authorization", `Bearer ${googleToken}`);
      if (adminPwdEl.value) h.set("x-admin-password", adminPwdEl.value);
      let res = await fetch(`${base}${path}`, { ...options, headers: h });
      if (res.status === 401) {
        const ok = await syncAdminSession(false);
        if (ok) {
          const h2 = new Headers(options.headers || {});
          if (googleToken) h2.set("Authorization", `Bearer ${googleToken}`);
          if (adminPwdEl.value) h2.set("x-admin-password", adminPwdEl.value);
          res = await fetch(`${base}${path}`, { ...options, headers: h2 });
        }
      }
      if (res.status === 501 && base !== "http://localhost:3000") continue;
      return { res, base };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("No se pudo conectar con http://localhost:3000 para descargar de YouTube.");
}

ytAnalyzeBtn.addEventListener("click", async () => {
  const ytUrl = (ytUrlInputEl.value || "").trim();
  if (!ytUrl) {
    setYtStatus("Pega primero un enlace de YouTube o YouTube Shorts.", true);
    return;
  }

  ytAnalyzeBtn.disabled = true;
  smartMomentsBarEl.classList.add("hidden");
  setYtStatus("Analizando YouTube (momentos virales, audio y categoría)...");

  try {
    const { res, base } = await youtubeFetch("/api/admin/youtube", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: ytUrl }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Error HTTP ${res.status}`);

    setYtStatus("Descargando tramo optimizado al visor...");
    const clipRes = await fetch(`${base}${data.clipUrl}`);
    if (!clipRes.ok) throw new Error("No se pudo descargar el video temporal.");
    const clipBlob = await clipRes.blob();
    const mp4File = new File([clipBlob], `${data.suggestedTitle || "youtube"}.mp4`, { type: "video/mp4" });

    titleInputEl.value = data.suggestedTitle || "";
    renderCategories([data.suggestedCategory], data.suggestedCategory);
    if (Array.isArray(data.suggestedTags)) {
      tagsInputEl.value = data.suggestedTags.join(", ");
    }

    const moments = Array.isArray(data.moments) ? data.moments : [];
    const firstMoment = moments[0] || { startSec: 0, endSec: 4 };

    smartMomentsBarEl.innerHTML = "";
    if (moments.length > 0) {
      const label = document.createElement("span");
      label.className = "muted";
      label.textContent = "Momentos detectados:";
      smartMomentsBarEl.appendChild(label);
      moments.forEach((m, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `moment-pill ${idx === 0 ? "active" : ""}`;
        b.textContent = `${m.label} (${m.startSec.toFixed(1)}s–${m.endSec.toFixed(1)}s)`;
        b.onclick = () => {
          smartMomentsBarEl.querySelectorAll(".moment-pill").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          startSec = m.startSec;
          endSec = m.endSec;
          cursorSec = m.startSec;
          seekPreview(startSec);
          renderTimeline();
        };
        smartMomentsBarEl.appendChild(b);
      });
      smartMomentsBarEl.classList.remove("hidden");
    }

    loadPrimaryMediaFile(mp4File, URL.createObjectURL(mp4File), firstMoment);
    setYtStatus(`¡Listo! Categoría sugerida: "${data.suggestedCategory}" · Tramo colocado en el mejor momento (${firstMoment.startSec.toFixed(1)}s–${firstMoment.endSec.toFixed(1)}s).`);
  } catch (err) {
    setYtStatus(err && err.message ? err.message : String(err), true);
  } finally {
    ytAnalyzeBtn.disabled = false;
  }
});

audioFileEl.addEventListener("change", async () => {
  const f = audioFileEl.files && audioFileEl.files[0];
  if (!f) return;
  audioFile = f;
  audioFileNameEl.textContent = `${f.name} (${(f.size / 1024).toFixed(0)} KB)`;
  const url = URL.createObjectURL(f);
  helperAudioEl.src = url;
  helperAudioEl.onloadedmetadata = () => {
    totalDuration = Number(helperAudioEl.duration || 4);
    startSec = 0;
    endSec = Math.min(totalDuration, 10);
    cursorSec = 0;
    renderTimeline();
  };
});

// --- Timeline y controles de tramo ---
function clampTimeline() {
  if (totalDuration <= 0) {
    startSec = 0;
    endSec = 0;
    cursorSec = 0;
    return;
  }
  startSec = Math.max(0, Math.min(totalDuration - 0.2, startSec));
  endSec = Math.max(startSec + 0.2, Math.min(totalDuration, endSec));
  cursorSec = Math.max(0, Math.min(totalDuration, cursorSec));
}

function renderTimeline() {
  clampTimeline();
  const dur = Math.max(0.01, totalDuration);
  const pStart = totalDuration > 0 ? (startSec / dur) * 100 : 0;
  const pEnd = totalDuration > 0 ? (endSec / dur) * 100 : 0;
  const pCursor = totalDuration > 0 ? (cursorSec / dur) * 100 : 0;

  timelineRange.style.left = `${pStart}%`;
  timelineRange.style.width = `${Math.max(0, pEnd - pStart)}%`;
  handleStart.style.left = `${pStart}%`;
  handleEnd.style.left = `${pEnd}%`;
  timelineCursor.style.left = `${pCursor}%`;

  totalDurLabel.textContent = `${totalDuration.toFixed(2)} s`;
  cursorLabel.textContent = `cursor ${cursorSec.toFixed(2)} s`;
  trimDurLabel.textContent = `duración ${(endSec - startSec).toFixed(2)} s`;
  startInputEl.value = startSec.toFixed(2);
  endInputEl.value = endSec.toFixed(2);
}

function seekPreview(sec) {
  if (primaryKind === "video" && !previewVideoEl.classList.contains("hidden")) {
    previewVideoEl.currentTime = Math.min(sec, Math.max(0, (previewVideoEl.duration || sec) - 0.01));
  }
  if (audioFile) {
    helperAudioEl.currentTime = Math.min(sec, Math.max(0, (helperAudioEl.duration || sec) - 0.01));
  }
}

function setupDrag(el, onMoveRatio) {
  el.addEventListener("mousedown", (e) => {
    e.stopPropagation();
    const move = (ev) => {
      const rect = timelineTrack.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      onMoveRatio(ratio);
      renderTimeline();
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  });
}

setupDrag(handleStart, (r) => {
  startSec = Math.min(endSec - 0.2, r * totalDuration);
  cursorSec = startSec;
  seekPreview(startSec);
});

setupDrag(handleEnd, (r) => {
  endSec = Math.max(startSec + 0.2, r * totalDuration);
  cursorSec = endSec;
  seekPreview(endSec);
});

timelineTrack.addEventListener("mousedown", (e) => {
  if (e.target === handleStart || e.target === handleEnd || totalDuration <= 0) return;
  const move = (ev) => {
    const rect = timelineTrack.getBoundingClientRect();
    const r = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    cursorSec = r * totalDuration;
    seekPreview(cursorSec);
    renderTimeline();
  };
  move(e);
  const up = () => {
    window.removeEventListener("mousemove", move);
    window.removeEventListener("mouseup", up);
  };
  window.addEventListener("mousemove", move);
  window.addEventListener("mouseup", up);
});

startInputEl.addEventListener("change", () => { startSec = Number(startInputEl.value) || 0; seekPreview(startSec); renderTimeline(); });
endInputEl.addEventListener("change", () => { endSec = Number(endInputEl.value) || 0; seekPreview(endSec); renderTimeline(); });
startMinusBtn.addEventListener("click", () => { startSec -= 0.05; seekPreview(startSec); renderTimeline(); });
startPlusBtn.addEventListener("click", () => { startSec += 0.05; seekPreview(startSec); renderTimeline(); });
startToCursorBtn.addEventListener("click", () => { startSec = cursorSec; seekPreview(startSec); renderTimeline(); });
endMinusBtn.addEventListener("click", () => { endSec -= 0.05; seekPreview(endSec); renderTimeline(); });
endPlusBtn.addEventListener("click", () => { endSec += 0.05; seekPreview(endSec); renderTimeline(); });
endToCursorBtn.addEventListener("click", () => { endSec = cursorSec; seekPreview(endSec); renderTimeline(); });

function playSegment(fromSec, toSec) {
  if (totalDuration <= 0) return;
  clearTimeout(playStopTimer);
  const durMs = Math.max(100, (toSec - fromSec) * 1000);
  const audioEl = audioFile ? helperAudioEl : (primaryKind === "video" ? previewVideoEl : null);
  if (primaryKind === "video" && !audioFile) {
    previewVideoEl.muted = false;
    previewVideoEl.currentTime = fromSec;
    previewVideoEl.play().catch(() => {});
  } else if (audioEl) {
    if (primaryKind === "video") {
      previewVideoEl.muted = true;
      previewVideoEl.currentTime = 0;
      previewVideoEl.play().catch(() => {});
    }
    audioEl.currentTime = fromSec;
    audioEl.play().catch(() => {});
  }
  playStopTimer = setTimeout(() => {
    previewVideoEl.pause();
    helperAudioEl.pause();
  }, durMs);
}

playTrimBtn.addEventListener("click", () => playSegment(startSec, endSec));
playCursorBtn.addEventListener("click", () => playSegment(cursorSec, endSec));
playEndBtn.addEventListener("click", () => playSegment(Math.max(startSec, endSec - 1.5), endSec));

// --- Utilidades binarias Ogg/Opus + WebP EXIF ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) r = r & 0x80000000 ? ((r << 1) ^ 0x04c11db7) >>> 0 : (r << 1) >>> 0;
    t[i] = r >>> 0;
  }
  return t;
})();

function oggCrc(buf) {
  let c = 0;
  for (let i = 0; i < buf.length; i++) c = ((c << 8) ^ CRC_TABLE[((c >>> 24) ^ buf[i]) & 0xff]) >>> 0;
  return c >>> 0;
}

function concatBytes(parts) {
  const len = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function makeOggPage(headerType, granule, serial, seq, packets) {
  const lacing = [];
  for (const p of packets) {
    let len = p.length;
    while (len >= 255) { lacing.push(255); len -= 255; }
    lacing.push(len);
  }
  const dataLen = packets.reduce((a, p) => a + p.length, 0);
  const page = new Uint8Array(27 + lacing.length + dataLen);
  const dv = new DataView(page.buffer);
  page.set(te.encode("OggS"), 0);
  page[4] = 0;
  page[5] = headerType;
  dv.setBigInt64(6, BigInt(granule), true);
  dv.setUint32(14, serial, true);
  dv.setUint32(18, seq, true);
  dv.setUint32(22, 0, true);
  page[26] = lacing.length;
  page.set(lacing, 27);
  let o = 27 + lacing.length;
  for (const p of packets) { page.set(p, o); o += p.length; }
  dv.setUint32(22, oggCrc(page), true);
  return page;
}

function buildOggOpus(packets, preSkip, totalSamples, channels) {
  const serial = (Math.random() * 0xffffffff) >>> 0;
  const head = new Uint8Array(19);
  head.set(te.encode("OpusHead"), 0);
  head[8] = 1;
  head[9] = channels;
  new DataView(head.buffer).setUint16(10, preSkip, true);
  new DataView(head.buffer).setUint32(12, SAMPLE_RATE, true);

  const vendor = te.encode("AudioStickersStudio");
  const tags = new Uint8Array(8 + 4 + vendor.length + 4);
  tags.set(te.encode("OpusTags"), 0);
  new DataView(tags.buffer).setUint32(8, vendor.length, true);
  tags.set(vendor, 12);

  const pages = [makeOggPage(0x02, 0, serial, 0, [head]), makeOggPage(0x00, 0, serial, 1, [tags])];
  const finalGranule = preSkip + totalSamples;
  const PER_PAGE = 50;
  let seq = 2;
  for (let i = 0; i < packets.length; i += PER_PAGE) {
    const group = packets.slice(i, i + PER_PAGE);
    const last = i + PER_PAGE >= packets.length;
    const granule = last ? finalGranule : Math.min(finalGranule, preSkip + (i + group.length) * 960);
    pages.push(makeOggPage(last ? 0x04 : 0x00, granule, serial, seq++, group));
  }
  return concatBytes(pages);
}

async function encodeAudioOgg(file, start, dur, stereo) {
  if (typeof AudioEncoder === "undefined") {
    throw new Error("AudioEncoder (WebCodecs) no disponible en este navegador.");
  }
  const buf = await file.arrayBuffer();
  const dctx = new OfflineAudioContext(1, SAMPLE_RATE, SAMPLE_RATE);
  const decoded = await dctx.decodeAudioData(buf);
  const chCount = stereo && decoded.numberOfChannels >= 2 ? 2 : 1;
  const len = Math.max(1, Math.round(dur * SAMPLE_RATE));
  const octx = new OfflineAudioContext(chCount, len, SAMPLE_RATE);
  const src = octx.createBufferSource();
  src.buffer = decoded;
  src.connect(octx.destination);
  src.start(0, start, dur);
  const rendered = await octx.startRendering();
  const chans = Array.from({ length: chCount }, (_, c) => rendered.getChannelData(c));
  const bitrate = chCount === 2 ? 64000 : 32000;

  const packets = [];
  let preSkip = 312;
  let encErr = null;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => {
      const out = new Uint8Array(chunk.byteLength);
      chunk.copyTo(out);
      packets.push(out);
      if (meta?.decoderConfig?.description) {
        const desc = new Uint8Array(meta.decoderConfig.description);
        if (desc.length >= 12) preSkip = new DataView(desc.buffer, desc.byteOffset, desc.byteLength).getUint16(10, true);
      }
    },
    error: (e) => { encErr = e; },
  });
  encoder.configure({ codec: "opus", sampleRate: SAMPLE_RATE, numberOfChannels: chCount, bitrate });

  const block = 960 * 50;
  for (let i = 0; i < len; i += block) {
    const n = Math.min(block, len - i);
    const planar = new Float32Array(n * chCount);
    for (let c = 0; c < chCount; c++) planar.set(chans[c].subarray(i, i + n), c * n);
    const ad = new AudioData({
      format: "f32-planar",
      sampleRate: SAMPLE_RATE,
      numberOfFrames: n,
      numberOfChannels: chCount,
      timestamp: Math.round((i / SAMPLE_RATE) * 1_000_000),
      data: planar,
    });
    encoder.encode(ad);
    ad.close();
  }
  await encoder.flush();
  encoder.close();
  if (encErr) throw encErr;

  const oggBytes = buildOggOpus(packets, preSkip, len, chCount);
  const digest = await crypto.subtle.digest("SHA-256", oggBytes);
  let bin = "";
  for (const b of new Uint8Array(digest)) bin += String.fromCharCode(b);
  return { oggBytes, soundSha256: btoa(bin) };
}

function readChunks(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (tag(0) !== "RIFF" || tag(8) !== "WEBP") throw new Error("WebP inválido.");
  const chunks = [];
  let i = 12;
  while (i + 8 <= bytes.length) {
    const fourcc = tag(i);
    const size = dv.getUint32(i + 4, true);
    chunks.push({ fourcc, data: bytes.subarray(i + 8, i + 8 + size) });
    i += 8 + size + (size & 1);
  }
  return chunks;
}

function makeChunk(fourcc, data) {
  const pad = data.length & 1;
  const out = new Uint8Array(8 + data.length + pad);
  out.set(te.encode(fourcc), 0);
  new DataView(out.buffer).setUint32(4, data.length, true);
  out.set(data, 8);
  return out;
}

function u24(arr, off, v) {
  arr[off] = v & 255;
  arr[off + 1] = (v >> 8) & 255;
  arr[off + 2] = (v >> 16) & 255;
}

async function buildWhatsappExif({ packName, publisher, soundSha256 }) {
  const h = await crypto.subtle.digest("SHA-256", te.encode(`as|${packName}|${publisher}`));
  const x = Array.from(new Uint8Array(h).subarray(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
  const meta = {
    "sticker-pack-id": `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`,
    "sticker-pack-name": packName.slice(0, 128),
    "sticker-pack-publisher": publisher.slice(0, 128),
    emojis: ["🔊"],
    "sound-sha256": soundSha256,
  };
  const js = te.encode(JSON.stringify(meta));
  const out = new Uint8Array(26 + js.length);
  const dv = new DataView(out.buffer);
  out.set([0x4d, 0x4d, 0x00, 0x2a], 0);
  dv.setUint32(4, 8);
  dv.setUint16(8, 1);
  dv.setUint16(10, 0x5741);
  dv.setUint16(12, 7);
  dv.setUint32(14, js.length);
  dv.setUint32(18, 26);
  dv.setUint32(22, 0);
  out.set(js, 26);
  return out;
}

function buildAnimatedWebp(frames, exif, side) {
  const anyAlpha = frames.some((f) => f.hasAlpha);
  const vp8x = new Uint8Array(10);
  vp8x[0] = 0x02 | (anyAlpha ? 0x10 : 0) | 0x08;
  u24(vp8x, 4, side - 1);
  u24(vp8x, 7, side - 1);
  const anim = new Uint8Array(6);
  const parts = [makeChunk("VP8X", vp8x), makeChunk("ANIM", anim)];
  for (const f of frames) {
    const hdr = new Uint8Array(16);
    u24(hdr, 0, 0); u24(hdr, 3, 0);
    u24(hdr, 6, side - 1); u24(hdr, 9, side - 1);
    u24(hdr, 12, Math.max(8, f.durationMs));
    hdr[15] = 0x02;
    parts.push(makeChunk("ANMF", concatBytes([hdr, f.payload])));
  }
  parts.push(makeChunk("EXIF", exif));
  const body = concatBytes(parts);
  const riff = new Uint8Array(12);
  riff.set(te.encode("RIFF"), 0);
  new DataView(riff.buffer).setUint32(4, 4 + body.length, true);
  riff.set(te.encode("WEBP"), 8);
  return concatBytes([riff, body]);
}

function drawCroppedToCanvas(ctx, src, side) {
  const vw = src.videoWidth || src.displayWidth || src.width;
  const vh = src.videoHeight || src.displayHeight || src.height;
  let sx = 0, sy = 0, sw = vw, sh = vh;
  if (cropMode !== "none") {
    sx = Math.max(0, cropRect.x * vw);
    sy = Math.max(0, cropRect.y * vh);
    sw = Math.max(1, Math.min(vw - sx, cropRect.w * vw));
    sh = Math.max(1, Math.min(vh - sy, cropRect.h * vh));
  }
  ctx.clearRect(0, 0, side, side);
  const s = fitMode === "crop" ? Math.max(side / sw, side / sh) : Math.min(side / sw, side / sh);
  const w = sw * s, h = sh * s;
  ctx.drawImage(src, sx, sy, sw, sh, (side - w) / 2, (side - h) / 2, w, h);
}

async function captureSourceBitmaps(start, dur, fps) {
  const canvas = new OffscreenCanvas(512, 512);
  const ctx = canvas.getContext("2d");

  if (primaryKind === "image") {
    const bmp = await createImageBitmap(primaryFile);
    drawCroppedToCanvas(ctx, bmp, 512);
    bmp.close();
    const frameBmp = await createImageBitmap(canvas);
    return [{ bmp: frameBmp, durationMs: Math.max(80, Math.round(dur * 1000)) }];
  }

  if (primaryKind === "gif" && typeof ImageDecoder !== "undefined") {
    const type = primaryFile.type || "image/gif";
    const dec = new ImageDecoder({ data: await primaryFile.arrayBuffer(), type });
    await dec.completed;
    await dec.tracks.ready;
    const count = dec.tracks.selectedTrack ? dec.tracks.selectedTrack.frameCount : 1;
    const out = [];
    for (let i = 0; i < count; i++) {
      const { image } = await dec.decode({ frameIndex: i });
      drawCroppedToCanvas(ctx, image, 512);
      const ms = image.duration ? Math.max(20, Math.round(image.duration / 1000)) : 80;
      image.close();
      out.push({ bmp: await createImageBitmap(canvas), durationMs: ms });
    }
    dec.close();
    return out;
  }

  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.src = URL.createObjectURL(primaryFile);
  await new Promise((resolve, reject) => {
    v.onloadeddata = resolve;
    v.onerror = () => reject(new Error("No se pudo abrir el video."));
  });

  const vStart = activeTab === "video" ? start : 0;
  const vDur = activeTab === "video" ? dur : Math.min(dur, v.duration || dur);
  const count = Math.max(1, Math.round(vDur * fps));
  const frameDur = Math.max(8, Math.round((vDur * 1000) / count));
  const maxT = Math.max(0, v.duration - 0.005);
  const bitmaps = [];
  try {
    for (let i = 0; i < count; i++) {
      const t = Math.min(vStart + (i + 0.5) / fps, maxT);
      await new Promise((r) => {
        const to = setTimeout(r, 2000);
        v.addEventListener("seeked", () => { clearTimeout(to); r(); }, { once: true });
        v.currentTime = t;
      });
      drawCroppedToCanvas(ctx, v, 512);
      bitmaps.push({ bmp: await createImageBitmap(canvas), durationMs: frameDur });
    }
    return bitmaps;
  } finally {
    URL.revokeObjectURL(v.src);
  }
}

// --- Paso 3: Calcular matriz de opciones ---
calcBtn.addEventListener("click", async () => {
  if (!primaryFile) {
    setStatus("Elige primero el archivo en el paso 1.", true);
    return;
  }
  const dur = Math.max(0.2, endSec - startSec);
  calcBtn.disabled = true;
  setStatus("Analizando muestra de cuadros...");
  try {
    const bitmaps = await captureSourceBitmaps(startSec, dur, 10);
    const sample = bitmaps.slice(0, Math.min(6, bitmaps.length));
    const avgBytes = {};
    for (const side of SIDES) {
      const c = new OffscreenCanvas(side, side);
      const ctx = c.getContext("2d");
      let sumHigh = 0, sumLow = 0;
      for (const item of sample) {
        ctx.clearRect(0, 0, side, side);
        ctx.drawImage(item.bmp, 0, 0, side, side);
        sumHigh += (await c.convertToBlob({ type: "image/webp", quality: 0.7 })).size;
        sumLow += (await c.convertToBlob({ type: "image/webp", quality: 0.25 })).size;
      }
      avgBytes[side] = { high: sumHigh / sample.length, low: sumLow / sample.length };
    }
    for (const b of bitmaps) b.bmp.close();

    let best = null;
    const table = document.createElement("table");
    table.className = "matrix";
    const thead = document.createElement("thead");
    thead.innerHTML = `<tr><th>px \\ fps</th>${FPS_LIST.map((f) => `<th>${f}</th>`).join("")}</tr>`;
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const side of SIDES) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<th>${side}</th>`;
      for (const fps of FPS_LIST) {
        const frames = primaryKind === "image" ? 1 : Math.max(1, Math.round(dur * fps));
        const estHigh = Math.round((avgBytes[side].high + 32) * frames + 400);
        const estLow = Math.round((avgBytes[side].low + 32) * frames + 400);
        const state = estHigh <= SAFE_WEBP_BYTES ? "ok" : estLow <= MAX_STICKER_BYTES ? "low" : "no";
        if (!best && (state === "ok" || state === "low")) best = { side, fps, state };

        const td = document.createElement("td");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `cell-btn ${state}`;
        const kb = Math.round((state === "low" ? estLow : estHigh) / 1000);
        const isRec = best && best.side === side && best.fps === fps;
        btn.textContent = state === "no" ? "✕" : `${isRec ? "★ " : ""}${kb}K`;
        btn.disabled = state === "no";
        if (isRec) {
          selectedSide = side;
          selectedFps = fps;
          btn.classList.add("selected");
          selectedComboLabel.textContent = `Combinación: ${side} px · ${fps} fps (~${kb} KB)`;
        }
        btn.onclick = () => {
          matrixWrap.querySelectorAll(".cell-btn").forEach((x) => x.classList.remove("selected"));
          btn.classList.add("selected");
          selectedSide = side;
          selectedFps = fps;
          selectedComboLabel.textContent = `Combinación elegida: ${side} px · ${fps} fps (~${kb} KB)`;
        };
        td.appendChild(btn);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    matrixWrap.innerHTML = "";
    matrixWrap.appendChild(table);
    matrixWrap.classList.remove("hidden");
    setStatus("Opciones calculadas. Puedes elegir otra celda o pulsar Crear sticker.");
  } catch (err) {
    setStatus(err && err.message ? err.message : String(err), true);
  } finally {
    calcBtn.disabled = false;
  }
});

// --- Paso 4: Crear sticker + vista previa web ---
async function encodeWebpUnderLimit(bitmaps, exif, startSide) {
  const candidates = [
    { side: startSide, q: 0.72 },
    { side: startSide, q: 0.5 },
    { side: startSide, q: 0.3 },
    { side: 384, q: 0.5 },
    { side: 320, q: 0.4 },
    { side: 256, q: 0.3 },
    { side: 192, q: 0.22 },
  ];

  const tc = new OffscreenCanvas(512, 512);
  tc.getContext("2d").drawImage(bitmaps[0].bmp, 0, 0, 512, 512);
  const thumbBlob = await tc.convertToBlob({ type: "image/webp", quality: 0.8 });

  for (const preset of candidates) {
    const c = new OffscreenCanvas(preset.side, preset.side);
    const ctx = c.getContext("2d");
    const frames = [];
    for (const item of bitmaps) {
      ctx.clearRect(0, 0, preset.side, preset.side);
      ctx.drawImage(item.bmp, 0, 0, preset.side, preset.side);
      const blob = await c.convertToBlob({ type: "image/webp", quality: preset.q });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const parts = readChunks(bytes).filter((ch) => ch.fourcc === "ALPH" || ch.fourcc === "VP8 " || ch.fourcc === "VP8L");
      const payload = concatBytes(parts.map((ch) => makeChunk(ch.fourcc, ch.data)));
      const hasAlpha = parts.some((ch) => ch.fourcc === "ALPH" || ch.fourcc === "VP8L");
      frames.push({ payload, hasAlpha, durationMs: item.durationMs });
    }
    const webpBytes = buildAnimatedWebp(frames, exif, preset.side);
    if (webpBytes.length <= MAX_STICKER_BYTES) {
      return { webpBytes, side: preset.side, thumbBlob };
    }
  }
  throw new Error("El sticker supera 1 MB. Acorta el tramo o baja los FPS.");
}

async function buildWebPreviewBlob(start, dur) {
  if (
    activeTab === "video" &&
    cropMode === "none" &&
    primaryFile.size <= 3_500_000 &&
    start === 0 &&
    dur >= (totalDuration || 0) - 0.25
  ) {
    return primaryFile;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const stream = canvas.captureStream(20);

  const aFile = audioFile || primaryFile;
  const aEl = document.createElement("audio");
  aEl.src = URL.createObjectURL(aFile);
  await new Promise((r) => { aEl.onloadeddata = r; });
  try {
    const aStream = aEl.captureStream ? aEl.captureStream() : aEl.mozCaptureStream?.();
    if (aStream) aStream.getAudioTracks().forEach((t) => stream.addTrack(t));
  } catch {
    // ignore if unsupported
  }

  let vEl = null;
  if (primaryKind === "video") {
    vEl = document.createElement("video");
    vEl.muted = true;
    vEl.playsInline = true;
    vEl.src = URL.createObjectURL(primaryFile);
    await new Promise((r) => { vEl.onloadeddata = r; });
    vEl.currentTime = activeTab === "video" ? start : 0;
    await new Promise((r) => { vEl.onseeked = r; });
  }
  const imgBmp = primaryKind !== "video" ? await createImageBitmap(primaryFile) : null;

  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus") ? "video/webm;codecs=vp8,opus" : "video/webm";
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 600_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };

  let raf = 0;
  const draw = () => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, 512, 512);
    if (vEl) drawCroppedToCanvas(ctx, vEl, 512);
    else if (imgBmp) drawCroppedToCanvas(ctx, imgBmp, 512);
    raf = requestAnimationFrame(draw);
  };

  const done = new Promise((resolve) => {
    rec.onstop = () => {
      cancelAnimationFrame(raf);
      URL.revokeObjectURL(aEl.src);
      if (vEl) URL.revokeObjectURL(vEl.src);
      if (imgBmp) imgBmp.close();
      resolve(new Blob(chunks, { type: "video/webm" }));
    };
  });

  aEl.currentTime = start;
  rec.start(200);
  draw();
  await aEl.play();
  if (vEl) await vEl.play().catch(() => {});
  await new Promise((r) => setTimeout(r, Math.round(dur * 1000)));
  aEl.pause();
  if (vEl) vEl.pause();
  rec.stop();
  return done;
}

createBtn.addEventListener("click", async () => {
  if (!primaryFile) {
    setStatus("Primero elige un video o imagen en el paso 1.", true);
    return;
  }
  const aSource = audioFile || (activeTab === "video" ? primaryFile : null);
  if (!aSource) {
    setStatus("En esta pestaña también debes elegir un archivo de audio.", true);
    return;
  }
  const title = (titleInputEl.value || "").trim();
  if (!title) {
    setStatus("Escribe un título para el sticker en el paso 4.", true);
    return;
  }

  const dur = Math.min(10, Math.max(0.3, endSec - startSec));
  createBtn.disabled = true;
  outputBox.classList.add("hidden");
  publishedBanner.classList.add("hidden");

  try {
    setStatus("1/3 Codificando audio Ogg/Opus...");
    const { oggBytes, soundSha256 } = await encodeAudioOgg(aSource, startSec, dur, stereoCheckEl.checked);

    setStatus("2/3 Codificando sticker WebP (< 1 MB)...");
    const bitmaps = await captureSourceBitmaps(startSec, dur, selectedFps);
    const exif = await buildWhatsappExif({
      packName: "AudioStickers.lat",
      publisher: "AudioStickers Admin",
      soundSha256,
    });
    const { webpBytes, side, thumbBlob } = await encodeWebpUnderLimit(bitmaps, exif, selectedSide);
    for (const b of bitmaps) b.bmp.close();

    setStatus("3/3 Generando vista previa para la web...");
    const previewBlob = await buildWebPreviewBlob(startSec, dur);

    const webpBlob = new Blob([webpBytes], { type: "image/webp" });
    const oggBlob = new Blob([oggBytes], { type: "audio/ogg" });

    generatedBundle = {
      title,
      category: categorySelectEl.value,
      tags: tagsInputEl.value,
      isPremium: tierSelectEl.value === "vip",
      priceCents: tierSelectEl.value === "vip" ? Math.round((Number(priceUsdEl.value) || 0) * 100) : 0,
      checkoutUrl: (checkoutUrlEl.value || "").trim(),
      durationSec: dur,
      width: side,
      height: side,
      fps: selectedFps,
      soundSha256,
      webpBlob,
      oggBlob,
      thumbBlob,
      previewBlob,
    };

    outWebpImg.src = URL.createObjectURL(webpBlob);
    outOggAudio.src = URL.createObjectURL(oggBlob);
    outStats.textContent = `WebP: ${Math.round(webpBlob.size / 1024)} KB (${side}×${side} px, ${selectedFps} fps) · Audio OGG: ${Math.round(oggBlob.size / 1024)} KB · Duración: ${dur.toFixed(2)}s · ${generatedBundle.isPremium ? "VIP" : "Gratis"}`;
    outputBox.classList.remove("hidden");
    setStatus("¡Sticker creado! Ya puedes guardarlo en tu PC o publicarlo directo en tu web.");
  } catch (err) {
    setStatus(err && err.message ? err.message : String(err), true);
  } finally {
    createBtn.disabled = false;
  }
});

savePcBtn.addEventListener("click", () => {
  if (!generatedBundle) return;
  const slug = generatedBundle.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sticker";
  for (const [blob, ext] of [[generatedBundle.webpBlob, "webp"], [generatedBundle.oggBlob, "ogg"]]) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${slug}.${ext}`;
    a.click();
  }
});

publishBtn.addEventListener("click", async () => {
  if (!generatedBundle) return;
  saveCfg();
  const base = (siteUrlEl.value || DEFAULT_SITE).trim().replace(/\/+$/, "");

  publishBtn.disabled = true;
  setStatus("Subiendo sticker a Supabase y publicando en tu web...");
  try {
    const form = new FormData();
    form.append("title", generatedBundle.title);
    form.append("category", generatedBundle.category);
    form.append("tags", generatedBundle.tags);
    form.append("is_premium", String(generatedBundle.isPremium));
    form.append("price_cents", String(generatedBundle.priceCents));
    form.append("checkout_url", generatedBundle.checkoutUrl);
    form.append("duration_sec", String(generatedBundle.durationSec));
    form.append("width", String(generatedBundle.width));
    form.append("height", String(generatedBundle.height));
    form.append("fps", String(generatedBundle.fps));
    form.append("sound_sha256", generatedBundle.soundSha256);
    form.append("sticker_webp", generatedBundle.webpBlob, "sticker.webp");
    form.append("audio_ogg", generatedBundle.oggBlob, "audio.ogg");
    form.append("thumb_webp", generatedBundle.thumbBlob, "thumb.webp");
    form.append(
      "preview_video",
      generatedBundle.previewBlob,
      (generatedBundle.previewBlob.type || "").includes("webm") ? "preview.webm" : "preview.mp4"
    );

    const res = await adminFetch("/api/admin/upload", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Error HTTP ${res.status}`);

    const url = `${base}${data.pageUrl}`;
    publishedBanner.innerHTML = `¡Publicado en la web! <a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
    publishedBanner.classList.remove("hidden");
    setStatus("¡Listo! Ya aparece publicado en tu página web.");
  } catch (err) {
    setStatus(err && err.message ? err.message : String(err), true);
  } finally {
    publishBtn.disabled = false;
  }
});

// --- Vista Gestión: Eliminar Stickers + Armar Packs VIP ---
async function loadManageData() {
  setManageStatus("Cargando stickers y packs...");
  const base = (siteUrlEl.value || DEFAULT_SITE).trim().replace(/\/+$/, "");
  try {
    const [stRes, pkRes] = await Promise.all([
      adminFetch("/api/admin/stickers"),
      adminFetch("/api/admin/packs"),
    ]);
    const stJson = await stRes.json();
    const pkJson = await pkRes.json();
    if (!stRes.ok) throw new Error(stJson.error || `Error HTTP ${stRes.status}`);
    if (!pkRes.ok) throw new Error(pkJson.error || `Error HTTP ${pkRes.status}`);

    cachedAdminStickers = stJson.stickers || [];
    const cats = cachedAdminStickers.map((s) => s.category).filter(Boolean);
    renderCategories(cats);

    // Picker para armar packs
    packStickerPickerEl.innerHTML = "";
    for (const s of cachedAdminStickers) {
      const label = document.createElement("label");
      label.className = "pick-item";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = s.id;
      const img = document.createElement("img");
      img.src = `https://lxnxttzqgtmawkmfhdzj.supabase.co/storage/v1/object/public/stickers-media/${s.thumb_path}`;
      const span = document.createElement("span");
      span.textContent = s.title;
      label.append(cb, img, span);
      packStickerPickerEl.appendChild(label);
    }

    // Lista de packs creados
    const packs = pkJson.packs || [];
    packsListEl.innerHTML = packs.length === 0
      ? `<p class="muted">Todavía no creaste packs. Arma uno arriba.</p>`
      : "";
    for (const p of packs) {
      const row = document.createElement("div");
      row.className = "manage-row";
      const left = document.createElement("div");
      left.className = "manage-left";
      left.innerHTML = `<div><div class="manage-title">${p.name}</div><div class="manage-sub">${p.is_premium ? `VIP · $${(p.price_cents / 100).toFixed(2)}` : "Gratis"} · ${(p.sticker_ids || []).length} sticker(s)</div></div>`;
      const delBtn = document.createElement("button");
      delBtn.className = "btn-danger";
      delBtn.type = "button";
      delBtn.textContent = "🗑 Eliminar Pack";
      delBtn.onclick = async () => {
        if (!confirm(`¿Eliminar el pack "${p.name}"?`)) return;
        const r = await adminFetch(`/api/admin/packs?id=${encodeURIComponent(p.id)}`, { method: "DELETE" });
        if (r.ok) loadManageData();
      };
      row.append(left, delBtn);
      packsListEl.appendChild(row);
    }

    // Lista de stickers subidos
    adminStickersListEl.innerHTML = cachedAdminStickers.length === 0
      ? `<p class="muted">No hay stickers subidos todavía.</p>`
      : "";
    for (const s of cachedAdminStickers) {
      const row = document.createElement("div");
      row.className = "manage-row";
      const left = document.createElement("div");
      left.className = "manage-left";
      const img = document.createElement("img");
      img.src = `https://lxnxttzqgtmawkmfhdzj.supabase.co/storage/v1/object/public/stickers-media/${s.thumb_path}`;
      const info = document.createElement("div");
      info.innerHTML = `<div class="manage-title">${s.title}</div><div class="manage-sub">${s.category} · ${s.is_premium ? `VIP $${((s.price_cents || 0) / 100).toFixed(2)}` : "Gratis"} · <a href="${base}/sticker/${s.slug}" target="_blank" style="color:#00a884">ver</a></div>`;
      left.append(img, info);

      const delBtn = document.createElement("button");
      delBtn.className = "btn-danger";
      delBtn.type = "button";
      delBtn.textContent = "🗑 Eliminar";
      delBtn.onclick = async () => {
        if (!confirm(`¿Eliminar "${s.title}" de la página y Supabase?`)) return;
        const r = await adminFetch(`/api/admin/stickers?id=${encodeURIComponent(s.id)}`, { method: "DELETE" });
        if (r.ok) {
          setManageStatus(`"${s.title}" eliminado correctamente.`);
          loadManageData();
        }
      };
      row.append(left, delBtn);
      adminStickersListEl.appendChild(row);
    }

    setManageStatus(`Listo: ${cachedAdminStickers.length} sticker(s) y ${packs.length} pack(s).`);
  } catch (err) {
    setManageStatus(err && err.message ? err.message : String(err), true);
  }
}

refreshManageBtn.addEventListener("click", loadManageData);

createPackBtn.addEventListener("click", async () => {
  const name = (packNameInputEl.value || "").trim();
  const description = (packDescInputEl.value || "").trim();
  const isPremium = packTierSelectEl.value === "vip";
  const priceCents = isPremium ? Math.round((Number(packPriceUsdEl.value) || 0) * 100) : 0;
  const stickerIds = Array.from(packStickerPickerEl.querySelectorAll("input[type=checkbox]:checked")).map((el) => el.value);

  if (!name) {
    setManageStatus("Escribe un nombre para el pack.", true);
    return;
  }
  if (stickerIds.length === 0) {
    setManageStatus("Marca al menos 1 sticker para el pack.", true);
    return;
  }

  createPackBtn.disabled = true;
  try {
    const res = await adminFetch("/api/admin/packs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        is_premium: isPremium,
        price_cents: priceCents,
        sticker_ids: stickerIds,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Error creando pack");

    packNameInputEl.value = "";
    packDescInputEl.value = "";
    setManageStatus(`¡Pack "${name}" publicado en la web!`);
    loadManageData();
  } catch (err) {
    setManageStatus(err && err.message ? err.message : String(err), true);
  } finally {
    createPackBtn.disabled = false;
  }
});

// --- Lógica Carga Masiva (TikTok / YouTube) ---
bulkTierEl.addEventListener("change", () => {
  const vip = bulkTierEl.value === "vip";
  bulkPriceUsdEl.disabled = !vip;
  bulkCheckoutUrlEl.disabled = !vip;
});

bulkMakePackEl.addEventListener("change", () => {
  bulkPackFieldsEl.classList.toggle("hidden", !bulkMakePackEl.checked);
});

bulkPackTierEl.addEventListener("change", () => {
  bulkPackPriceEl.disabled = bulkPackTierEl.value !== "vip";
});

bulkStopBtn.addEventListener("click", () => {
  bulkCancelRequested = true;
  bulkStopBtn.disabled = true;
});

function setBulkStatus(msg, isError = false) {
  bulkStatusEl.textContent = msg;
  bulkStatusEl.classList.remove("hidden", "error");
  if (isError) bulkStatusEl.classList.add("error");
}

function updateBulkApprovedCounter() {
  const count = bulkDrafts.filter((d) => d.approved && !d.published).length;
  bulkApprovedCountEl.textContent = `${count} aprobado(s) para publicar`;
  bulkPublishApprovedBtn.disabled = count === 0;
  bulkApproveBarEl.classList.toggle("hidden", bulkDrafts.length === 0);
}

function buildCategoryOptionsHtml(selectedId) {
  const map = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c.label]));
  for (const name of customCategories) {
    const id = String(name || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");
    if (id && !map.has(id)) map.set(id, String(name).trim());
  }
  if (selectedId && !map.has(selectedId)) map.set(selectedId, selectedId);
  return Array.from(map.entries())
    .map(([id, label]) => `<option value="${id}" ${id === selectedId ? "selected" : ""}>${label}</option>`)
    .join("");
}

bulkSelectAllBtn.addEventListener("click", () => {
  bulkDrafts.forEach((d) => {
    if (!d.published) d.approved = true;
  });
  bulkResultsEl.querySelectorAll(".bulk-approve-cb").forEach((cb) => {
    if (!cb.disabled) cb.checked = true;
  });
  bulkResultsEl.querySelectorAll(".bulk-card").forEach((card) => card.classList.add("approved"));
  updateBulkApprovedCounter();
});

bulkUnselectAllBtn.addEventListener("click", () => {
  bulkDrafts.forEach((d) => {
    if (!d.published) d.approved = false;
  });
  bulkResultsEl.querySelectorAll(".bulk-approve-cb").forEach((cb) => {
    if (!cb.disabled) cb.checked = false;
  });
  bulkResultsEl.querySelectorAll(".bulk-card").forEach((card) => {
    if (!card.classList.contains("published")) card.classList.remove("approved");
  });
  updateBulkApprovedCounter();
});

bulkStartBtn.addEventListener("click", async () => {
  const urls = (bulkUrlsEl.value || "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//i.test(s));

  if (urls.length === 0) {
    setBulkStatus("Pega al menos un enlace válido de TikTok o YouTube (uno por línea).", true);
    return;
  }

  bulkCancelRequested = false;
  bulkDrafts = [];
  bulkStartBtn.disabled = true;
  bulkStopBtn.classList.remove("hidden");
  bulkStopBtn.disabled = false;
  bulkResultsEl.innerHTML = "";
  updateBulkApprovedCounter();
  setBulkStatus(`Generando vistas previas de ${urls.length} enlace(s)...`);

  const isPremium = bulkTierEl.value === "vip";
  const priceCents = isPremium ? Math.round((Number(bulkPriceUsdEl.value) || 0) * 100) : 0;
  const checkoutUrl = (bulkCheckoutUrlEl.value || "").trim();
  const category = bulkCategoryEl.value || "auto";
  const crop = bulkCropEl.value === "fit" ? "fit" : "square";
  const duration = Math.min(8, Math.max(1.5, Number(bulkDurationEl.value) || 4));

  for (let i = 0; i < urls.length; i++) {
    if (bulkCancelRequested) break;
    const url = urls[i];
    bulkProgressLabelEl.textContent = `${i + 1} / ${urls.length}`;

    const card = document.createElement("div");
    card.className = "bulk-card";
    card.innerHTML = `<div class="manage-title">⏳ Descargando y creando vista previa...</div><div class="manage-sub">${url}</div>`;
    bulkResultsEl.appendChild(card);

    try {
      const { res, base } = await youtubeFetch("/api/admin/import-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "preview",
          url,
          category,
          is_premium: isPremium,
          price_cents: priceCents,
          checkout_url: checkoutUrl,
          crop,
          duration,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error HTTP ${res.status}`);

      const draft = {
        ...data,
        base,
        approved: true,
        published: false,
      };
      bulkDrafts.push(draft);

      card.classList.add("approved");
      const startVal = Number(data.detectedMoment?.startSec || 0).toFixed(1);
      const durVal = Number(data.durationSec || 4).toFixed(1);
      const maxClip = Number(data.clipDuration || 45).toFixed(1);
      card.innerHTML = `
        <video class="bulk-video" src="${base}${data.previewUrl}" poster="${base}${data.thumbUrl}" controls playsinline></video>
        <input type="text" class="bulk-title-input" value="${String(data.title || "").replace(/"/g, "&quot;")}" />
        <select class="bulk-cat-select">${buildCategoryOptionsHtml(data.category)}</select>
        <div class="manage-sub bulk-meta-line">${data.platform.toUpperCase()} · ${data.detectedMoment?.label || ""} · ${Math.round((data.webpBytes || 0) / 1024)} KB</div>
        <div class="bulk-retrim-row">
          <label>Inicio (s)<input type="number" class="bulk-start-in" min="0" max="${maxClip}" step="0.2" value="${startVal}" /></label>
          <label>Duración (s)<input type="number" class="bulk-dur-in" min="0.4" max="8" step="0.2" value="${durVal}" /></label>
          <button type="button" class="ctrl-btn bulk-retrim-btn" title="Acortar o mover tramo">✂ Re-cortar</button>
        </div>
        <div class="bulk-card-foot">
          <label class="check-row" style="font-size:12px;">
            <input type="checkbox" class="bulk-approve-cb" checked />
            <span>Aprobar</span>
          </label>
          <div style="display:flex;gap:4px;">
            <button type="button" class="ctrl-btn bulk-studio-btn" title="Abrir en el editor completo con asas y recuadro 1:1">🎛 Editar</button>
            <button type="button" class="btn-danger bulk-discard-btn">Descartar</button>
          </div>
        </div>
        <div class="manage-sub bulk-card-status"></div>
      `;

      const videoEl = card.querySelector(".bulk-video");
      const titleEl = card.querySelector(".bulk-title-input");
      const catEl = card.querySelector(".bulk-cat-select");
      const metaLineEl = card.querySelector(".bulk-meta-line");
      const startInEl = card.querySelector(".bulk-start-in");
      const durInEl = card.querySelector(".bulk-dur-in");
      const retrimBtn = card.querySelector(".bulk-retrim-btn");
      const studioBtn = card.querySelector(".bulk-studio-btn");
      const cbEl = card.querySelector(".bulk-approve-cb");
      const discardBtn = card.querySelector(".bulk-discard-btn");
      draft._card = card;
      draft._statusEl = card.querySelector(".bulk-card-status");

      titleEl.addEventListener("input", () => { draft.title = titleEl.value; });
      catEl.addEventListener("change", () => { draft.category = catEl.value; });
      cbEl.addEventListener("change", () => {
        draft.approved = cbEl.checked;
        card.classList.toggle("approved", draft.approved);
        updateBulkApprovedCounter();
      });

      retrimBtn.addEventListener("click", async () => {
        retrimBtn.disabled = true;
        draft._statusEl.textContent = "⏳ Re-cortando...";
        try {
          const { res: rRes, base: rBase } = await youtubeFetch("/api/admin/import-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: "retrim",
              draftId: draft.draftId,
              startSec: Number(startInEl.value) || 0,
              duration: Number(durInEl.value) || 3,
              crop,
            }),
          });
          const rData = await rRes.json();
          if (!rRes.ok) throw new Error(rData.error || `Error HTTP ${rRes.status}`);
          videoEl.src = `${rBase}${rData.previewUrl}`;
          videoEl.poster = `${rBase}${rData.thumbUrl}`;
          videoEl.load();
          metaLineEl.textContent = `${draft.platform.toUpperCase()} · ${rData.detectedMoment?.label || ""} (${rData.durationSec}s) · ${Math.round((rData.webpBytes || 0) / 1024)} KB`;
          draft._statusEl.textContent = "✅ Tramo actualizado";
        } catch (err) {
          draft._statusEl.textContent = `❌ ${err && err.message ? err.message : String(err)}`;
        } finally {
          retrimBtn.disabled = false;
        }
      });

      studioBtn.addEventListener("click", async () => {
        studioBtn.disabled = true;
        draft._statusEl.textContent = "⏳ Abriendo en editor Studio...";
        try {
          const srcRes = await fetch(`${base}/api/admin/import-url?draft=${draft.draftId}&file=source.mp4`);
          if (!srcRes.ok) throw new Error("No se pudo cargar el video fuente.");
          const srcBlob = await srcRes.blob();
          const mp4File = new File([srcBlob], `${draft.title || "clip"}.mp4`, { type: "video/mp4" });

          tabs.forEach((b) => b.classList.remove("active"));
          const videoTabBtn = Array.from(tabs).find((b) => b.dataset.tab === "video");
          if (videoTabBtn) videoTabBtn.classList.add("active");
          activeTab = "video";
          tabDescEl.textContent = TAB_INFO.video.desc;
          bulkView.classList.add("hidden");
          manageView.classList.add("hidden");
          creatorView.classList.remove("hidden");
          sourceAudioRow.classList.add("hidden");
          youtubeRowEl.classList.remove("hidden");

          titleInputEl.value = draft.title || "";
          renderCategories([draft.category], draft.category);
          tagsInputEl.value = Array.isArray(draft.tags) ? draft.tags.join(", ") : "";
          tierSelectEl.value = draft.isPremium ? "vip" : "free";
          priceUsdEl.disabled = !draft.isPremium;
          checkoutUrlEl.disabled = !draft.isPremium;

          const sSec = Number(startInEl.value) || 0;
          const dSec = Number(durInEl.value) || 4;
          loadPrimaryMediaFile(mp4File, URL.createObjectURL(mp4File), {
            startSec: sSec,
            endSec: sSec + dSec,
          });
          setStatus(`Cargado "${draft.title}" en el editor completo para ajustar asas, duración y recuadro 1:1.`);
        } catch (err) {
          draft._statusEl.textContent = `❌ ${err && err.message ? err.message : String(err)}`;
        } finally {
          studioBtn.disabled = false;
        }
      });

      discardBtn.addEventListener("click", () => {
        bulkDrafts = bulkDrafts.filter((x) => x.draftId !== draft.draftId);
        card.remove();
        updateBulkApprovedCounter();
      });

      updateBulkApprovedCounter();
    } catch (err) {
      card.innerHTML = `
        <div class="manage-title" style="color:#fecdd3">❌ Falló este enlace</div>
        <div class="manage-sub">${url}</div>
        <div class="manage-sub">${err && err.message ? err.message : String(err)}</div>
      `;
    }
  }

  setBulkStatus(
    bulkCancelRequested
      ? `Análisis detenido. Revisa las vistas previas y marca los que quieras publicar.`
      : `Vistas previas listas. Reproduce con sonido, ajusta título/categoría y pulsa "✅ 2. Publicar Aprobados".`
  );
  bulkStartBtn.disabled = false;
  bulkStopBtn.classList.add("hidden");
  bulkProgressLabelEl.textContent = "Revisión lista";
  updateBulkApprovedCounter();
});

bulkPublishApprovedBtn.addEventListener("click", async () => {
  const toPublish = bulkDrafts.filter((d) => d.approved && !d.published);
  if (toPublish.length === 0) {
    setBulkStatus("Marca al menos un sticker como aprobado para publicar.", true);
    return;
  }

  bulkPublishApprovedBtn.disabled = true;
  bulkStartBtn.disabled = true;
  setBulkStatus(`Publicando ${toPublish.length} sticker(s) aprobados...`);

  const createdStickers = [];
  for (let i = 0; i < toPublish.length; i++) {
    const d = toPublish[i];
    bulkProgressLabelEl.textContent = `Publicando ${i + 1} / ${toPublish.length}`;
    if (d._statusEl) d._statusEl.textContent = "⏳ Subiendo a la web...";
    try {
      const { res, base } = await youtubeFetch("/api/admin/import-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "approve",
          draftId: d.draftId,
          title: d.title,
          category: d.category,
          tags: d.tags,
          is_premium: d.isPremium,
          price_cents: d.priceCents,
          checkout_url: d.checkoutUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error HTTP ${res.status}`);

      d.published = true;
      createdStickers.push(data.sticker);
      if (d._card) {
        d._card.classList.add("published");
        const cb = d._card.querySelector(".bulk-approve-cb");
        if (cb) cb.disabled = true;
      }
      const fullUrl = `${base}${data.pageUrl}`;
      if (d._statusEl) {
        d._statusEl.innerHTML = `✅ Publicado · <a href="${fullUrl}" target="_blank" style="color:#00e6ac">ver en web</a>`;
      }
    } catch (err) {
      if (d._statusEl) {
        d._statusEl.textContent = `❌ ${err && err.message ? err.message : String(err)}`;
      }
    }
  }

  if (bulkMakePackEl.checked && createdStickers.length > 0) {
    const packName = (bulkPackNameEl.value || "").trim() || `Pack Viral (${createdStickers.length})`;
    const packVip = bulkPackTierEl.value === "vip";
    const packPrice = packVip ? Math.round((Number(bulkPackPriceEl.value) || 0) * 100) : 0;
    try {
      const pkRes = await adminFetch("/api/admin/packs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: packName,
          description: `${createdStickers.length} stickers con audio aprobados`,
          is_premium: packVip,
          price_cents: packPrice,
          sticker_ids: createdStickers.map((s) => s.id),
        }),
      });
      if (pkRes.ok) {
        setBulkStatus(`¡Listo! Se publicaron ${createdStickers.length} sticker(s) aprobados y se creó el pack "${packName}".`);
      } else {
        setBulkStatus(`Se publicaron ${createdStickers.length} sticker(s), pero falló crear el pack.`);
      }
    } catch {
      setBulkStatus(`Se publicaron ${createdStickers.length} sticker(s), pero no se pudo crear el pack.`);
    }
  } else {
    setBulkStatus(`¡Listo! Se publicaron ${createdStickers.length} de ${toPublish.length} sticker(s) aprobados.`);
  }

  bulkStartBtn.disabled = false;
  bulkProgressLabelEl.textContent = "Publicado";
  updateBulkApprovedCounter();
});
