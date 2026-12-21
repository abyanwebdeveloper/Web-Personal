/**
 * YANSHOES_WASH – lapisan data bersama untuk halaman depan & panel admin.
 *
 * Mendukung dua mode secara otomatis:
 * 1. Mode Cloud (Vercel Serverless API + Postgres + Blob) saat /api tersedia.
 * 2. Mode Lokal (localStorage + IndexedDB) sebagai fallback jika dibuka via
 *    file:// atau server statis tanpa backend /api.
 */
(function (global) {
    'use strict';

    var KEYS = {
        site: 'yanshoes.site.v1',
        orders: 'yanshoes.orders.v1',
        admin: 'yanshoes.admin.v1',
        session: 'yanshoes.session.v1',
        login: 'yanshoes.login.v1'
    };

    var DEFAULT_LOGO = 'assets/img/logo.jpeg';
    var SESSION_IDLE_MS = 4 * 60 * 60 * 1000;
    var DEFAULT_ADMIN = {
        username: 'admin',
        // bcrypt dari "admin123"
        password_hash: '$2y$12$vq9FvncRY3YwtSkATAArK.ABl52.S9PCH9B4M0LZiC69wtbeXKY6y'
    };

    var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    var BULAN = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    /* State cache untuk mode API */
    var apiMode = false;
    var apiError = '';
    var apiBase = '/api';
    var cache = {
        site: null,
        orders: [],
        images: [],
        auth: {
            authenticated: false,
            username: null,
            isDefaultPassword: false,
            lockedSeconds: 0,
            lockedAt: 0
        }
    };
    var remoteImageUrls = new Map();

    /* ----------------------------------------------------------------------
     * Helper umum
     * ------------------------------------------------------------------- */

    function readJSON(key, fallback) {
        try {
            var raw = global.localStorage.getItem(key);
            if (raw === null) return fallback;
            var parsed = JSON.parse(raw);
            return parsed === null || parsed === undefined ? fallback : parsed;
        } catch (err) {
            return fallback;
        }
    }

    function writeJSON(key, value) {
        try {
            global.localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (err) {
            return false;
        }
    }

    function hasKey(key) {
        try {
            return global.localStorage.getItem(key) !== null;
        } catch (err) {
            return false;
        }
    }

    function escapeHtml(value) {
        return String(value === null || value === undefined ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function rupiah(n) {
        return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
    }

    function slugify(text) {
        var slug = String(text || '')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
        return slug !== '' ? slug : 'layanan';
    }

    /** 0812... / 812... / +62 812... -> 62812... */
    function normalizeWhatsapp(raw) {
        var digits = String(raw || '').replace(/\D+/g, '');
        if (digits === '') return '';
        if (digits.charAt(0) === '0') {
            digits = '62' + digits.slice(1);
        } else if (digits.charAt(0) === '8') {
            digits = '62' + digits;
        }
        return digits;
    }

    function isValidWhatsapp(normalized) {
        return /^62\d{8,13}$/.test(normalized);
    }

    function formatBytes(bytes) {
        var n = Number(bytes) || 0;
        if (n >= 1048576) {
            return (n / 1048576).toLocaleString('id-ID', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1
            }) + ' MB';
        }
        return Math.round(n / 1024).toLocaleString('id-ID') + ' KB';
    }

    function nowJakarta() {
        var parts = {};
        new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Jakarta',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        }).formatToParts(new Date()).forEach(function (part) {
            parts[part.type] = part.value;
        });

        var hour = parts.hour === '24' ? '00' : parts.hour;
        return parts.year + '-' + parts.month + '-' + parts.day + ' ' +
            hour + ':' + parts.minute + ':' + parts.second;
    }

    function tanggalIndonesia(datetime) {
        var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(datetime || ''));
        if (!match) return String(datetime || '');
        var date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
        return HARI[date.getUTCDay()] + ', ' + Number(match[3]) + ' ' +
            BULAN[Number(match[2]) - 1] + ' ' + match[1];
    }

    function tanggalPendek(datetime) {
        var match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(datetime || ''));
        if (!match) return String(datetime || '');
        return match[3] + '/' + match[2] + '/' + match[1] + ' ' + match[4] + ':' + match[5];
    }

    function jamSaja(datetime) {
        var match = /[ T](\d{2}):(\d{2})/.exec(String(datetime || ''));
        return match ? match[1] + ':' + match[2] : '';
    }

    function randomHex(bytes) {
        var out = '';
        var size = bytes || 3;
        if (global.crypto && global.crypto.getRandomValues) {
            var arr = new Uint8Array(size);
            global.crypto.getRandomValues(arr);
            for (var i = 0; i < arr.length; i++) {
                out += ('0' + arr[i].toString(16)).slice(-2);
            }
        } else {
            for (var j = 0; j < size * 2; j++) {
                out += Math.floor(Math.random() * 16).toString(16);
            }
        }
        return out;
    }

    function pad(n, length) {
        var s = String(n);
        while (s.length < length) s = '0' + s;
        return s;
    }

    function fileBaseName(path) {
        return String(path || '').split(/[\\/]/).pop();
    }

    function fileStamp() {
        return nowJakarta().replace(/[-: ]/g, '').replace(/^(\d{8})(\d{6})$/, '$1-$2');
    }

    /* ----------------------------------------------------------------------
     * API HTTP helper
     * ------------------------------------------------------------------- */

    function apiRequest(path, options) {
        var opts = Object.assign({ credentials: 'same-origin', cache: 'no-store' }, options || {});
        return global.fetch(apiBase + path, opts).then(function (res) {
            return res.text().then(function (text) {
                var data = null;
                try {
                    data = text ? JSON.parse(text) : {};
                } catch (err) {
                    data = null;
                }
                if (!res.ok) {
                    var msg = (data && (data.error || (data.errors && data.errors[0]))) ||
                        ('Permintaan gagal (HTTP ' + res.status + ').');
                    var error = new Error(msg);
                    error.status = res.status;
                    error.data = data;
                    throw error;
                }
                return data || {};
            });
        });
    }

    function applySitePayload(payload) {
        if (!payload || !payload.site) return;
        cache.site = normalizeSite(payload.site);
        cache.images = Array.isArray(payload.images) ? payload.images.slice() : [];
        remoteImageUrls.clear();
        cache.images.forEach(function (img) {
            if (img && img.name && img.url) {
                remoteImageUrls.set(img.name, img.url);
            }
        });
    }

    function applyAuthPayload(payload) {
        if (!payload) return;
        cache.auth = {
            authenticated: Boolean(payload.authenticated),
            username: payload.username || null,
            isDefaultPassword: Boolean(payload.isDefaultPassword),
            lockedSeconds: Number(payload.lockedSeconds) || 0,
            lockedAt: Date.now()
        };
    }

    /* ----------------------------------------------------------------------
     * Data situs
     * ------------------------------------------------------------------- */

    var DEFAULT_SITE = {
        brand: 'YANSHOES_WASH',
        subtitle: 'Cuci Sepatu Pribadi',
        whatsapp: '6285735156896',
        logo: DEFAULT_LOGO,
        services: [
            {
                id: 'simple',
                name: 'Simple Clean',
                price: 10000,
                desc: 'Pembersihan ringan untuk sepatu yang hanya perlu dirapikan dan disegarkan.'
            },
            {
                id: 'deep',
                name: 'Deep Clean',
                price: 12000,
                desc: 'Pembersihan lebih menyeluruh untuk sepatu yang kotor dan butuh perawatan lebih.'
            }
        ],
        testimonials: {}
    };

    function normalizeSite(raw) {
        var defaults = {
            brand: DEFAULT_SITE.brand,
            subtitle: DEFAULT_SITE.subtitle,
            whatsapp: '',
            logo: DEFAULT_LOGO,
            services: [],
            testimonials: {}
        };
        var data = raw && typeof raw === 'object' ? raw : {};

        var site = Object.assign({}, defaults);
        site.brand = String(data.brand || '').trim() || defaults.brand;
        site.subtitle = String(data.subtitle || '').trim() || defaults.subtitle;
        site.whatsapp = normalizeWhatsapp(data.whatsapp);

        var logoRaw = String(data.logo || '').trim();
        if (/^(https?:\/\/|blob:)/i.test(logoRaw)) {
            site.logo = logoRaw;
        } else {
            var logo = logoRaw.replace(/^\/+/, '');
            site.logo = logo !== '' ? logo : DEFAULT_LOGO;
        }

        var services = Array.isArray(data.services) ? data.services : [];
        var clean = [];
        services.forEach(function (item) {
            if (!item || typeof item !== 'object') return;
            var name = String(item.name || '').trim();
            if (name === '') return;
            clean.push({
                id: slugify(item.id || name),
                name: name,
                price: Math.max(0, Math.round(Number(item.price) || 0)),
                desc: String(item.desc || '').trim()
            });
        });
        site.services = clean;

        var testimonials = {};
        if (data.testimonials && typeof data.testimonials === 'object') {
            Object.keys(data.testimonials).forEach(function (file) {
                var name = fileBaseName(file);
                if (name !== '') testimonials[name] = String(data.testimonials[file] || '').trim();
            });
        }
        site.testimonials = testimonials;

        return site;
    }

    function getSite() {
        if (apiMode && cache.site) {
            return normalizeSite(cache.site);
        }
        return normalizeSite(readJSON(KEYS.site, DEFAULT_SITE));
    }

    function saveSite(site) {
        if (apiMode) {
            cache.site = normalizeSite(site);
            return true;
        }
        return writeJSON(KEYS.site, normalizeSite(site));
    }

    /* ----------------------------------------------------------------------
     * Struk / transaksi
     * ------------------------------------------------------------------- */

    function normalizeOrders(rows) {
        var list = Array.isArray(rows) ? rows : [];
        var orders = [];

        list.forEach(function (order) {
            if (!order || typeof order !== 'object' || !order.id || !order.created_at) return;

            var items = [];
            (Array.isArray(order.items) ? order.items : []).forEach(function (item) {
                if (!item || typeof item !== 'object') return;
                var name = String(item.name || '').trim();
                var qty = parseInt(item.qty, 10) || 0;
                var price = parseInt(item.price, 10) || 0;
                if (name === '' || qty < 1 || price < 0) return;
                items.push({ name: name, price: price, qty: qty });
            });
            if (items.length === 0) return;

            orders.push({
                id: String(order.id),
                created_at: String(order.created_at),
                customer: String(order.customer || '').trim(),
                phone: String(order.phone || ''),
                items: items,
                total: parseInt(order.total, 10) || 0,
                method: String(order.method || 'Tunai'),
                paid: parseInt(order.paid, 10) || 0,
                change: parseInt(order.change, 10) || 0,
                note: String(order.note || '').trim(),
                cashier: String(order.cashier || 'admin')
            });
        });

        orders.sort(function (a, b) {
            return a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0;
        });
        return orders;
    }

    function getOrders() {
        if (apiMode) {
            return normalizeOrders(cache.orders);
        }
        var stored = readJSON(KEYS.orders, []);
        if (stored && !Array.isArray(stored) && Array.isArray(stored.orders)) {
            stored = stored.orders;
        }
        return normalizeOrders(stored);
    }

    function saveOrders(orders) {
        if (apiMode) {
            cache.orders = normalizeOrders(orders);
            return true;
        }
        return writeJSON(KEYS.orders, normalizeOrders(orders));
    }

    function nextOrderId(orders) {
        var today = nowJakarta().slice(0, 10).replace(/-/g, '');
        var prefix = 'INV-' + today + '-';
        var max = 0;
        (orders || []).forEach(function (order) {
            var id = String(order.id || '');
            if (id.indexOf(prefix) === 0) {
                max = Math.max(max, parseInt(id.slice(prefix.length), 10) || 0);
            }
        });
        return prefix + pad(max + 1, 4);
    }

    function findOrder(orders, id) {
        var found = null;
        (orders || []).forEach(function (order) {
            if (order.id === id) found = order;
        });
        return found;
    }

    function orderTotal(order) {
        var total = 0;
        (order && order.items ? order.items : []).forEach(function (item) {
            total += (Number(item.price) || 0) * (Number(item.qty) || 0);
        });
        return total;
    }

    /* ----------------------------------------------------------------------
     * Akun admin & sesi
     * ------------------------------------------------------------------- */

    function bcryptLib() {
        return global.dcodeIO && global.dcodeIO.bcrypt ? global.dcodeIO.bcrypt : null;
    }

    function getAdmin() {
        if (apiMode) {
            return {
                username: cache.auth.username || 'admin',
                password_hash: ''
            };
        }
        var stored = readJSON(KEYS.admin, null);
        if (!stored || typeof stored !== 'object' || !stored.username || !stored.password_hash) {
            return Object.assign({}, DEFAULT_ADMIN);
        }
        return {
            username: String(stored.username),
            password_hash: String(stored.password_hash)
        };
    }

    function saveAdmin(admin) {
        return writeJSON(KEYS.admin, {
            username: String(admin.username),
            password_hash: String(admin.password_hash)
        });
    }

    function hashPassword(password) {
        var b = bcryptLib();
        if (!b) throw new Error('Pustaka bcrypt belum dimuat.');
        return b.hashSync(password, 10);
    }

    function verifyPassword(password, hash) {
        var b = bcryptLib();
        if (!b || !hash) return false;
        try {
            return b.compareSync(password, hash);
        } catch (err) {
            return false;
        }
    }

    function isDefaultPassword(admin) {
        if (apiMode) {
            return Boolean(cache.auth.isDefaultPassword);
        }
        var target = admin || getAdmin();
        return verifyPassword('admin123', target.password_hash);
    }

    function loginState() {
        var state = readJSON(KEYS.login, null);
        if (!state || typeof state !== 'object') state = { failures: 0, lockedUntil: 0 };
        state.failures = parseInt(state.failures, 10) || 0;
        state.lockedUntil = parseInt(state.lockedUntil, 10) || 0;
        return state;
    }

    function loginLockedSeconds() {
        if (apiMode) {
            if (!cache.auth.lockedSeconds) return 0;
            var elapsed = Math.floor((Date.now() - cache.auth.lockedAt) / 1000);
            var rem = cache.auth.lockedSeconds - elapsed;
            return rem > 0 ? rem : 0;
        }
        var state = loginState();
        var remaining = state.lockedUntil - Date.now();
        return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
    }

    function registerLoginFailure() {
        var state = loginState();
        state.failures += 1;
        if (state.failures >= 5) {
            state.failures = 0;
            state.lockedUntil = Date.now() + 60 * 1000;
        }
        writeJSON(KEYS.login, state);
    }

    function session() {
        var data = null;
        try {
            data = JSON.parse(global.sessionStorage.getItem(KEYS.session) || 'null');
        } catch (err) {
            data = null;
        }
        return data && typeof data === 'object' ? data : null;
    }

    function touchSession() {
        var data = session();
        if (!data) return null;
        data.lastActivity = Date.now();
        try {
            global.sessionStorage.setItem(KEYS.session, JSON.stringify(data));
        } catch (err) { /* abaikan */ }
        return data;
    }

    function isLoggedIn() {
        if (apiMode) {
            return Boolean(cache.auth.authenticated);
        }
        var data = session();
        if (!data || !data.user) return false;
        var last = parseInt(data.lastActivity, 10) || 0;
        if (last > 0 && Date.now() - last > SESSION_IDLE_MS) {
            logout();
            return false;
        }
        touchSession();
        return true;
    }

    function requireAuth() {
        if (!isLoggedIn()) {
            var here = global.location.pathname.split('/').pop() || 'index.html';
            var target = 'login.html';
            if (here && here !== 'index.html') target += '?next=' + encodeURIComponent(here);
            global.location.replace(target);
            return false;
        }
        return true;
    }

    function currentAdminName() {
        if (apiMode) {
            return cache.auth.username || 'admin';
        }
        var data = session();
        return data && data.user ? String(data.user) : 'admin';
    }

    function login(username, password) {
        var admin = getAdmin();
        if (String(username) !== admin.username) return false;
        if (!verifyPassword(String(password), admin.password_hash)) return false;

        try {
            global.sessionStorage.setItem(KEYS.session, JSON.stringify({
                user: admin.username,
                lastActivity: Date.now()
            }));
        } catch (err) {
            return false;
        }
        writeJSON(KEYS.login, { failures: 0, lockedUntil: 0 });
        return true;
    }

    function loginAsync(username, password) {
        if (!apiMode) {
            if (loginLockedSeconds() > 0) {
                return Promise.resolve({
                    ok: false,
                    lockedSeconds: loginLockedSeconds(),
                    error: 'Terlalu banyak percobaan gagal.'
                });
            }
            if (login(username, password)) {
                return Promise.resolve({ ok: true });
            }
            registerLoginFailure();
            return Promise.resolve({
                ok: false,
                lockedSeconds: loginLockedSeconds(),
                error: 'Username atau password salah. Silakan coba lagi.'
            });
        }

        return apiRequest('/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'login', username: username, password: password })
        }).then(function (res) {
            applyAuthPayload(res);
            return apiRequest('/orders').then(function (ordersRes) {
                cache.orders = normalizeOrders(ordersRes.orders || []);
                return { ok: true };
            }).catch(function () {
                return { ok: true };
            });
        }).catch(function (err) {
            var locked = err && err.data && err.data.lockedSeconds ? Number(err.data.lockedSeconds) : 0;
            if (locked > 0) {
                cache.auth.lockedSeconds = locked;
                cache.auth.lockedAt = Date.now();
            }
            return {
                ok: false,
                lockedSeconds: locked,
                error: err.message || 'Username atau password salah.'
            };
        });
    }

    function logout() {
        try {
            global.sessionStorage.removeItem(KEYS.session);
        } catch (err) { /* abaikan */ }

        if (!apiMode) {
            return Promise.resolve();
        }
        cache.auth.authenticated = false;
        cache.auth.username = null;
        cache.orders = [];
        return apiRequest('/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'logout' })
        }).catch(function () { /* abaikan */ });
    }

    /* ----------------------------------------------------------------------
     * Penyimpanan gambar (IndexedDB untuk mode lokal, Blob URL untuk mode API)
     * ------------------------------------------------------------------- */

    var DB_NAME = 'yanshoes-wash';
    var DB_VERSION = 1;
    var DB_STORE = 'images';
    var dbPromise = null;
    var objectUrls = new Map();

    function openDB() {
        if (!global.indexedDB) {
            return Promise.reject(new Error('Browser ini tidak mendukung IndexedDB.'));
        }
        if (dbPromise) return dbPromise;

        dbPromise = new Promise(function (resolve, reject) {
            var request = global.indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = function () {
                var db = request.result;
                if (!db.objectStoreNames.contains(DB_STORE)) {
                    db.createObjectStore(DB_STORE, { keyPath: 'name' });
                }
            };
            request.onsuccess = function () { resolve(request.result); };
            request.onerror = function () {
                reject(request.error || new Error('Gagal membuka penyimpanan gambar.'));
            };
        });
        return dbPromise;
    }

    function withStore(mode, run) {
        return openDB().then(function (db) {
            return new Promise(function (resolve, reject) {
                var tx = db.transaction(DB_STORE, mode);
                var store = tx.objectStore(DB_STORE);
                var result;
                try {
                    result = run(store);
                } catch (err) {
                    reject(err);
                    return;
                }
                tx.oncomplete = function () {
                    resolve(result && result.__request ? result.__request.result : result);
                };
                tx.onerror = function () {
                    reject(tx.error || new Error('Transaksi penyimpanan gambar gagal.'));
                };
                tx.onabort = function () {
                    reject(tx.error || new Error('Transaksi penyimpanan gambar dibatalkan.'));
                };
            });
        });
    }

    function requestResult(request) {
        return { __request: request };
    }

    function listImages() {
        if (apiMode) {
            return Promise.resolve(cache.images.slice());
        }
        return withStore('readonly', function (store) {
            return requestResult(store.getAll());
        }).then(function (rows) {
            return (rows || []).map(function (row) {
                return {
                    name: row.name,
                    size: row.size || 0,
                    type: row.type || '',
                    createdAt: row.createdAt || 0
                };
            }).sort(function (a, b) {
                return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' });
            });
        }).catch(function () {
            return [];
        });
    }

    function getImageRecord(name) {
        return withStore('readonly', function (store) {
            return requestResult(store.get(name));
        }).catch(function () {
            return null;
        });
    }

    function putImageRecord(name, blob) {
        return withStore('readwrite', function (store) {
            store.put({
                name: name,
                blob: blob,
                size: blob.size,
                type: blob.type,
                createdAt: Date.now()
            });
            return true;
        });
    }

    function deleteImageRecord(name) {
        return withStore('readwrite', function (store) {
            store.delete(name);
            return true;
        });
    }

    function cacheUrl(name, blob) {
        if (objectUrls.has(name)) {
            global.URL.revokeObjectURL(objectUrls.get(name));
        }
        var url = global.URL.createObjectURL(blob);
        objectUrls.set(name, url);
        return url;
    }

    function forgetUrl(name) {
        if (objectUrls.has(name)) {
            global.URL.revokeObjectURL(objectUrls.get(name));
            objectUrls.delete(name);
        }
    }

    function loadImages() {
        return listImages().then(function (rows) {
            if (apiMode) return rows;
            var missing = rows.filter(function (row) {
                return !objectUrls.has(row.name);
            });
            return Promise.all(missing.map(function (row) {
                return getImageRecord(row.name).then(function (record) {
                    if (record && record.blob) cacheUrl(row.name, record.blob);
                });
            }));
        }).then(function () {
            return listImages();
        });
    }

    function imageUrl(name) {
        if (apiMode && remoteImageUrls.has(name)) {
            return remoteImageUrls.get(name) || '';
        }
        return objectUrls.get(name) || '';
    }

    function resolveLogo(path, assetBase) {
        var base = assetBase || '';
        if (/^(https?:\/\/|blob:)/i.test(String(path || ''))) {
            return path;
        }
        var name = fileBaseName(path);
        if (name && objectUrls.has(name)) return objectUrls.get(name);
        if (!path || path === DEFAULT_LOGO) return base + DEFAULT_LOGO;
        return base + DEFAULT_LOGO;
    }

    function addImage(name, blob) {
        return putImageRecord(name, blob).then(function () {
            cacheUrl(name, blob);
            return name;
        });
    }

    function removeImage(name) {
        return deleteImageRecord(name).then(function () {
            forgetUrl(name);
        });
    }

    function clearImages() {
        return listImages().then(function (rows) {
            return Promise.all(rows.map(function (row) {
                return removeImage(row.name);
            }));
        });
    }

    function allImageRecords() {
        return withStore('readonly', function (store) {
            return requestResult(store.getAll());
        }).catch(function () {
            return [];
        });
    }

    /* ----------------------------------------------------------------------
     * Operasi mutasi terpadu (otomatis API Vercel atau penyimpanan lokal)
     * ------------------------------------------------------------------- */

    function saveServices(services) {
        if (apiMode) {
            return apiRequest('/services', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ services: services })
            }).then(function (payload) {
                applySitePayload(payload);
                return true;
            });
        }
        var next = Object.assign({}, getSite(), { services: services });
        if (!saveSite(next)) {
            return Promise.reject(new Error('Data gagal disimpan ke penyimpanan browser.'));
        }
        return Promise.resolve(true);
    }

    function saveIdentity(identity) {
        if (apiMode) {
            return apiRequest('/site', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(identity)
            }).then(function (payload) {
                applySitePayload(payload);
                return true;
            });
        }
        var latest = getSite();
        latest.brand = identity.brand;
        latest.subtitle = identity.subtitle;
        latest.whatsapp = normalizeWhatsapp(identity.whatsapp);
        if (!saveSite(latest)) {
            return Promise.reject(new Error('Pengaturan gagal disimpan ke penyimpanan browser.'));
        }
        return Promise.resolve(true);
    }

    function uploadTestimonial(file, caption) {
        if (apiMode) {
            return apiRequest('/testimonials', {
                method: 'POST',
                headers: {
                    'Content-Type': file.type || 'application/octet-stream',
                    'X-Caption': encodeURIComponent(caption || '')
                },
                body: file
            }).then(function (payload) {
                applySitePayload(payload);
                return payload.name;
            });
        }
        var extMatch = /\.(jpe?g|png|webp)$/i.exec(file.name || '');
        var ext = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg';
        var newName = 'sepatu-' + fileStamp() + '-' + randomHex(3) + '.' + ext;
        return addImage(newName, file).then(function () {
            var latest = getSite();
            latest.testimonials[newName] = String(caption || '').slice(0, 100);
            if (!saveSite(latest)) {
                return removeImage(newName).then(function () {
                    throw new Error('Data testimoni gagal disimpan.');
                });
            }
            return newName;
        });
    }

    function updateTestimonialCaption(name, caption) {
        if (apiMode) {
            return apiRequest('/testimonials', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: name, caption: caption })
            }).then(function (payload) {
                applySitePayload(payload);
                return true;
            });
        }
        var latest = getSite();
        latest.testimonials[name] = caption;
        if (!saveSite(latest)) {
            return Promise.reject(new Error('Caption gagal disimpan.'));
        }
        return Promise.resolve(true);
    }

    function deleteTestimonial(name) {
        if (apiMode) {
            return apiRequest('/testimonials?name=' + encodeURIComponent(name), {
                method: 'DELETE'
            }).then(function (payload) {
                applySitePayload(payload);
                return true;
            });
        }
        return removeImage(name).then(function () {
            var latest = getSite();
            delete latest.testimonials[name];
            saveSite(latest);
            return true;
        });
    }

    function uploadLogo(file) {
        if (apiMode) {
            return apiRequest('/logo', {
                method: 'POST',
                headers: { 'Content-Type': file.type || 'application/octet-stream' },
                body: file
            }).then(function (payload) {
                applySitePayload(payload);
                return true;
            });
        }
        var extMatch = /\.(jpe?g|png|webp)$/i.exec(file.name || '');
        var ext = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg';
        var newName = 'logo-' + fileStamp() + '-' + randomHex(3) + '.' + ext;
        return addImage(newName, file).then(function () {
            var latest = getSite();
            var oldLogo = latest.logo;
            latest.logo = 'assets/img/' + newName;
            if (!saveSite(latest)) {
                return removeImage(newName).then(function () {
                    throw new Error('Pengaturan logo gagal disimpan.');
                });
            }
            if (oldLogo.indexOf('assets/img/logo-') === 0) {
                return removeImage(fileBaseName(oldLogo));
            }
            return true;
        });
    }

    function resetLogo() {
        if (apiMode) {
            return apiRequest('/logo', { method: 'DELETE' }).then(function (payload) {
                applySitePayload(payload);
                return true;
            });
        }
        var latest = getSite();
        var oldLogo = latest.logo;
        latest.logo = DEFAULT_LOGO;
        if (!saveSite(latest)) {
            return Promise.reject(new Error('Logo gagal dikembalikan.'));
        }
        if (oldLogo.indexOf('assets/img/logo-') === 0) {
            return removeImage(fileBaseName(oldLogo)).catch(function () { return true; });
        }
        return Promise.resolve(true);
    }

    function createOrder(orderInput) {
        if (apiMode) {
            return apiRequest('/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(orderInput)
            }).then(function (res) {
                cache.orders = normalizeOrders(res.orders || []);
                return res.order;
            });
        }

        var site = getSite();
        var serviceMap = {};
        site.services.forEach(function (s) { serviceMap[s.id] = s; });

        var items = [];
        (orderInput.items || []).forEach(function (row) {
            var svc = serviceMap[row.service || row.id];
            var qty = parseInt(row.qty, 10) || 0;
            if (svc && qty > 0) {
                items.push({ name: svc.name, price: svc.price, qty: qty });
            }
        });
        var total = items.reduce(function (sum, it) { return sum + it.price * it.qty; }, 0);
        var paidDigits = String(orderInput.paid === undefined ? '' : orderInput.paid).replace(/\D+/g, '');
        var paid = paidDigits === '' ? total : parseInt(paidDigits, 10);

        var latestOrders = getOrders();
        var order = {
            id: nextOrderId(latestOrders),
            created_at: nowJakarta(),
            customer: String(orderInput.customer || '').trim(),
            phone: normalizeWhatsapp(orderInput.phone || ''),
            items: items,
            total: total,
            method: String(orderInput.method || 'Tunai'),
            paid: paid,
            change: paid - total,
            note: String(orderInput.note || '').trim(),
            cashier: currentAdminName()
        };
        latestOrders.push(order);
        if (!saveOrders(latestOrders)) {
            return Promise.reject(new Error('Struk gagal disimpan ke penyimpanan browser.'));
        }
        return Promise.resolve(order);
    }

    function deleteOrder(id) {
        if (apiMode) {
            return apiRequest('/orders?id=' + encodeURIComponent(id), {
                method: 'DELETE'
            }).then(function (res) {
                cache.orders = normalizeOrders(res.orders || []);
                return true;
            });
        }
        var current = getOrders();
        var remaining = current.filter(function (o) { return o.id !== id; });
        if (remaining.length === current.length) {
            return Promise.reject(new Error('Struk tidak ditemukan.'));
        }
        if (!saveOrders(remaining)) {
            return Promise.reject(new Error('Struk gagal dihapus.'));
        }
        return Promise.resolve(true);
    }

    function updateAccount(data) {
        if (apiMode) {
            return apiRequest('/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'updateAccount',
                    username: data.username,
                    currentPassword: data.currentPassword,
                    newPassword: data.newPassword,
                    confirmPassword: data.confirmPassword
                })
            }).then(function (res) {
                cache.auth.username = res.username;
                cache.auth.isDefaultPassword = Boolean(res.isDefaultPassword);
                return res;
            });
        }

        var admin = getAdmin();
        var updated = {
            username: data.username,
            password_hash: admin.password_hash
        };
        var passwordChanged = false;
        if (data.newPassword) {
            updated.password_hash = hashPassword(data.newPassword);
            passwordChanged = true;
        }
        if (!saveAdmin(updated)) {
            return Promise.reject(new Error('Akun admin gagal disimpan.'));
        }
        try {
            global.sessionStorage.setItem(KEYS.session, JSON.stringify({
                user: updated.username,
                lastActivity: Date.now()
            }));
        } catch (err) { /* abaikan */ }
        return Promise.resolve({ ok: true, username: updated.username, passwordChanged: passwordChanged });
    }

    /* ----------------------------------------------------------------------
     * Inisialisasi & seed data
     * ------------------------------------------------------------------- */

    function fetchJSON(url) {
        if (!global.fetch) return Promise.resolve(null);
        return global.fetch(url, { cache: 'no-store' })
            .then(function (response) {
                if (!response.ok) return null;
                return response.json();
            })
            .catch(function () {
                return null;
            });
    }

    function initLocalFallback(base) {
        apiMode = false;
        return Promise.resolve()
            .then(function () {
                if (hasKey(KEYS.site)) {
                    saveSite(readJSON(KEYS.site, DEFAULT_SITE));
                    return null;
                }
                return fetchJSON(base + 'site.json').then(function (seed) {
                    return saveSite(seed || DEFAULT_SITE);
                });
            })
            .then(function () {
                if (hasKey(KEYS.orders)) return null;
                return fetchJSON(base + 'orders.json').then(function (seed) {
                    return saveOrders(seed || []);
                });
            })
            .then(function () {
                if (hasKey(KEYS.admin)) return null;
                return fetchJSON(base + 'admin.json').then(function (seed) {
                    if (seed && seed.username && seed.password_hash) {
                        return saveAdmin(seed);
                    }
                    return saveAdmin(DEFAULT_ADMIN);
                });
            })
            .then(function () {
                return loadImages();
            })
            .catch(function () {
                return loadImages();
            });
    }

    var initPromise = null;

    function init(options) {
        if (initPromise) return initPromise;
        var opts = options || {};
        var base = opts.dataBase || 'data/';
        var isAdminContext = Boolean(opts.admin) || base.indexOf('../') === 0;

        if (!global.fetch || global.location.protocol === 'file:') {
            initPromise = initLocalFallback(base);
            return initPromise;
        }

        initPromise = apiRequest('/site')
            .then(function (payload) {
                if (!payload || !payload.site) {
                    return initLocalFallback(base);
                }
                apiMode = true;
                apiError = '';
                applySitePayload(payload);

                if (!isAdminContext) {
                    return cache.images;
                }

                return apiRequest('/auth')
                    .then(function (authRes) {
                        applyAuthPayload(authRes);
                        if (!authRes.authenticated) return [];
                        return apiRequest('/orders').then(function (ordersRes) {
                            cache.orders = normalizeOrders(ordersRes.orders || []);
                            return cache.orders;
                        });
                    })
                    .then(function () {
                        return cache.images;
                    });
            })
            .catch(function (err) {
                // Backend /api ada tetapi database belum dikonfigurasi (mis. DATABASE_URL belum diisi):
                // pakai mode lokal agar website & login admin tetap berfungsi.
                var message = String((err && err.message) || '');
                var dbNotConfigured = /postgres|database_url|postgres_url|belum dikonfigurasi/i.test(message);
                if (dbNotConfigured || (err && err.status === 404)) {
                    apiError = '';
                    return initLocalFallback(base);
                }
                // Status 500 lain: tetap tampilkan pesan error agar masalah server terlihat.
                if (err && err.status >= 500) {
                    apiMode = true;
                    apiError = message || 'Gagal terhubung ke server API.';
                    cache.site = normalizeSite(DEFAULT_SITE);
                    cache.images = [];
                    return [];
                }
                return initLocalFallback(base);
            });

        return initPromise;
    }

    /* ----------------------------------------------------------------------
     * Ekspor / impor cadangan
     * ------------------------------------------------------------------- */

    function blobToDataUrl(blob) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onload = function () { resolve(reader.result); };
            reader.onerror = function () { reject(reader.error); };
            reader.readAsDataURL(blob);
        });
    }

    function dataUrlToBlob(dataUrl) {
        var parts = String(dataUrl || '').split(',');
        var meta = /data:([^;]+);base64/.exec(parts[0] || '');
        var type = meta ? meta[1] : 'application/octet-stream';
        var binary = global.atob(parts[1] || '');
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return new Blob([bytes], { type: type });
    }

    function exportData() {
        if (apiMode) {
            return apiRequest('/backup');
        }
        return allImageRecords().then(function (records) {
            return Promise.all((records || []).map(function (record) {
                return blobToDataUrl(record.blob).then(function (dataUrl) {
                    return {
                        name: record.name,
                        type: record.type,
                        dataUrl: dataUrl
                    };
                });
            }));
        }).then(function (images) {
            return {
                app: 'YANSHOES_WASH',
                version: 2,
                exported_at: nowJakarta(),
                site: getSite(),
                orders: getOrders(),
                admin: getAdmin(),
                images: images
            };
        });
    }

    function importData(payload) {
        if (apiMode) {
            return apiRequest('/backup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }).then(function (res) {
                applySitePayload(res);
                return true;
            });
        }

        if (!payload || typeof payload !== 'object') {
            return Promise.reject(new Error('Berkas cadangan tidak valid.'));
        }
        if (!payload.site || typeof payload.site !== 'object') {
            return Promise.reject(new Error('Berkas cadangan tidak memiliki data situs.'));
        }

        return clearImages().then(function () {
            var images = Array.isArray(payload.images) ? payload.images : [];
            return Promise.all(images.map(function (image) {
                if (!image || !image.name || !image.dataUrl) return null;
                return addImage(fileBaseName(image.name), dataUrlToBlob(image.dataUrl));
            }));
        }).then(function () {
            saveSite(payload.site);
            saveOrders(payload.orders || []);
            if (payload.admin && payload.admin.username && payload.admin.password_hash) {
                saveAdmin(payload.admin);
            }
        });
    }

    /* ----------------------------------------------------------------------
     * Favicon bulat dinamis (default static PNG + canvas clip untuk logo kustom)
     * ------------------------------------------------------------------- */

    var lastFaviconSrc = '';

    function setFavicon(elOrId, logoUrl, assetBase) {
        var el = typeof elOrId === 'string' ? global.document.getElementById(elOrId) : elOrId;
        if (!el) return;

        var base = assetBase || '';
        var defaultIcon = base + 'assets/img/favicon-round.png';
        if (!logoUrl || String(logoUrl).indexOf(DEFAULT_LOGO) !== -1) {
            lastFaviconSrc = defaultIcon;
            el.setAttribute('type', 'image/png');
            el.setAttribute('href', defaultIcon);
            return;
        }

        if (lastFaviconSrc === logoUrl) return;
        lastFaviconSrc = logoUrl;

        var img = new global.Image();
        if (/^https?:\/\//i.test(logoUrl)) {
            img.crossOrigin = 'anonymous';
        }
        img.onload = function () {
            try {
                var size = 128;
                var canvas = global.document.createElement('canvas');
                canvas.width = size;
                canvas.height = size;
                var ctx = canvas.getContext('2d');
                if (!ctx) throw new Error('no ctx');

                ctx.save();
                ctx.beginPath();
                ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
                ctx.closePath();
                ctx.clip();

                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, size, size);

                var side = Math.min(img.naturalWidth || size, img.naturalHeight || size);
                var sx = ((img.naturalWidth || size) - side) / 2;
                var sy = ((img.naturalHeight || size) - side) / 2;
                ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
                ctx.restore();

                ctx.beginPath();
                ctx.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2);
                ctx.lineWidth = 6;
                ctx.strokeStyle = '#0a8f9c';
                ctx.stroke();

                el.setAttribute('type', 'image/png');
                el.setAttribute('href', canvas.toDataURL('image/png'));
            } catch (err) {
                el.setAttribute('href', logoUrl);
            }
        };
        img.onerror = function () {
            el.setAttribute('href', defaultIcon);
        };
        img.src = logoUrl;
    }

    /* ----------------------------------------------------------------------
     * Ekspor API global
     * ------------------------------------------------------------------- */

    var YW = {
        DEFAULT_LOGO: DEFAULT_LOGO,
        DEFAULT_SITE: DEFAULT_SITE,

        init: init,
        isApiMode: function () { return apiMode; },
        getApiError: function () { return apiError; },

        escapeHtml: escapeHtml,
        rupiah: rupiah,
        slugify: slugify,
        normalizeWhatsapp: normalizeWhatsapp,
        isValidWhatsapp: isValidWhatsapp,
        formatBytes: formatBytes,
        nowJakarta: nowJakarta,
        tanggalIndonesia: tanggalIndonesia,
        tanggalPendek: tanggalPendek,
        jamSaja: jamSaja,
        randomHex: randomHex,
        fileBaseName: fileBaseName,

        getSite: getSite,
        saveSite: saveSite,
        normalizeSite: normalizeSite,
        saveServices: saveServices,
        saveIdentity: saveIdentity,

        getOrders: getOrders,
        saveOrders: saveOrders,
        nextOrderId: nextOrderId,
        findOrder: findOrder,
        orderTotal: orderTotal,
        createOrder: createOrder,
        deleteOrder: deleteOrder,

        getAdmin: getAdmin,
        saveAdmin: saveAdmin,
        hashPassword: hashPassword,
        verifyPassword: verifyPassword,
        isDefaultPassword: isDefaultPassword,
        loginLockedSeconds: loginLockedSeconds,
        registerLoginFailure: registerLoginFailure,
        login: login,
        loginAsync: loginAsync,
        logout: logout,
        isLoggedIn: isLoggedIn,
        requireAuth: requireAuth,
        currentAdminName: currentAdminName,
        updateAccount: updateAccount,

        listImages: listImages,
        loadImages: loadImages,
        imageUrl: imageUrl,
        resolveLogo: resolveLogo,
        setFavicon: setFavicon,
        addImage: addImage,
        removeImage: removeImage,
        clearImages: clearImages,
        uploadTestimonial: uploadTestimonial,
        updateTestimonialCaption: updateTestimonialCaption,
        deleteTestimonial: deleteTestimonial,
        uploadLogo: uploadLogo,
        resetLogo: resetLogo,

        exportData: exportData,
        importData: importData
    };

    global.YW = YW;
})(window);
