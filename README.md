# QRIFY — Studio QR & Pemendek Tautan

Website statis untuk membuat QR code yang dapat dikustomisasi penuh langsung di browser, dilengkapi pemendek tautan dua mode dan halaman pengalihan bertema QRIFY.

## Fitur Utama

- **Studio QR (`#studio`)**:
  - **10 jenis isi**: URL, Teks, WhatsApp, Wi-Fi, Email, Telepon, SMS, vCard, Lokasi, dan Acara.
  - **12 preset gaya siap pakai** (`#gallery`) + acak gaya dan reset gaya.
  - **Kustomisasi lengkap**: ukuran `256–1024 px`, 6 gaya titik, 3 gaya sudut, 2 titik sudut, 6 bingkai (`none`, `scan`, `label`, `bubble`, `ticket`, `polaroid`), warna solid/gradien, bentuk latar, latar transparan, ruang tepi otomatis/manual, unggah logo + atur ukuran logo, dan koreksi error `L/M/Q/H`.
  - **Ekspor**: unduh **PNG**, **SVG**, **JPG**, **Salin gambar**, dan **Cetak**.
- **Pemendek Tautan (`#shorten`)**:
  - **Mode Langsung**: redirect langsung via `da.gd` (cadangan acak `clck.ru`) dengan dukungan nama kustom 4–10 karakter.
  - **Mode Perantara QRify**: halaman pengalihan bertema QRIFY ([go.html](go.html)) dengan label kustom `qrify/<nama>`, hitung mundur animasi, dan pratinjau tujuan.
  - Riwayat 5 tautan terakhir tersimpan di `localStorage` dan dapat langsung dipakai di Studio QR.

## Struktur File

| File | Fungsi |
|---|---|
| `index.html` | Halaman utama (Hero, Galeri, Studio QR, Pemendek Tautan, FAQ) |
| `go.html` | Halaman perantara pengalihan bertema QRIFY |
| `qrify-v2.css` | Stylesheet utama & animasi |
| `reduced-motion.css` | Dukungan aksesibilitas `prefers-reduced-motion` |
| `qrify-v2.js` | Logika aplikasi (studio QR, galeri, hero, pemendek tautan) |
| `presets.js` | Daftar 12 preset gaya QR |
| `content.js` | Builder & validator untuk 10 jenis isi QR |
| `export.js` | Pembentuk SVG berbingkai, rasterizer PNG/JPG, salin gambar, cetak |
| `vendor/qr-code-styling.js` | Pustaka generator QR lokal (dengan fallback CDN) |
| `README.md` | Dokumentasi proyek |

## Menjalankan Secara Lokal

```bash
python -m http.server 8099
```

Lalu buka `http://127.0.0.1:8099/`.
