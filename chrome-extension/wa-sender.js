// Script en mundo MAIN de WhatsApp Web para enviar stickers con audio de AudioStickers.lat
(() => {
  if (window.__AS_WA_SENDER_READY__) return;
  window.__AS_WA_SENDER_READY__ = true;
  const SOUND_PROPS = [
    "sound_stickers_consumption_enabled",
    "sound_stickers_creation_enabled",
    "sound_stickers_audio_playing_enabled",
  ];
  let propsPatched = false;

  function resolveModule(name) {
    if (typeof window.importNamespace === "function") {
      try {
        const m = window.importNamespace(name);
        if (m) return m;
      } catch {
        // fallback to require
      }
    }
    if (typeof window.require === "function") {
      return window.require(name);
    }
    throw new Error("No se encontró el cargador de módulos de WhatsApp Web.");
  }

  function resolveDefault(name) {
    const mod = resolveModule(name);
    return mod && mod.default !== undefined ? mod.default : mod;
  }

  async function resolveLazy(name) {
    try {
      return resolveModule(name);
    } catch {
      if (typeof window.requireLazy !== "function") {
        throw new Error(`Módulo diferido no disponible: ${name}`);
      }
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error(`Timeout cargando ${name}`)), 15000);
        window.requireLazy([name], () => {
          clearTimeout(t);
          resolve();
        });
      });
      return resolveModule(name);
    }
  }

  function enableSoundStickersLocally() {
    if (propsPatched) return;
    try {
      const ab = resolveModule("WAWebABProps");
      const orig = ab.getABPropConfigValue;
      if (typeof orig === "function" && !orig.__asPatched) {
        const wrapped = function (propName) {
          if (SOUND_PROPS.includes(propName)) return true;
          return orig.apply(this, arguments);
        };
        wrapped.__asPatched = true;
        ab.getABPropConfigValue = wrapped;
      }
    } catch {
      // ignore if unavailable
    }

    try {
      const gating = resolveModule("WAWebSoundStickerGating");
      gating.isSoundStickerConsumptionEnabled = () => true;
      gating.isSoundStickerCreationEnabled = () => true;
      gating.isSoundStickerPlaybackEnabled = () => true;
    } catch {
      // ignore if unavailable
    }
    propsPatched = true;
  }

  function bytesToBase64(val) {
    if (typeof val === "string") return val;
    const arr = val instanceof ArrayBuffer ? new Uint8Array(val) : new Uint8Array(val.buffer || val);
    let str = "";
    for (let i = 0; i < arr.length; i++) str += String.fromCharCode(arr[i]);
    return btoa(str);
  }

  async function sha256Base64(uint8) {
    const digest = await crypto.subtle.digest("SHA-256", uint8);
    return bytesToBase64(new Uint8Array(digest));
  }

  async function getTargetChat(mode) {
    const cc = resolveModule("WAWebChatCollection").ChatCollection;
    if (mode === "active") {
      const active = cc.getActive();
      if (!active) throw new Error("Abre primero un chat en WhatsApp Web.");
      return active;
    }

    const me = resolveModule("WAWebUserPrefsMeUser");
    const getters = ["getMaybeMePnUser", "getMeUserOrThrow", "getMaybeMeLidUser"];
    let selfWid = null;
    for (const g of getters) {
      try {
        const wid = me[g] && me[g]();
        if (!wid) continue;
        selfWid = selfWid || wid;
        const found = cc.get(wid) || cc.get(String(wid._serialized || wid));
        if (found) return found;
      } catch {
        // next getter
      }
    }
    if (!selfWid) throw new Error("No se pudo identificar tu propio chat en WhatsApp Web.");
    const res = await resolveModule("WAWebFindChatAction").findOrCreateLatestChat(
      selfWid,
      "forwardSelectedModals"
    );
    return (res && (res.chat || res)) || null;
  }

  async function uploadAudio(oggUint8, seconds, chat) {
    const oggBlob = new Blob([oggUint8], { type: "audio/ogg; codecs=opus" });
    const mediaTypes = resolveModule("WAWebMmsMediaTypes").MEDIA_TYPES;
    let uploadOrigin = 1;
    try {
      uploadOrigin = resolveDefault("WAWebMediaGetUploadOriginForChat")(chat);
    } catch {
      uploadOrigin = 1;
    }

    const noopQpl = new Proxy({}, { get: () => () => undefined });
    const params = {
      blob: oggBlob,
      type: mediaTypes.AUDIO,
      signal: new AbortController().signal,
      uploadQpl: noopQpl,
      uploadOrigin,
      fileOrigin: undefined,
      userUploadAttemptCount: 0,
      forwardedFromWeb: false,
      isViewOnce: false,
      isHdPhoto: false,
    };

    let uploadRes;
    try {
      const metrics = resolveDefault("WAWebCreateMediaUploadMetrics")(params);
      uploadRes = await resolveDefault("WAWebUploadManagerMainThread").encryptAndUpload(params, metrics);
    } catch {
      uploadRes = await resolveDefault("WAWebUploadManager").encryptAndUpload(params);
    }

    const filehash = await sha256Base64(oggUint8);
    return {
      deprecatedMms3Url: uploadRes.url || undefined,
      directPath: uploadRes.directPath,
      mediaKey: bytesToBase64(uploadRes.mediaKey),
      mediaKeyTimestamp: uploadRes.mediaKeyTimestamp,
      filehash,
      encFilehash: bytesToBase64(uploadRes.encFilehash),
      size: oggUint8.length,
      mimetype: "audio/ogg; codecs=opus",
      duration: seconds,
    };
  }

  async function sendStickerMessage(chat, webpUint8, info, stickerAudio) {
    const webpBlob = new Blob([webpUint8], { type: "image/webp" });
    const Opaque = resolveDefault("WAWebMediaOpaqueData");
    const MediaPrep = resolveDefault("WAWebMediaPrep");
    const opaque = await Opaque.createFromData(webpBlob, "image/webp");

    const data = {
      type: "sticker",
      mediaBlob: opaque,
      mimetype: "image/webp",
      size: webpBlob.size,
      fullWidth: info.width || 512,
      fullHeight: info.height || 512,
      isAnimated: true,
      emojis: ["🔊"],
    };

    const prep = new MediaPrep("sticker", Promise.resolve(data));
    const res = await prep.sendToChat({ chat, options: { stickerAudio } });
    const OK = resolveModule("WAWebSendMsgResultAction").SendMsgResult.OK;
    if (!res || res.messageSendResult !== OK) {
      throw new Error(`WhatsApp Web rechazó el envío (${res ? res.messageSendResult : "desconocido"}).`);
    }
    return res.msg;
  }

  async function waitAck(msg) {
    const ACK = resolveModule("WAWebAck").ACK;
    const started = Date.now();
    while (Date.now() - started < 20000) {
      if (msg.ack >= ACK.SENT) return;
      if (msg.ack < 0) throw new Error(`Error de ACK en WhatsApp (${msg.ack}).`);
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  async function openForwardSelector(msg) {
    const React = resolveModule("react");
    const MM = resolveModule("WAWebModalManager");
    const FL = await resolveLazy("WAWebForwardMessageFlowLoadable");
    const SU = resolveModule("WAWebStateUtils");
    let model = msg;
    try {
      const mc = resolveModule("WAWebMsgCollection").MsgCollection;
      model = mc.get(msg.id) || msg;
    } catch {
      // keep msg
    }
    const close = MM.closeModalManager || (() => MM.ModalManager.close());
    MM.ModalManager.open(
      React.createElement(FL.ForwardMessageFlowLoadable, {
        msgs: [SU.unproxy(model)],
        onClose: close,
      }),
      { transition: "modal-flow" }
    );
  }

  window.addEventListener("message", async (event) => {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg.type !== "AS_WA_SEND_STICKER") return;

    const { requestId, mode, sticker, webpBytes, oggBytes } = msg;
    try {
      enableSoundStickersLocally();
      const chat = await getTargetChat(mode);
      if (!chat) throw new Error("No se encontró un chat válido en WhatsApp Web.");

      const webpUint8 = new Uint8Array(webpBytes);
      const oggUint8 = new Uint8Array(oggBytes);
      const stickerAudio = await uploadAudio(oggUint8, sticker.seconds || 3, chat);
      const sentMsg = await sendStickerMessage(chat, webpUint8, sticker, stickerAudio);

      if (mode === "forward") {
        await waitAck(sentMsg);
        await openForwardSelector(sentMsg);
      }

      window.postMessage({ type: "AS_WA_SEND_RESULT", requestId, ok: true }, "*");
    } catch (err) {
      window.postMessage(
        {
          type: "AS_WA_SEND_RESULT",
          requestId,
          ok: false,
          error: err && err.message ? err.message : String(err),
        },
        "*"
      );
    }
  });
})();
