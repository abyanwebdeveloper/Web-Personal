import { del, put } from '@vercel/blob';
import { ensureSchema, loadSitePayload } from './_lib/db.js';
import { requireAdmin } from './_lib/auth.js';
import {
  DEFAULT_BRAND,
  DEFAULT_LOGO,
  DEFAULT_SUBTITLE,
  fileBaseName,
  isBlobUrl,
  normalizeWhatsapp,
  nowJakarta,
  slugify
} from './_lib/helpers.js';
import { detectImageType, handleApiError, methodNotAllowed, readJsonBody, sendJson } from './_lib/http.js';

function parseDataUrl(dataUrl) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(String(dataUrl || ''));
  if (!match) return null;
  try {
    return Buffer.from(match[2], 'base64');
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  try {
    const session = requireAdmin(req, res);
    if (!session) return;

    const sql = await ensureSchema();

    if (req.method === 'GET') {
      const { site, images } = await loadSitePayload(sql);
      const orderRows = await sql`
        SELECT id, created_at, customer, phone, total, method, paid, change_amount, note, cashier
        FROM orders
        ORDER BY created_at DESC, inserted_at DESC
      `;
      const itemRows = await sql`
        SELECT order_id, name, price, qty FROM order_items ORDER BY id ASC
      `;
      const itemsMap = new Map();
      for (const item of itemRows) {
        if (!itemsMap.has(item.order_id)) itemsMap.set(item.order_id, []);
        itemsMap.get(item.order_id).push({
          name: item.name,
          price: Number(item.price) || 0,
          qty: Number(item.qty) || 0
        });
      }

      const orders = orderRows.map((o) => ({
        id: o.id,
        created_at: o.created_at,
        customer: o.customer || '',
        phone: o.phone || '',
        items: itemsMap.get(o.id) || [],
        total: Number(o.total) || 0,
        method: o.method || 'Tunai',
        paid: Number(o.paid) || 0,
        change: Number(o.change_amount) || 0,
        note: o.note || '',
        cashier: o.cashier || 'admin'
      }));

      return sendJson(res, 200, {
        app: 'YANSHOES_WASH',
        version: 3,
        exported_at: nowJakarta(),
        site,
        orders,
        images
      });
    }

    if (req.method === 'POST') {
      const payload = await readJsonBody(req, 4 * 1024 * 1024);
      if (!payload || typeof payload !== 'object' || !payload.site || typeof payload.site !== 'object') {
        return sendJson(res, 400, { error: 'Berkas cadangan tidak valid.' });
      }

      const incomingSite = payload.site;
      const brand = String(incomingSite.brand || '').trim() || DEFAULT_BRAND;
      const subtitle = String(incomingSite.subtitle || '').trim() || DEFAULT_SUBTITLE;
      const whatsapp = normalizeWhatsapp(incomingSite.whatsapp || '');
      let logo = String(incomingSite.logo || '').trim() || DEFAULT_LOGO;

      // Hapus blob lama terlebih dahulu jika ada
      const oldSite = await sql`SELECT logo FROM site WHERE id = 1 LIMIT 1`;
      const oldTestis = await sql`SELECT url FROM testimonials`;
      const oldUrls = [];
      if (oldSite[0] && isBlobUrl(oldSite[0].logo)) oldUrls.push(oldSite[0].logo);
      for (const t of oldTestis) {
        if (isBlobUrl(t.url)) oldUrls.push(t.url);
      }

      const images = Array.isArray(payload.images) ? payload.images : [];
      const testiMap =
        incomingSite.testimonials && typeof incomingSite.testimonials === 'object'
          ? incomingSite.testimonials
          : {};

      const restoredTestimonials = [];
      for (const img of images) {
        if (!img || !img.name) continue;
        const baseName = fileBaseName(img.name);
        if (!baseName) continue;

        let url = typeof img.url === 'string' && /^https?:\/\//i.test(img.url) ? img.url : '';
        let size = Number(img.size) || 0;
        let mime = String(img.type || '');

        if (!url && img.dataUrl && process.env.BLOB_READ_WRITE_TOKEN) {
          const buf = parseDataUrl(img.dataUrl);
          const detected = buf ? detectImageType(buf) : null;
          if (buf && detected) {
            const folder = baseName.startsWith('logo-') ? 'logos' : 'testimonials';
            const uploaded = await put(`${folder}/${baseName}`, buf, {
              access: 'public',
              contentType: detected.mime
            });
            url = uploaded.url;
            size = buf.length;
            mime = detected.mime;
            if (folder === 'logos' && logo.endsWith(baseName)) {
              logo = uploaded.url;
            }
          }
        }

        if (url && !baseName.startsWith('logo-')) {
          restoredTestimonials.push({
            name: baseName,
            url,
            caption: String(testiMap[baseName] || '').trim().slice(0, 100),
            size,
            mime
          });
        }
      }

      if (!isBlobUrl(logo) && !logo.startsWith('assets/')) {
        logo = DEFAULT_LOGO;
      }

      const rawServices = Array.isArray(incomingSite.services) ? incomingSite.services : [];
      const usedIds = new Set();
      const cleanServices = [];
      rawServices.slice(0, 8).forEach((s, idx) => {
        if (!s || typeof s !== 'object') return;
        const name = String(s.name || '').trim();
        if (!name) return;
        const base = slugify(s.id || name);
        let id = base;
        let n = 2;
        while (usedIds.has(id)) {
          id = `${base}-${n}`;
          n += 1;
        }
        usedIds.add(id);
        cleanServices.push({
          id,
          name: name.slice(0, 50),
          price: Math.max(0, Math.round(Number(s.price) || 0)),
          desc: String(s.desc || '').trim().slice(0, 300),
          sortOrder: idx + 1
        });
      });

      const rawOrders = Array.isArray(payload.orders) ? payload.orders : [];
      const cleanOrders = [];
      for (const o of rawOrders) {
        if (!o || !o.id || !o.created_at) continue;
        const items = (Array.isArray(o.items) ? o.items : [])
          .filter((i) => i && i.name && Number(i.qty) > 0)
          .map((i) => ({
            name: String(i.name).trim(),
            price: Math.max(0, Math.round(Number(i.price) || 0)),
            qty: Math.max(1, parseInt(i.qty, 10) || 1)
          }));
        if (items.length === 0) continue;
        cleanOrders.push({
          id: String(o.id),
          created_at: String(o.created_at),
          customer: String(o.customer || '').trim(),
          phone: normalizeWhatsapp(o.phone || ''),
          total: Math.round(Number(o.total) || 0),
          method: String(o.method || 'Tunai'),
          paid: Math.round(Number(o.paid) || 0),
          change: Math.round(Number(o.change) || 0),
          note: String(o.note || '').trim(),
          cashier: String(o.cashier || 'admin'),
          items
        });
      }

      const tx = [
        sql`UPDATE site SET brand = ${brand}, subtitle = ${subtitle}, whatsapp = ${whatsapp}, logo = ${logo}, updated_at = NOW() WHERE id = 1`,
        sql`DELETE FROM services`,
        sql`DELETE FROM testimonials`,
        sql`DELETE FROM order_items`,
        sql`DELETE FROM orders`
      ];

      for (const s of cleanServices) {
        tx.push(sql`
          INSERT INTO services (id, name, price, description, sort_order, updated_at)
          VALUES (${s.id}, ${s.name}, ${s.price}, ${s.desc}, ${s.sortOrder}, NOW())
        `);
      }

      for (const t of restoredTestimonials) {
        tx.push(sql`
          INSERT INTO testimonials (name, url, caption, size, mime_type)
          VALUES (${t.name}, ${t.url}, ${t.caption}, ${t.size}, ${t.mime})
        `);
      }

      for (const o of cleanOrders) {
        tx.push(sql`
          INSERT INTO orders (id, created_at, customer, phone, total, method, paid, change_amount, note, cashier)
          VALUES (${o.id}, ${o.created_at}, ${o.customer}, ${o.phone}, ${o.total}, ${o.method}, ${o.paid}, ${o.change}, ${o.note}, ${o.cashier})
        `);
        for (const item of o.items) {
          tx.push(sql`
            INSERT INTO order_items (order_id, name, price, qty)
            VALUES (${o.id}, ${item.name}, ${item.price}, ${item.qty})
          `);
        }
      }

      await sql.transaction(tx);

      if (oldUrls.length > 0 && process.env.BLOB_READ_WRITE_TOKEN) {
        const kept = new Set(restoredTestimonials.map((t) => t.url));
        kept.add(logo);
        const toDelete = oldUrls.filter((u) => !kept.has(u));
        if (toDelete.length > 0) {
          try {
            await del(toDelete);
          } catch (err) {
            console.warn('[Blob] Gagal hapus blob lama saat impor:', err);
          }
        }
      }

      const fresh = await loadSitePayload(sql);
      return sendJson(res, 200, { ok: true, ...fresh });
    }

    return methodNotAllowed(res, ['GET', 'POST']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
