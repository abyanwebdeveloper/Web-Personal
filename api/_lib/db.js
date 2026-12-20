import { neon } from '@neondatabase/serverless';
import {
  DEFAULT_BRAND,
  DEFAULT_LOGO,
  DEFAULT_SUBTITLE,
  DEFAULT_WHATSAPP,
  normalizeWhatsapp
} from './helpers.js';

// Hash bcrypt bawaan untuk "admin123"
const DEFAULT_ADMIN_HASH = '$2y$12$vq9FvncRY3YwtSkATAArK.ABl52.S9PCH9B4M0LZiC69wtbeXKY6y';

let sqlClient = null;
let schemaReadyPromise = null;

export function getConnectionString() {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    ''
  );
}

export function getSql() {
  const conn = getConnectionString();
  if (!conn) {
    const err = new Error(
      'Database Postgres belum dikonfigurasi. Set environment variable DATABASE_URL atau POSTGRES_URL di Vercel.'
    );
    err.code = 'DB_NOT_CONFIGURED';
    err.status = 500;
    throw err;
  }
  if (!sqlClient) {
    sqlClient = neon(conn);
  }
  return sqlClient;
}

export async function ensureSchema() {
  const sql = getSql();
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS site (
          id SMALLINT PRIMARY KEY DEFAULT 1,
          brand VARCHAR(100) NOT NULL DEFAULT 'YANSHOES_WASH',
          subtitle VARCHAR(150) NOT NULL DEFAULT 'Cuci Sepatu Pribadi',
          whatsapp VARCHAR(20) NOT NULL DEFAULT '',
          logo TEXT NOT NULL DEFAULT 'assets/img/logo.jpeg',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS services (
          id VARCHAR(50) PRIMARY KEY,
          name VARCHAR(50) NOT NULL,
          price INTEGER NOT NULL DEFAULT 0,
          description VARCHAR(300) NOT NULL DEFAULT '',
          sort_order SMALLINT NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS testimonials (
          id SERIAL PRIMARY KEY,
          name VARCHAR(255) NOT NULL UNIQUE,
          url TEXT NOT NULL,
          caption VARCHAR(100) NOT NULL DEFAULT '',
          size INTEGER NOT NULL DEFAULT 0,
          mime_type VARCHAR(50) NOT NULL DEFAULT '',
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS admins (
          id SERIAL PRIMARY KEY,
          username VARCHAR(50) NOT NULL UNIQUE,
          password_hash VARCHAR(255) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS login_attempts (
          ip VARCHAR(100) PRIMARY KEY,
          failures SMALLINT NOT NULL DEFAULT 0,
          locked_until TIMESTAMPTZ NULL
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS orders (
          id VARCHAR(30) PRIMARY KEY,
          created_at VARCHAR(19) NOT NULL,
          customer VARCHAR(100) NOT NULL DEFAULT '',
          phone VARCHAR(20) NOT NULL DEFAULT '',
          total INTEGER NOT NULL DEFAULT 0,
          method VARCHAR(30) NOT NULL DEFAULT 'Tunai',
          paid INTEGER NOT NULL DEFAULT 0,
          change_amount INTEGER NOT NULL DEFAULT 0,
          note VARCHAR(500) NOT NULL DEFAULT '',
          cashier VARCHAR(50) NOT NULL DEFAULT 'admin',
          inserted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS order_items (
          id SERIAL PRIMARY KEY,
          order_id VARCHAR(30) NOT NULL REFERENCES orders(id) ON DELETE CASCADE ON UPDATE CASCADE,
          name VARCHAR(100) NOT NULL,
          price INTEGER NOT NULL DEFAULT 0,
          qty INTEGER NOT NULL DEFAULT 1
        )
      `;

      await sql`
        INSERT INTO site (id, brand, subtitle, whatsapp, logo)
        VALUES (1, ${DEFAULT_BRAND}, ${DEFAULT_SUBTITLE}, ${DEFAULT_WHATSAPP}, ${DEFAULT_LOGO})
        ON CONFLICT (id) DO NOTHING
      `;

      const adminRows = await sql`SELECT COUNT(*)::int AS cnt FROM admins`;
      if (!adminRows[0] || adminRows[0].cnt === 0) {
        await sql`
          INSERT INTO admins (username, password_hash)
          VALUES ('admin', ${DEFAULT_ADMIN_HASH})
          ON CONFLICT (username) DO NOTHING
        `;
      }
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }

  await schemaReadyPromise;
  return sql;
}

export async function loadSitePayload(sql) {
  const siteRows = await sql`
    SELECT brand, subtitle, whatsapp, logo FROM site WHERE id = 1 LIMIT 1
  `;
  const serviceRows = await sql`
    SELECT id, name, price, description FROM services ORDER BY sort_order ASC, created_at ASC
  `;
  const testiRows = await sql`
    SELECT name, url, caption, size, mime_type, EXTRACT(EPOCH FROM created_at) * 1000 AS created_ms
    FROM testimonials
    ORDER BY sort_order ASC, name ASC
  `;

  const row = siteRows[0] || {};
  const testimonials = {};
  const images = [];

  for (const t of testiRows) {
    testimonials[t.name] = t.caption || '';
    images.push({
      name: t.name,
      url: t.url,
      size: Number(t.size) || 0,
      type: t.mime_type || '',
      createdAt: Math.round(Number(t.created_ms) || 0)
    });
  }

  return {
    site: {
      brand: String(row.brand || '').trim() || DEFAULT_BRAND,
      subtitle: String(row.subtitle || '').trim() || DEFAULT_SUBTITLE,
      whatsapp: normalizeWhatsapp(row.whatsapp || ''),
      logo: String(row.logo || '').trim() || DEFAULT_LOGO,
      services: serviceRows.map((s) => ({
        id: s.id,
        name: s.name,
        price: Number(s.price) || 0,
        desc: s.description || ''
      })),
      testimonials
    },
    images
  };
}
