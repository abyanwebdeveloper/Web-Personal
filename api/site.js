import { ensureSchema, loadSitePayload } from './_lib/db.js';
import { requireAdmin } from './_lib/auth.js';
import { charLen, isValidWhatsapp, normalizeWhatsapp } from './_lib/helpers.js';
import { handleApiError, methodNotAllowed, readJsonBody, sendJson } from './_lib/http.js';

export default async function handler(req, res) {
  try {
    const sql = await ensureSchema();

    if (req.method === 'GET') {
      const payload = await loadSitePayload(sql);
      return sendJson(res, 200, payload);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const session = requireAdmin(req, res);
      if (!session) return;

      const body = await readJsonBody(req);
      const brand = String(body.brand || '').trim();
      const subtitle = String(body.subtitle || '').trim();
      const whatsappRaw = String(body.whatsapp || '').trim();
      const errors = [];

      if (charLen(brand) < 2 || charLen(brand) > 40) {
        errors.push('Nama toko harus 2–40 karakter.');
      }
      if (charLen(subtitle) < 2 || charLen(subtitle) > 60) {
        errors.push('Tagline harus 2–60 karakter.');
      }

      const whatsapp = normalizeWhatsapp(whatsappRaw);
      if (whatsappRaw !== '' && !isValidWhatsapp(whatsapp)) {
        errors.push('Nomor WhatsApp tidak valid. Gunakan format 08xx... atau 628xx... (hanya angka).');
      }

      if (errors.length > 0) {
        return sendJson(res, 400, { errors, error: errors[0] });
      }

      await sql`
        UPDATE site
        SET brand = ${brand}, subtitle = ${subtitle}, whatsapp = ${whatsapp}, updated_at = NOW()
        WHERE id = 1
      `;

      const payload = await loadSitePayload(sql);
      return sendJson(res, 200, payload);
    }

    return methodNotAllowed(res, ['GET', 'PUT', 'PATCH']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
