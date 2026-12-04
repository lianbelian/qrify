"use strict";

/* ================= HELPERS ================= */
function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

function buildWa(v) {
  const d = String(v.phone || "").replace(/\D/g, "");
  const msg = String(v.message || "").trim();
  return d ? "https://wa.me/" + d + (msg ? "?text=" + encodeURIComponent(msg) : "") : "";
}
function buildGeo(v) {
  const lat = String(v.lat || "").trim().replace(",", ".");
  const lng = String(v.lng || "").trim().replace(",", ".");
  const label = String(v.label || "").trim();
  return "geo:" + lat + "," + lng + (label ? "?q=" + lat + "," + lng + "(" + encodeURIComponent(label) + ")" : "");
}
function escIcs(s) {
  return String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}
function buildVCard(v) {
  const f = (k) => escIcs(String(v[k] || "").trim());
  const lines = ["BEGIN:VCARD", "VERSION:3.0", "FN:" + f("name"), "N:" + f("name") + ";;;;"];
  if (f("org")) lines.push("ORG:" + f("org"));
  if (f("title")) lines.push("TITLE:" + f("title"));
  if (f("phone")) lines.push("TEL;TYPE=CELL:" + f("phone"));
  if (f("email")) lines.push("EMAIL;TYPE=WORK:" + f("email"));
  if (f("website")) lines.push("URL:" + f("website"));
  if (f("address")) lines.push("ADR;TYPE=WORK:;;" + f("address") + ";;;;");
  lines.push("END:VCARD");
  return lines.join("\r\n");
}
function formatEventDate(val) {
  const clean = String(val || "").trim().replace(/[-:]/g, "");
  if (!clean) return "";
  return clean.length === 13 ? clean + "00" : clean;
}
function buildEvent(v) {
  const start = formatEventDate(v.start);
  const end = formatEventDate(v.end);
  const out = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//QRIFY//ID//EN",
    "BEGIN:VEVENT",
    "UID:" + Date.now(),
    "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z",
    "SUMMARY:" + escIcs(String(v.title || "").trim())
  ];
  if (start) out.push("DTSTART:" + start);
  if (end) out.push("DTEND:" + end);
  if (v.location) out.push("LOCATION:" + escIcs(String(v.location).trim()));
  if (v.description) out.push("DESCRIPTION:" + escIcs(String(v.description).trim()));
  out.push("END:VEVENT", "END:VCALENDAR");
  return out.join("\r\n");
}

window.QRIFY_KINDS = {
  url: {
    label: "URL", heading: "URL TUJUAN", mainId: "url",
    fields: [{ id: "url", label: "URL TUJUAN", type: "url", placeholder: "https://contoh.com/halaman", hint: "Tambahkan https:// kalau belum ada.", required: true, autocomplete: "url" }],
    build: (v) => { let s = String(v.url || "").trim(); if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s) && !s.startsWith("/")) { if (/^[^\s]+\.[^\s]{2,}/.test(s)) s = "https://" + s; } return s; },
    validate: (v) => { const s = String(v.url || "").trim(); if (!s) return "Isi kolom dulu sebelum membuat QR."; if (!/^https?:\/\/[^\s]+$/i.test(s) && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s) && !/^[^\s]+\.[^\s]{2,}/.test(s) && !s.startsWith("/")) return "Masukkan URL yang valid (contoh: https://contoh.com)."; return ""; }
  },
  text: {
    label: "TEKS", heading: "ISI TEKS", mainId: "text",
    fields: [{ id: "text", label: "ISI TEKS", type: "textarea", placeholder: "Tulis pesan yang ingin dibagikan...", hint: "Teks, catatan, atau pesan singkat apa pun.", required: true }],
    build: (v) => String(v.text || "").trim(),
    validate: (v) => { if (!String(v.text || "").trim()) return "Isi kolom dulu sebelum membuat QR."; return ""; }
  },
  whatsapp: {
    label: "WHATSAPP", heading: "NOMOR WHATSAPP", mainId: "phone",
    fields: [
      { id: "phone", label: "NOMOR WHATSAPP", type: "tel", placeholder: "628123456789", hint: "Gunakan kode negara tanpa +. Contoh: 628123456789.", required: true, autocomplete: "tel" },
      { id: "message", label: "PESAN AWAL", type: "textarea", placeholder: "Halo, saya mau tanya...", hint: "Opsional. Pesan otomatis terisi saat chat dibuka.", required: false }
    ],
    build: buildWa,
    validate: (v) => { const d = String(v.phone || "").replace(/\D/g, ""); if (!d) return "Isi kolom dulu sebelum membuat QR."; if (!/^\d{7,15}$/.test(d)) return "Nomor WhatsApp harus 7-15 digit dengan kode negara (contoh: 628123456789)."; return ""; }
  },
  wifi: {
    label: "WI-FI", heading: "NAMA WI-FI (SSID)", mainId: "ssid",
    fields: [
      { id: "ssid", label: "NAMA WI-FI (SSID)", type: "text", placeholder: "Nama jaringan Wi-Fi", required: true, autocomplete: "off" },
      { id: "password", label: "KATA SANDI WI-FI", type: "text", placeholder: "Kata sandi (kosongkan jika terbuka)", required: false, autocomplete: "off" },
      { id: "security", label: "KEAMANAN", type: "select", options: [{ value: "WPA", label: "WPA/WPA2" }, { value: "WEP", label: "WEP" }, { value: "nopass", label: "Tanpa sandi" }], required: false },
      { id: "hidden", label: "Jaringan tersembunyi", type: "checkbox", required: false }
    ],
    build: (v) => { const escW = (s) => String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/:/g, "\\:").replace(/"/g, '\\"'); const sec = v.security || "WPA"; const pass = v.password || ""; const hidden = v.hidden ? "H:true;" : ""; return "WIFI:T:" + sec + ";S:" + escW(v.ssid || "") + ";P:" + escW(pass) + ";" + hidden + ";"; },
    validate: (v) => { if (!String(v.ssid || "").trim()) return "Isi nama Wi-Fi (SSID) dulu."; const sec = v.security || "WPA"; const pass = v.password || ""; if (sec !== "nopass" && pass && pass.length > 0 && pass.length < 8) return "Kata sandi Wi-Fi WPA/WEP minimal 8 karakter."; return ""; }
  },
  email: {
    label: "EMAIL", heading: "ALAMAT EMAIL", mainId: "to",
    fields: [
      { id: "to", label: "KEPADA", type: "email", placeholder: "halo@contoh.com", required: true, autocomplete: "email" },
      { id: "subject", label: "SUBJEK", type: "text", placeholder: "Undangan...", required: false, autocomplete: "off" },
      { id: "body", label: "PESAN", type: "textarea", placeholder: "Tulis isi email...", required: false }
    ],
    build: (v) => { const q = []; if (String(v.subject || "").trim()) q.push("subject=" + encodeURIComponent(String(v.subject).trim())); if (String(v.body || "").trim()) q.push("body=" + encodeURIComponent(String(v.body).trim())); let s = v.to ? "mailto:" + String(v.to).trim() : ""; if (q.length && s) s += "?" + q.join("&"); return s; },
    validate: (v) => { if (!v.to) return "Isi kolom dulu sebelum membuat QR."; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v.to).trim())) return "Masukkan alamat email yang valid."; return ""; }
  },
  phone: {
    label: "PHONE", heading: "NOMOR TELEPON", mainId: "phone",
    fields: [{ id: "phone", label: "NOMOR TELEPON", type: "tel", placeholder: "628123456789", hint: "Nomor internasional dengan kode negara.", required: true, autocomplete: "tel" }],
    build: (v) => "tel:" + String(v.phone || "").replace(/[^\d+]/g, ""),
    validate: (v) => { const d = String(v.phone || "").replace(/[^\d+]/g, ""); if (!d) return "Isi kolom dulu sebelum membuat QR."; if (!/^\+?\d{7,15}$/.test(d)) return "Masukkan nomor telepon yang valid (7-15 digit)."; return ""; }
  },
  sms: {
    label: "SMS", heading: "NOMOR & PESAN", mainId: "phone",
    fields: [
      { id: "phone", label: "NOMOR TELEPON", type: "tel", placeholder: "628123456789", required: true, autocomplete: "tel" },
      { id: "message", label: "PESAN", type: "textarea", placeholder: "Pesan singkat...", required: true }
    ],
    build: (v) => "SMSTO:" + String(v.phone || "").replace(/[^\d+]/g, "") + ":" + String(v.message || ""),
    validate: (v) => { const d = String(v.phone || "").replace(/[^\d+]/g, ""); if (!d) return "Isi nomor telepon dulu."; if (!/^\+?\d{7,15}$/.test(d)) return "Nomor SMS harus 7-15 digit."; if (!String(v.message || "").trim()) return "Isi pesan SMS dulu."; return ""; }
  },
  vcard: {
    label: "VCARD", heading: "DATA PEMILIK", mainId: "name",
    fields: [
      { id: "name", label: "NAMA", type: "text", placeholder: "Nama lengkap", required: true, autocomplete: "name" },
      { id: "org", label: "ORGANISASI", type: "text", placeholder: "PT / Organisasi", required: false, autocomplete: "organization" },
      { id: "title", label: "JABATAN", type: "text", placeholder: "Title / jabatan", required: false, autocomplete: "organization-title" },
      { id: "phone", label: "TELEPON", type: "tel", placeholder: "628123456789", required: false, autocomplete: "tel" },
      { id: "email", label: "EMAIL", type: "email", placeholder: "halo@contoh.com", required: false, autocomplete: "email" },
      { id: "website", label: "WEBSITE", type: "url", placeholder: "https://...", required: false, autocomplete: "url" },
      { id: "address", label: "ALAMAT", type: "textarea", placeholder: "Alamat...", required: false }
    ],
    build: buildVCard,
    validate: (v) => { if (!String(v.name || "").trim()) return "Isi nama lengkap dulu sebelum membuat QR."; if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v.email).trim())) return "Alamat email di vCard tidak valid."; return ""; }
  },
  geo: {
    label: "LOKASI", heading: "KOORDINAT", mainId: "lat",
    fields: [
      { id: "lat", label: "LATITUDE", type: "number", placeholder: "-6.2088", required: true, autocomplete: "off" },
      { id: "lng", label: "LONGITUDE", type: "number", placeholder: "106.8456", required: true, autocomplete: "off" },
      { id: "label", label: "NAMA LOKASI", type: "text", placeholder: "Jakarta Pusat", required: false, autocomplete: "off" }
    ],
    build: buildGeo,
    validate: (v) => { const latStr = String(v.lat || "").trim(); const lngStr = String(v.lng || "").trim(); if (!latStr || !lngStr) return "Isi latitude dan longitude dulu."; const lat = Number(latStr.replace(",", ".")); const lng = Number(lngStr.replace(",", ".")); if (isNaN(lat) || isNaN(lng)) return "Koordinat harus berupa angka."; if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return "Koordinat tidak valid (lat -90..90, lng -180..180)."; return ""; }
  },
  event: {
    label: "ACARA", heading: "DETAIL ACARA", mainId: "title",
    fields: [
      { id: "title", label: "JUDUL ACARA", type: "text", placeholder: "Launch QRIFY", required: true, autocomplete: "off" },
      { id: "location", label: "LOKASI", type: "text", placeholder: "Ruang / link meeting", required: false, autocomplete: "off" },
      { id: "start", label: "WAKTU MULAI", type: "datetime-local", required: true, autocomplete: "off" },
      { id: "end", label: "WAKTU SELESAI", type: "datetime-local", required: false, autocomplete: "off" },
      { id: "description", label: "DESKRIPSI", type: "textarea", placeholder: "Agenda...", required: false }
    ],
    build: buildEvent,
    validate: (v) => { if (!String(v.title || "").trim()) return "Isi judul acara dulu."; if (!String(v.start || "").trim()) return "Isi waktu mulai acara."; if (v.end && v.start && new Date(v.end) < new Date(v.start)) return "Waktu selesai tidak boleh sebelum waktu mulai."; return ""; }
  }
};

