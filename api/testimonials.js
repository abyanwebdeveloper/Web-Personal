import { del, put } from '@vercel/blob';
import { ensureSchema, loadSitePayload } from './_lib/db.js';
import { requireAdmin } from './_lib/auth.js';
import { charLen, fileBaseName, fileStamp, isBlobUrl, randomHex } from './_lib/helpers.js';
import {
  detectImageType,
  handleApiError,
  methodNotAllowed,
  readJsonBody,
  readRawBody,
  sendJson
} from './_lib/http.js';

const MAX_TESTI_BYTES = 4 * 1024 * 1024; // 4 MB (aman di bawah batas payload Vercel 4.5 MB)

function decodeHeader(val) {
  if (!val) return '';
  try {
    return decodeURIComponent(String(val));
  } catch {
    return String(val);
  }
}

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

      const caption = decodeHeader(req.headers['x-caption']).trim();
      if (charLen(caption) > 100) {
        return sendJson(res, 400, { error: 'Keterangan foto maksimal 100 karakter.' });
      }

      const buffer = await readRawBody(req, MAX_TESTI_BYTES);
      if (!buffer || buffer.length === 0) {
        return sendJson(res, 400, { error: 'Pilih foto testimoni yang ingin diunggah.' });
      }

      const detected = detectImageType(buffer);
      if (!detected) {
        return sendJson(res, 400, {
          error: 'File bukan gambar yang valid. Gunakan JPG, PNG, atau WebP.'
        });
      }

      const name = `sepatu-${fileStamp()}-${randomHex(3)}.${detected.ext}`;
      const blob = await put(`testimonials/${name}`, buffer, {
        access: 'public',
        contentType: detected.mime
      });

      await sql`
        INSERT INTO testimonials (name, url, caption, size, mime_type)
        VALUES (${name}, ${blob.url}, ${caption}, ${buffer.length}, ${detected.mime})
      `;

      const payload = await loadSitePayload(sql);
      return sendJson(res, 201, {
        ok: true,
        name,
        url: blob.url,
        ...payload
      });
    }

    if (req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const name = fileBaseName(body.name);
      const caption = String(body.caption || '').trim();

      if (!name) {
        return sendJson(res, 400, { error: 'Nama foto tidak valid.' });
      }
      if (charLen(caption) > 100) {
        return sendJson(res, 400, { error: 'Keterangan foto maksimal 100 karakter.' });
      }

      const updated = await sql`
        UPDATE testimonials SET caption = ${caption} WHERE name = ${name} RETURNING name
      `;
      if (updated.length === 0) {
        return sendJson(res, 404, { error: 'Foto testimoni tidak ditemukan.' });
      }

      const payload = await loadSitePayload(sql);
      return sendJson(res, 200, payload);
    }

    if (req.method === 'DELETE') {
      const name = fileBaseName(req.query && req.query.name);
      if (!name) {
        return sendJson(res, 400, { error: 'Nama foto wajib diisi.' });
      }

      const deleted = await sql`
        DELETE FROM testimonials WHERE name = ${name} RETURNING url
      `;
      if (deleted.length === 0) {
        return sendJson(res, 404, { error: 'Foto testimoni tidak ditemukan.' });
      }

      const blobUrl = deleted[0].url;
      if (isBlobUrl(blobUrl) && process.env.BLOB_READ_WRITE_TOKEN) {
        try {
          await del(blobUrl);
        } catch (err) {
          console.warn('[Blob] Gagal hapus foto testimoni:', err);
        }
      }

      const payload = await loadSitePayload(sql);
      return sendJson(res, 200, payload);
    }

    return methodNotAllowed(res, ['POST', 'PATCH', 'DELETE']);
  } catch (err) {
    return handleApiError(res, err);
  }
}
