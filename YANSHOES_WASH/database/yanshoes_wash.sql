-- =====================================================================
-- YANSHOES_WASH — Struktur & data database (MySQL 5.7+ / MariaDB 10.2+)
-- ---------------------------------------------------------------------
-- Isi file ini mengikuti data yang ada di folder proyek:
--   * data/site.json     -> tabel `site`, `services`, `testimonials`
--   * data/admin.json    -> tabel `admins`
--   * data/orders.json   -> tabel `orders`, `order_items`
--   * includes/app.php   -> data bawaan (default_site) untuk `services`
--
-- Cara impor lewat phpMyAdmin:
--   1. Buka phpMyAdmin -> tab "Import"
--   2. Pilih file database/yanshoes_wash.sql
--   3. Klik "Go" / "Kirim" (database `yanshoes_wash` dibuat otomatis)
--
-- Atau lewat terminal:
--   mysql -u root -p < database/yanshoes_wash.sql
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `yanshoes_wash`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `yanshoes_wash`;

-- Hapus tabel lama agar impor ulang selalu bersih
DROP TABLE IF EXISTS `order_items`;
DROP TABLE IF EXISTS `orders`;
DROP TABLE IF EXISTS `testimonials`;
DROP TABLE IF EXISTS `services`;
DROP TABLE IF EXISTS `admins`;
DROP TABLE IF EXISTS `site`;

-- ---------------------------------------------------------------------
-- 1. site — identitas toko (satu baris, id = 1)
--    Padanan data/site.json: brand, subtitle, whatsapp, logo
-- ---------------------------------------------------------------------
CREATE TABLE `site` (
  `id`         TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `brand`      VARCHAR(100)     NOT NULL DEFAULT 'YANSHOES_WASH',
  `subtitle`   VARCHAR(150)     NOT NULL DEFAULT 'Cuci Sepatu Pribadi',
  `whatsapp`   VARCHAR(20)      NOT NULL DEFAULT '' COMMENT 'Format 62xxx (tanpa + / spasi)',
  `logo`       VARCHAR(255)     NOT NULL DEFAULT 'assets/img/logo.jpeg',
  `updated_at` TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `site` (`id`, `brand`, `subtitle`, `whatsapp`, `logo`) VALUES
(1, 'YANSHOES_WASH', 'Cuci Sepatu Pribadi', '6285735156896', 'assets/img/logo.jpeg');

-- ---------------------------------------------------------------------
-- 2. services — layanan & harga
--    Padanan data/site.json: services[] (id, name, price, desc)
-- ---------------------------------------------------------------------
CREATE TABLE `services` (
  `id`          VARCHAR(50)  NOT NULL COMMENT 'Slug: hanya a-z, 0-9, dan -',
  `name`        VARCHAR(50)  NOT NULL,
  `price`       INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Harga per pasang (Rupiah)',
  `description` VARCHAR(300) NOT NULL DEFAULT '',
  `sort_order`  TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_services_sort` (`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Layanan bawaan dari default_site() di includes/app.php
INSERT INTO `services` (`id`, `name`, `price`, `description`, `sort_order`) VALUES
('simple', 'Simple Clean', 10000, 'Pembersihan ringan untuk sepatu yang hanya perlu dirapikan dan disegarkan.', 1),
('deep',   'Deep Clean',   12000, 'Pembersihan lebih menyeluruh untuk sepatu yang kotor dan butuh perawatan lebih.', 2);

-- ---------------------------------------------------------------------
-- 3. testimonials — foto testimoni pelanggan
--    Padanan data/site.json: testimonials { "nama-file.jpg": "caption" }
--    File foto aslinya ada di assets/img/testimoni/ (belum ada isinya).
-- ---------------------------------------------------------------------
CREATE TABLE `testimonials` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `file`       VARCHAR(255) NOT NULL COMMENT 'Nama file di assets/img/testimoni/',
  `caption`    VARCHAR(100) NOT NULL DEFAULT '',
  `sort_order` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_testimonials_file` (`file`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- (belum ada foto testimoni di folder assets/img/testimoni/)

-- ---------------------------------------------------------------------
-- 4. admins — akun panel admin
--    Padanan data/admin.json: username, password_hash
-- ---------------------------------------------------------------------
CREATE TABLE `admins` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username`      VARCHAR(50)  NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL COMMENT 'Hash bcrypt dari password_hash() PHP',
  `created_at`    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admins_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Login awal: admin / admin1234  (hash diambil apa adanya dari data/admin.json)
INSERT INTO `admins` (`id`, `username`, `password_hash`) VALUES
(1, 'admin', '$2y$10$pY6hPG0Qvc5V0fl5rMzHnesNWYvbnRdXfFPg4IWu1vLuLXq5TV8aa');

-- ---------------------------------------------------------------------
-- 5. orders — struk / riwayat transaksi
--    Padanan data/orders.json: orders[]
-- ---------------------------------------------------------------------
CREATE TABLE `orders` (
  `id`            VARCHAR(30)  NOT NULL COMMENT 'Nomor struk: INV-YYYYMMDD-0001',
  `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `customer`      VARCHAR(100) NOT NULL DEFAULT '',
  `phone`         VARCHAR(20)  NOT NULL DEFAULT '' COMMENT 'No. WhatsApp pelanggan (opsional)',
  `total`         INT UNSIGNED NOT NULL DEFAULT 0,
  `method`        VARCHAR(30)  NOT NULL DEFAULT 'Tunai' COMMENT 'Tunai | QRIS | Transfer Bank | E-Wallet',
  `paid`          INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Uang diterima',
  `change_amount` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Kembalian',
  `note`          VARCHAR(500) NOT NULL DEFAULT '',
  `cashier`       VARCHAR(50)  NOT NULL DEFAULT 'admin',
  PRIMARY KEY (`id`),
  KEY `idx_orders_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 6. order_items — rincian layanan per struk
--    Padanan data/orders.json: orders[].items[] (name, price, qty)
-- ---------------------------------------------------------------------
CREATE TABLE `order_items` (
  `id`       INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  `order_id` VARCHAR(30)      NOT NULL,
  `name`     VARCHAR(100)     NOT NULL,
  `price`    INT UNSIGNED     NOT NULL DEFAULT 0,
  `qty`      SMALLINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Jumlah pasang',
  PRIMARY KEY (`id`),
  KEY `idx_order_items_order` (`order_id`),
  CONSTRAINT `fk_order_items_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- (belum ada transaksi/struk di data/orders.json)

SET FOREIGN_KEY_CHECKS = 1;
