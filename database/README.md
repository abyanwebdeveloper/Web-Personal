# Database YANSHOES_WASH

File `yanshoes_wash.sql` berisi struktur tabel + data awal yang sesuai dengan isi folder proyek
(`data/site.json`, `data/admin.json`, `data/orders.json`, dan data bawaan di `includes/app.php`).

## Cara impor lewat phpMyAdmin

1. Jalankan MySQL/MariaDB (mis. XAMPP/Laragon), lalu buka `http://localhost/phpmyadmin`.
2. Klik tab **Import** di halaman utama (tidak perlu membuat database dulu — database
   `yanshoes_wash` dibuat otomatis oleh file SQL).
3. Klik **Choose File / Pilih File** → pilih `database/yanshoes_wash.sql`.
4. Biarkan format **SQL**, lalu klik **Go / Kirim**.
5. Database `yanshoes_wash` akan muncul di panel kiri beserta 6 tabel di bawah.

> Jika muncul peringatan "database already exists", itu aman: impor berikutnya akan menghapus
> lalu membuat ulang tabel-tabel YANSHOES_WASH.

## Daftar tabel

| Tabel | Isi | Padanan di proyek |
| --- | --- | --- |
| `site` | Identitas toko (1 baris): brand, subtitle, WhatsApp, logo | `data/site.json` |
| `services` | Layanan & harga | `data/site.json` → `services` |
| `testimonials` | Foto testimoni + caption | `data/site.json` → `testimonials` |
| `admins` | Akun admin (username + hash bcrypt) | `data/admin.json` |
| `orders` | Header struk / transaksi | `data/orders.json` → `orders` |
| `order_items` | Rincian item layanan per struk (FK ke `orders`) | `data/orders.json` → `orders[].items` |

## Data awal yang terisi

- **site**: `YANSHOES_WASH`, `Cuci Sepatu Pribadi`, WhatsApp `6285735156896`, logo `assets/img/logo.jpeg`
- **services**: Simple Clean (Rp 10.000) dan Deep Clean (Rp 12.000) — layanan bawaan `default_site()`
- **admins**: `admin` / `admin1234` (hash bcrypt persis dari `data/admin.json` — sudah dicek cocok)
- **testimonials**, **orders**, **order_items**: kosong (di folder juga belum ada datanya)

## Catatan

- File ini hanya berisi database. Kode PHP di folder ini masih membaca/menulis file JSON
  (`data/*.json`) dan belum terhubung ke MySQL. Jika ingin aplikasi memakai database ini
  langsung (bukan JSON), perlu mengganti fungsi `load_site()`, `save_site()`, `load_orders()`,
  dan `save_orders()` di `includes/app.php` (serta alur upload/hapus testimoni & akun admin).
- Kolom `orders.method` menerima nilai: `Tunai`, `QRIS`, `Transfer Bank`, `E-Wallet`.
- Nomor struk (`orders.id`) berformat `INV-YYYYMMDD-0001` dan menjadi primary key.
