import { del, put } from '@vercel/blob';
import { ensureSchema, loadSitePayload } from './_lib/db.js';
import { requireAdmin } from './_lib/auth.js';
import { DEFAULT_LOGO, fileStamp, isBlobUrl, randomHex } from './_lib/helpers.js';
import {
  detectImageType,
  handleApiError,
  methodNotAllowed,
  readRawBody,
  sendJson
} from './_lib/http.js';

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

export default async function handler(req, res) {
  try {
    const session = requireAdmin(req, res);
    if (!session) return;

    const sql = await ensureSchema();

    if (req.method === 'POST') {
      if (!process.env.BLOB_READ_WRITE_TOKEN) {
        return sendJson(res, 500, {
          error: 'Vercel Blob belum dikonfigurasi (BLOB_READ_WRITE_TOKEN tidak ditemukan).'
        });
      }

      const buffer = await readRawBody(req, MAX_LOGO_BYTES);
      if (!buffer || buffer.length === 0) {
        return sendJson(res, 400, { error: 'Pilih file logo yang ingin diunggah.' });
      }

      const detected = detectImageType(buffer);
      if (!detected) {
        return sendJson(res, 400, {
          error: 'Format logo tidak valid. Gunakan JPG, PNG, atau WebP.'
        });
      }

      const currentRows = await sql`SELECT logo FROM site WHERE id = 1 LIMIT 1`;
      const oldLogo = currentRows[0] ? currentRows[0].logo : '';

      const name = `logo-${fileStamp()}-${randomHex(3)}.${detected.ext}`;
      const blob = await put(`logos/${name}`, buffer, {
        access: 'public',
        contentType: detected.mime
      });

      await sql`
        UPDATE site SET logo = ${blob.url}, updated_at = NOW() WHERE id = 1
      `;

      if (isBlobUrl(oldLogo)) {
        try {
          await del(oldLogo);
        } catch (err) {
          console.warn('[Blob] Gagal hapus logo lama:', err);
        }
      }

      const payload = await loadSitePayload(sql);
      return sendJson(res, 200, payload);
    }

    if (req.method === 'DELETE') {
      const currentRows = await sql`SELECT logo FROM site WHERE id = 1 LIMIT 1`;
      const oldLogo = currentRows[0] ? currentRows[0].logo : '';

      await sql`
        UPDATE site SET logo = ${DEFAULT_LOGO}, updated_at = NOW() WHERE id = 1
      `;

      if (isBlobUrl(oldLogo) && process.env.BLOB_READ_WRITE_TOKEN) {
        try {
          await del(oldLogo);
        } catch (err) {
          console.warn('[Blob] Gagal hapus logo lama:', err);
        }
      }

      const payload = await loadSitePayload(sql);
      return sendJson(res, 200, payload);
    }

    return methodNotAllowed(res, ['POST', 'DELETE']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
