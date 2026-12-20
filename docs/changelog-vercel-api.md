# Ringkasan Perubahan — Migrasi Root & Backend Vercel (`/api`)

Dokumen ini mencatat seluruh perubahan yang dilakukan pada repositori `Web-Personal` hingga commit `70bb099` (`main` di `https://github.com/abyanwebdeveloper/Web-Personal.git`).

---

## 1. Penataan Struktur Root Proyek

- Seluruh isi folder `YANSHOES_WASH/` dipindahkan ke root proyek (`index.html`, `README.md`, `admin/`, `assets/`, `data/`, `database/`, `legacy-php/`).
- Folder `YANSHOES_WASH/` yang kosong telah dihapus.
- `data/admin.json` dan `data/orders.json` dikeluarkan dari pelacakan Git melalui `.gitignore` (file lokal tetap ada di disk, tidak ikut ter-commit/ter-publish).
- Dokumentasi analisis awal disimpan di `docs/analisis-proyek.md`.

---

## 2. Backend Node.js Vercel (`/api`) + Postgres & Blob

Untuk menggantikan peran backend `legacy-php/` agar berjalan penuh di Vercel dan tersinkronisasi bagi seluruh pengguna, ditambahkan Serverless Functions berbasis Node.js ESM (`>=20`):

### Dependensi & Skema Database
- `package.json` & `package-lock.json` — menambahkan:
  - `@neondatabase/serverless` (`^0.10.4`) untuk koneksi PostgreSQL (Vercel Postgres / Neon).
  - `@vercel/blob` (`^0.27.3`) untuk penyimpanan media publik (logo kustom dan foto testimoni).
  - `bcryptjs` (`^2.4.3`) untuk hashing dan verifikasi password admin.
- `database/postgres_schema.sql` — skema tabel PostgreSQL:
  - `site`, `services`, `testimonials`, `admins`, `login_attempts`, `orders`, dan `order_items`.
  - Tabel juga dibuat otomatis oleh `ensureSchema()` pada request API pertama jika belum ada.

### Utilitas Internal (`api/_lib/`)
- `api/_lib/db.js` — inisialisasi klien Neon (`DATABASE_URL`, `POSTGRES_URL`, atau `POSTGRES_URL_NON_POOLING`), `ensureSchema()`, seed awal `site` & akun admin bawaan (`admin` / `admin123`), dan `loadSitePayload()`.
- `api/_lib/auth.js` — manajemen cookie sesi `HttpOnly` (`yw_session`) bertanda tangan HMAC-SHA256 dengan sliding idle timeout 4 jam (`SESSION_IDLE_MS`), serta helper bcrypt.
- `api/_lib/http.js` — helper JSON response (`Cache-Control: no-store`), parser body JSON/raw binary, deteksi IP klien, validasi magic bytes gambar (JPG, PNG, WebP), dan error handler.
- `api/_lib/helpers.js` — normalisasi & validasi WhatsApp, `slugify()`, format waktu `Asia/Jakarta`, serta konstanta validasi.

### Endpoint API (`api/*.js`)
| Endpoint | Metode | Akses | Fungsi |
| --- | --- | --- | --- |
| `/api/health` | `GET` | Publik | Cek koneksi Postgres & ketersediaan `BLOB_READ_WRITE_TOKEN` |
| `/api/auth` | `GET`, `POST` | Publik (`GET`/login/logout), Admin (`updateAccount`) | Status sesi, login dengan rate-limit 5× gagal (kunci 60 detik), logout, ubah username/password |
| `/api/site` | `GET`, `PUT`, `PATCH` | Publik (`GET`), Admin (`PUT`/`PATCH`) | Ambil konten situs & foto testimoni; perbarui nama toko, tagline, dan nomor WhatsApp |
| `/api/services` | `PUT` | Admin | Simpan daftar layanan & harga secara transaksional (maks. 8 layanan) |
| `/api/testimonials` | `POST`, `PATCH`, `DELETE` | Admin | Upload foto testimoni ke Vercel Blob (maks. 4 MB), ubah caption, dan hapus foto + blob |
| `/api/logo` | `POST`, `DELETE` | Admin | Upload logo kustom ke Vercel Blob (maks. 2 MB) atau reset ke logo bawaan |
| `/api/orders` | `GET`, `POST`, `DELETE` | Admin | Ambil riwayat struk, buat struk `INV-YYYYMMDD-0001` (harga dihitung ulang dari tabel `services`), dan hapus struk |
| `/api/backup` | `GET`, `POST` | Admin | Ekspor dan impor cadangan data JSON |

---

## 3. Integrasi Frontend

- `assets/js/store.js`:
  - Otomatis mendeteksi mode **Cloud API** (`/api/*`) saat berjalan di server/Vercel, serta tetap memiliki fallback **Mode Lokal** (`localStorage` + `IndexedDB`) bila dibuka lewat `file://` atau static server tanpa `/api`.
  - Menambahkan metode asinkron terpadu: `loginAsync()`, `saveServices()`, `saveIdentity()`, `uploadTestimonial()`, `updateTestimonialCaption()`, `deleteTestimonial()`, `uploadLogo()`, `resetLogo()`, `createOrder()`, `deleteOrder()`, dan `updateAccount()`.
  - Mendukung URL gambar dari Vercel Blob (`https://...`) pada `resolveLogo()` dan `imageUrl()`.
- `admin/assets/login.js` & `admin/assets/admin.js`:
  - Disesuaikan untuk memanggil metode asinkron `YW.*`, menampilkan error koneksi API/DB bila konfigurasi server belum lengkap, dan menyesuaikan batas upload testimoni di mode API menjadi `4 MB` agar aman di bawah batas payload Vercel (`4.5 MB`).

---

## 4. Konfigurasi Produksi Vercel

- `vercel.json`:
  - `buildCommand: null`, `outputDirectory: "."`, `cleanUrls: false`.
  - Redirect `/admin` → `/admin/` (`permanent: true`) agar path relatif di panel admin tetap valid tanpa memakai `trailingSlash: true` global yang dapat memicu redirect `308` pada `/api/*`.
  - Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`), `X-Robots-Tag: noindex, nofollow` untuk `/admin/*`, serta `Cache-Control` untuk `/api/*`, `/data/*`, dan aset statis.
- `.vercelignore` — mengecualikan `.git`, `.gitignore`, `.vercel`, `.env*`, `node_modules`, `README.md`, `docs`, `database`, `legacy-php`, `data/admin.json`, dan `data/orders.json` dari deployment Vercel.
- `.gitignore` — mengabaikan `node_modules/`, `.env*`, `data/admin.json`, `data/orders.json`, `.vercel`, `.DS_Store`, dan `Thumbs.db`.
- `.env.example` — template environment variable (`DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `AUTH_SECRET`).
- `robots.txt` — melarang indexing pada `/admin/` dan `/data/`.

---

## 5. Verifikasi & Status Git

- **Verifikasi lokal yang sudah dijalankan**:
  - `npm install` berhasil menginstal 23 paket dependensi.
  - `node --check` pada seluruh file JS di `api/`, `assets/js/`, dan `admin/assets/` serta parsing JSON `vercel.json` dan `package.json` lolos tanpa error.
  - Uji smoke ESM & helper backend (`api/*.js`, `api/_lib/*.js`, signing/verifikasi token sesi, bcrypt, deteksi PNG magic bytes, normalisasi WhatsApp) lolos.
  - Koneksi live ke Postgres dan upload Blob belum diuji lokal karena environment variable disediakan di project Vercel.
- **GitHub**:
  - Commit `70bb099` sudah di-push ke `https://github.com/abyanwebdeveloper/Web-Personal.git` branch `main` menggunakan akun `Faraysz`.

---

## 6. Checklist Pengaturan di Dashboard Vercel

1. Hubungkan/import repo GitHub ke project Vercel.
2. Pada tab **Storage**, tambahkan **Postgres** (mis. Neon Postgres) dan **Blob** ke project tersebut.
3. Pada **Settings → Environment Variables**, tambahkan `AUTH_SECRET` (minimal 32 karakter acak).
4. Lakukan **Deploy / Redeploy**, lalu cek `/api/health`.
5. Login pertama di `/admin/` dengan `admin` / `admin123`, segera ganti password di **Pengaturan → Akun admin**, lalu tambahkan layanan dan foto testimoni.
