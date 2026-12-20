import { ensureSchema } from './_lib/db.js';
import { requireAdmin } from './_lib/auth.js';
import {
  charLen,
  isValidWhatsapp,
  MAX_ORDER_ITEMS,
  normalizeWhatsapp,
  nowJakarta,
  PAYMENT_METHODS,
  rupiah
} from './_lib/helpers.js';
import { handleApiError, methodNotAllowed, readJsonBody, sendJson } from './_lib/http.js';

async function fetchOrdersList(sql) {
  const orderRows = await sql`
    SELECT id, created_at, customer, phone, total, method, paid, change_amount, note, cashier
    FROM orders
    ORDER BY created_at DESC, inserted_at DESC
  `;
  if (orderRows.length === 0) return [];

  const itemRows = await sql`
    SELECT order_id, name, price, qty FROM order_items ORDER BY id ASC
  `;
  const itemsByOrder = new Map();
  for (const item of itemRows) {
    if (!itemsByOrder.has(item.order_id)) {
      itemsByOrder.set(item.order_id, []);
    }
    itemsByOrder.get(item.order_id).push({
      name: item.name,
      price: Number(item.price) || 0,
      qty: Number(item.qty) || 0
    });
  }

  return orderRows.map((o) => ({
    id: o.id,
    created_at: o.created_at,
    customer: o.customer || '',
    phone: o.phone || '',
    items: itemsByOrder.get(o.id) || [],
    total: Number(o.total) || 0,
    method: o.method || 'Tunai',
    paid: Number(o.paid) || 0,
    change: Number(o.change_amount) || 0,
    note: o.note || '',
    cashier: o.cashier || 'admin'
  }));
}

async function generateOrderId(sql, timestamp) {
  const datePart = timestamp.slice(0, 10).replace(/-/g, '');
  const prefix = `INV-${datePart}-`;
  const existing = await sql`
    SELECT id FROM orders WHERE id LIKE ${prefix + '%'}
  `;
  let max = 0;
  for (const row of existing) {
    const num = parseInt(String(row.id).slice(prefix.length), 10) || 0;
    if (num > max) max = num;
  }
  return prefix + String(max + 1).padStart(4, '0');
}

export default async function handler(req, res) {
  try {
    const session = requireAdmin(req, res);
    if (!session) return;

    const sql = await ensureSchema();

    if (req.method === 'GET') {
      const orders = await fetchOrdersList(sql);
      return sendJson(res, 200, { orders });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const customer = String(body.customer || '').trim();
      const phoneRaw = String(body.phone || '').trim();
      const method = String(body.method || 'Tunai');
      const note = String(body.note || '').trim();
      const rawItems = Array.isArray(body.items) ? body.items : [];
      const errors = [];

      const serviceRows = await sql`SELECT id, name, price FROM services`;
      const serviceMap = new Map();
      for (const s of serviceRows) {
        serviceMap.set(s.id, { id: s.id, name: s.name, price: Number(s.price) || 0 });
      }

      if (rawItems.length === 0) {
        errors.push('Tambahkan minimal satu item cuci sepatu.');
      } else if (rawItems.length > MAX_ORDER_ITEMS) {
        errors.push(`Maksimal ${MAX_ORDER_ITEMS} item per struk.`);
      }

      const items = [];
      for (const row of rawItems) {
        const serviceId = String((row && (row.service || row.id)) || '');
        const qty = parseInt(row && row.qty, 10);
        const svc = serviceMap.get(serviceId);
        if (!svc) {
          errors.push('Pilih layanan yang valid untuk setiap item.');
          continue;
        }
        if (Number.isNaN(qty) || qty < 1 || qty > 99) {
          errors.push('Jumlah pasang setiap item harus antara 1 dan 99.');
          continue;
        }
        items.push({
          name: svc.name,
          price: svc.price,
          qty
        });
      }

      if (charLen(customer) < 2 || charLen(customer) > 60) {
        errors.push('Nama pelanggan harus 2–60 karakter.');
      }

      let phone = '';
      if (phoneRaw !== '') {
        phone = normalizeWhatsapp(phoneRaw);
        if (!isValidWhatsapp(phone)) {
          errors.push('Nomor WhatsApp pelanggan tidak valid. Gunakan format 08xx... atau 628xx....');
        }
      }

      if (!PAYMENT_METHODS.includes(method)) {
        errors.push('Metode pembayaran tidak dikenal.');
      }
      if (charLen(note) > 150) {
        errors.push('Catatan maksimal 150 karakter.');
      }

      const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
      const paidDigits = String(body.paid === undefined || body.paid === null ? '' : body.paid).replace(
        /\D+/g,
        ''
      );
      const paid = paidDigits === '' ? total : parseInt(paidDigits, 10);
      if (paid < total) {
        errors.push(`Uang diterima tidak boleh kurang dari total pembayaran (${rupiah(total)}).`);
      }

      if (errors.length > 0) {
        return sendJson(res, 400, { errors, error: errors[0] });
      }

      const createdAt = nowJakarta();
      const orderId = await generateOrderId(sql, createdAt);
      const change = paid - total;
      const cashier = session.user || 'admin';

      const txQueries = [
        sql`
          INSERT INTO orders (id, created_at, customer, phone, total, method, paid, change_amount, note, cashier)
          VALUES (${orderId}, ${createdAt}, ${customer}, ${phone}, ${total}, ${method}, ${paid}, ${change}, ${note}, ${cashier})
        `
      ];
      for (const item of items) {
        txQueries.push(sql`
          INSERT INTO order_items (order_id, name, price, qty)
          VALUES (${orderId}, ${item.name}, ${item.price}, ${item.qty})
        `);
      }
      await sql.transaction(txQueries);

      const order = {
        id: orderId,
        created_at: createdAt,
        customer,
        phone,
        items,
        total,
        method,
        paid,
        change,
        note,
        cashier
      };
      const orders = await fetchOrdersList(sql);
      return sendJson(res, 201, { ok: true, order, orders });
    }

    if (req.method === 'DELETE') {
      const id = String((req.query && req.query.id) || '').trim();
      if (!id) {
        return sendJson(res, 400, { error: 'ID struk wajib diisi.' });
      }

      const deleted = await sql`DELETE FROM orders WHERE id = ${id} RETURNING id`;
      if (deleted.length === 0) {
        return sendJson(res, 404, { error: 'Struk tidak ditemukan.' });
      }

      const orders = await fetchOrdersList(sql);
      return sendJson(res, 200, { ok: true, orders });
    }

    return methodNotAllowed(res, ['GET', 'POST', 'DELETE']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
