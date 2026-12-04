"use strict";
/* QRIFY v2 — studio QR & pemendek tautan (client-side) */
const $ = (id) => document.getElementById(id);

/* ================= STATE & HELPERS ================= */
let kind = "url";
let logoData = null;
let lastRawSvg = "";
let lastBuiltSvg = "";
let fgGradient = false;
let bgGradient = false;
let activePresetId = null;
let currentValues = {};
const drafts = {};
let renderToken = 0;
let renderTimer = 0;

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function smoothScrollTo(el) {
  if (!el) return;
  el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
}

function toast(msg) {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._hide);
  t._hide = setTimeout(() => t.classList.remove("show"), 2600);
}

function showValidation(msg, isError) {
  const note = $("qr-validation");
  if (!note) return;
  note.textContent = msg || "";
  note.hidden = !msg;
  note.classList.toggle("ok", !isError && !!msg);
}

function prefixIds(svg, prefix) {
  return String(svg || "")
    .replace(/\bid="([^"]+)"/g, (_, id) => 'id="' + prefix + "-" + id + '"')
    .replace(/url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g, (_, q, id) => "url(" + q + "#" + prefix + "-" + id + q + ")")
    .replace(/(xlink:href|href)=(["'])#([^"']+)\2/g, (_, attr, q, id) => attr + "=" + q + "#" + prefix + "-" + id + q);
}

function ensureViewBox(svg, size) {
  return String(svg || "")
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .trim()
    .replace(/<svg\b([^>]*)>/i, (_, attrs) => {
      if (/\bviewBox=/i.test(attrs)) return `<svg${attrs}>`;
      return `<svg${attrs} viewBox="0 0 ${size} ${size}">`;
    });
}

function getEcLevel() {
  const el = $("error-level");
  return el ? el.value : "H";
}

function getMargin() {
  const quiet = $("quiet-zone");
  const el = $("qr-margin");
  const q = quiet ? quiet.checked : true;
  return q ? (el ? Number(el.value) : 24) : 0;
}

function getCornerDotType() {
  const el = $("corner-dot-style");
  if (el && el.value) return el.value === "square" ? "square" : "dot";
  const eye = $("eye-style");
  if (eye && eye.value) return eye.value === "square" ? "square" : "dot";
  return "dot";
}

function fgColorStops() {
  return [
    { offset: 0, color: $("fg-color") ? $("fg-color").value : "#15151F" },
    { offset: 1, color: $("fg-color-2") ? $("fg-color-2").value : "#FF7A59" }
  ];
}

function buildFgPaint(type) {
  const fg = $("fg-color") ? $("fg-color").value : "#15151F";
  if (fgGradient) {
    return {
      type: type,
      gradient: { type: "linear", rotation: Math.PI / 4, colorStops: fgColorStops() }
    };
  }
  return { color: fg, type: type };
}

function buildBgOptions() {
  const round = $("bg-round") ? Number($("bg-round").value) : 0;
  const transparent = $("transparent-bg") && $("transparent-bg").checked;
  if (transparent) {
    return { color: "rgba(0,0,0,0)", round: round };
  }
  if (bgGradient) {
    return {
      round: round,
      gradient: {
        type: "linear",
        rotation: Math.PI / 4,
        colorStops: [
          { offset: 0, color: $("bg-color") ? $("bg-color").value : "#FFFFFF" },
          { offset: 1, color: $("bg-color-2") ? $("bg-color-2").value : "#CCB8FF" }
        ]
      }
    };
  }
  return { color: $("bg-color") ? $("bg-color").value : "#FFFFFF", round: round };
}

function readValues() {
  const v = {};
  document.querySelectorAll("#content-fields [data-field]").forEach((el) => {
    const val = el.type === "checkbox" ? (el.checked ? "1" : "") : (el.value != null ? el.value : "");
    v[el.dataset.field] = val;
  });
  return v;
}

function currentMainValue() {
  const k = window.QRIFY_KINDS[kind];
  if (!k) return "";
  const main = currentValues[k.mainId];
  return main == null ? "" : String(main).trim();
}

function frameCaptionFor(frameVal) {
  switch (frameVal) {
    case "scan": return "SCAN ME →";
    case "label": return "SCAN TO OPEN";
    case "bubble": return "SCAN TO EXPLORE";
    case "ticket": return "SCAN TO JOIN";
    case "polaroid": return "SCAN ME";
    default: return "";
  }
}

function currentFrameOpts() {
  const size = $("qr-size") ? Number($("qr-size").value) : 384;
  const frame = $("frame-style") ? $("frame-style").value : "scan";
  const bg = $("bg-color") ? $("bg-color").value : "#FFFFFF";
  const fg = $("fg-color") ? $("fg-color").value : "#15151F";
  const transparent = !!($("transparent-bg") && $("transparent-bg").checked);
  return {
    size: size,
    frame: frame,
    caption: frameCaptionFor(frame),
    bg: bg,
    fg: fg,
    radius: 0,
    transparent: transparent,
    margin: getMargin()
  };
}

function maxBytesFor(ec) {
  return { L: 2953, M: 2331, Q: 1663, H: 1273 }[ec] || 1273;
}

function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(renderQR, 60);
}

async function renderQR() {
  const token = ++renderToken;
  const k = window.QRIFY_KINDS[kind];
  if (!k) return;
  const rawMain = currentMainValue();
  const msg = k.validate ? k.validate(currentValues) : "";
  const qrOut = $("qr-output");
  const stage = $("qr-stage");
  const badge = $("preview-badge");
  const transparent = !!($("transparent-bg") && $("transparent-bg").checked);
  if (stage) stage.classList.toggle("is-transparent", transparent);

  const mainInput = document.querySelector("#content-fields [data-field]");
  if (mainInput) mainInput.setAttribute("aria-invalid", (!rawMain || msg) ? "true" : "false");

  if (!rawMain) {
    lastRawSvg = "";
    lastBuiltSvg = "";
    showValidation("Isi kolom dulu untuk melihat pratinjau QR.", true);
    if (qrOut) {
      qrOut.innerHTML = '<div class="qr-empty">Isi data di panel kiri.<br>Pratinjau muncul otomatis.</div>';
      qrOut.setAttribute("aria-label", "Pratinjau kosong");
    }
    if (badge) badge.textContent = "MENUNGGU";
    return;
  }

  if (msg) {
    lastRawSvg = "";
    lastBuiltSvg = "";
    showValidation(msg, true);
    if (qrOut) {
      qrOut.innerHTML = '<div class="qr-empty">' + esc(msg) + "</div>";
      qrOut.setAttribute("aria-label", "Pratinjau kosong, perbaiki input");
    }
    if (badge) badge.textContent = "PERLU PERBAIKAN";
    return;
  }

  if (typeof QRCodeStyling === "undefined") {
    showValidation("Pustaka QR belum siap. Coba muat ulang halaman.", true);
    return;
  }

  const data = k.build ? k.build(currentValues) : "";
  const ec = getEcLevel();
  const bytes = new TextEncoder().encode(data).length;
  if (bytes > maxBytesFor(ec)) {
    lastRawSvg = "";
    lastBuiltSvg = "";
    showValidation("Isi terlalu panjang untuk koreksi error " + ec + " (" + bytes + " byte). Turunkan koreksi error atau persingkat isi.", true);
    if (qrOut) qrOut.innerHTML = '<div class="qr-empty">Isi terlalu panjang untuk QR.</div>';
    if (badge) badge.textContent = "TERLALU PANJANG";
    return;
  }

  const size = Number($("qr-size").value);
  const eyeType = $("eye-style").value;
  const cornerDotType = getCornerDotType();
  const logoPct = $("logo-size") ? Number($("logo-size").value) / 100 : 0.25;

  const options = {
    width: size,
    height: size,
    type: "svg",
    data: data,
    margin: getMargin(),
    qrOptions: { errorCorrectionLevel: ec },
    dotsOptions: buildFgPaint($("dot-style").value),
    backgroundOptions: buildBgOptions(),
    cornersSquareOptions: buildFgPaint(eyeType),
    cornersDotOptions: buildFgPaint(cornerDotType),
    image: logoData || undefined,
    imageOptions: {
      crossOrigin: "anonymous",
      margin: 6,
      imageSize: logoPct,
      hideBackgroundDots: true
    }
  };

  try {
    const generator = new QRCodeStyling(options);
    const rawBlob = await generator.getRawData("svg");
    if (token !== renderToken) return;
    const rawText = rawBlob ? await rawBlob.text() : "";
    if (!rawText || rawText.indexOf("<svg") === -1) throw new Error("SVG kosong");

    const normalized = prefixIds(ensureViewBox(rawText, size), "live-" + token);
    lastRawSvg = normalized;

    const opts = currentFrameOpts();
    const builtSvg = window.QRIFY_EXPORT ? window.QRIFY_EXPORT.buildSvg(normalized, opts) : normalized;
    lastBuiltSvg = builtSvg;

    if (qrOut) {
      qrOut.innerHTML = builtSvg;
      qrOut.setAttribute("aria-label", "Pratinjau kode QR untuk " + String(data).slice(0, 80));
    }
    const frameCaption = $("frame-caption");
    if (frameCaption) frameCaption.hidden = true;

    showValidation("QR siap. Uji pindai sebelum dibagikan.", false);
    if ($("output-size")) $("output-size").textContent = size + " × " + size + " PX";
    if (badge) badge.textContent = "SIAP";
  } catch (err) {
    if (token !== renderToken) return;
    lastRawSvg = "";
    lastBuiltSvg = "";
    showValidation("Gagal membuat QR: " + (err && err.message ? err.message : "kesalahan tidak dikenal"), true);
    if (qrOut) qrOut.innerHTML = '<div class="qr-empty">QR gagal dibuat. Coba kecilkan logo atau persingkat isi.</div>';
    if (badge) badge.textContent = "GAGAL";
  }
}

function syncColorLabels() {
  const fgHex = $("fg-hex");
  if (fgHex && $("fg-color")) fgHex.textContent = $("fg-color").value.toUpperCase();
  const bgHex = $("bg-hex");
  if (bgHex && $("bg-color")) bgHex.textContent = $("bg-color").value.toUpperCase();
}

function syncRangeLabels() {
  if ($("margin-out") && $("qr-margin")) $("margin-out").textContent = $("qr-margin").value;
  if ($("logo-out") && $("logo-size")) $("logo-out").textContent = $("logo-size").value + "%";
}

function updateLogoStatus(text) {
  const el = $("logo-status");
  const clearBtn = $("logo-clear");
  if (el) el.textContent = text;
  if (clearBtn) clearBtn.hidden = !logoData;
}

function applyPreset(p) {
  if (!p) return;
  if ($("fg-color")) $("fg-color").value = p.fg;
  if ($("bg-color")) $("bg-color").value = p.bg;
  if ($("fg-color-2")) $("fg-color-2").value = p.fg2 || p.fg;
  if ($("bg-color-2")) $("bg-color-2").value = p.bg2 || p.bg;
  if ($("dot-style")) $("dot-style").value = p.dot;
  if ($("eye-style")) $("eye-style").value = p.eye;
  if ($("corner-dot-style")) $("corner-dot-style").value = p.cornerDot === "square" ? "square" : "dot";
  if ($("frame-style")) $("frame-style").value = p.frame;
  if ($("bg-round")) $("bg-round").value = String(p.round || 0);
  syncColorLabels();
  fgGradient = !!p.fgGradient;
  bgGradient = !!p.bgGradient;
  if ($("fg-grad")) $("fg-grad").checked = fgGradient;
  if ($("bg-grad")) $("bg-grad").checked = bgGradient;
  if ($("fg-color-2")) $("fg-color-2").classList.toggle("hidden", !fgGradient);
  if ($("bg-color-2")) $("bg-color-2").classList.toggle("hidden", !bgGradient);
  if ($("transparent-bg")) $("transparent-bg").checked = false;
  activePresetId = p.id;
  document.querySelectorAll(".style-card[data-preset]").forEach((c) => {
    c.classList.toggle("is-active", c.dataset.preset === p.id);
  });
  renderQR();
}

function randomizeStyle() {
  const pool = window.QRIFY_PRESETS.filter((item) => item.id !== activePresetId);
  const p = pool[Math.floor(Math.random() * pool.length)] || window.QRIFY_PRESETS[0];
  applyPreset(p);
  toast("Gaya acak " + p.name + " diterapkan.");
}

function resetStyle() {
  if ($("qr-size")) $("qr-size").value = "384";
  if ($("quiet-zone")) $("quiet-zone").checked = true;
  if ($("qr-margin")) $("qr-margin").value = "24";
  if ($("logo-size")) $("logo-size").value = "25";
  if ($("error-level")) $("error-level").value = "H";
  if ($("logo-file")) $("logo-file").value = "";
  logoData = null;
  updateLogoStatus("PNG, JPG, WEBP, atau SVG. Maks 2 MB.");
  syncRangeLabels();
  applyPreset({
    id: null,
    fg: "#15151F",
    bg: "#FFFFFF",
    fg2: "#FF7A59",
    bg2: "#CCB8FF",
    fgGradient: false,
    bgGradient: false,
    dot: "rounded",
    eye: "extra-rounded",
    cornerDot: "dot",
    frame: "scan",
    round: 0
  });
  toast("Gaya dikembalikan ke awal.");
}

/* ================= FIELDS ================= */
function fieldsHTML(fields, values) {
  let html = "";
  fields.forEach((f, idx) => {
    const first = idx === 0;
    const id = first ? "qr-content" : "f-" + f.id;
    const value = values[f.id] != null ? String(values[f.id]) : "";
    const labelText = esc(f.label) + (f.required ? " *" : "");
    const hintHtml = f.hint ? '<small class="field-note"' + (first ? ' id="input-hint"' : "") + ">" + esc(f.hint) + "</small>" : "";

    if (f.type === "textarea") {
      html += '<div class="field-block"><label for="' + id + '">' + labelText + '</label><textarea id="' + id + '" data-field="' + f.id + '" rows="3" placeholder="' + esc(f.placeholder || "") + '" spellcheck="false">' + esc(value) + "</textarea>" + hintHtml + "</div>";
    } else if (f.type === "select") {
      let opts = "";
      for (const o of f.options || []) {
        const sel = value === o.value ? " selected" : "";
        opts += '<option value="' + esc(o.value) + '"' + sel + ">" + esc(o.label) + "</option>";
      }
      html += '<div class="field-block"><label for="' + id + '">' + labelText + '</label><select id="' + id + '" data-field="' + f.id + '">' + opts + "</select>" + hintHtml + "</div>";
    } else if (f.type === "checkbox") {
      const checked = value ? " checked" : "";
      html += '<label class="toggle-line"><span><b>' + esc(f.label) + "</b>" + (f.hint ? "<small>" + esc(f.hint) + "</small>" : "") + '</span><span class="switch"><input type="checkbox" id="' + id + '" data-field="' + f.id + '"' + checked + "><span></span></span></label>";
    } else {
      const stepAttr = f.type === "number" ? ' step="any"' : "";
      const common = ' id="' + id + '" data-field="' + f.id + '" placeholder="' + esc(f.placeholder || "") + '" autocomplete="' + (f.autocomplete || "off") + '" spellcheck="false"' + (f.required ? " required" : "") + stepAttr + ' value="' + esc(value) + '"';
      html += '<div class="field-block"><label for="' + id + '">' + labelText + '</label><input type="' + esc(f.type || "text") + '"' + common + "/>" + hintHtml + "</div>";
    }
  });
  return html;
}

function kindDefaults(next) {
  const d = window.QRIFY_KINDS[next];
  const v = {};
  for (const f of d.fields) {
    v[f.id] = "";
  }
  if (next === "url") v.url = "https://qrify.studio";
  if (next === "text") v.text = "Halo dari QRify!";
  if (next === "whatsapp") { v.phone = "628123456789"; v.message = ""; }
  if (next === "wifi") { v.ssid = "MyWiFi"; v.password = ""; v.security = "WPA"; v.hidden = ""; }
  if (next === "email") { v.to = "halo@contoh.com"; v.subject = ""; v.body = ""; }
  if (next === "phone") v.phone = "628123456789";
  if (next === "sms") { v.phone = "628123456789"; v.message = "Halo!"; }
  if (next === "vcard") { v.name = ""; v.org = ""; v.title = ""; v.phone = ""; v.email = ""; v.website = ""; v.address = ""; }
  if (next === "geo") { v.lat = "-6.2088"; v.lng = "106.8456"; v.label = "Jakarta Pusat"; }
  if (next === "event") { v.title = "Launch QRIFY"; v.location = ""; v.start = ""; v.end = ""; v.description = ""; }
  return v;
}

function renderKindTabs() {
  const holder = $("kind-tabs");
  if (!holder || !window.QRIFY_KINDS) return;
  holder.innerHTML = "";
  Object.keys(window.QRIFY_KINDS).forEach((id) => {
    const k = window.QRIFY_KINDS[id];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tab" + (id === kind ? " active" : "");
    btn.dataset.kind = id;
    btn.setAttribute("aria-pressed", id === kind ? "true" : "false");
    btn.textContent = k.label;
    holder.appendChild(btn);
  });
}

function setKind(next, preserveDraft) {
  if (!window.QRIFY_KINDS[next]) return;
  if (preserveDraft !== false && window.QRIFY_KINDS[kind] && document.querySelector("#content-fields [data-field]")) {
    drafts[kind] = readValues();
  }
  kind = next;
  document.querySelectorAll(".tab[data-kind]").forEach((t) => {
    const on = t.dataset.kind === kind;
    t.classList.toggle("active", on);
    t.setAttribute("aria-pressed", String(on));
  });
  const meta = window.QRIFY_KINDS[kind];
  const holder = $("content-fields");
  currentValues = drafts[kind] ? Object.assign({}, drafts[kind]) : kindDefaults(kind);
  if (holder) holder.innerHTML = fieldsHTML(meta.fields, currentValues);
  renderQR();
}

function useShortInQR(url) {
  const val = String(url || "").trim();
  if (!val) return;
  drafts.url = { url: val };
  setKind("url", false);
  const qc = $("qr-content");
  if (qc) qc.value = val;
  currentValues = readValues();
  renderQR();
  location.hash = "#studio";
  smoothScrollTo($("studio"));
  toast("Tautan pendek dimasukkan ke QR.");
}

/* ================= SHORTEN ================= */
let shortMode = "direct";

function readLinks() {
  try {
    return JSON.parse(localStorage.getItem("qrify-links") || "[]").filter((x) => x && x.short);
  } catch (e) {
    return [];
  }
}

function writeLinks(list) {
  try {
    localStorage.setItem("qrify-links", JSON.stringify(list.slice(0, 5)));
  } catch (e) {}
}

function isLocalOrigin() {
  const proto = window.location.protocol;
  const host = window.location.hostname;
  return proto === "file:" || host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "";
}

function randomSlug() {
  return "qr" + Math.random().toString(36).slice(2, 7);
}

function renderLinks() {
  const list = $("short-history");
  if (!list) return;
  const links = readLinks();
  list.replaceChildren();
  if (!links.length) {
    const li = document.createElement("li");
    li.className = "history-empty";
    li.textContent = "Belum ada riwayat.";
    list.appendChild(li);
    return;
  }
  links.slice(0, 5).forEach((item) => {
    const li = document.createElement("li");
    const badge = document.createElement("span");
    badge.className = "history-mode-badge" + (item.mode === "interstitial" ? "" : " is-direct");
    badge.textContent = item.mode === "interstitial" ? (item.display || "QRIFY") : "LANGSUNG";

    const a = document.createElement("a");
    a.href = item.short;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = item.short;
    a.title = item.original || item.short;

    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "history-btn";
    copy.textContent = "SALIN";
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(item.short); } catch (e) {}
      copy.textContent = "OK";
      toast("Tautan disalin.");
      setTimeout(() => { copy.textContent = "SALIN"; }, 1000);
    });

    const useBtn = document.createElement("button");
    useBtn.type = "button";
    useBtn.className = "history-btn";
    useBtn.textContent = "PAKAI DI QR";
    useBtn.addEventListener("click", () => useShortInQR(item.short));

    const del = document.createElement("button");
    del.type = "button";
    del.className = "history-btn";
    del.textContent = "HAPUS";
    del.setAttribute("aria-label", "Hapus " + item.short);
    del.addEventListener("click", () => {
      writeLinks(readLinks().filter((x) => x.short !== item.short));
      renderLinks();
      toast("Tautan dihapus dari riwayat.");
    });

    li.append(badge, a, copy, useBtn, del);
    list.appendChild(li);
  });
}

async function shortenWithDagd(targetUrl, customSlug) {
  const endpoint = "https://da.gd/s?url=" + encodeURIComponent(targetUrl) + (customSlug ? "&shorturl=" + encodeURIComponent(customSlug) : "");
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(endpoint, { mode: "cors", signal: controller.signal });
    const text = (await res.text()).trim();
    if (res.ok && /^https:\/\/da\.gd\/[A-Za-z0-9_-]+$/.test(text)) {
      return text;
    }
    if (res.status === 400 && customSlug) {
      throw new Error("Nama kustom tersebut sudah dipakai atau tidak tersedia di da.gd. Coba nama lain.");
    }
    throw new Error("Layanan da.gd tidak merespons.");
  } finally {
    clearTimeout(tid);
  }
}

async function shortenWithClck(targetUrl) {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch("https://clck.ru/--?url=" + encodeURIComponent(targetUrl), { mode: "cors", signal: controller.signal });
    const text = (await res.text()).trim();
    if (res.ok && /^https:\/\/clck\.ru\/[A-Za-z0-9_-]+$/.test(text)) return text;
    throw new Error("Layanan pemendek tidak merespons.");
  } finally {
    clearTimeout(tid);
  }
}

function bindShortener() {
  const clearBtn = $("clear-history");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      try { localStorage.removeItem("qrify-links"); } catch (e) {}
      renderLinks();
      const st = $("short-status");
      if (st) st.textContent = "Riwayat tautan dihapus.";
      toast("Riwayat tautan dihapus.");
    });
  }

  const slugInput = $("custom-slug");
  const slugPrefix = $("slug-prefix");
  const slugPreview = $("slug-preview");
  const slugHint = $("slug-hint");
  const modeBtns = Array.from(document.querySelectorAll("[data-short-mode]"));

  function syncModeUI() {
    modeBtns.forEach((btn) => {
      const on = btn.dataset.shortMode === shortMode;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    const val = slugInput ? slugInput.value.trim() : "";
    if (shortMode === "interstitial") {
      if (slugPrefix) slugPrefix.textContent = "qrify/";
      if (slugInput) slugInput.placeholder = "pemesananbtch5";
      if (slugPreview) slugPreview.textContent = "qrify/" + (val || "nama_kamu");
      if (slugHint) {
        slugHint.innerHTML = 'Mode perantara memakai halaman animasi QRIFY (3–30 karakter: huruf, angka, _ atau -). Pratinjau: <strong id="slug-preview">qrify/' + esc(val || "nama_kamu") + "</strong>";
      }
    } else {
      if (slugPrefix) slugPrefix.textContent = "da.gd/";
      if (slugInput) slugInput.placeholder = "toko_ku";
      if (slugHint) {
        slugHint.innerHTML = 'Mode langsung redirect cepat tanpa halaman putih (4–10 karakter: huruf, angka, _ atau -). Pratinjau: <strong id="slug-preview">https://da.gd/' + esc(val || "acak") + "</strong>";
      }
    }
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      shortMode = btn.dataset.shortMode === "interstitial" ? "interstitial" : "direct";
      syncModeUI();
    });
  });

  if (slugInput) {
    slugInput.addEventListener("input", syncModeUI);
  }
  syncModeUI();

  async function handleShorten() {
    const urlInput = $("long-url");
    const status = $("short-status");
    const result = $("short-result");
    const shortenBtn = $("shorten-btn");
    const openPreview = $("open-short-preview");
    if (!urlInput || !shortenBtn) return;

    let url = urlInput.value.trim();
    const customSlug = slugInput ? slugInput.value.trim() : "";
    if (result) result.hidden = true;

    if (!url) {
      if (status) status.textContent = "Tempel tautan panjang dulu.";
      urlInput.focus();
      return;
    }
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url) && /^[^\s]+\.[^\s]{2,}/.test(url)) {
      url = "https://" + url;
    }
    if (!/^https?:\/\/[^\s]+$/i.test(url)) {
      if (status) status.textContent = "Masukkan URL lengkap yang diawali http:// atau https://.";
      urlInput.focus();
      return;
    }

    if (customSlug) {
      if (!/^[A-Za-z0-9_-]+$/.test(customSlug)) {
        if (status) status.textContent = "Nama kustom hanya boleh memakai huruf, angka, garis bawah (_), atau tanda hubung (-).";
        slugInput.focus();
        return;
      }
      if (shortMode === "direct" && (customSlug.length < 4 || customSlug.length > 10)) {
        if (status) status.textContent = "Mode langsung (da.gd) mendukung 4–10 karakter. Untuk nama lebih panjang dengan label qrify/, pilih mode Perantara QRify.";
        slugInput.focus();
        return;
      }
      if (shortMode === "interstitial" && (customSlug.length < 3 || customSlug.length > 30)) {
        if (status) status.textContent = "Nama kustom pada mode Perantara QRify harus 3–30 karakter.";
        slugInput.focus();
        return;
      }
    }

    if (status) status.textContent = shortMode === "interstitial" ? "Menyiapkan halaman perantara QRIFY..." : "Membuat tautan langsung...";
    shortenBtn.disabled = true;

    try {
      let short = "";
      let displayLabel = "";
      let slugName = customSlug;

      if (shortMode === "interstitial") {
        slugName = customSlug || randomSlug();
        displayLabel = "qrify/" + slugName;
        const goUrl = new URL("go.html", window.location.href);
        goUrl.searchParams.set("n", slugName);
        goUrl.searchParams.set("to", url);
        short = goUrl.href;

        if (!isLocalOrigin()) {
          try {
            const dagdSlug = slugName.length >= 4 && slugName.length <= 10 ? slugName : "";
            short = await shortenWithDagd(goUrl.href, dagdSlug);
          } catch (_) {
            // Tetap gunakan URL go.html langsung bila API tidak tersedia
          }
        }
      } else {
        try {
          short = await shortenWithDagd(url, customSlug);
        } catch (err) {
          if (customSlug) throw err;
          short = await shortenWithClck(url);
        }
      }

      const shortUrlInput = $("short-url");
      if (shortUrlInput) shortUrlInput.value = short;
      if (openPreview) openPreview.href = short;
      if (result) result.hidden = false;
      if (status) {
        status.textContent = shortMode === "interstitial"
          ? "Tautan Perantara QRIFY siap (" + displayLabel + "). Klik Buka ↗ untuk melihat tampilannya."
          : "Tautan langsung siap: " + short;
      }

      const history = readLinks().filter((item) => item.short !== short);
      history.unshift({
        original: url,
        short: short,
        mode: shortMode,
        slug: slugName,
        display: displayLabel,
        created: new Date().toISOString()
      });
      writeLinks(history);
      renderLinks();
      toast(shortMode === "interstitial" ? "Tautan Perantara QRIFY siap!" : "Tautan langsung berhasil dibuat.");
    } catch (err) {
      if (status) status.textContent = (err && err.message ? err.message : "Belum bisa memendekkan tautan. Periksa koneksi lalu coba lagi.");
    } finally {
      shortenBtn.disabled = false;
    }
  }

  const shortenBtn = $("shorten-btn");
  if (shortenBtn) shortenBtn.addEventListener("click", handleShorten);
  if ($("long-url")) {
    $("long-url").addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); handleShorten(); }
    });
  }
  if (slugInput) {
    slugInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); handleShorten(); }
    });
  }

  const copyShort = $("copy-short");
  if (copyShort) {
    copyShort.addEventListener("click", async () => {
      const val = $("short-url") ? $("short-url").value : "";
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
      } catch (e) {
        if ($("short-url")) {
          $("short-url").select();
          try { document.execCommand("copy"); } catch (_) {}
        }
      }
      copyShort.textContent = "TERSALIN";
      toast("Tautan disalin.");
      setTimeout(() => { copyShort.textContent = "Salin"; }, 1500);
    });
  }

  const useShortBtn = $("use-short-in-qr");
  if (useShortBtn) {
    useShortBtn.addEventListener("click", () => {
      const val = $("short-url") ? $("short-url").value : "";
      useShortInQR(val);
    });
  }
}

/* ================= MENU / NAV / BIND ================= */
function bindMenu() {
  const menuToggle = document.querySelector(".menu-toggle");
  const mainNav = document.querySelector(".topbar nav");
  if (!menuToggle || !mainNav) return;
  const close = () => {
    mainNav.classList.remove("open");
    document.body.classList.remove("menu-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Buka menu");
  };
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.addEventListener("click", () => {
    const open = !mainNav.classList.contains("open");
    mainNav.classList.toggle("open", open);
    document.body.classList.toggle("menu-open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
  });
  mainNav.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && mainNav.classList.contains("open")) {
      close();
      menuToggle.focus();
    }
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 820) close();
  });
}

function bindNavActive() {
  const links = Array.from(document.querySelectorAll("#main-nav a"));
  const sections = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  if (!("IntersectionObserver" in window) || !sections.length) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + entry.target.id));
    });
  }, { rootMargin: "-40% 0px -52% 0px", threshold: 0.01 });
  sections.forEach((s) => observer.observe(s));
}

function bind() {
  document.querySelectorAll(".tab[data-kind]").forEach((t) => {
    t.addEventListener("click", () => setKind(t.dataset.kind, true));
  });

  const holder = $("content-fields");
  if (holder) {
    holder.addEventListener("input", (e) => {
      const el = e.target.closest("[data-field]");
      if (el) {
        currentValues = readValues();
        scheduleRender();
      }
    });
    holder.addEventListener("change", (e) => {
      const el = e.target.closest("[data-field]");
      if (el) {
        currentValues = readValues();
        renderQR();
      }
    });
  }

  const instantIds = ["qr-size", "dot-style", "eye-style", "frame-style", "error-level", "bg-round", "corner-dot-style", "quiet-zone", "transparent-bg"];
  instantIds.forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("change", renderQR);
  });

  if ($("qr-margin")) {
    $("qr-margin").addEventListener("input", () => {
      syncRangeLabels();
      scheduleRender();
    });
    $("qr-margin").addEventListener("change", () => {
      syncRangeLabels();
      renderQR();
    });
  }

  if ($("logo-size")) {
    $("logo-size").addEventListener("input", () => {
      syncRangeLabels();
      scheduleRender();
    });
    $("logo-size").addEventListener("change", () => {
      syncRangeLabels();
      renderQR();
    });
  }

  ["fg-color", "bg-color"].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", () => {
      syncColorLabels();
      scheduleRender();
    });
    el.addEventListener("change", () => {
      syncColorLabels();
      renderQR();
    });
  });

  ["fg-color-2", "bg-color-2"].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", scheduleRender);
    el.addEventListener("change", renderQR);
  });

  const fgGrad = $("fg-grad");
  const bgGrad = $("bg-grad");
  if (fgGrad) {
    fgGrad.addEventListener("change", () => {
      fgGradient = fgGrad.checked;
      if ($("fg-color-2")) $("fg-color-2").classList.toggle("hidden", !fgGradient);
      renderQR();
    });
  }
  if (bgGrad) {
    bgGrad.addEventListener("change", () => {
      bgGradient = bgGrad.checked;
      if ($("bg-color-2")) $("bg-color-2").classList.toggle("hidden", !bgGradient);
      renderQR();
    });
  }

  const logoInput = $("logo-file");
  if (logoInput) {
    logoInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) {
        logoData = null;
        updateLogoStatus("PNG, JPG, WEBP, atau SVG. Maks 2 MB.");
        renderQR();
        return;
      }
      if (!file.type.startsWith("image/")) {
        showValidation("File logo harus berupa gambar (PNG, JPG, WEBP, atau SVG).", true);
        e.target.value = "";
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        showValidation("Ukuran file logo maksimal 2 MB.", true);
        e.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        logoData = reader.result;
        updateLogoStatus(file.name + " · " + Math.max(1, Math.round(file.size / 1024)) + " KB");
        renderQR();
        toast("Logo ditambahkan ke QR.");
      };
      reader.onerror = () => showValidation("Gagal membaca file logo.", true);
      reader.readAsDataURL(file);
    });
  }

  const logoClear = $("logo-clear");
  if (logoClear) {
    logoClear.addEventListener("click", () => {
      logoData = null;
      if ($("logo-file")) $("logo-file").value = "";
      updateLogoStatus("PNG, JPG, WEBP, atau SVG. Maks 2 MB.");
      renderQR();
      toast("Logo dihapus.");
    });
  }

  const generateBtn = $("generate-btn");
  if (generateBtn) {
    generateBtn.addEventListener("click", () => {
      currentValues = readValues();
      renderQR();
      smoothScrollTo($("qr-stage"));
    });
  }

  const clearBtn = $("clear-content");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      document.querySelectorAll("#content-fields [data-field]").forEach((el) => {
        if (el.type === "checkbox") el.checked = false;
        else el.value = "";
      });
      currentValues = readValues();
      drafts[kind] = currentValues;
      renderQR();
      const first = document.querySelector("#content-fields [data-field]");
      if (first) first.focus();
      toast("Isian dikosongkan.");
    });
  }

  const copyBtn = $("copy-content");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const k = window.QRIFY_KINDS[kind];
      const msg = k && k.validate ? k.validate(currentValues) : "";
      const payload = !msg && k && k.build ? k.build(currentValues) : currentMainValue();
      if (!payload) {
        showValidation("Isi data dulu sebelum menyalin isi QR.", true);
        return;
      }
      try {
        await navigator.clipboard.writeText(payload);
      } catch (e) {
        const ta = document.createElement("textarea");
        ta.value = payload;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (_) {}
        ta.remove();
      }
      copyBtn.textContent = "TERSALIN";
      toast("Isi QR disalin.");
      setTimeout(() => { copyBtn.textContent = "Salin isi"; }, 1200);
    });
  }

  if ($("reset-style")) $("reset-style").addEventListener("click", resetStyle);
  if ($("random-style")) $("random-style").addEventListener("click", randomizeStyle);
  if ($("shuffle-style")) {
    $("shuffle-style").addEventListener("click", () => {
      randomizeStyle();
      location.hash = "#studio";
      smoothScrollTo($("studio"));
    });
  }

  const downloadPng = $("download-png");
  if (downloadPng) {
    downloadPng.addEventListener("click", async () => {
      if (!lastRawSvg) { showValidation("Buat QR dulu sebelum mengunduh.", true); return; }
      try {
        await window.QRIFY_EXPORT.download(lastRawSvg, Object.assign({ format: "png", name: "qrify-code" }, currentFrameOpts()));
        showValidation("Unduhan PNG dimulai.", false);
        toast("Unduhan PNG dimulai.");
      } catch (err) {
        showValidation("Gagal mengunduh PNG: " + (err && err.message ? err.message : "coba lagi"), true);
      }
    });
  }

  const downloadSvg = $("download-svg");
  if (downloadSvg) {
    downloadSvg.addEventListener("click", async () => {
      if (!lastRawSvg) { showValidation("Buat QR dulu sebelum mengunduh.", true); return; }
      try {
        await window.QRIFY_EXPORT.download(lastRawSvg, Object.assign({ format: "svg", name: "qrify-code" }, currentFrameOpts()));
        showValidation("Unduhan SVG dimulai.", false);
        toast("Unduhan SVG dimulai.");
      } catch (err) {
        showValidation("Gagal mengunduh SVG: " + (err && err.message ? err.message : "coba lagi"), true);
      }
    });
  }

  const downloadJpg = $("download-jpg");
  if (downloadJpg) {
    downloadJpg.addEventListener("click", async () => {
      if (!lastRawSvg) { showValidation("Buat QR dulu sebelum mengunduh.", true); return; }
      try {
        await window.QRIFY_EXPORT.download(lastRawSvg, Object.assign({ format: "jpg", name: "qrify-code" }, currentFrameOpts()));
        showValidation("Unduhan JPG dimulai.", false);
        toast("Unduhan JPG dimulai.");
      } catch (err) {
        showValidation("Gagal mengunduh JPG: " + (err && err.message ? err.message : "coba lagi"), true);
      }
    });
  }

  const copyImageBtn = $("copy-image");
  if (copyImageBtn) {
    copyImageBtn.addEventListener("click", async () => {
      if (!lastRawSvg) { showValidation("Buat QR dulu sebelum menyalin gambar.", true); return; }
      try {
        const ok = await window.QRIFY_EXPORT.copyImage(lastRawSvg, currentFrameOpts());
        if (ok) {
          toast("Gambar QR tersalin ke clipboard.");
          showValidation("Gambar QR tersalin ke clipboard.", false);
        } else {
          showValidation("Browser tidak mendukung salin gambar langsung. Gunakan tombol Unduh PNG.", true);
        }
      } catch (err) {
        showValidation("Browser tidak mendukung salin gambar langsung (pastikan izin clipboard aktif atau gunakan Unduh PNG).", true);
      }
    });
  }

  const printBtn = $("print-qr");
  if (printBtn) {
    printBtn.addEventListener("click", async () => {
      if (!lastRawSvg) { showValidation("Buat QR dulu sebelum mencetak.", true); return; }
      try {
        const ok = await window.QRIFY_EXPORT.print(lastRawSvg, currentFrameOpts());
        if (!ok) showValidation("Browser menolak jendela cetak. Izinkan pop-up lalu coba lagi.", true);
      } catch (err) {
        showValidation("Gagal membuka jendela cetak.", true);
      }
    });
  }
}

/* ================= GALLERY & HERO ================= */
async function renderMiniQr(container, preset, data, prefix) {
  if (!container || !preset || typeof QRCodeStyling === "undefined") return;
  try {
    const g = new QRCodeStyling({
      width: 400,
      height: 400,
      type: "svg",
      data: data,
      margin: 8,
      qrOptions: { errorCorrectionLevel: "M" },
      dotsOptions: { color: preset.fg, type: preset.dot },
      cornersSquareOptions: { color: preset.fg, type: preset.eye },
      cornersDotOptions: { color: preset.fg, type: preset.cornerDot === "square" ? "square" : "dot" },
      backgroundOptions: { color: preset.bg, round: preset.round || 0 }
    });
    const blob = await g.getRawData("svg");
    const raw = blob ? await blob.text() : "";
    if (!raw || raw.indexOf("<svg") === -1) return;
    container.innerHTML = prefixIds(ensureViewBox(raw, 400), prefix);
  } catch (e) {
    /* skip */
  }
}

function renderGallery() {
  const grid = $("gallery-grid");
  if (!grid || !window.QRIFY_PRESETS) return;
  grid.innerHTML = "";
  window.QRIFY_PRESETS.forEach((p) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "style-card" + (activePresetId === p.id ? " is-active" : "");
    card.dataset.preset = p.id;
    card.setAttribute("aria-label", "Terapkan gaya " + p.name);

    const tag = document.createElement("span");
    tag.className = "style-tag";
    tag.textContent = p.tag;

    const qrWrap = document.createElement("div");
    qrWrap.className = "preset-qr";
    qrWrap.dataset.preset = p.id;

    const meta = document.createElement("div");
    meta.className = "style-meta";
    const b = document.createElement("b");
    b.textContent = p.name;
    const small = document.createElement("small");
    small.textContent = p.desc;
    meta.append(b, small);

    card.append(tag, qrWrap, meta);
    grid.appendChild(card);

    renderMiniQr(qrWrap, p, "https://qrify.studio/" + p.id, "gal-" + p.id);

    card.addEventListener("click", () => {
      applyPreset(p);
      location.hash = "#studio";
      smoothScrollTo($("studio"));
      toast("Gaya " + p.name + " diterapkan.");
    });
  });
}

function renderHero() {
  document.querySelectorAll("[data-hero-qr]").forEach((el, idx) => {
    const card = el.closest("[data-hero-preset]");
    const preset = card ? window.QRIFY_PRESET_MAP[card.dataset.heroPreset || card.dataset.preset] : null;
    if (!preset) return;
    renderMiniQr(el, preset, "https://qrify.studio/" + preset.id, "hero-" + idx);
    if (card) {
      card.addEventListener("click", () => {
        applyPreset(preset);
        location.hash = "#studio";
        smoothScrollTo($("studio"));
        toast("Gaya " + preset.name + " diterapkan.");
      });
    }
  });
}

/* ================= INIT ================= */
function init() {
  renderKindTabs();
  bindMenu();
  bindNavActive();
  bind();
  bindShortener();
  renderGallery();
  renderHero();
  syncColorLabels();
  syncRangeLabels();
  updateLogoStatus("PNG, JPG, WEBP, atau SVG. Maks 2 MB.");
  if ($("fg-color-2")) $("fg-color-2").classList.add("hidden");
  if ($("bg-color-2")) $("bg-color-2").classList.add("hidden");
  fgGradient = false;
  bgGradient = false;
  setKind("url", false);
  renderLinks();
  const year = $("year");
  if (year) year.textContent = new Date().getFullYear();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
