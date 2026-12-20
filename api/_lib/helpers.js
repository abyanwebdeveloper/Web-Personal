import crypto from 'node:crypto';

export const DEFAULT_LOGO = 'assets/img/logo.jpeg';
export const DEFAULT_BRAND = 'YANSHOES_WASH';
export const DEFAULT_SUBTITLE = 'Cuci Sepatu Pribadi';
export const DEFAULT_WHATSAPP = '6285735156896';

export const MAX_SERVICES = 8;
export const MAX_ORDER_ITEMS = 8;
export const PAYMENT_METHODS = ['Tunai', 'QRIS', 'Transfer Bank', 'E-Wallet'];

export function charLen(value) {
  return Array.from(String(value || '')).length;
}

export function slugify(text) {
  const slug = String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug !== '' ? slug : 'layanan';
}

/** 0812... / 812... / +62 812... -> 62812... */
export function normalizeWhatsapp(raw) {
  let digits = String(raw || '').replace(/\D+/g, '');
  if (digits === '') return '';
  if (digits.charAt(0) === '0') {
    digits = '62' + digits.slice(1);
  } else if (digits.charAt(0) === '8') {
    digits = '62' + digits;
  }
  return digits;
}

export function isValidWhatsapp(normalized) {
  return /^62\d{8,13}$/.test(normalized);
}

export function fileBaseName(path) {
  return String(path || '').split(/[\\/]/).pop() || '';
}

export function rupiah(n) {
  return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
}

export function nowJakarta() {
  const parts = {};
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })
    .formatToParts(new Date())
    .forEach((part) => {
      parts[part.type] = part.value;
    });

  const hour = parts.hour === '24' ? '00' : parts.hour;
  return `${parts.year}-${parts.month}-${parts.day} ${hour}:${parts.minute}:${parts.second}`;
}

export function fileStamp() {
  return nowJakarta().replace(/[-: ]/g, '').replace(/^(\d{8})(\d{6})$/, '$1-$2');
}

export function randomHex(bytes = 3) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function isBlobUrl(url) {
  return /^https:\/\/[^/]*blob\.vercel-storage\.com\//i.test(String(url || ''));
}
