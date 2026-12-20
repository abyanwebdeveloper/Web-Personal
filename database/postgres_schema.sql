-- =====================================================================
-- YANSHOES_WASH — Skema PostgreSQL (Vercel Postgres / Neon)
-- =====================================================================
-- Catatan: Tabel di bawah juga dibuat otomatis oleh api/_lib/db.js
-- (ensureSchema) saat API pertama kali dijalankan, namun file ini dapat
-- dijalankan langsung di SQL Editor Neon / Vercel Postgres.
-- =====================================================================

CREATE TABLE IF NOT EXISTS site (
  id         SMALLINT     PRIMARY KEY DEFAULT 1,
  brand      VARCHAR(100) NOT NULL DEFAULT 'YANSHOES_WASH',
  subtitle   VARCHAR(150) NOT NULL DEFAULT 'Cuci Sepatu Pribadi',
  whatsapp   VARCHAR(20)  NOT NULL DEFAULT '',
  logo       TEXT         NOT NULL DEFAULT 'assets/img/logo.jpeg',
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

INSERT INTO site (id, brand, subtitle, whatsapp, logo)
VALUES (1, 'YANSHOES_WASH', 'Cuci Sepatu Pribadi', '6285735156896', 'assets/img/logo.jpeg')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS services (
  id          VARCHAR(50)  PRIMARY KEY,
  name        VARCHAR(50)  NOT NULL,
  price       INTEGER      NOT NULL DEFAULT 0,
  description VARCHAR(300) NOT NULL DEFAULT '',
  sort_order  SMALLINT     NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_services_sort ON services (sort_order, created_at);

CREATE TABLE IF NOT EXISTS testimonials (
  id         SERIAL       PRIMARY KEY,
  name       VARCHAR(255) NOT NULL UNIQUE,
  url        TEXT         NOT NULL,
  caption    VARCHAR(100) NOT NULL DEFAULT '',
  size       INTEGER      NOT NULL DEFAULT 0,
  mime_type  VARCHAR(50)  NOT NULL DEFAULT '',
  sort_order INTEGER      NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admins (
  id            SERIAL       PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Akun bawaan: admin / admin123 (segera ganti setelah login pertama)
INSERT INTO admins (username, password_hash)
VALUES ('admin', '$2y$12$vq9FvncRY3YwtSkATAArK.ABl52.S9PCH9B4M0LZiC69wtbeXKY6y')
ON CONFLICT (username) DO NOTHING;

CREATE TABLE IF NOT EXISTS login_attempts (
  ip           VARCHAR(100) PRIMARY KEY,
  failures     SMALLINT     NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ  NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id            VARCHAR(30)  PRIMARY KEY,
  created_at    VARCHAR(19)  NOT NULL,
  customer      VARCHAR(100) NOT NULL DEFAULT '',
  phone         VARCHAR(20)  NOT NULL DEFAULT '',
  total         INTEGER      NOT NULL DEFAULT 0,
  method        VARCHAR(30)  NOT NULL DEFAULT 'Tunai',
  paid          INTEGER      NOT NULL DEFAULT 0,
  change_amount INTEGER      NOT NULL DEFAULT 0,
  note          VARCHAR(500) NOT NULL DEFAULT '',
  cashier       VARCHAR(50)  NOT NULL DEFAULT 'admin',
  inserted_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id       SERIAL       PRIMARY KEY,
  order_id VARCHAR(30)  NOT NULL REFERENCES orders(id) ON DELETE CASCADE ON UPDATE CASCADE,
  name     VARCHAR(100) NOT NULL,
  price    INTEGER      NOT NULL DEFAULT 0,
  qty      INTEGER      NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);
