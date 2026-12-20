import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getConnectionString } from './db.js';
import { sendJson } from './http.js';

export const SESSION_COOKIE = 'yw_session';
export const SESSION_IDLE_MS = 4 * 60 * 60 * 1000; // 4 jam

function getSecret() {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return process.env.AUTH_SECRET;
  }
  const dbConn = getConnectionString();
  if (dbConn) {
    return crypto.createHash('sha256').update(`yw-fallback:${dbConn}`).digest('hex');
  }
  return null;
}

export function hashPassword(password) {
  return bcrypt.hashSync(String(password), 10);
}

export function verifyPassword(password, hash) {
  if (!password || !hash) return false;
  try {
    return bcrypt.compareSync(String(password), String(hash));
  } catch {
    return false;
  }
}

export function isDefaultPassword(hash) {
  return verifyPassword('admin123', hash);
}

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function createSessionToken(username) {
  const secret = getSecret();
  if (!secret) {
    const err = new Error('AUTH_SECRET belum dikonfigurasi.');
    err.status = 500;
    throw err;
  }
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({
      user: String(username),
      iat: now,
      exp: now + SESSION_IDLE_MS
    }),
    'utf8'
  ).toString('base64url');

  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token) {
  const secret = getSecret();
  if (!secret || !token || typeof token !== 'string') return null;

  const dot = token.indexOf('.');
  if (dot <= 0) return null;

  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || !parsed.user || !parsed.exp || Date.now() > Number(parsed.exp)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function isHttpsRequest(req) {
  const proto = req.headers['x-forwarded-proto'];
  return proto === 'https' || process.env.VERCEL === '1';
}

export function setSessionCookie(res, req, token) {
  const maxAge = Math.floor(SESSION_IDLE_MS / 1000);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res, req) {
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  return verifySessionToken(cookies[SESSION_COOKIE]);
}

export function requireAdmin(req, res) {
  const session = getAuthenticatedUser(req);
  if (!session) {
    sendJson(res, 401, { error: 'Sesi admin tidak valid atau sudah berakhir. Silakan masuk ulang.' });
    return null;
  }
  // Perpanjang sesi sliding 4 jam setiap aktivitas
  const refreshed = createSessionToken(session.user);
  setSessionCookie(res, req, refreshed);
  return session;
}
