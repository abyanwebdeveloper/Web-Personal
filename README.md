# YANSHOES_WASH — Website & Panel Admin Cuci Sepatu (Full JavaScript)

Website statis **100% JavaScript** (HTML + CSS + JS, tanpa PHP, tanpa build tool, tanpa database
server) untuk jasa cuci sepatu **YANSHOES_WASH**, lengkap dengan panel admin untuk mengelola
seluruh konten.

- **Halaman depan** (`index.html`): hero + logo, galeri testimoni (efek polaroid + lightbox),
  daftar layanan & harga, pemilih jumlah pasang, total otomatis, tombol pesan WhatsApp,
  efek gelembung sabun.
- **Panel admin** (`admin/`): login, dashboard, kelola layanan & harga, kelola foto testimoni,
  struk & pembayaran (cetak / simpan PDF), pengaturan identitas toko, nomor WhatsApp, logo,
  akun admin, serta ekspor/impor cadangan data.

Semua data tersimpan di **browser** (tanpa server):

| Data | Lokasi penyimpanan |
| --- | --- |
| Konten situs, layanan, caption testimoni | `localStorage` (`yanshoes.site.v1`) |
| Riwayat struk | `localStorage` (`yanshoes.orders.v1`) |
| Akun admin (username + hash bcrypt) | `localStorage` (`yanshoes.admin.v1`) |
| Sesi login (otomatis keluar setelah 4 jam idle) | `sessionStorage` (`yanshoes.session.v1`) |
| Foto testimoni & logo yang diunggah | `IndexedDB` database `yanshoes-wash` (object store `images`) |

Perubahan dari admin langsung tampil di halaman depan (tanpa build, tanpa database).

> Versi PHP sebelumnya masih disimpan di folder `legacy-php/` sebagai arsip dan tidak dipakai lagi.

---

## 1. Menjalankan secara lokal

Butuh **browser modern** (Chrome/Edge/Firefox/Safari) dan — disarankan — server statis sederhana
agar browser mengizinkan `fetch()` berkas seed di `data/`.

```bash
# dari folder proyek (pilih salah satu)
python -m http.server 8000
# atau
npx serve .
```

Lalu buka:

- Website: <http://localhost:8000/>
- Admin: <http://localhost:8000/admin/>

Membuka `index.html` langsung dengan klik dua kali (`file://`) juga bisa, tetapi seed dari
`data/*.json` tidak terbaca sehingga aplikasi memakai data bawaan dan default akun `admin` /
`admin123` (foto/logo upload tetap berjalan di IndexedDB).

### Seed data awal

Saat pertama dijalankan (penyimpanan browser masih kosong), aplikasi mencoba membaca berkas
seed lewat `fetch()`:

- `data/site.json` → konten situs awal
- `data/orders.json` → riwayat struk awal
- `data/admin.json` → akun admin awal (hash bcrypt dipertahankan, jadi password lama tetap berlaku)

Jika berkas tidak ada / gagal diambil, dipakai data bawaan:

| Username | Password   |
| -------- | ---------- |
| `admin`  | `admin123` |

**Segera ganti password** lewat **Pengaturan → Akun admin** setelah login pertama. Selama masih
memakai password bawaan, halaman login menampilkan hint kredensial dan dashboard menampilkan
peringatan.

> Catatan: `data/site.json` saat ini memiliki `services: []`. Tambahkan minimal satu layanan di
> **Admin → Layanan & Harga** agar daftar harga tampil (dan agar menu Struk bisa membuat struk).

---

## 2. Hal yang wajib disesuaikan sebelum online

1. **Nomor WhatsApp** — atur di **Admin → Pengaturan → Nomor WhatsApp** (format `08xx...`,
   `628xx...`, atau `+62 8xx...` dinormalisasi otomatis ke `62...`). Jika dikosongkan, tombol
   "Pesan lewat WhatsApp" disembunyikan dari halaman depan.
2. **Password admin** — ganti dari `admin123` (untuk deployment baru tanpa `data/admin.json`).
3. **Foto testimoni** — unggah foto asli pelanggan lewat menu **Testimoni**.
4. **Layanan & harga** — tambahkan di **Admin → Layanan & Harga**.

---

## 3. Fitur panel admin

| Menu | Isi |
| --- | --- |
| **Dashboard** | Ringkasan jumlah layanan, foto testimoni, status WhatsApp, kisaran harga, tabel layanan, testimoni terbaru, info toko, peringatan password bawaan. |
| **Layanan & Harga** | Tambah, ubah, hapus layanan. Validasi: nama 2–50 karakter, harga angka Rp 500–Rp 100.000.000, deskripsi 5–300 karakter. Maksimal 8 layanan. Hapus layanan meminta konfirmasi. |
| **Testimoni** | Upload foto (JPG/PNG/WebP, maks. 6 MB, diverifikasi bisa di-decode sebagai gambar), caption opsional (maks. 100 karakter), ubah caption, hapus foto. Nama file diacak (`sepatu-YYYYmmdd-HHMMSS-xxxxxx.ext`). Halaman depan menampilkan slot kelipatan 3 (minimal 3 slot; slot kosong berupa placeholder). |
| **Struk & Pembayaran** | Buat struk: nama pelanggan, No. WhatsApp opsional, hingga 8 item layanan + jumlah pasang 1–99 (total dihitung otomatis dari harga layanan), metode pembayaran (Tunai/QRIS/Transfer Bank/E-Wallet), uang diterima + kembalian otomatis, catatan. Setelah disimpan langsung membuka halaman struk siap cetak (`struk-cetak.html`, kertas 80 mm, tombol **Cetak / Simpan PDF**). Nomor struk otomatis `INV-YYYYMMDD-0001` (zona waktu Asia/Jakarta). Daftar "Struk terakhir" menampilkan riwayat, omzet hari ini, cetak ulang, hapus. Hanya untuk admin yang login. |
| **Pengaturan** | Identitas toko (nama, tagline), nomor WhatsApp, logo (upload JPG/PNG/WebP maks. 2 MB atau reset ke logo bawaan), akun admin (ganti username dan/atau password; wajib password saat ini), serta **ekspor/impor cadangan data**. |

Keamanan & perilaku yang dipertahankan dari versi PHP:

- Password di-hash dengan **bcrypt** (`bcryptjs`, kompatibel dengan `password_hash()` PHP;
  hash `$2y$` lama tetap bisa diverifikasi).
- Sesi login disimpan di `sessionStorage` tab, otomatis keluar setelah **4 jam** tidak aktif.
- Rate-limit login: 5 kali gagal → login dikunci **60 detik** (disimpan di `localStorage`).
- Validasi ukuran & tipe file upload (JPG/PNG/WebP; testimoni maks. 6 MB, logo maks. 2 MB).
- Zona waktu struk mengikuti **Asia/Jakarta (WIB)**.

> **Penting soal keamanan:** karena ini aplikasi statis murni tanpa server, login admin dan
> pembatasan akses hanya berjalan di browser (bukan kontrol keamanan sisi server). Siapa pun yang
> membuka DevTools dapat membaca/mengubah data di `localStorage`/`IndexedDB`. Jangan menyimpan
> data sangat sensitif atau dipakai multi-user di aplikasi ini; untuk kebutuhan tersebut gunakan
> backend sungguhan.

---

## 4. Struktur folder

```text
YANSHOES_WASH/
├── index.html                  # Halaman depan (dirender oleh assets/js/app.js)
├── assets/
│   ├── css/style.css           # Styling halaman depan
│   ├── js/
│   │   ├── store.js            # Lapisan data bersama: seed, localStorage, IndexedDB, auth, helper
│   │   └── app.js              # Interaksi halaman depan (render konten, stepper, total, WA, lightbox, gelembung)
│   └── img/
│       ├── logo.jpeg           # Logo bawaan YANSHOES_WASH
│       └── Logo cuci sepatu.jpeg
├── admin/
│   ├── index.html              # Shell SPA panel admin (hash routing)
│   ├── login.html              # Halaman login
│   ├── struk-cetak.html        # Halaman cetak / simpan PDF struk (wajib login)
│   └── assets/
│       ├── admin.css           # Styling panel admin (responsif)
│       ├── struk.css           # Styling struk pembayaran + aturan cetak (@media print)
│       ├── admin.js            # SPA admin: router, dashboard, layanan, testimoni, struk, pengaturan
│       ├── login.js            # Logika halaman login
│       ├── struk-cetak.js      # Render struk + tombol cetak
│       └── vendor/bcrypt.min.js # bcryptjs 2.4.3 (Apache-2.0) untuk hash/verifikasi password
├── data/
│   ├── site.json               # Seed konten situs
│   ├── admin.json              # Seed akun admin (di-ignore git)
│   └── orders.json             # Seed riwayat struk (di-ignore git)
├── database/                   # Arsip skema SQL versi PHP (tidak dipakai)
├── legacy-php/                 # Arsip lengkap versi PHP sebelumnya (tidak dipakai)
├── .gitignore
└── README.md
```

### Format data (sama seperti versi PHP)

`site` (`localStorage` `yanshoes.site.v1` / seed `data/site.json`):

```json
{
    "brand": "YANSHOES_WASH",
    "subtitle": "Cuci Sepatu Pribadi",
    "whatsapp": "6285735156896",
    "logo": "assets/img/logo.jpeg",
    "services": [
        { "id": "deep-clean", "name": "Deep Clean", "price": 12000, "desc": "..." }
    ],
    "testimonials": {
        "sepatu-20261219-093200-1de93a.jpg": "Deep Clean sepatu putih"
    }
}
```

- `services[].id` hanya `a-z`, `0-9`, `-` (dibuat otomatis dari nama saat menambah layanan).
- `testimonials` memetakan nama file di penyimpanan gambar IndexedDB ke caption-nya.
- Logo kustom disimpan sebagai `assets/img/logo-<waktu>-<acak>.<ext>` di IndexedDB; jika blob-nya
  tidak ada, tampilan otomatis kembali ke logo bawaan `assets/img/logo.jpeg`.

`orders` (`localStorage` `yanshoes.orders.v1` / seed `data/orders.json`):

```json
{
    "orders": [
        {
            "id": "INV-20261219-0001",
            "created_at": "2026-12-19 09:32:00",
            "customer": "Budi Santoso",
            "phone": "6281234567890",
            "items": [{ "name": "Deep Clean", "price": 12000, "qty": 2 }],
            "total": 24000,
            "method": "Tunai",
            "paid": 50000,
            "change": 26000,
            "note": "Diambil besok sore.",
            "cashier": "admin"
        }
    ]
}
```

Harga, total, dan kembalian dihitung ulang dari harga layanan saat struk dibuat.

### Cadangan data

Karena data berada di browser, gunakan **Admin → Pengaturan → Cadangan data**:

- **Ekspor data (JSON)** — mengunduh seluruh data (situs, struk, akun, dan gambar dalam base64).
- **Impor data** — mengganti seluruh data di browser dengan isi berkas cadangan lalu memuat ulang.

Reset data: hapus data situs browser (Application → Clear site data), atau hapus kunci
`yanshoes.*` di `localStorage` serta database IndexedDB `yanshoes-wash` lewat DevTools.

---

## 5. Publikasi ke GitHub Pages

Karena sekarang murni statis, situs bisa langsung di-hosting di **GitHub Pages**, Netlify,
Vercel, Cloudflare Pages, atau hosting statis lain.

Repo: <https://github.com/abyanwebdeveloper/YANSHOES_WASH>

### Langkah GitHub Pages

1. Push repo ke branch `main`.
2. Buka **Settings → Pages → Build and deployment**: Source **Deploy from a branch**, Branch
   `main`, folder `/ (root)`, lalu **Save**.
3. Buka `https://<username>.github.io/YANSHOES_WASH/` dan panel admin di
   `https://<username>.github.io/YANSHOES_WASH/admin/`.
4. Login pertama dengan `admin` / `admin123` (karena `data/admin.json` sengaja di-ignore git),
   segera ganti password di **Pengaturan → Akun admin**.

### File yang tidak ikut ke GitHub

Lewat `.gitignore`:

- `data/admin.json` — akun awal; di hosting tanpa file ini dipakai default `admin` / `admin123`.
- `data/orders.json` — seed riwayat struk.

### Checklist setelah online

- [ ] Ganti password admin dari `admin123`.
- [ ] Tambahkan minimal satu layanan di **Layanan & Harga**.
- [ ] Pastikan nomor WhatsApp di **Pengaturan** sudah benar.
- [ ] Uji unggah foto testimoni & logo, lalu cek halaman depan.
- [ ] Uji buat struk → cetak / simpan PDF.
- [ ] Ekspor cadangan data setelah selesai mengisi konten.

---

## 6. Catatan operasional

- **Browser & penyimpanan**: data terikat pada origin + browser + perangkat tertentu. Membuka dari
  perangkat/browser lain akan mulai dari data awal. Gunakan **Ekspor/Impor data** untuk memindahkan
  data antar perangkat.
- **Mode privat/incognito**: data hilang saat jendela ditutup.
- **Kuota penyimpanan**: IndexedDB umumnya cukup besar, tetapi tetap terbatas; kompres foto sebelum
  diunggah bila perlu.
- **Cache**: setelah memperbarui kode, lakukan hard refresh (Ctrl+F5) bila browser menyimpan versi
  lama.
- **Lisensi**: bcryptjs (Apache-2.0) ada di `admin/assets/vendor/bcrypt.min.js`.
