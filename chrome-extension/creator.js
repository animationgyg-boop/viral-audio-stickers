const DEFAULT_SITE = "https://viral-audio-stickers.vercel.app";
const MAX_STICKER_BYTES = 1_000_000;
const SAMPLE_RATE = 48000;
const te = new TextEncoder();

const siteUrlEl = document.getElementById("site-url");
const adminPwdEl = document.getElementById("admin-password");
const videoInputEl = document.getElementById("video-input");
const videoInfoEl = document.getElementById("video-info");
const sourceVideoEl = document.getElementById("source-video");
const startSecEl = document.getElementById("start-sec");
const durationSecEl = document.getElementById("duration-sec");
const cropModeEl = document.getElementById("crop-mode");
const fpsSelectEl = document.getElementById("fps-select");
const titleInputEl = document.getElementById("title-input");
const categorySelectEl = document.getElementById("category-select");
const tagsInputEl = document.getElementById("tags-input");
const tierSelectEl = document.getElementById("tier-select");
const priceUsdEl = document.getElementById("price-usd");
const checkoutUrlEl = document.getElementById("checkout-url");
const generateBtn = document.getElementById("generate-btn");
const statusBox = document.getElementById("status-box");
const resultPanel = document.getElementById("result-panel");
const webpPreviewEl = document.getElementById("webp-preview");
const oggPreviewEl = document.getElementById("ogg-preview");
const statsTextEl = document.getElementById("stats-text");
const saveLocalBtn = document.getElementById("save-local-btn");
const publishWebBtn = document.getElementById("publish-web-btn");
const publishedLinkEl = document.getElementById("published-link");

let loadedFile = null;
let generatedBundle = null;

function setStatus(msg, isError = false) {
  statusBox.textContent = msg;
  statusBox.classList.remove("hidden", "error");
  if (isError) statusBox.classList.add("error");
}

function hideStatus() {
  statusBox.classList.add("hidden");
}

chrome.storage.local.get(["as_admin_cfg", "as_site_url"], (res) => {
  const cfg = res.as_admin_cfg || {};
  siteUrlEl.value = cfg.siteUrl || res.as_site_url || DEFAULT_SITE;
  adminPwdEl.value = cfg.adminPassword || "";
});

function saveAdminConfig() {
  chrome.storage.local.set({
    as_admin_cfg: {
      siteUrl: (siteUrlEl.value || DEFAULT_SITE).trim().replace(/\/+$/, ""),
      adminPassword: adminPwdEl.value || "",
    },
  });
}

siteUrlEl.addEventListener("change", saveAdminConfig);
adminPwdEl.addEventListener("change", saveAdminConfig);

tierSelectEl.addEventListener("change", () => {
  const isVip = tierSelectEl.value === "vip";
  priceUsdEl.disabled = !isVip;
  checkoutUrlEl.disabled = !isVip;
});

videoInputEl.addEventListener("change", () => {
  const file = videoInputEl.files && videoInputEl.files[0];
  if (!file) return;
  loadedFile = file;
  generatedBundle = null;
  resultPanel.classList.add("hidden");
  publishedLinkEl.classList.add("hidden");

  const objUrl = URL.createObjectURL(file);
  sourceVideoEl.src = objUrl;
  sourceVideoEl.classList.remove("hidden");
  sourceVideoEl.onloadedmetadata = () => {
    const dur = Number(sourceVideoEl.duration || 3);
    videoInfoEl.textContent = `${file.name} · ${sourceVideoEl.videoWidth}×${sourceVideoEl.videoHeight} · ${dur.toFixed(1)}s (${(file.size / 1024).toFixed(0)} KB)`;
    startSecEl.value = "0";
    durationSecEl.value = String(Math.min(6, Math.max(0.5, Number(dur.toFixed(1)))));
    if (!titleInputEl.value) {
      titleInputEl.value = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
    }
  };
});

// ---- Ogg/Opus packaging helpers ----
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
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function makeOggPage(headerType, granule, serial, seq, packets) {
  const lacing = [];
  for (const p of packets) {
    let len = p.length;
    while (len >= 255) {
      lacing.push(255);
      len -= 255;
    }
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
  for (const p of packets) {
    page.set(p, o);
    o += p.length;
  }
  dv.setUint32(22, oggCrc(page), true);
  return page;
}

function buildOggOpus(packets, preSkip, totalSamples) {
  const serial = (Math.random() * 0xffffffff) >>> 0;
  const head = new Uint8Array(19);
  head.set(te.encode("OpusHead"), 0);
  head[8] = 1;
  head[9] = 1;
  new DataView(head.buffer).setUint16(10, preSkip, true);
  new DataView(head.buffer).setUint32(12, SAMPLE_RATE, true);

  const vendor = te.encode("AudioStickersCreator");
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

async function encodeAudioToOgg(file, startSec, durSec) {
  if (typeof AudioEncoder === "undefined") {
    throw new Error("Este navegador no soporta AudioEncoder (WebCodecs). Usa Chrome/Edge/Brave actualizados.");
  }
  const buf = await file.arrayBuffer();
  const dctx = new OfflineAudioContext(1, SAMPLE_RATE, SAMPLE_RATE);
  const decoded = await dctx.decodeAudioData(buf);
  const len = Math.max(1, Math.round(durSec * SAMPLE_RATE));
  const octx = new OfflineAudioContext(1, len, SAMPLE_RATE);
  const src = octx.createBufferSource();
  src.buffer = decoded;
  src.connect(octx.destination);
  src.start(0, startSec, durSec);
  const rendered = await octx.startRendering();
  const pcm = rendered.getChannelData(0);

  const packets = [];
  let preSkip = 312;
  let encError = null;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => {
      const out = new Uint8Array(chunk.byteLength);
      chunk.copyTo(out);
      packets.push(out);
      if (meta?.decoderConfig?.description) {
        const desc = new Uint8Array(meta.decoderConfig.description);
        if (desc.length >= 12) {
          preSkip = new DataView(desc.buffer, desc.byteOffset, desc.byteLength).getUint16(10, true);
        }
      }
    },
    error: (e) => {
      encError = e;
    },
  });

  encoder.configure({
    codec: "opus",
    sampleRate: SAMPLE_RATE,
    numberOfChannels: 1,
    bitrate: 32000,
  });

  const block = 960 * 50;
  for (let i = 0; i < pcm.length; i += block) {
    const slice = pcm.subarray(i, Math.min(pcm.length, i + block));
    const audioData = new AudioData({
      format: "f32-planar",
      sampleRate: SAMPLE_RATE,
      numberOfFrames: slice.length,
      numberOfChannels: 1,
      timestamp: Math.round((i / SAMPLE_RATE) * 1_000_000),
      data: slice,
    });
    encoder.encode(audioData);
    audioData.close();
  }
  await encoder.flush();
  encoder.close();
  if (encError) throw encError;

  const oggBytes = buildOggOpus(packets, preSkip, pcm.length);
  const hashBuf = await crypto.subtle.digest("SHA-256", oggBytes);
  let bin = "";
  for (const b of new Uint8Array(hashBuf)) bin += String.fromCharCode(b);
  const soundSha256 = btoa(bin);
  return { oggBytes, soundSha256 };
}

// ---- WebP + WhatsApp EXIF helpers ----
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
  const rawHash = await crypto.subtle.digest("SHA-256", te.encode(`as|${packName}|${publisher}`));
  const hex = Array.from(new Uint8Array(rawHash).subarray(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
  const packId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  const meta = {
    "sticker-pack-id": packId,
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
    u24(hdr, 0, 0);
    u24(hdr, 3, 0);
    u24(hdr, 6, side - 1);
    u24(hdr, 9, side - 1);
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

async function captureVideoBitmaps(file, startSec, durSec, fps, cropMode) {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  const url = URL.createObjectURL(file);
  v.src = url;
  await new Promise((resolve, reject) => {
    v.onloadeddata = resolve;
    v.onerror = () => reject(new Error("No se pudo leer el video."));
  });

  const count = Math.max(1, Math.round(durSec * fps));
  const frameDur = Math.max(8, Math.round(1000 / fps));
  const maxT = Math.max(0, v.duration - 0.005);
  const canvas = new OffscreenCanvas(512, 512);
  const ctx = canvas.getContext("2d");
  const bitmaps = [];

  try {
    for (let i = 0; i < count; i++) {
      const target = Math.min(startSec + (i + 0.5) / fps, maxT);
      await new Promise((resolve) => {
        const to = setTimeout(resolve, 2500);
        v.addEventListener("seeked", () => { clearTimeout(to); resolve(); }, { once: true });
        v.currentTime = target;
      });
      ctx.clearRect(0, 0, 512, 512);
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      const scale = cropMode === "square" ? Math.max(512 / vw, 512 / vh) : Math.min(512 / vw, 512 / vh);
      const w = vw * scale;
      const h = vh * scale;
      ctx.drawImage(v, 0, 0, vw, vh, (512 - w) / 2, (512 - h) / 2, w, h);
      bitmaps.push({ bmp: await createImageBitmap(canvas), durationMs: frameDur });
    }
    return bitmaps;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function encodeAnimatedWebpUnderLimit(bitmaps, exif) {
  const attempts = [
    { side: 512, q: 0.72 },
    { side: 512, q: 0.5 },
    { side: 384, q: 0.55 },
    { side: 320, q: 0.45 },
    { side: 256, q: 0.35 },
    { side: 192, q: 0.25 },
  ];

  let thumbBlob = null;
  {
    const tc = new OffscreenCanvas(512, 512);
    tc.getContext("2d").drawImage(bitmaps[0].bmp, 0, 0, 512, 512);
    thumbBlob = await tc.convertToBlob({ type: "image/webp", quality: 0.8 });
  }

  for (const preset of attempts) {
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
  throw new Error("El sticker supera 1 MB incluso en resolución reducida. Prueba una duración más corta.");
}

async function recordTrimmedWebPreview(file, startSec, durSec, cropMode) {
  if (file.size <= 3_500_000 && startSec === 0 && durSec >= (sourceVideoEl.duration || 0) - 0.25) {
    return file;
  }

  const v = document.createElement("video");
  v.playsInline = true;
  v.src = URL.createObjectURL(file);
  await new Promise((r) => { v.onloadeddata = r; });

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  const stream = canvas.captureStream(20);
  try {
    const vStream = v.captureStream ? v.captureStream() : v.mozCaptureStream?.();
    if (vStream) {
      for (const track of vStream.getAudioTracks()) stream.addTrack(track);
    }
  } catch {
    // proceed with video if captureStream audio blocked
  }

  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
    ? "video/webm;codecs=vp8,opus"
    : "video/webm";
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 600_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };

  v.currentTime = startSec;
  await new Promise((r) => { v.onseeked = r; });

  let rafId = 0;
  const drawLoop = () => {
    const vw = v.videoWidth;
    const vh = v.videoHeight;
    const scale = cropMode === "square" ? Math.max(512 / vw, 512 / vh) : Math.min(512 / vw, 512 / vh);
    const w = vw * scale;
    const h = vh * scale;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, 512, 512);
    ctx.drawImage(v, 0, 0, vw, vh, (512 - w) / 2, (512 - h) / 2, w, h);
    rafId = requestAnimationFrame(drawLoop);
  };

  const donePromise = new Promise((resolve) => {
    rec.onstop = () => {
      cancelAnimationFrame(rafId);
      URL.revokeObjectURL(v.src);
      resolve(new Blob(chunks, { type: "video/webm" }));
    };
  });

  rec.start(200);
  drawLoop();
  await v.play();
  await new Promise((r) => setTimeout(r, Math.round(durSec * 1000)));
  v.pause();
  rec.stop();
  return donePromise;
}

generateBtn.addEventListener("click", async () => {
  hideStatus();
  if (!loadedFile) {
    setStatus("Primero elige un video con sonido.", true);
    return;
  }
  const title = (titleInputEl.value || "").trim();
  if (!title) {
    setStatus("Escribe un título para el sticker.", true);
    return;
  }

  const startSec = Math.max(0, Number(startSecEl.value) || 0);
  const maxDur = Math.max(0.5, (sourceVideoEl.duration || 10) - startSec);
  const durSec = Math.min(10, maxDur, Math.max(0.5, Number(durationSecEl.value) || 4));
  const fps = Number(fpsSelectEl.value) || 15;
  const cropMode = cropModeEl.value === "fit" ? "fit" : "square";

  generateBtn.disabled = true;
  try {
    setStatus("1/3 Codificando audio Ogg/Opus...");
    const { oggBytes, soundSha256 } = await encodeAudioToOgg(loadedFile, startSec, durSec);

    setStatus("2/3 Capturando cuadros y armando sticker WebP (< 1 MB)...");
    const bitmaps = await captureVideoBitmaps(loadedFile, startSec, durSec, fps, cropMode);
    const exif = await buildWhatsappExif({
      packName: "AudioStickers.lat",
      publisher: "AudioStickers Admin",
      soundSha256,
    });
    const { webpBytes, side, thumbBlob } = await encodeAnimatedWebpUnderLimit(bitmaps, exif);
    for (const b of bitmaps) b.bmp.close();

    setStatus("3/3 Preparando vista previa web con sonido...");
    const previewBlob = await recordTrimmedWebPreview(loadedFile, startSec, durSec, cropMode);

    const webpBlob = new Blob([webpBytes], { type: "image/webp" });
    const oggBlob = new Blob([oggBytes], { type: "audio/ogg" });

    generatedBundle = {
      title,
      category: categorySelectEl.value,
      tags: tagsInputEl.value,
      isPremium: tierSelectEl.value === "vip",
      priceCents: tierSelectEl.value === "vip" ? Math.round((Number(priceUsdEl.value) || 0) * 100) : 0,
      checkoutUrl: (checkoutUrlEl.value || "").trim(),
      durationSec: durSec,
      width: side,
      height: side,
      fps,
      soundSha256,
      webpBlob,
      oggBlob,
      thumbBlob,
      previewBlob,
    };

    webpPreviewEl.src = URL.createObjectURL(webpBlob);
    oggPreviewEl.src = URL.createObjectURL(oggBlob);
    statsTextEl.textContent = `Sticker WebP: ${Math.round(webpBlob.size / 1024)} KB (${side}×${side} px, ${fps} fps) · Audio OGG: ${Math.round(oggBlob.size / 1024)} KB · Duración: ${durSec.toFixed(1)}s · Modalidad: ${generatedBundle.isPremium ? "VIP" : "Gratis"}`;
    resultPanel.classList.remove("hidden");
    publishedLinkEl.classList.add("hidden");
    setStatus("¡Sticker generado! Puedes guardarlo en tu PC o publicarlo en tu página web.");
  } catch (err) {
    setStatus(err && err.message ? err.message : String(err), true);
  } finally {
    generateBtn.disabled = false;
  }
});

saveLocalBtn.addEventListener("click", () => {
  if (!generatedBundle) return;
  const slug = generatedBundle.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sticker";
  for (const [blob, ext] of [
    [generatedBundle.webpBlob, "webp"],
    [generatedBundle.oggBlob, "ogg"],
  ]) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${slug}.${ext}`;
    a.click();
  }
});

publishWebBtn.addEventListener("click", async () => {
  if (!generatedBundle) return;
  saveAdminConfig();
  const base = (siteUrlEl.value || DEFAULT_SITE).trim().replace(/\/+$/, "");
  const pwd = adminPwdEl.value || "";
  if (!pwd) {
    setStatus("Ingresa tu contraseña Admin (ADMIN_PASSWORD) arriba para publicar.", true);
    return;
  }

  publishWebBtn.disabled = true;
  setStatus("Subiendo sticker, audio y vista previa a tu página web...");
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

    const res = await fetch(`${base}/api/admin/upload`, {
      method: "POST",
      headers: { "x-admin-password": pwd },
      body: form,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Error HTTP ${res.status}`);
    }

    const fullUrl = `${base}${data.pageUrl}`;
    publishedLinkEl.innerHTML = `¡Publicado! Ver en tu web: <a href="${fullUrl}" target="_blank" rel="noopener noreferrer">${fullUrl}</a>`;
    publishedLinkEl.classList.remove("hidden");
    setStatus("¡Sticker publicado correctamente en tu página web!");
  } catch (err) {
    setStatus(err && err.message ? err.message : String(err), true);
  } finally {
    publishWebBtn.disabled = false;
  }
});
