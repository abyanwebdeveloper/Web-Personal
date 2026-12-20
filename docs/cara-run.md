# Panduan Menjalankan Proyek — YANSHOES_WASH

Dokumen ini menjelaskan cara menjalankan proyek **YANSHOES_WASH** di komputer lokal (mode statis maupun mode full-stack `/api`) serta di environment produksi **Vercel**.

> **Catatan akses Admin:** Halaman depan (`index.html`) sengaja tidak menampilkan tombol/tautan menuju panel admin. Untuk membuka admin, akses langsung alamat **`/admin/`** (atau `/admin/login.html`).

---

## Opsi 1: Jalankan Lokal Cepat (Tanpa Database Server)

Cocok untuk menjalankan aplikasi secara langsung di satu browser/perangkat menggunakan `localStorage` dan `IndexedDB`.

### Langkah-langkah

1. Buka terminal di folder root proyek (`Web-Personal/`).
2. Jalankan salah satu server statis berikut:
   ```bash
   # Pakai Python
   python -m http.server 8000

   # Atau pakai Node.js
   npx serve .
   ```
3. Buka di browser:
   - **Halaman depan**: `http://localhost:8000/`
   - **Panel Admin**: `http://localhost:8000/admin/`

### Akun Login Awal (Mode Lokal)
- Jika dijalankan lewat **HTTP server lokal** (`http://localhost:8000/admin/`) dan file `data/admin.json` tersedia:
  - Username: `admin`
  - Password: `admin1234`
- Jika dibuka langsung klik dua kali (`file://`) atau tanpa `data/admin.json`:
  - Username: `admin`
  - Password: `admin123`

> **Tips:** Jika ingin menguji dari awal saat penyimpanan browser sudah terisi, buka **DevTools → Application → Clear site data** (atau hapus key `yanshoes.*` di `localStorage` dan database `yanshoes-wash` di `IndexedDB`).

---

## Opsi 2: Jalankan Lokal Full-Stack (`/api` + Postgres + Vercel Blob)

Cocok untuk menguji Serverless Functions (`/api/*.js`), autentikasi cookie `HttpOnly`, penyimpanan PostgreSQL, dan upload gambar ke Vercel Blob secara lokal.

### Prasyarat
- **Node.js** versi `20` atau lebih baru.
- **Vercel CLI** (bisa lewat `npx vercel` atau `npm install -g vercel`).
- Kredensial **PostgreSQL** (`DATABASE_URL` / `POSTGRES_URL`) dan **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`).

### Langkah-langkah

1. Instal dependensi Node.js:
   ```bash
   npm install
   ```
2. Buat file `.env.local` dari `.env.example`, lalu isi nilainya:
   ```env
   DATABASE_URL="postgres://user:password@host/dbname?sslmode=require"
   BLOB_READ_WRITE_TOKEN="vercel_blob_rw_..."
   AUTH_SECRET="string-acak-minimal-32-karakter"
   ```
   *(Atau jalankan `npx vercel env pull .env.local` jika proyek sudah ditautkan ke Vercel.)*
3. Jalankan server pengembangan Vercel:
   ```bash
   npx vercel dev
   ```
4. Buka di browser (port default Vercel dev biasanya `3000`):
   - **Halaman depan**: `http://localhost:3000/`
   - **Panel Admin**: `http://localhost:3000/admin/`
   - **Cek status API & database**: `http://localhost:3000/api/health`

Jika database & token valid, `/api/health` akan mengembalikan:
```json
{ "ok": true, "database": "connected", "blobConfigured": true }
```

---

## Opsi 3: Jalankan di Vercel (Production)

1. **Import** repositori GitHub ke dashboard Vercel dengan **Framework Preset: `Other`** (konfigurasi build dan routing sudah diatur di `vercel.json`).
2. Buka tab **Storage** di project Vercel dan hubungkan:
   - **Postgres** (misalnya Neon Postgres melalui Vercel Marketplace)
   - **Blob** (Vercel Blob Storage)
3. Buka **Settings → Environment Variables** dan tambahkan:
   - `AUTH_SECRET` — string acak minimal 32 karakter.
4. Klik **Deploy** (atau **Redeploy** setelah menambah Storage & Environment Variables).
5. Verifikasi endpoint `https://<domain-anda>.vercel.app/api/health`.
6. Buka `https://<domain-anda>.vercel.app/admin/` dan login dengan akun bawaan:
   - Username: `admin`
   - Password: `admin123` *(karena `data/admin.json` diabaikan oleh `.vercelignore`, API menggunakan seed default dari `api/_lib/db.js`)*.
7. **Segera ganti password** melalui **Pengaturan → Akun admin**, lalu tambahkan layanan & foto testimoni.

> **Fallback otomatis:** Jika di Vercel Anda belum menghubungkan Postgres (`DATABASE_URL` belum diisi), `assets/js/store.js` otomatis beralih ke **Mode Lokal** (`localStorage` + `IndexedDB`) agar web tetap berjalan, namun data antar perangkat belum tersinkronisasi sampai Postgres & Blob aktif.

---

## Troubleshooting Singkat

| Masalah | Penyebab / Solusi |
| --- | --- |
| Port `8000` atau `3000` sudah dipakai | Ganti port, mis. `python -m http.server 8080` atau `npx vercel dev --listen 3001`. |
| Upload foto testimoni ditolak di Vercel | Ukuran maksimal di mode Vercel API adalah **4 MB** (batas payload serverless Vercel 4,5 MB) dengan format JPG, PNG, atau WebP. |
| Lupa password admin di mode lokal | Hapus `yanshoes.admin.v1` di `localStorage` lewat DevTools, lalu muat ulang halaman. |
