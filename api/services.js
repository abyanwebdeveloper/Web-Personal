import { ensureSchema, loadSitePayload } from './_lib/db.js';
import { requireAdmin } from './_lib/auth.js';
import { charLen, MAX_SERVICES, slugify } from './_lib/helpers.js';
import { handleApiError, methodNotAllowed, readJsonBody, sendJson } from './_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    return methodNotAllowed(res, ['PUT']);
  }

  try {
    const session = requireAdmin(req, res);
    if (!session) return;

    const sql = await ensureSchema();
    const body = await readJsonBody(req);
    const list = Array.isArray(body.services) ? body.services : null;

    if (!list) {
      return sendJson(res, 400, { error: 'Daftar layanan tidak valid.' });
    }
    if (list.length > MAX_SERVICES) {
      return sendJson(res, 400, { error: `Maksimal ${MAX_SERVICES} layanan.` });
    }

    const errors = [];
    const usedIds = new Set();
    const clean = [];

    list.forEach((item, index) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Item layanan ke-${index + 1} tidak valid.`);
        return;
      }
      const name = String(item.name || '').trim();
      const price = Math.round(Number(item.price) || 0);
      const desc = String(item.desc || '').trim();

      if (charLen(name) < 2 || charLen(name) > 50) {
        errors.push('Nama layanan harus 2–50 karakter.');
      }
      if (price < 500 || price > 100000000) {
        errors.push('Harga layanan harus antara Rp 500 dan Rp 100.000.000.');
      }
      if (charLen(desc) < 5 || charLen(desc) > 300) {
        errors.push('Deskripsi layanan harus 5–300 karakter.');
      }

      const base = slugify(item.id || name);
      let id = base;
      let n = 2;
      while (usedIds.has(id)) {
        id = `${base}-${n}`;
        n += 1;
      }
      usedIds.add(id);

      clean.push({ id, name, price, desc, sortOrder: index + 1 });
    });

    if (errors.length > 0) {
      return sendJson(res, 400, { errors, error: errors[0] });
    }

    const txQueries = [sql`DELETE FROM services`];
    for (const s of clean) {
      txQueries.push(sql`
        INSERT INTO services (id, name, price, description, sort_order, updated_at)
        VALUES (${s.id}, ${s.name}, ${s.price}, ${s.desc}, ${s.sortOrder}, NOW())
      `);
    }
    await sql.transaction(txQueries);

    const payload = await loadSitePayload(sql);
    return sendJson(res, 200, payload);
  } catch (err) {
    return handleApiError(res, err);
  }
}
