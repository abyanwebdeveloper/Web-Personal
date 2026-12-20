import { ensureSchema } from './_lib/db.js';
import { handleApiError, methodNotAllowed, sendJson } from './_lib/http.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return methodNotAllowed(res, ['GET']);
  }

  try {
    const sql = await ensureSchema();
    await sql`SELECT 1 AS ok`;
    return sendJson(res, 200, {
      ok: true,
      database: 'connected',
      blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN)
    });
  } catch (err) {
    return handleApiError(res, err);
  }
}
