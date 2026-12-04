"use strict";

/* ================= EXPORT & FRAME BUILDER ================= */
(function () {
  const INK = "#15151F";
  const CREAM = "#FBF6F0";

  function escXml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function readable(hex) {
    const h = String(hex || "#ffffff").replace("#", "").trim();
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    if (full.length < 6) return INK;
    const r = parseInt(full.slice(0, 2), 16) || 0;
    const g = parseInt(full.slice(2, 4), 16) || 0;
    const b = parseInt(full.slice(4, 6), 16) || 0;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.6 ? INK : CREAM;
  }

  function normalizeInnerSvg(input, size) {
    let raw = typeof input === "string" ? input : new XMLSerializer().serializeToString(input);
    raw = String(raw || "").replace(/<\?xml[\s\S]*?\?>/gi, "").trim();
    if (!raw) return "";
    // Ensure inner <svg> has x="0" y="0", width, height, and viewBox so it scales and centers cleanly inside any frame.
    raw = raw.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
      let a = attrs;
      if (!/\bviewBox=/i.test(a)) a += ` viewBox="0 0 ${size} ${size}"`;
      if (!/\bx=/i.test(a)) a += ` x="0"`;
      if (!/\by=/i.test(a)) a += ` y="0"`;
      a = a.replace(/\bwidth="[^"]*"/i, `width="${size}"`);
      a = a.replace(/\bheight="[^"]*"/i, `height="${size}"`);
      if (!/\bwidth=/i.test(a)) a += ` width="${size}"`;
      if (!/\bheight=/i.test(a)) a += ` height="${size}"`;
      return `<svg${a}>`;
    });
    return raw;
  }

  function buildSvg(input, opts) {
    const o = opts || {};
    const size = clamp(Number(o.size) || 384, 128, 2048);
    const frame = o.frame || "none";
    const transparent = !!o.transparent;
    const fg = o.fg || INK;
    const bg = o.bg || "#FFFFFF";
    const qrSvg = normalizeInnerSvg(input, size);
    if (!qrSvg) return "";

    if (frame === "none") {
      return [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Kode QR">`,
        qrSvg,
        `</svg>`
      ].join("");
    }

    const pad = Math.round(size * 0.06);
    const capH = Math.round(size * 0.165);
    const topH = frame === "ticket" ? Math.round(size * 0.10) : 0;
    const W = size + pad * 2;
    const H = size + pad * 2 + topH + capH;
    const radius = frame === "polaroid" ? Math.round(size * 0.035) : Math.round(size * 0.06);
    const strokeW = Math.max(2, Math.round(size * 0.008));
    const capOnBg = readable(bg);
    const capOnFg = readable(fg);
    const font = Math.max(10, Math.round(size * 0.04));
    const small = Math.max(8, Math.round(size * 0.028));
    const cardBg = frame === "polaroid" ? "#FFFFFF" : bg;
    const caption = o.caption || "";

    const parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Kode QR dengan bingkai">`);

    if (!transparent) {
      parts.push(`<rect x="${strokeW / 2}" y="${strokeW / 2}" width="${W - strokeW}" height="${H - strokeW}" rx="${radius}" fill="${escXml(cardBg)}" stroke="${escXml(fg)}" stroke-width="${strokeW}"/>`);
    } else {
      parts.push(`<rect x="${strokeW / 2}" y="${strokeW / 2}" width="${W - strokeW}" height="${H - strokeW}" rx="${radius}" fill="none" stroke="${escXml(fg)}" stroke-width="${strokeW}"/>`);
    }

    if (frame === "ticket") {
      const inset = Math.max(8, Math.round(size * 0.028));
      parts.push(`<rect x="${inset}" y="${inset}" width="${W - inset * 2}" height="${H - inset * 2}" rx="${Math.round(radius * 0.55)}" fill="none" stroke="${escXml(fg)}" stroke-width="${Math.max(1.5, size * 0.005)}" stroke-dasharray="${Math.round(size * 0.028)} ${Math.round(size * 0.018)}"/>`);
      parts.push(`<text x="${W / 2}" y="${pad * 0.3 + topH * 0.65}" text-anchor="middle" font-family="DM Mono, monospace" font-size="${small}" font-weight="700" letter-spacing="${(small * 0.16).toFixed(2)}" fill="${escXml(transparent ? fg : capOnBg)}">ADMIT ONE</text>`);
      parts.push(`<line x1="${inset * 1.8}" y1="${pad * 0.4 + topH}" x2="${W - inset * 1.8}" y2="${pad * 0.4 + topH}" stroke="${escXml(fg)}" stroke-width="1.5" stroke-dasharray="4 5" opacity="0.65"/>`);
    }

    // QR code is placed symmetrically with equal `pad` on left & right.
    parts.push(`<g transform="translate(${pad}, ${pad + topH})">${qrSvg}</g>`);

    const bottomStart = pad + topH + size;
    if (frame === "scan") {
      const pillW = Math.min(W * 0.68, size * 0.74);
      const pillH = Math.round(capH * 0.64);
      const px = (W - pillW) / 2;
      const py = bottomStart + Math.round((capH + pad - pillH) / 2);
      const txt = caption || "SCAN ME →";
      parts.push(`<rect x="${px}" y="${py}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="${escXml(fg)}"/>`);
      parts.push(`<text x="${W / 2}" y="${py + pillH * 0.65}" text-anchor="middle" font-family="DM Mono, monospace" font-size="${font}" font-weight="700" letter-spacing="${(font * 0.12).toFixed(2)}" fill="${escXml(capOnFg)}">${escXml(txt)}</text>`);
    } else if (frame === "label") {
      const barY = bottomStart + Math.round(pad * 0.35);
      const barH = H - barY - strokeW;
      const barW = W - strokeW * 2;
      const r = Math.max(0, radius - strokeW);
      const txt = caption || "SCAN TO OPEN";
      parts.push(`<path d="M ${strokeW} ${barY} H ${strokeW + barW} V ${barY + barH - r} Q ${strokeW + barW} ${barY + barH} ${strokeW + barW - r} ${barY + barH} H ${strokeW + r} Q ${strokeW} ${barY + barH} ${strokeW} ${barY + barH - r} Z" fill="${escXml(fg)}"/>`);
      parts.push(`<text x="${W / 2}" y="${barY + barH * 0.62}" text-anchor="middle" font-family="DM Mono, monospace" font-size="${Math.round(font * 0.92)}" font-weight="700" letter-spacing="${(font * 0.11).toFixed(2)}" fill="${escXml(capOnFg)}">${escXml(txt)}</text>`);
    } else if (frame === "bubble") {
      const pillW = Math.min(W * 0.72, size * 0.78);
      const pillH = Math.round(capH * 0.64);
      const px = (W - pillW) / 2;
      const py = bottomStart + Math.round((capH + pad - pillH) / 2);
      const txt = caption || "SCAN TO EXPLORE";
      parts.push(`<rect x="${px}" y="${py}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="${escXml(fg)}" stroke="${escXml(transparent ? "#FFFFFF" : bg)}" stroke-width="${Math.max(2, Math.round(size * 0.008))}"/>`);
      parts.push(`<text x="${W / 2}" y="${py + pillH * 0.64}" text-anchor="middle" font-family="DM Mono, monospace" font-size="${Math.round(font * 0.88)}" font-weight="700" letter-spacing="${(font * 0.1).toFixed(2)}" fill="${escXml(capOnFg)}">${escXml(txt)}</text>`);
    } else if (frame === "polaroid") {
      const labelY = bottomStart + Math.round((capH + pad) * 0.56);
      const txt = caption || "SCAN ME";
      parts.push(`<text x="${W / 2}" y="${labelY}" text-anchor="middle" font-family="Instrument Serif, Georgia, serif" font-style="italic" font-size="${Math.round(font * 1.15)}" font-weight="400" letter-spacing="${(font * 0.04).toFixed(2)}" fill="${escXml(fg)}">${escXml(txt)}</text>`);
      parts.push(`<circle cx="${W / 2}" cy="${H - Math.round(capH * 0.24)}" r="${Math.max(2, Math.round(size * 0.008))}" fill="${escXml(fg)}"/>`);
    } else if (frame === "ticket") {
      const labelY = bottomStart + Math.round((capH + pad) * 0.56);
      const txt = caption || "SCAN TO JOIN";
      parts.push(`<text x="${W / 2}" y="${labelY}" text-anchor="middle" font-family="DM Mono, monospace" font-size="${Math.round(font * 0.88)}" font-weight="700" letter-spacing="${(font * 0.14).toFixed(2)}" fill="${escXml(transparent ? fg : capOnBg)}">${escXml(txt)}</text>`);
    }

    parts.push("</svg>");
    return parts.join("");
  }

  function parseViewBox(svg, fallback) {
    const m = String(svg || "").match(/viewBox="([^"]+)"/i);
    if (!m) return { w: fallback, h: fallback };
    const n = m[1].trim().split(/\s+/).map(Number);
    return { w: n[2] || fallback, h: n[3] || fallback };
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Gagal memuat gambar QR"));
      img.src = src;
    });
  }

  async function rasterSvg(markup, mime, targetWidth) {
    const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadImage(url);
      const vb = parseViewBox(markup, targetWidth || 384);
      const width = Math.max(Number(targetWidth) || vb.w, vb.w);
      const height = Math.round(width * (vb.h / vb.w));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak tersedia");
      if (mime === "image/jpeg") {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(img, 0, 0, width, height);
      return await new Promise((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal membuat berkas gambar"))), mime, 0.95);
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  window.QRIFY_EXPORT = {
    buildSvg: function (input, opts) {
      return buildSvg(input, opts);
    },
    download: async function (svgMarkup, opts) {
      const o = opts || {};
      const fmtRaw = String(o.format || "png").toLowerCase();
      const format = fmtRaw === "image/png" || fmtRaw === "png" ? "png" : (fmtRaw === "image/jpeg" || fmtRaw === "jpg" || fmtRaw === "jpeg") ? "jpg" : "svg";
      const size = Number(o.size != null ? o.size : 384);
      const name = String(o.name || "qrify-code").replace(/[^a-zA-Z0-9._-]+/g, "-") || "qrify-code";
      const fullSvg = '<?xml version="1.0" encoding="UTF-8"?>\n' + buildSvg(svgMarkup, o);

      if (format === "svg") {
        saveBlob(new Blob([fullSvg], { type: "image/svg+xml;charset=utf-8" }), name + ".svg");
        return;
      }
      const mime = format === "jpg" ? "image/jpeg" : "image/png";
      const blob = await rasterSvg(fullSvg, mime, size);
      saveBlob(blob, name + "." + format);
    },
    copyImage: async function (svgMarkup, opts) {
      if (!navigator.clipboard || !window.ClipboardItem) return false;
      const o = opts || {};
      const size = Math.max(Number(o.size != null ? o.size : 384), 512);
      const fullSvg = '<?xml version="1.0" encoding="UTF-8"?>\n' + buildSvg(svgMarkup, o);
      const blob = await rasterSvg(fullSvg, "image/png", size);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return true;
    },
    print: async function (svgMarkup, opts) {
      const o = opts || {};
      const size = Math.max(Number(o.size != null ? o.size : 384), 768);
      const fullSvg = '<?xml version="1.0" encoding="UTF-8"?>\n' + buildSvg(svgMarkup, o);
      const blob = await rasterSvg(fullSvg, "image/png", size);
      const url = URL.createObjectURL(blob);
      const win = window.open("", "_blank");
      if (!win) {
        URL.revokeObjectURL(url);
        return false;
      }
      win.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Cetak QR — QRIFY</title><style>html,body{margin:0;background:#fff}body{display:grid;place-items:center;min-height:100vh}img{width:min(90vw,640px);height:auto}@media print{@page{margin:12mm}img{width:140mm}}</style></head><body><img src="' + url + '" alt="Kode QR"></body></html>');
      win.document.close();
      win.focus();
      setTimeout(() => {
        try { win.print(); } finally { setTimeout(() => URL.revokeObjectURL(url), 1500); }
      }, 400);
      return true;
    }
  };
})();
