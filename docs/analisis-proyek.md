# Analisis Proyek — YANSHOES_WASH

Dokumen ini merangkum hasil analisis arsitektur, struktur file, alur data, fitur, serta temuan teknis pada proyek **YANSHOES_WASH** setelah dipindahkan ke root repositori `Web-Personal`.

---

## 1. Ringkasan Proyek

**YANSHOES_WASH** adalah aplikasi web statis **100% HTML, CSS, dan Vanilla JavaScript** (tanpa backend aktif, tanpa build tool/bundler) untuk usaha jasa cuci sepatu pribadi. Selain halaman depan untuk pelanggan, proyek ini dilengkapi panel admin SPA (Single Page Application) yang seluruh datanya disimpan di browser (`localStorage`, `sessionStorage`, dan `IndexedDB`).

Di dalam repositori juga terdapat dua folder arsip/referensi dari versi sebelumnya yang tidak dijalankan oleh versi JS statis:
- `legacy-php/` — arsip kode PHP versi lama.
- `database/` — skema SQL MySQL/MariaDB (`yanshoes_wash.sql`) dan panduannya.

---

## 2. Struktur Direktori Root

Setelah isi folder `YANSHOES_WASH/` dipindahkan ke root proyek, struktur direktori menjadi:

```text
Web-Personal/
├── index.html                  # Halaman depan publik
├── README.md                   # Dokumentasi utama proyek
├── admin/                      # Panel admin statis (SPA hash-router)
│   ├── index.html              # Shell panel admin
│   ├── login.html              # Halaman login admin
│   ├── struk-cetak.html        # Halaman cetak / simpan PDF struk
│   └── assets/
│       ├── admin.css           # Styling panel admin
│       ├── admin.js            # Router & logika seluruh menu admin
│       ├── login.js            # Logika autentikasi & lockout login
│       ├── struk.css           # Styling struk 80mm + @media print
│       ├── struk-cetak.js      # Render struk & tombol cetak
│       └── vendor/
│           └── bcrypt.min.js   # bcryptjs 2.4.3 untuk hash/verifikasi password
├── assets/
│   ├── css/style.css           # Styling halaman depan
│   ├── img/
│   │   ├── logo.jpeg           # Logo bawaan
│   │   └── Logo cuci sepatu.jpeg
│   └── js/
│       ├── store.js            # Lapisan data bersama (seed, storage, auth, export/import)
│       └── app.js              # Interaksi halaman depan
├── data/                       # Berkas seed JSON awal
│   ├── site.json
│   ├── admin.json
│   └── orders.json
├── database/                   # Arsip skema SQL (MySQL/MariaDB)
│   ├── README.md
│   └── yanshoes_wash.sql
├── docs/                       # Dokumentasi & hasil analisis proyek
│   └── analisis-proyek.md
└── legacy-php/                 # Arsip versi PHP sebelumnya (tidak dipakai)
```

---

## 3. Arsitektur & Komponen Utama

### A. Halaman Depan (`index.html`, `assets/js/app.js`, `assets/css/style.css`)
- **Inisialisasi**: Memanggil `YW.init({ dataBase: 'data/' })`, membaca data situs (`YW.getSite()`) serta daftar gambar (`YW.listImages()`), lalu merender tampilan secara dinamis melalui `renderSite()`.
- **Hero & Visual**: Menampilkan identitas toko, logo (`#heroLogo`), serta gelembung sabun interaktif yang bisa diklik (`initBubbles()`).
- **Galeri Testimoni (`#polaroids`)**: `renderTestimonials()` menampilkan foto dari IndexedDB dalam slot kelipatan 3 (minimal 3 slot; slot kosong tampil sebagai placeholder). Klik foto membuka modal `<dialog id="lightbox">` (`initLightbox()`).
- **Kalkulator Harga & Pemesanan WhatsApp (`#pricingBody`, `#totalBar`)**:
  - `renderServices()` merender daftar layanan dalam kartu tag harga (`initSwing()` memberi animasi saat terlihat).
  - `initPricing()` mengelola tombol stepper `−`/`+` (batas `0–99` pasang), menghitung subtotal per layanan dan total keseluruhan secara otomatis, lalu menyusun tautan `https://wa.me/<nomor>?text=...` pada `#waBtn`.
  - Jika nomor WhatsApp kosong, tombol WhatsApp disembunyikan (`waBtn.hidden = true`).

### B. Panel Admin (`admin/`)
- **Routing (`admin/assets/admin.js`)**: SPA berbasis hash URL dengan 5 rute utama:
  - `#/dashboard` — ringkasan layanan, testimoni, status WhatsApp, dan info toko.
  - `#/layanan` — CRUD layanan & harga (dibatasi `MAX_SERVICES = 8`).
  - `#/testimoni` — unggah foto (JPG/PNG/WebP), edit caption, dan hapus foto.
  - `#/struk` — buat transaksi struk (maksimal `MAX_ITEMS = 8` item per struk, metode pembayaran: `Tunai`, `QRIS`, `Transfer Bank`, `E-Wallet`), hitung kembalian otomatis, riwayat transaksi, dan cetak ulang.
  - `#/pengaturan` — ubah identitas toko, nomor WhatsApp, logo, kredensial admin, serta ekspor/impor cadangan data JSON.
- **Autentikasi (`admin/login.html`, `admin/assets/login.js`)**:
  - Verifikasi password menggunakan `bcryptjs` (`admin/assets/vendor/bcrypt.min.js`), kompatibel dengan hash `$2y$` dari `password_hash()` PHP.
  - Sesi disimpan di `sessionStorage` dengan batas idle `4 jam` (`SESSION_IDLE_MS = 4 * 60 * 60 * 1000`).
  - Proteksi brute-force di sisi klien (`registerLoginFailure()` / `loginLockedSeconds()`): 5 kali gagal login memicu kunci sementara selama 60 detik.
- **Cetak Struk (`admin/struk-cetak.html`, `admin/assets/struk-cetak.js`, `admin/assets/struk.css`)**:
  - Halaman terproteksi login (`YW.isLoggedIn()`).
  - Format nomor struk otomatis `INV-YYYYMMDD-0001` menggunakan zona waktu `Asia/Jakarta` (`nowJakarta()`).

### C. Lapisan Data Bersama (`assets/js/store.js`)
Seluruh penyimpanan berjalan di sisi klien tanpa server:

| Jenis Data | Mekanisme Penyimpanan | Key / Identitas |
| --- | --- | --- |
| Konten situs, layanan, caption testimoni | `localStorage` | `yanshoes.site.v1` |
| Riwayat struk / transaksi | `localStorage` | `yanshoes.orders.v1` |
| Akun admin (username & hash bcrypt) | `localStorage` | `yanshoes.admin.v1` |
| Status lockout percobaan login | `localStorage` | `yanshoes.login.v1` |
| Sesi login admin | `sessionStorage` | `yanshoes.session.v1` |
| Flash message antar halaman admin | `sessionStorage` | `yanshoes.flash.v1` |
| Gambar logo kustom & foto testimoni | `IndexedDB` | Database `yanshoes-wash` |

- **Mekanisme Seed (`YW.init()`)**: Jika `localStorage` belum memiliki key terkait, aplikasi mem-fetch `data/site.json`, `data/orders.json`, dan `data/admin.json`. Jika fetch gagal (misalnya dibuka via `file://` atau file tidak tersedia), aplikasi memakai fallback `DEFAULT_SITE` dan `DEFAULT_ADMIN`.
- **Cadangan Data**: `exportData()` mengekspor seluruh data situs, struk, akun admin, dan gambar (dikonversi menjadi `dataUrl` base64) ke satu file JSON; `importData()` memulihkannya kembali.

### D. Arsip Skema Database (`database/yanshoes_wash.sql`)
File SQL menyiapkan 6 tabel untuk MySQL 5.7+ / MariaDB 10.2+:
`site`, `services`, `testimonials`, `admins`, `orders`, dan `order_items` (relasi FK ke `orders` dengan `ON DELETE CASCADE`). Skema ini menjadi padanan relasional untuk struktur JSON yang dipakai aplikasi, namun saat ini tidak terhubung ke aplikasi JS maupun kode `legacy-php/`.

---

## 4. Temuan & Catatan Teknis

1. **Kesesuaian Path untuk Root / Static Hosting**
   - Semua referensi aset, skrip, dan seed JSON memakai path relatif (`assets/...`, `data/...`, `../assets/...`, `../data/...`), sehingga pemindahan dari folder `YANSHOES_WASH/` ke root membuat `index.html` dan `admin/` langsung siap dijalankan di root domain (misalnya GitHub Pages) tanpa perubahan kode.
2. **Data Layanan Awal Kosong di `data/site.json`**
   - File `data/site.json` saat ini berisi `"services": []` dan `"testimonials": []` (oleh `normalizeSite()` dinormalisasi menjadi `{}`). Akibatnya, saat pertama kali dibuka, bagian harga di halaman depan menampilkan pesan bahwa layanan belum tersedia sampai admin menambahkannya lewat `#/layanan`.
   - Sebagai pembanding, `database/yanshoes_wash.sql` menyertakan 2 layanan bawaan (`Simple Clean` Rp 10.000 dan `Deep Clean` Rp 12.000).
3. **Perbedaan Password Awal antara `data/admin.json` dan `DEFAULT_ADMIN`**
   - Pada `assets/js/store.js`, `DEFAULT_ADMIN` menggunakan hash bcrypt untuk password fallback `admin123`.
   - Pada `data/admin.json`, hash bcrypt yang tersimpan (`$2y$10$pY6hPG0Qvc5V0fl5rMzHnesNWYvbnRdXfFPg4IWu1vLuLXq5TV8aa`) menurut `database/README.md` dan `database/yanshoes_wash.sql` cocok dengan password `admin1234`.
   - Karena `YW.init()` memprioritaskan `fetch('data/admin.json')` saat dijalankan lewat web server, kredensial awal yang aktif dari seed HTTP adalah isi `data/admin.json`, sedangkan via `file://` (saat `fetch()` gagal) memakai `DEFAULT_ADMIN`.
4. **Belum Ada `.gitignore` di Repositori**
   - `README.md` menyebutkan bahwa `data/admin.json` dan `data/orders.json` di-ignore oleh Git, tetapi berkas `.gitignore` belum ada di repositori sehingga kedua file tersebut ikut ter-commit.
5. **Batasan Keamanan Sisi Klien**
   - Karena aplikasi sepenuhnya berjalan di browser tanpa backend, pembatasan login, hash password, serta data transaksi di `localStorage`/`IndexedDB` dapat diakses atau dimodifikasi melalui DevTools dan hanya terikat pada masing-masing browser/perangkat.

---

## 5. Cara Menjalankan Secara Lokal

Jalankan server statis dari root proyek (`Web-Personal/`):

```bash
python -m http.server 8000
# atau
npx serve .
```

- Halaman depan: `http://localhost:8000/`
- Panel admin: `http://localhost:8000/admin/`
