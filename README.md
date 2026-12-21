<div align="center">

<img src="assets/img/logo.jpeg" alt="Logo YANSHOES_WASH" width="110" height="110" style="border-radius: 50%;" />

# YANSHOES_WASH

**Website & Panel Admin Jasa Cuci Sepatu Pribadi**  
Ringan, responsif, dan siap produksi di **Vercel** (Node.js Serverless API + Postgres + Blob) maupun berjalan **100% lokal di browser**.

[![Stack](https://img.shields.io/badge/Frontend-HTML%20%7C%20CSS%20%7C%20Vanilla%20JS-0a8f9c?style=for-the-badge)](#arsitektur--dual-mode)
[![Backend](https://img.shields.io/badge/API-Vercel%20Node.js%20%E2%89%A520-000000?style=for-the-badge&logo=vercel)](#endpoint-api)
[![Database](https://img.shields.io/badge/DB-Postgres%20%2B%20Vercel%20Blob-336791?style=for-the-badge&logo=postgresql&logoColor=white)](#deploy-ke-vercel)

[Fitur Utama](#-fitur-utama) · [Arsitektur](#-arsitektur--dual-mode) · [Menjalankan Lokal](#-menjalankan-secara-lokal) · [Deploy ke Vercel](#-deploy-ke-vercel) · [Struktur Proyek](#-struktur-proyek)

</div>

---

## ✨ Fitur Utama

| Bagian | Kemampuan |
| --- | --- |
| **Halaman Depan** | Hero section dengan logo & animasi gelembung sabun interaktif, badge harga mulai, section **Keunggulan**, **Cara Kerja**, galeri testimoni polaroid + modal lightbox (tampil otomatis bila ada foto), kartu layanan dengan stepper jumlah pasang (`0–99`), hitung total otomatis, **FAQ** akordeon, CTA WhatsApp, navigasi seluler, serta tombol **Pesan lewat WhatsApp** (`wa.me`) yang otomatis menyusun rincian pesanan. |
| **Dashboard Admin** | Ringkasan jumlah layanan, foto testimoni, status WhatsApp, kisaran harga, info toko, serta peringatan jika masih memakai password bawaan. |
| **Layanan & Harga** | Tambah, edit, dan hapus layanan (maks. 8 layanan, harga `Rp 500 – Rp 100.000.000`). Perubahan langsung tersinkronisasi ke halaman depan. |
| **Testimoni & Logo** | Unggah foto JPG/PNG/WebP (validasi *magic bytes* + dekode gambar), edit caption (maks. 100 karakter), serta ganti/reset logo toko. |
| **Struk & Pembayaran** | Buat struk hingga 8 item layanan, hitung kembalian otomatis (`Tunai`, `QRIS`, `Transfer Bank`, `E-Wallet`), penomoran otomatis `INV-YYYYMMDD-0001` (WIB / `Asia/Jakarta`), dan halaman cetak siap **printer thermal 80 mm / Simpan PDF**. |
| **Keamanan & Cadangan** | Password di-hash dengan **bcrypt**, sesi admin via cookie `HttpOnly` bertanda tangan HMAC-SHA256 (idle timeout 4 jam), proteksi brute-force 5× gagal (kunci 60 detik), serta **Ekspor / Impor JSON**. |

---

## 🧭 Arsitektur & Dual-Mode

Aplikasi ini dirancang dengan lapisan data adaptif di `assets/js/store.js` sehingga berjalan mulus di dua lingkungan:

```mermaid
flowchart LR
    UI["Halaman Depan & Panel Admin<br/>(HTML + CSS + Vanilla JS)"] --> Store["assets/js/store.js"]
    Store -->|"/api tersedia (Vercel)"| API["Vercel Serverless API<br/>(/api/*.js)"]
    Store -->|"file:// atau static server"| Local["Browser Storage<br/>(localStorage + IndexedDB)"]
    API --> PG["Postgres<br/>(Site, Layanan, Admin, Struk)"]
    API --> Blob["Vercel Blob<br/>(Foto Testimoni & Logo)"]
```

- **Mode Cloud (Vercel Production)**: Ketika `/api` aktif, seluruh perubahan dari `/admin/` disimpan terpusat di **PostgreSQL** (`@neondatabase/serverless`) dan **Vercel Blob** (`@vercel/blob`), sehingga langsung terlihat oleh semua pengunjung.
- **Mode Lokal (Fallback)**: Jika dibuka langsung via `file://` atau server statis sederhana tanpa backend, aplikasi otomatis memakai `localStorage`, `sessionStorage`, dan `IndexedDB`.

---

## 🚀 Menjalankan Secara Lokal

### 1. Mode Statis Cepat (tanpa database)

Cocok untuk pratinjau UI dan mencoba fitur di browser lokal:

```bash
python -m http.server 8000
# atau
npx serve .
```

Buka di browser:
- **Website**: `http://localhost:8000/`
- **Panel Admin**: `http://localhost:8000/admin/`

### 2. Mode Full-Stack Lokal (dengan `/api` + Postgres + Blob)

```bash
# 1. Instal dependensi backend
npm install

# 2. Salin konfigurasi environment dan isi kredensial Anda
cp .env.example .env.local

# 3. Jalankan dengan Vercel CLI
vercel dev
```

---

## ▲ Deploy ke Vercel

Proyek ini sudah dilengkapi `vercel.json`, `.vercelignore`, dan skema `database/postgres_schema.sql` (tabel juga dibuat otomatis oleh `ensureSchema()` saat API pertama kali diakses).

### Langkah Setup

1. **Import** repositori ini ke dashboard Vercel (Framework Preset: **Other**).
2. Buka tab **Storage**, lalu hubungkan:
   - **Postgres** (mis. Neon Postgres via Vercel Marketplace → mengisi `DATABASE_URL` / `POSTGRES_URL`)
   - **Blob** (Vercel Blob → mengisi `BLOB_READ_WRITE_TOKEN`)
3. Di **Settings → Environment Variables**, tambahkan:
   ```env
   AUTH_SECRET="string-acak-minimal-32-karakter"
   ```
4. **Deploy / Redeploy**, lalu verifikasi kesiapan backend di `/api/health`:
   ```json
   { "ok": true, "database": "connected", "blobConfigured": true }
   ```

### Kredensial Awal Admin

| Field | Nilai Bawaan | Catatan |
| --- | --- | --- |
| **Username** | `admin` | Dapat diubah di **Pengaturan → Akun admin** |
| **Password** | `admin123` | **Segera ganti** setelah login pertama kali |

> [!IMPORTANT]
> Gunakan batas ukuran foto maksimal **4 MB** untuk testimoni di mode Vercel (agar aman di bawah batas payload serverless 4,5 MB) dan **2 MB** untuk logo toko.

---

## 🔌 Endpoint API

Seluruh endpoint berada di folder `api/` dan dieksekusi sebagai Node.js Serverless Functions:

| Endpoint | Metode | Akses | Keterangan |
| --- | --- | --- | --- |
| `/api/health` | `GET` | Publik | Cek status koneksi Postgres & konfigurasi Blob |
| `/api/auth` | `GET`, `POST` | Publik / Admin | Cek sesi, login (rate-limit 5× gagal), logout, dan ubah akun |
| `/api/site` | `GET`, `PUT`, `PATCH` | Publik / Admin | Ambil data situs publik; perbarui nama toko, tagline, WhatsApp |
| `/api/services` | `PUT` | Admin | Simpan daftar layanan & harga secara transaksional |
| `/api/testimonials` | `POST`, `PATCH`, `DELETE` | Admin | Upload foto ke Vercel Blob, ubah caption, hapus foto |
| `/api/logo` | `POST`, `DELETE` | Admin | Upload logo kustom ke Vercel Blob atau reset ke logo bawaan |
| `/api/orders` | `GET`, `POST`, `DELETE` | Admin | Daftar transaksi, buat struk (harga dihitung di server), hapus struk |
| `/api/backup` | `GET`, `POST` | Admin | Ekspor dan impor cadangan data JSON |

---

## 📁 Struktur Proyek

```text
Web-Personal/
├── index.html                  # Halaman depan publik
├── vercel.json                 # Routing /admin, security headers, & cache policy
├── package.json                # Dependensi backend Vercel
├── robots.txt                  # Blokir indexing /admin/ & /data/
├── admin/                      # Panel admin SPA & cetak struk
│   ├── index.html
│   ├── login.html
│   ├── struk-cetak.html
│   └── assets/
├── api/                        # Vercel Node.js Serverless Functions
│   ├── _lib/                   # Helper DB, Auth (HMAC + bcrypt), HTTP, & validator
│   ├── auth.js
│   ├── backup.js
│   ├── health.js
│   ├── logo.js
│   ├── orders.js
│   ├── services.js
│   ├── site.js
│   └── testimonials.js
├── assets/                     # CSS, gambar bawaan, & store.js / app.js
├── data/                       # Seed data awal (site.json)
├── database/                   # Skema PostgreSQL (Vercel Postgres / Neon)
└── docs/                       # Dokumentasi analisis & panduan run
```

---

<div align="center">
  <sub>Dibuat untuk <strong>YANSHOES_WASH</strong> · Dokumentasi tambahan tersedia di <a href="docs/analisis-proyek.md">docs/analisis-proyek.md</a> dan <a href="docs/changelog-vercel-api.md">docs/changelog-vercel-api.md</a></sub>
</div>
