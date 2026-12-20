# Database YANSHOES_WASH

Folder ini menyimpan skema database untuk **YANSHOES_WASH**:

- **`postgres_schema.sql`** — Skema aktif untuk **PostgreSQL** (Vercel Postgres / Neon) yang digunakan oleh backend Node.js di folder `api/`.
  - Tabel: `site`, `services`, `testimonials`, `admins`, `login_attempts`, `orders`, dan `order_items`.
  - Tabel juga dibuat otomatis oleh `ensureSchema()` di `api/_lib/db.js` saat API pertama kali diakses.
- **`yanshoes_wash.sql`** — Alternatif skema SQL untuk **MySQL 5.7+ / MariaDB 10.2+** (`site`, `services`, `testimonials`, `admins`, `orders`, `order_items`).

## Cara Menjalankan Skema PostgreSQL

Jalankan isi file `database/postgres_schema.sql` pada SQL Editor **Neon / Vercel Postgres**, atau lewat `psql`:

```bash
psql "$DATABASE_URL" -f database/postgres_schema.sql
```
