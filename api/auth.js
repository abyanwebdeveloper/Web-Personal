import { ensureSchema } from './_lib/db.js';
import {
  clearSessionCookie,
  createSessionToken,
  getAuthenticatedUser,
  hashPassword,
  isDefaultPassword,
  requireAdmin,
  setSessionCookie,
  verifyPassword
} from './_lib/auth.js';
import { charLen } from './_lib/helpers.js';
import { getClientIp, handleApiError, methodNotAllowed, readJsonBody, sendJson } from './_lib/http.js';

const MAX_FAILURES = 5;
const LOCK_SECONDS = 60;

async function getLockSeconds(sql, ip) {
  const rows = await sql`
    SELECT failures, EXTRACT(EPOCH FROM (locked_until - NOW())) AS remaining
    FROM login_attempts
    WHERE ip = ${ip}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row || row.remaining === null || row.remaining === undefined) return 0;
  const rem = Math.ceil(Number(row.remaining));
  return rem > 0 ? rem : 0;
}

async function registerFailure(sql, ip) {
  const rows = await sql`SELECT failures FROM login_attempts WHERE ip = ${ip} LIMIT 1`;
  const current = rows[0] ? Number(rows[0].failures) || 0 : 0;
  const next = current + 1;

  if (next >= MAX_FAILURES) {
    await sql`
      INSERT INTO login_attempts (ip, failures, locked_until)
      VALUES (${ip}, 0, NOW() + INTERVAL '60 seconds')
      ON CONFLICT (ip) DO UPDATE SET failures = 0, locked_until = NOW() + INTERVAL '60 seconds'
    `;
    return LOCK_SECONDS;
  }

  await sql`
    INSERT INTO login_attempts (ip, failures, locked_until)
    VALUES (${ip}, ${next}, NULL)
    ON CONFLICT (ip) DO UPDATE SET failures = ${next}, locked_until = NULL
  `;
  return 0;
}

export default async function handler(req, res) {
  try {
    const sql = await ensureSchema();
    const ip = getClientIp(req);

    if (req.method === 'GET') {
      const session = getAuthenticatedUser(req);
      const lockedSeconds = await getLockSeconds(sql, ip);
      const adminRows = await sql`SELECT username, password_hash FROM admins ORDER BY id ASC LIMIT 1`;
      const admin = adminRows[0];
      const defaultPw = admin ? isDefaultPassword(admin.password_hash) : false;

      if (session) {
        const refreshed = createSessionToken(session.user);
        setSessionCookie(res, req, refreshed);
      }

      return sendJson(res, 200, {
        authenticated: Boolean(session),
        username: session ? session.user : null,
        isDefaultPassword: defaultPw,
        lockedSeconds
      });
    }

    if (req.method !== 'POST') {
      return methodNotAllowed(res, ['GET', 'POST']);
    }

    const body = await readJsonBody(req);
    const action = String(body.action || 'login');

    if (action === 'logout') {
      clearSessionCookie(res, req);
      return sendJson(res, 200, { ok: true, authenticated: false });
    }

    if (action === 'login') {
      const locked = await getLockSeconds(sql, ip);
      if (locked > 0) {
        return sendJson(res, 429, {
          ok: false,
          lockedSeconds: locked,
          error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${locked} detik.`
        });
      }

      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      if (username === '' || password === '') {
        return sendJson(res, 400, {
          ok: false,
          error: 'Username dan password wajib diisi.'
        });
      }

      const rows = await sql`
        SELECT username, password_hash FROM admins WHERE username = ${username} LIMIT 1
      `;
      const admin = rows[0];

      if (!admin || !verifyPassword(password, admin.password_hash)) {
        const newLock = await registerFailure(sql, ip);
        if (newLock > 0) {
          return sendJson(res, 429, {
            ok: false,
            lockedSeconds: newLock,
            error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${newLock} detik.`
          });
        }
        return sendJson(res, 401, {
          ok: false,
          lockedSeconds: 0,
          error: 'Username atau password salah. Silakan coba lagi.'
        });
      }

      await sql`DELETE FROM login_attempts WHERE ip = ${ip}`;
      const token = createSessionToken(admin.username);
      setSessionCookie(res, req, token);

      return sendJson(res, 200, {
        ok: true,
        authenticated: true,
        username: admin.username,
        isDefaultPassword: isDefaultPassword(admin.password_hash)
      });
    }

    if (action === 'updateAccount') {
      const session = requireAdmin(req, res);
      if (!session) return;

      const username = String(body.username || '').trim();
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      const confirmPassword = String(body.confirmPassword || '');
      const errors = [];

      if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) {
        errors.push('Username harus 3–30 karakter dan hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.');
      }

      const adminRows = await sql`
        SELECT id, username, password_hash FROM admins WHERE username = ${session.user} LIMIT 1
      `;
      const admin = adminRows[0];
      if (!admin) {
        return sendJson(res, 401, { error: 'Akun admin tidak ditemukan.' });
      }

      if (currentPassword === '') {
        errors.push('Masukkan password saat ini untuk menyimpan perubahan akun.');
      } else if (!verifyPassword(currentPassword, admin.password_hash)) {
        errors.push('Password saat ini salah.');
      }

      if (newPassword !== '') {
        if (charLen(newPassword) < 8) errors.push('Password baru minimal 8 karakter.');
        else if (charLen(newPassword) > 72) errors.push('Password baru maksimal 72 karakter.');
        if (newPassword !== confirmPassword) errors.push('Konfirmasi password baru tidak sama.');
        if (verifyPassword(newPassword, admin.password_hash)) {
          errors.push('Password baru tidak boleh sama dengan password saat ini.');
        }
      }

      if (errors.length > 0) {
        return sendJson(res, 400, { errors, error: errors[0] });
      }

      const nextHash = newPassword !== '' ? hashPassword(newPassword) : admin.password_hash;
      await sql`
        UPDATE admins
        SET username = ${username}, password_hash = ${nextHash}, updated_at = NOW()
        WHERE id = ${admin.id}
      `;

      const token = createSessionToken(username);
      setSessionCookie(res, req, token);

      return sendJson(res, 200, {
        ok: true,
        username,
        passwordChanged: newPassword !== '',
        isDefaultPassword: isDefaultPassword(nextHash)
      });
    }

    return sendJson(res, 400, { error: 'Aksi tidak dikenal.' });
  } catch (err) {
    return handleApiError(res, err);
  }
}
