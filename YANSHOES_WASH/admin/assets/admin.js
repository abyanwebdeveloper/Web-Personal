/**
 * YANSHOES_WASH – panel admin (aplikasi JavaScript statis).
 *
 * Routing memakai hash:
 *   #/dashboard, #/layanan, #/testimoni, #/struk, #/pengaturan
 * Data situs/struk/akun disimpan di localStorage; gambar di IndexedDB
 * (lihat assets/js/store.js).
 */
(function () {
    'use strict';

    var YW = window.YW;
    var h = YW.escapeHtml;

    var MAX_SERVICES = 8;
    var MAX_ITEMS = 8;
    var METHODS = ['Tunai', 'QRIS', 'Transfer Bank', 'E-Wallet'];
    var FLASH_KEY = 'yanshoes.flash.v1';

    var app = {
        site: null,
        orders: [],
        images: []
    };

    var SVG = {
        check: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',
        plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
        edit: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M14.5 7.5l2 2"/></svg>',
        trash: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/></svg>',
        print: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8V3h10v5M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/></svg>',
        receipt: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
        upload: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/></svg>',
        external: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4"/></svg>',
        warning: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9.5 16.5h-19z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="16.8" r=".6" fill="currentColor"/></svg>'
    };

    /* ----------------------------------------------------------------------
     * Helper
     * ------------------------------------------------------------------- */

    function len(text) {
        return Array.from(String(text || '')).length;
    }

    function isPhotoName(name) {
        return /\.(jpe?g|png|webp)$/i.test(name);
    }

    function photoFiles(images) {
        return (images || [])
            .map(function (row) { return row.name; })
            .filter(isPhotoName);
    }

    function errorBox(title, errors) {
        if (!errors || errors.length === 0) return '';
        return '<div class="form-errors" role="alert"><strong>' + h(title) + '</strong><ul>' +
            errors.map(function (err) { return '<li>' + h(err) + '</li>'; }).join('') +
            '</ul></div>';
    }

    /* ----------------------------------------------------------------------
     * Flash message (bertahan saat reload / pindah halaman)
     * ------------------------------------------------------------------- */

    function readFlashes() {
        try {
            var list = JSON.parse(sessionStorage.getItem(FLASH_KEY) || '[]');
            return Array.isArray(list) ? list : [];
        } catch (err) {
            return [];
        }
    }

    function writeFlashes(list) {
        try {
            sessionStorage.setItem(FLASH_KEY, JSON.stringify(list));
        } catch (err) { /* abaikan */ }
    }

    function flash(type, message) {
        var list = readFlashes();
        list.push({ type: type, message: message });
        writeFlashes(list);
    }

    function renderFlashHost() {
        var host = document.getElementById('flashHost');
        if (!host) return;

        var list = readFlashes();
        writeFlashes([]);

        host.innerHTML = list.map(function (item) {
            var type = ['success', 'error', 'info'].indexOf(item.type) >= 0 ? item.type : 'info';
            return '<div class="flash flash--' + type + '" role="' + (type === 'error' ? 'alert' : 'status') + '">' +
                '<span class="flash-dot" aria-hidden="true"></span>' +
                '<p>' + h(item.message) + '</p>' +
                '<button type="button" class="flash-close" aria-label="Tutup pesan">×</button>' +
                '</div>';
        }).join('');

        host.querySelectorAll('.flash-close').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var el = btn.closest('.flash');
                if (el) el.remove();
            });
        });
    }

    /* ----------------------------------------------------------------------
     * Router
     * ------------------------------------------------------------------- */

    var PAGE_META = {
        dashboard: ['Dashboard', 'Ringkasan toko'],
        layanan: ['Layanan & Harga', 'Konten website'],
        testimoni: ['Testimoni', 'Konten website'],
        struk: ['Struk & Pembayaran', 'Transaksi'],
        pengaturan: ['Pengaturan', 'Toko & akun']
    };

    function parseHash() {
        var raw = (window.location.hash || '').replace(/^#\/?/, '');
        var idx = raw.indexOf('?');
        var name = (idx >= 0 ? raw.slice(0, idx) : raw) || 'dashboard';
        var qs = idx >= 0 ? raw.slice(idx + 1) : '';
        var query = {};
        try {
            new URLSearchParams(qs).forEach(function (value, key) {
                query[key] = value;
            });
        } catch (err) { /* abaikan */ }
        if (!PAGE_META[name]) name = 'dashboard';
        return { name: name, query: query };
    }

    function navigate(hash) {
        if (window.location.hash === hash) {
            renderRoute();
        } else {
            window.location.hash = hash;
        }
    }

    function setView(html) {
        var root = document.getElementById('viewRoot');
        if (root) root.innerHTML = html;
        return root;
    }

    function updateChrome(site, name, images) {
        var meta = PAGE_META[name] || PAGE_META.dashboard;
        var adminName = YW.currentAdminName();
        var logoUrl = YW.resolveLogo(site.logo, '../');

        document.title = meta[0] + ' · Admin ' + site.brand;
        var favicon = document.getElementById('favicon');
        if (favicon) favicon.setAttribute('href', logoUrl);
        var sidebarLogo = document.getElementById('sidebarLogo');
        if (sidebarLogo) sidebarLogo.src = logoUrl;
        var sidebarBrand = document.getElementById('sidebarBrand');
        if (sidebarBrand) sidebarBrand.textContent = site.brand;

        var titleEl = document.getElementById('pageTitle');
        if (titleEl) titleEl.textContent = meta[0];
        var eyebrowEl = document.getElementById('pageEyebrow');
        if (eyebrowEl) eyebrowEl.textContent = meta[1];

        var userEl = document.getElementById('topbarUser');
        if (userEl) userEl.title = adminName;
        var user = document.getElementById('topbarUsername');
        if (user) user.textContent = adminName;
        var avatar = document.getElementById('topbarAvatar');
        if (avatar) avatar.textContent = adminName.charAt(0).toUpperCase() || 'A';

        var year = document.getElementById('footerYear');
        if (year) year.textContent = String(new Date().getFullYear());
        var footerBrand = document.getElementById('footerBrand');
        if (footerBrand) footerBrand.textContent = site.brand;

        document.querySelectorAll('.nav-item').forEach(function (link) {
            var active = link.getAttribute('data-nav') === name;
            link.classList.toggle('is-active', active);
            if (active) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });

        var badgeLayanan = document.getElementById('badgeLayanan');
        if (badgeLayanan) badgeLayanan.textContent = String(site.services.length);

        var badgeTestimoni = document.getElementById('badgeTestimoni');
        if (badgeTestimoni) badgeTestimoni.textContent = String(photoFiles(images).length);

        var badgeStruk = document.getElementById('badgeStruk');
        if (badgeStruk) {
            var orders = YW.getOrders();
            badgeStruk.textContent = String(orders.length);
            badgeStruk.hidden = orders.length === 0;
        }
    }

    function renderRoute() {
        if (!YW.requireAuth()) return Promise.resolve();

        var parsed = parseHash();
        if (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/') {
            try {
                window.history.replaceState(null, '', '#/dashboard');
            } catch (err) { /* abaikan */ }
        }
        return YW.listImages().then(function (images) {
            app.site = YW.getSite();
            app.orders = YW.getOrders();
            app.images = images;

            updateChrome(app.site, parsed.name, images);
            renderFlashHost();
            closeSidebar();

            if (parsed.name === 'layanan') {
                renderLayanan(parsed.query, {});
            } else if (parsed.name === 'testimoni') {
                renderTestimoni({});
            } else if (parsed.name === 'struk') {
                renderStruk({});
            } else if (parsed.name === 'pengaturan') {
                renderPengaturan({ scrollToAkun: parsed.query.fokus === 'akun' });
            } else {
                renderDashboard();
            }
        });
    }

    /* ----------------------------------------------------------------------
     * Sidebar mobile
     * ------------------------------------------------------------------- */

    var body = document.body;

    function openSidebar() {
        body.classList.add('sidebar-open');
        var toggle = document.getElementById('menuToggle');
        var backdrop = document.getElementById('sidebarBackdrop');
        if (toggle) toggle.setAttribute('aria-expanded', 'true');
        if (backdrop) backdrop.hidden = false;
    }

    function closeSidebar() {
        body.classList.remove('sidebar-open');
        var toggle = document.getElementById('menuToggle');
        var backdrop = document.getElementById('sidebarBackdrop');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
        if (backdrop) backdrop.hidden = true;
    }

    function initSidebar() {
        var toggle = document.getElementById('menuToggle');
        var closeBtn = document.getElementById('sidebarClose');
        var backdrop = document.getElementById('sidebarBackdrop');

        if (toggle) {
            toggle.addEventListener('click', function () {
                if (body.classList.contains('sidebar-open')) closeSidebar();
                else openSidebar();
            });
        }
        if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
        if (backdrop) backdrop.addEventListener('click', closeSidebar);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && body.classList.contains('sidebar-open')) closeSidebar();
        });
        window.addEventListener('resize', function () {
            if (window.innerWidth > 1024 && body.classList.contains('sidebar-open')) closeSidebar();
        });
    }

    /* ----------------------------------------------------------------------
     * Helper form
     * ------------------------------------------------------------------- */

    function bindRupiahInputs(scope) {
        (scope || document).querySelectorAll('input[data-rupiah]').forEach(function (input) {
            function format() {
                var digits = input.value.replace(/\D+/g, '').slice(0, 9);
                input.value = digits ? Number(digits).toLocaleString('id-ID') : '';
            }
            input.addEventListener('input', format);
            format();
        });
    }

    function bindDropzones(scope) {
        (scope || document).querySelectorAll('.dropzone').forEach(function (dropzone) {
            var input = dropzone.querySelector('input[type="file"]');
            if (!input) return;

            var targetId = input.getAttribute('data-preview-target');
            var preview = targetId ? document.getElementById(targetId) : null;
            var emptyText = dropzone.querySelector('[data-dropzone-empty]');

            function showFile() {
                var file = input.files && input.files[0];
                if (!file || !preview) return;
                if (file.type && file.type.indexOf('image/') !== 0) return;

                if (preview.dataset.objectUrl) {
                    URL.revokeObjectURL(preview.dataset.objectUrl);
                }
                var url = URL.createObjectURL(file);
                preview.dataset.objectUrl = url;
                preview.src = url;
                preview.hidden = false;

                if (dropzone.contains(preview)) {
                    dropzone.classList.add('has-preview');
                    if (emptyText) emptyText.hidden = true;
                }
            }

            input.addEventListener('change', showFile);

            ['dragenter', 'dragover'].forEach(function (evt) {
                dropzone.addEventListener(evt, function (e) {
                    e.preventDefault();
                    dropzone.classList.add('is-dragover');
                });
            });

            ['dragleave', 'drop'].forEach(function (evt) {
                dropzone.addEventListener(evt, function (e) {
                    e.preventDefault();
                    dropzone.classList.remove('is-dragover');
                });
            });

            dropzone.addEventListener('drop', function (e) {
                var files = e.dataTransfer && e.dataTransfer.files;
                if (!files || !files.length) return;
                try {
                    input.files = files;
                    showFile();
                } catch (err) { /* abaikan browser lama */ }
            });
        });
    }

    function imageExt(file) {
        var type = String(file.type || '').toLowerCase();
        if (type === 'image/jpeg') return 'jpg';
        if (type === 'image/png') return 'png';
        if (type === 'image/webp') return 'webp';

        var name = String(file.name || '').toLowerCase();
        if (/\.jpe?g$/.test(name)) return 'jpg';
        if (/\.png$/.test(name)) return 'png';
        if (/\.webp$/.test(name)) return 'webp';
        return '';
    }

    function canDecodeImage(file) {
        return new Promise(function (resolve) {
            if (!window.Image || !window.URL) {
                resolve(true);
                return;
            }
            var url = URL.createObjectURL(file);
            var img = new Image();
            img.onload = function () {
                URL.revokeObjectURL(url);
                resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
            };
            img.onerror = function () {
                URL.revokeObjectURL(url);
                resolve(false);
            };
            img.src = url;
        });
    }

    function fileStamp() {
        // "2026-12-19 09:32:00" -> "20261219-093200"
        var now = YW.nowJakarta();
        return now.slice(0, 10).replace(/-/g, '') + '-' + now.slice(11, 19).replace(/:/g, '');
    }

    /* ----------------------------------------------------------------------
     * VIEW: Dashboard
     * ------------------------------------------------------------------- */

    function renderDashboard() {
        var site = app.site;
        var admin = YW.getAdmin();
        var services = site.services;
        var photos = photoFiles(app.images);
        var prices = services.map(function (s) { return s.price; });
        var minPrice = prices.length ? Math.min.apply(null, prices) : 0;
        var maxPrice = prices.length ? Math.max.apply(null, prices) : 0;
        var hasWhatsapp = site.whatsapp !== '';
        var isDefaultPw = YW.isDefaultPassword(admin);
        var logoUrl = YW.resolveLogo(site.logo, '../');

        var html = '';

        if (isDefaultPw) {
            html += '<div class="notice notice--warn">' +
                '<span class="notice-icon" aria-hidden="true">' + SVG.warning + '</span>' +
                '<div class="notice-body"><strong>Password admin masih bawaan.</strong>' +
                '<span>Segera ganti password <code>admin123</code> agar panel admin tetap aman.</span></div>' +
                '<a class="btn btn-sm btn-outline" href="#/pengaturan?fokus=akun">Ganti password</a>' +
                '</div>';
        }

        html += '<section class="welcome-card">' +
            '<div class="welcome-text">' +
            '<p class="welcome-kicker">Halo, ' + h(admin.username) + '!</p>' +
            '<h2>Semua kebutuhan toko cuci sepatumu ada di sini.</h2>' +
            '<p class="welcome-lead">Atur layanan, harga, foto testimoni, kontak WhatsApp, dan buat struk ' +
            'pembayaran pelanggan. Setiap perubahan langsung tampil di halaman depan ' + h(site.brand) + '.</p>' +
            '<div class="welcome-actions">' +
            '<a class="btn btn-primary" href="#/struk">' + SVG.receipt + ' Buat struk</a>' +
            '<a class="btn btn-soft" href="#/layanan">Kelola layanan</a>' +
            '<a class="btn btn-soft" href="#/testimoni">Upload testimoni</a>' +
            '</div></div>' +
            '<div class="welcome-art" aria-hidden="true">' +
            '<span class="art-bubble art-bubble--1"></span>' +
            '<span class="art-bubble art-bubble--2"></span>' +
            '<span class="art-bubble art-bubble--3"></span>' +
            '<div class="welcome-logo"><img src="' + h(logoUrl) + '" alt="" width="150" height="150"></div>' +
            '</div></section>';

        html += '<section class="stats-grid" aria-label="Statistik toko">' +
            '<article class="stat-card"><div class="stat-head">' +
            '<span class="stat-icon stat-icon--teal" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>' +
            '</span><span class="stat-label">Layanan aktif</span></div>' +
            '<strong class="stat-value">' + services.length + '</strong>' +
            '<p class="stat-note">' + (services.length > 0
                ? 'Harga mulai ' + YW.rupiah(minPrice) + ' per pasang'
                : 'Belum ada layanan') + '</p></article>' +

            '<article class="stat-card"><div class="stat-head">' +
            '<span class="stat-icon stat-icon--sun" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
            '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>' +
            '</span><span class="stat-label">Foto testimoni</span></div>' +
            '<strong class="stat-value">' + photos.length + '</strong>' +
            '<p class="stat-note">' + (photos.length > 0 ? 'Tampil di halaman depan' : 'Belum ada foto diunggah') + '</p></article>' +

            '<article class="stat-card"><div class="stat-head">' +
            '<span class="stat-icon stat-icon--green" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M20.5 11.6a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.5a8.4 8.4 0 1 1 15.4-4.4z"/></svg>' +
            '</span><span class="stat-label">Tombol WhatsApp</span></div>' +
            '<strong class="stat-value stat-value--status' + (hasWhatsapp ? ' is-on' : '') + '">' +
            (hasWhatsapp ? 'Aktif' : 'Belum diatur') + '</strong>' +
            '<p class="stat-note">' + (hasWhatsapp ? '+' + h(site.whatsapp) : 'Atur nomor di menu Pengaturan') + '</p></article>' +

            '<article class="stat-card"><div class="stat-head">' +
            '<span class="stat-icon stat-icon--ink" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
            '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' +
            '</span><span class="stat-label">Kisaran harga</span></div>' +
            '<strong class="stat-value stat-value--price">' + (services.length === 0
                ? '—'
                : (minPrice === maxPrice
                    ? YW.rupiah(minPrice)
                    : YW.rupiah(minPrice) + ' – ' + YW.rupiah(maxPrice))) + '</strong>' +
            '<p class="stat-note">Harga per pasang sepatu</p></article>' +
            '</section>';

        /* Layanan & testimoni terbaru */
        html += '<div class="dash-grid"><section class="card card--table">' +
            '<div class="card-head"><div><h2 class="card-title">Layanan &amp; harga</h2>' +
            '<p class="card-subtitle">Daftar layanan yang tampil di halaman depan.</p></div>' +
            '<a class="link-more" href="#/layanan">Kelola <span aria-hidden="true">→</span></a></div>';

        if (services.length === 0) {
            html += '<div class="empty-state empty-state--sm"><p>Belum ada layanan. Tambahkan layanan ' +
                'pertamamu agar tampil di halaman depan.</p>' +
                '<a class="btn btn-primary btn-sm" href="#/layanan?new=1">Tambah layanan</a></div>';
        } else {
            html += '<div class="table-wrap"><table class="table"><thead><tr>' +
                '<th scope="col">Layanan</th><th scope="col">Harga</th>' +
                '<th scope="col"><span class="sr-only">Aksi</span></th></tr></thead><tbody>' +
                services.map(function (s) {
                    return '<tr><td><div class="table-main">' + h(s.name) + '</div>' +
                        '<div class="table-sub">' + h(s.desc) + '</div></td>' +
                        '<td class="table-price">' + YW.rupiah(s.price) + '</td>' +
                        '<td class="table-action"><a class="icon-btn" href="#/layanan?edit=' +
                        encodeURIComponent(s.id) + '" title="Edit ' + h(s.name) + '" aria-label="Edit ' + h(s.name) + '">' +
                        SVG.edit + '</a></td></tr>';
                }).join('') +
                '</tbody></table></div>';
        }
        html += '</section><div class="dash-side">';

        /* Testimoni terbaru */
        html += '<section class="card"><div class="card-head"><div>' +
            '<h2 class="card-title">Testimoni terbaru</h2>' +
            '<p class="card-subtitle">Foto sepatu pelanggan setelah dicuci.</p></div>' +
            '<a class="link-more" href="#/testimoni">Kelola <span aria-hidden="true">→</span></a></div>';

        if (photos.length === 0) {
            html += '<div class="empty-state empty-state--sm"><p>Belum ada foto testimoni. Unggah foto ' +
                'pertama untuk ditampilkan di halaman depan.</p>' +
                '<a class="btn btn-primary btn-sm" href="#/testimoni">Upload foto</a></div>';
        } else {
            html += '<div class="mini-gallery">' +
                photos.slice(0, 6).map(function (file) {
                    var caption = testimonialCaption(site, file);
                    var url = YW.imageUrl(file);
                    return '<figure class="mini-photo"><img src="' + h(url) + '" alt="' +
                        h(caption !== '' ? caption : 'Foto testimoni') + '" loading="lazy">' +
                        '<figcaption>' + h(caption !== '' ? caption : 'Tanpa caption') + '</figcaption></figure>';
                }).join('') + '</div>';
        }
        html += '</section>';

        /* Info toko */
        html += '<section class="card"><div class="card-head"><div>' +
            '<h2 class="card-title">Info toko</h2>' +
            '<p class="card-subtitle">Identitas yang tampil di website.</p></div>' +
            '<a class="link-more" href="#/pengaturan">Ubah <span aria-hidden="true">→</span></a></div>' +
            '<dl class="info-list"><div><dt>Nama toko</dt><dd>' + h(site.brand) + '</dd></div>' +
            '<div><dt>Tagline</dt><dd>' + h(site.subtitle) + '</dd></div>' +
            '<div><dt>WhatsApp</dt><dd>' + (hasWhatsapp
                ? '<span class="pill pill--on">Aktif</span> +' + h(site.whatsapp)
                : '<span class="pill pill--off">Belum diatur</span>') + '</dd></div></dl></section>';

        html += '</div></div>';

        setView(html);
    }

    /* ----------------------------------------------------------------------
     * VIEW: Layanan & Harga
     * ------------------------------------------------------------------- */

    function renderLayanan(query, opts) {
        opts = opts || {};
        var site = app.site;
        var services = site.services;
        var editId = opts.editId !== undefined ? opts.editId : (query.edit || '');
        var errors = opts.errors || [];
        var form = opts.form || { id: '', name: '', price: '', desc: '' };
        var editIndex = -1;

        if (editId !== '') {
            services.forEach(function (s, i) { if (s.id === editId) editIndex = i; });
            if (editIndex < 0 && !opts.form) {
                flash('error', 'Layanan yang ingin diedit tidak ditemukan.');
                navigate('#/layanan');
                return;
            }
            if (editIndex >= 0 && !opts.form) {
                var found = services[editIndex];
                form = {
                    id: found.id,
                    name: found.name,
                    price: String(found.price),
                    desc: found.desc
                };
            }
        }

        var isEditing = form.id !== '' && editIndex >= 0;
        var html = '<div class="page-intro">' +
            '<p>Atur nama, harga, dan deskripsi layanan. Perubahan langsung tampil di halaman depan.</p>' +
            '<a class="btn btn-soft btn-sm" href="#/layanan?new=1">' + SVG.plus + ' Layanan baru</a></div>' +
            '<div class="layanan-grid">';

        /* Daftar layanan */
        html += '<section class="card card--table"><div class="card-head"><div>' +
            '<h2 class="card-title">Daftar layanan</h2>' +
            '<p class="card-subtitle">' + services.length + ' layanan · maksimal ' + MAX_SERVICES + ' layanan.</p>' +
            '</div></div>';

        if (services.length === 0) {
            html += '<div class="empty-state"><span class="empty-icon" aria-hidden="true">' +
                '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>' +
                '</span><h3>Belum ada layanan</h3>' +
                '<p>Tambahkan layanan pertamamu menggunakan formulir di samping.</p></div>';
        } else {
            html += '<div class="table-wrap"><table class="table"><thead><tr>' +
                '<th scope="col" class="col-no">#</th><th scope="col">Layanan</th>' +
                '<th scope="col">Harga</th><th scope="col" class="col-action"><span class="sr-only">Aksi</span></th>' +
                '</tr></thead><tbody>' +
                services.map(function (s, i) {
                    var editingRow = isEditing && form.id === s.id;
                    return '<tr' + (editingRow ? ' class="is-editing"' : '') + '>' +
                        '<td class="col-no">' + (i + 1) + '</td>' +
                        '<td><div class="table-main">' + h(s.name) + '</div>' +
                        '<div class="table-sub">' + h(s.desc) + '</div></td>' +
                        '<td class="table-price">' + YW.rupiah(s.price) + '</td>' +
                        '<td class="col-action"><div class="row-actions">' +
                        '<a class="icon-btn" href="#/layanan?edit=' + encodeURIComponent(s.id) + '" ' +
                        'title="Edit ' + h(s.name) + '" aria-label="Edit ' + h(s.name) + '">' + SVG.edit + '</a>' +
                        '<button type="button" class="icon-btn icon-btn--danger" data-delete="' + h(s.id) + '" ' +
                        'title="Hapus ' + h(s.name) + '" aria-label="Hapus ' + h(s.name) + '">' + SVG.trash + '</button>' +
                        '</div></td></tr>';
                }).join('') +
                '</tbody></table></div>';
        }
        html += '</section>';

        /* Form layanan */
        html += '<section class="card form-card" id="form-layanan"><div class="card-head"><div>' +
            '<h2 class="card-title">' + (isEditing ? 'Edit layanan' : 'Tambah layanan') + '</h2>' +
            '<p class="card-subtitle">' + (isEditing
                ? 'Perbarui detail layanan lalu simpan.'
                : 'Layanan baru akan langsung tampil di halaman depan.') + '</p></div>' +
            (isEditing ? '<span class="pill pill--edit">Mode edit</span>' : '') +
            '</div>' +
            errorBox('Periksa kembali isian berikut:', errors) +
            '<form class="form" autocomplete="off" id="layananForm">' +
            '<input type="hidden" id="layananId" value="' + h(form.id) + '">' +
            '<div class="field"><label for="name">Nama layanan</label>' +
            '<input type="text" id="name" value="' + h(form.name) + '" placeholder="Contoh: Deep Clean" maxlength="50" required>' +
            '<span class="hint">2–50 karakter, tampil sebagai judul kartu harga.</span></div>' +
            '<div class="field"><label for="price">Harga per pasang</label>' +
            '<div class="input-prefix"><span class="input-prefix-label">Rp</span>' +
            '<input type="text" id="price" value="' + h(form.price) + '" placeholder="10.000" inputmode="numeric" data-rupiah required>' +
            '</div><span class="hint">Hanya angka. Contoh: 10.000 atau 15000.</span></div>' +
            '<div class="field"><label for="desc">Deskripsi</label>' +
            '<textarea id="desc" rows="4" maxlength="300" required placeholder="Jelaskan singkat layanan ini…">' +
            h(form.desc) + '</textarea>' +
            '<span class="hint">5–300 karakter. Jelaskan apa yang membuat layanan ini berbeda.</span></div>' +
            '<div class="form-actions">' +
            '<button type="submit" class="btn btn-primary">' + SVG.check + ' ' +
            (isEditing ? 'Simpan perubahan' : 'Tambah layanan') + '</button>' +
            (isEditing ? '<a class="btn btn-ghost" href="#/layanan">Batal</a>' : '') +
            '</div></form></section></div>';

        var root = setView(html);
        bindRupiahInputs(root);

        /* Submit form */
        var formEl = root.querySelector('#layananForm');
        formEl.addEventListener('submit', function (e) {
            e.preventDefault();

            var id = root.querySelector('#layananId').value.trim();
            var name = root.querySelector('#name').value.trim();
            var priceRaw = root.querySelector('#price').value.trim();
            var desc = root.querySelector('#desc').value.trim();
            var priceDigits = priceRaw.replace(/\D+/g, '');
            var price = parseInt(priceDigits, 10) || 0;
            var errs = [];

            if (len(name) < 2 || len(name) > 50) errs.push('Nama layanan harus 2–50 karakter.');
            if (priceDigits === '' || price < 500 || price > 100000000) {
                errs.push('Harga harus berupa angka antara Rp 500 dan Rp 100.000.000.');
            }
            if (len(desc) < 5 || len(desc) > 300) errs.push('Deskripsi layanan harus 5–300 karakter.');

            var idx = -1;
            if (id !== '') {
                services.forEach(function (s, i) { if (s.id === id) idx = i; });
                if (idx < 0) errs.push('Layanan yang akan diedit tidak ditemukan.');
            } else if (services.length >= MAX_SERVICES) {
                errs.push('Jumlah layanan sudah mencapai batas maksimal (' + MAX_SERVICES + ').');
            }

            if (errs.length > 0) {
                renderLayanan({}, {
                    editId: id,
                    errors: errs,
                    form: { id: id, name: name, price: priceRaw, desc: desc }
                });
                return;
            }

            var updated = services.slice();
            var message;
            if (idx >= 0) {
                updated[idx] = { id: id, name: name, price: price, desc: desc };
                message = 'Layanan "' + name + '" berhasil diperbarui.';
            } else {
                var base = YW.slugify(name);
                var used = updated.map(function (s) { return s.id; });
                var newId = base;
                var n = 2;
                while (used.indexOf(newId) >= 0) {
                    newId = base + '-' + n;
                    n++;
                }
                updated.push({ id: newId, name: name, price: price, desc: desc });
                message = 'Layanan "' + name + '" berhasil ditambahkan.';
            }

            var nextSite = Object.assign({}, site, { services: updated });
            if (YW.saveSite(nextSite)) {
                flash('success', message);
                navigate('#/layanan');
            } else {
                errs.push('Data gagal disimpan. Penyimpanan browser mungkin penuh atau diblokir.');
                renderLayanan({}, {
                    editId: id,
                    errors: errs,
                    form: { id: id, name: name, price: priceRaw, desc: desc }
                });
            }
        });

        /* Hapus layanan */
        root.querySelectorAll('[data-delete]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var deleteId = btn.getAttribute('data-delete');
                var target = services.filter(function (s) { return s.id === deleteId; })[0];
                if (!target) {
                    flash('error', 'Layanan tidak ditemukan.');
                    navigate('#/layanan');
                    return;
                }
                if (!window.confirm('Hapus layanan "' + target.name + '"? Tindakan ini tidak dapat dibatalkan.')) {
                    return;
                }

                var updated = services.filter(function (s) { return s.id !== deleteId; });
                var nextSite = Object.assign({}, site, { services: updated });
                if (YW.saveSite(nextSite)) {
                    flash('success', 'Layanan berhasil dihapus.');
                } else {
                    flash('error', 'Layanan gagal dihapus karena data tidak dapat disimpan.');
                }
                navigate('#/layanan');
            });
        });
    }

    /* ----------------------------------------------------------------------
     * VIEW: Testimoni
     * ------------------------------------------------------------------- */

    function testimonialCaption(site, file) {
        if (Object.prototype.hasOwnProperty.call(site.testimonials, file)) {
            return String(site.testimonials[file] || '');
        }
        var caption = String(file).replace(/\.[^.]+$/, '').replace(/[_\-]+/g, ' ').trim();
        if (caption === '' || /^\d+$/.test(caption) || /^[0-9a-f]{8,}$/i.test(caption)) return '';
        return caption;
    }

    function renderTestimoni(opts) {
        opts = opts || {};
        var site = app.site;
        var errors = opts.errors || [];
        var captionValue = opts.caption || '';
        var photos = photoFiles(app.images);
        var fileCount = photos.length;
        var sizeByName = {};
        app.images.forEach(function (row) { sizeByName[row.name] = row.size || 0; });
        var totalSize = photos.reduce(function (sum, name) { return sum + (sizeByName[name] || 0); }, 0);
        var slotCount = Math.max(3, Math.ceil(fileCount / 3) * 3);

        var html = '<div class="page-intro">' +
            '<p>Unggah foto sepatu pelanggan setelah dicuci. Foto akan tampil di bagian testimoni halaman depan.</p>' +
            '<span class="pill pill--info">' + fileCount + ' foto · ' +
            (fileCount > 0 ? YW.formatBytes(totalSize) : '0 KB') + '</span></div>' +
            '<div class="testi-admin-grid">';

        /* Form upload */
        html += '<section class="card form-card"><div class="card-head"><div>' +
            '<h2 class="card-title">Tambah foto</h2>' +
            '<p class="card-subtitle">JPG, PNG, atau WebP · maks. 6 MB per foto.</p></div></div>' +
            errorBox('Foto belum berhasil diunggah:', errors) +
            '<form class="form" id="uploadForm" enctype="multipart/form-data">' +
            '<div class="field"><label for="foto">Foto sepatu</label>' +
            '<label class="dropzone" for="foto" id="dropzone">' +
            '<input type="file" id="foto" name="foto" class="dropzone-input" accept="image/jpeg,image/png,image/webp" data-preview-target="uploadPreview" required>' +
            '<span class="dropzone-empty" data-dropzone-empty>' +
            '<span class="dropzone-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/></svg></span>' +
            '<strong>Pilih foto</strong><span>atau seret &amp; lepas di sini</span></span>' +
            '<img class="dropzone-preview" id="uploadPreview" alt="Pratinjau foto yang dipilih" hidden>' +
            '<span class="dropzone-change" aria-hidden="true">Ganti foto</span>' +
            '</label></div>' +
            '<div class="field"><label for="caption">Caption <span class="optional">(opsional)</span></label>' +
            '<input type="text" id="caption" name="caption" value="' + h(captionValue) + '" maxlength="100" placeholder="Contoh: Deep Clean sepatu putih">' +
            '<span class="hint">Maks. 100 karakter. Kosongkan jika tidak perlu caption.</span></div>' +
            '<div class="form-actions"><button type="submit" class="btn btn-primary btn-block" id="uploadSubmit">' +
            SVG.upload + ' Upload foto</button></div></form>' +
            '<div class="tip-box"><strong>Tips:</strong> gunakan foto dengan pencahayaan terang dan rasio tegak (4:5) ' +
            'agar tampilan polaroid di halaman depan tetap rapi. Halaman depan menampilkan ' + slotCount + ' slot foto (kelipatan 3).</div>' +
            '</section>';

        /* Galeri */
        html += '<section class="card"><div class="card-head"><div>' +
            '<h2 class="card-title">Galeri testimoni</h2>' +
            '<p class="card-subtitle">Ubah caption atau hapus foto kapan saja.</p></div></div>';

        if (fileCount === 0) {
            html += '<div class="empty-state"><span class="empty-icon" aria-hidden="true">' +
                '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
                '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>' +
                '</span><h3>Belum ada foto testimoni</h3>' +
                '<p>Halaman depan saat ini menampilkan ' + slotCount + ' slot kosong. Unggah foto pertama di formulir samping.</p></div>';
        } else {
            html += '<div class="photo-grid">' +
                photos.map(function (file, i) {
                    var caption = testimonialCaption(site, file);
                    var url = YW.imageUrl(file);
                    var ext = (file.split('.').pop() || '').toUpperCase();
                    return '<article class="photo-card"><div class="photo-frame">' +
                        '<img src="' + h(url) + '" alt="' + h(caption !== '' ? caption : 'Foto testimoni') + '" loading="lazy">' +
                        '<span class="photo-badge">' + h(ext) + '</span></div>' +
                        '<div class="photo-body">' +
                        '<form class="caption-form" data-caption-form="' + h(file) + '">' +
                        '<label class="sr-only" for="cap-' + (i + 1) + '">Caption foto</label>' +
                        '<input type="text" id="cap-' + (i + 1) + '" value="' + h(caption) + '" maxlength="100" placeholder="Tulis caption…">' +
                        '<button type="submit" class="icon-btn icon-btn--save" title="Simpan caption" aria-label="Simpan caption untuk ' + h(file) + '">' +
                        SVG.check + '</button></form>' +
                        '<div class="photo-meta">' +
                        '<span class="photo-file" title="' + h(file) + '">' + h(file) + '</span>' +
                        '<button type="button" class="text-btn text-btn--danger" data-delete-photo="' + h(file) + '">Hapus</button>' +
                        '</div></div></article>';
                }).join('') + '</div>';
        }
        html += '</section></div>';

        var root = setView(html);
        bindDropzones(root);

        /* Upload foto */
        var uploadForm = root.querySelector('#uploadForm');
        var fileInput = root.querySelector('#foto');

        uploadForm.addEventListener('submit', function (e) {
            e.preventDefault();
            var file = fileInput.files && fileInput.files[0];
            var caption = root.querySelector('#caption').value.trim();
            var errs = [];

            if (len(caption) > 100) errs.push('Caption maksimal 100 karakter.');
            if (!file) {
                errs.push('Pilih foto yang ingin diunggah.');
            } else {
                var ext = imageExt(file);
                if (!ext) errs.push('Format foto tidak didukung. Gunakan JPG, PNG, atau WebP.');
                if (file.size <= 0) errs.push('Ukuran foto harus antara 1 byte dan 6 MB.');
                else if (file.size > 6 * 1024 * 1024) errs.push('Ukuran foto melebihi batas maksimal 6 MB.');
            }

            if (errs.length > 0) {
                renderTestimoni({ errors: errs, caption: caption });
                return;
            }

            var ext = imageExt(file);
            var submitBtn = root.querySelector('#uploadSubmit');
            if (submitBtn) submitBtn.disabled = true;

            canDecodeImage(file).then(function (ok) {
                if (!ok) {
                    renderTestimoni({
                        errors: ['File bukan gambar yang valid. Gunakan JPG, PNG, atau WebP.'],
                        caption: caption
                    });
                    return;
                }
                var newName = 'sepatu-' + fileStamp() + '-' + YW.randomHex(3) + '.' + ext;
                return YW.addImage(newName, file).then(function () {
                    var latest = YW.getSite();
                    latest.testimonials[newName] = len(caption) > 100 ? Array.from(caption).slice(0, 100).join('') : caption;
                    if (!YW.saveSite(latest)) {
                        return YW.removeImage(newName).then(function () {
                            renderTestimoni({
                                errors: ['Data testimoni gagal disimpan. Penyimpanan browser mungkin penuh.'],
                                caption: caption
                            });
                        });
                    }
                    flash('success', 'Foto testimoni berhasil diunggah dan langsung tampil di halaman depan.');
                    navigate('#/testimoni');
                });
            }).catch(function () {
                renderTestimoni({
                    errors: ['Foto gagal disimpan ke penyimpanan browser. Coba lagi.'],
                    caption: caption
                });
            });
        });

        /* Ubah caption */
        root.querySelectorAll('[data-caption-form]').forEach(function (form) {
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                var file = form.getAttribute('data-caption-form');
                var input = form.querySelector('input[type="text"]');
                var caption = input ? input.value.trim() : '';

                if (photos.indexOf(file) < 0) {
                    flash('error', 'Foto testimoni tidak ditemukan.');
                    navigate('#/testimoni');
                    return;
                }
                if (len(caption) > 100) {
                    flash('error', 'Caption maksimal 100 karakter.');
                    navigate('#/testimoni');
                    return;
                }

                var latest = YW.getSite();
                latest.testimonials[file] = caption;
                if (YW.saveSite(latest)) {
                    flash('success', 'Caption foto berhasil diperbarui.');
                } else {
                    flash('error', 'Caption gagal disimpan.');
                }
                navigate('#/testimoni');
            });
        });

        /* Hapus foto */
        root.querySelectorAll('[data-delete-photo]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var file = btn.getAttribute('data-delete-photo');
                if (!window.confirm('Hapus foto ini dari testimoni? Tindakan ini tidak dapat dibatalkan.')) return;

                if (photos.indexOf(file) < 0) {
                    flash('error', 'Foto testimoni tidak ditemukan.');
                    navigate('#/testimoni');
                    return;
                }

                YW.removeImage(file).then(function () {
                    var latest = YW.getSite();
                    delete latest.testimonials[file];
                    YW.saveSite(latest);
                    flash('success', 'Foto testimoni berhasil dihapus.');
                    navigate('#/testimoni');
                }).catch(function () {
                    flash('error', 'Foto gagal dihapus.');
                    navigate('#/testimoni');
                });
            });
        });
    }

    /* ----------------------------------------------------------------------
     * VIEW: Struk & Pembayaran
     * ------------------------------------------------------------------- */

    function itemRowHtml(services, selected, qty) {
        var options = services.map(function (s) {
            return '<option value="' + h(s.id) + '" data-price="' + s.price + '"' +
                (s.id === selected ? ' selected' : '') + '>' +
                h(s.name) + ' — ' + YW.rupiah(s.price) + '</option>';
        }).join('');

        return '<div class="item-row">' +
            '<select name="item_service[]" class="js-service" aria-label="Layanan" required>' + options + '</select>' +
            '<input type="number" name="item_qty[]" class="js-qty" value="' + (parseInt(qty, 10) || 1) + '" min="1" max="99" step="1" inputmode="numeric" aria-label="Jumlah pasang" required>' +
            '<span class="item-subtotal js-subtotal">Rp 0</span>' +
            '<button type="button" class="item-remove js-remove-item" aria-label="Hapus item" title="Hapus item">×</button>' +
            '</div>';
    }

    function renderStruk(opts) {
        opts = opts || {};
        var site = app.site;
        var services = site.services;
        var orders = app.orders;
        var errors = opts.errors || [];
        var form = opts.form || { customer: '', phone: '', method: 'Tunai', paid: '', note: '' };
        var formItems = opts.formItems || null;

        if (!formItems || formItems.length === 0) {
            formItems = [{ service: services.length > 0 ? services[0].id : '', qty: 1 }];
        }

        var today = YW.nowJakarta().slice(0, 10);
        var todayOrders = orders.filter(function (o) { return o.created_at.indexOf(today) === 0; });
        var todayTotal = todayOrders.reduce(function (sum, o) { return sum + (o.total || 0); }, 0);
        var recentOrders = orders.slice(0, 8);

        var html = '<div class="page-intro">' +
            '<p>Buat struk pembayaran untuk pelanggan, lalu cetak atau simpan sebagai PDF. Total dihitung otomatis dari harga layanan.</p>' +
            '<a class="btn btn-soft btn-sm" href="#/struk">' + SVG.plus + ' Struk baru</a></div>' +
            '<div class="struk-grid">';

        /* Form struk */
        html += '<section class="card form-card struk-form-card" id="form-struk"><div class="card-head"><div>' +
            '<h2 class="card-title">Buat struk baru</h2>' +
            '<p class="card-subtitle">Isi data pelanggan dan item cuci sepatu. Nomor struk dibuat otomatis.</p></div>' +
            '<span class="pill pill--info">Pembayaran</span></div>' +
            errorBox('Periksa kembali isian berikut:', errors);

        if (services.length === 0) {
            html += '<div class="empty-state empty-state--sm"><h3>Belum ada layanan</h3>' +
                '<p>Tambahkan layanan dan harga terlebih dahulu di menu <a href="#/layanan">Layanan &amp; Harga</a>.</p></div>';
        } else {
            var itemRows = formItems.map(function (item) {
                return itemRowHtml(services, item.service, item.qty);
            }).join('');

            html += '<form class="form" autocomplete="off" id="strukForm">' +
                '<div class="field-row">' +
                '<div class="field"><label for="customer">Nama pelanggan</label>' +
                '<input type="text" id="customer" value="' + h(form.customer) + '" placeholder="Contoh: Budi Santoso" maxlength="60" required></div>' +
                '<div class="field"><label for="phone">No. WhatsApp pelanggan <span class="optional">(opsional)</span></label>' +
                '<input type="tel" id="phone" value="' + h(form.phone) + '" placeholder="08xxxxxxxxxx" inputmode="tel"></div>' +
                '</div>' +
                '<div class="field"><label>Item cuci sepatu</label>' +
                '<div class="item-head" aria-hidden="true"><span>Layanan</span><span>Qty</span><span>Subtotal</span><span></span></div>' +
                '<div class="item-rows" id="itemRows">' + itemRows + '</div>' +
                '<div class="item-actions"><button type="button" class="btn btn-ghost btn-sm" id="addItem">' + SVG.plus + ' Tambah item</button>' +
                '<span class="hint">Maks. 8 item. Jumlah pasang 1–99.</span></div></div>' +
                '<div class="field-row">' +
                '<div class="field"><label for="method">Metode pembayaran</label><select id="method">' +
                METHODS.map(function (m) {
                    return '<option value="' + h(m) + '"' + (form.method === m ? ' selected' : '') + '>' + h(m) + '</option>';
                }).join('') +
                '</select></div>' +
                '<div class="field"><label for="paid">Uang diterima <span class="optional">(untuk tunai)</span></label>' +
                '<div class="input-prefix"><span class="input-prefix-label">Rp</span>' +
                '<input type="text" id="paid" value="' + h(form.paid) + '" placeholder="Otomatis sesuai total" inputmode="numeric" data-rupiah></div></div>' +
                '</div>' +
                '<div class="field"><label for="note">Catatan <span class="optional">(opsional)</span></label>' +
                '<textarea id="note" rows="2" maxlength="150" placeholder="Contoh: sepatu diambil besok, tambah parfum, dll.">' +
                h(form.note) + '</textarea></div>' +
                '<div class="struk-summary" aria-live="polite">' +
                '<div class="summary-row summary-row--total"><span>Total pembayaran</span><strong id="strukTotal">Rp 0</strong></div>' +
                '<div class="summary-row summary-row--change"><span>Kembalian</span><strong id="strukChange">Rp 0</strong></div>' +
                '<p class="summary-note" id="strukHint">Isi uang diterima untuk menghitung kembalian.</p></div>' +
                '<div class="form-actions"><button type="submit" class="btn btn-primary btn-block" id="strukSubmit">' +
                SVG.receipt + ' Simpan &amp; cetak struk</button></div>' +
                '</form>';
        }
        html += '</section>';

        /* Riwayat struk */
        html += '<section class="card struk-history"><div class="card-head"><div>' +
            '<h2 class="card-title">Struk terakhir</h2>' +
            '<p class="card-subtitle">' + orders.length + ' struk tersimpan · omzet hari ini ' +
            YW.rupiah(todayTotal) + ' (' + todayOrders.length + ' struk).</p></div></div>';

        if (recentOrders.length === 0) {
            html += '<div class="empty-state empty-state--sm"><span class="empty-icon" aria-hidden="true">' +
                '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>' +
                '</span><h3>Belum ada struk</h3>' +
                '<p>Struk yang kamu buat akan muncul di sini dan bisa dicetak ulang kapan saja.</p></div>';
        } else {
            html += '<div class="order-list">' +
                recentOrders.map(function (o) {
                    var url = 'struk-cetak.html?id=' + encodeURIComponent(o.id);
                    return '<div class="order-row"><div class="order-info">' +
                        '<span class="order-id">' + h(o.id) + '</span>' +
                        '<span class="order-customer">' + h(o.customer) + '</span>' +
                        '<span class="order-meta">' + h(YW.tanggalPendek(o.created_at)) + ' · ' + h(o.method) + '</span>' +
                        '</div><div class="order-side">' +
                        '<strong class="order-total">' + YW.rupiah(o.total) + '</strong>' +
                        '<div class="order-actions">' +
                        '<a class="icon-btn" href="' + h(url) + '" title="Cetak ' + h(o.id) + '" aria-label="Cetak struk ' + h(o.id) + '">' + SVG.print + '</a>' +
                        '<button type="button" class="icon-btn icon-btn--danger" data-delete-order="' + h(o.id) + '" title="Hapus ' + h(o.id) + '" aria-label="Hapus struk ' + h(o.id) + '">' + SVG.trash + '</button>' +
                        '</div></div></div>';
                }).join('') + '</div>';
        }
        html += '<div class="struk-tip"><strong>Tips:</strong> gunakan tombol cetak di halaman struk untuk mencetak ' +
            'ke printer thermal atau menyimpan sebagai PDF dari dialog print browser.</div></section></div>';

        var root = setView(html);

        /* Hapus struk */
        root.querySelectorAll('[data-delete-order]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-delete-order');
                if (!window.confirm('Hapus struk ' + id + '? Tindakan ini tidak dapat dibatalkan.')) return;
                var remaining = YW.getOrders().filter(function (o) { return o.id !== id; });
                if (remaining.length === app.orders.length) {
                    flash('error', 'Struk tidak ditemukan.');
                } else if (YW.saveOrders(remaining)) {
                    flash('success', 'Struk berhasil dihapus.');
                } else {
                    flash('error', 'Struk gagal dihapus karena data tidak dapat disimpan.');
                }
                navigate('#/struk');
            });
        });

        if (services.length === 0) return;

        /* Interaksi form struk */
        var strukForm = root.querySelector('#strukForm');
        var itemRows = root.querySelector('#itemRows');
        var addItemBtn = root.querySelector('#addItem');
        var methodSelect = root.querySelector('#method');
        var paidInput = root.querySelector('#paid');
        var totalEl = root.querySelector('#strukTotal');
        var changeEl = root.querySelector('#strukChange');
        var hintEl = root.querySelector('#strukHint');

        function strukNumber(value) {
            var digits = String(value || '').replace(/\D+/g, '');
            return digits ? Number(digits) : 0;
        }

        function updateAddButton() {
            var full = itemRows.querySelectorAll('.item-row').length >= MAX_ITEMS;
            addItemBtn.disabled = full;
            addItemBtn.setAttribute('aria-disabled', full ? 'true' : 'false');
        }

        function recalcStruk() {
            var total = 0;
            itemRows.querySelectorAll('.item-row').forEach(function (row) {
                var select = row.querySelector('.js-service');
                var qtyInput = row.querySelector('.js-qty');
                var subEl = row.querySelector('.js-subtotal');
                var price = 0;

                if (select && select.selectedOptions[0]) {
                    price = Number(select.selectedOptions[0].getAttribute('data-price') || 0);
                }
                var qty = parseInt(qtyInput && qtyInput.value, 10);
                if (isNaN(qty) || qty < 0) qty = 0;

                var sub = price * qty;
                total += sub;
                if (subEl) subEl.textContent = YW.rupiah(sub);
            });

            totalEl.textContent = YW.rupiah(total);

            var isCash = !methodSelect || methodSelect.value === 'Tunai';
            if (!isCash && methodSelect && paidInput) {
                paidInput.value = total ? total.toLocaleString('id-ID') : '';
                paidInput.dataset.auto = '1';
            }

            var paid = strukNumber(paidInput && paidInput.value);
            var change = paid - total;
            changeEl.textContent = YW.rupiah(isCash ? (change > 0 ? change : 0) : 0);
            changeEl.classList.toggle('is-negative', isCash && paid > 0 && change < 0);

            if (!isCash) {
                hintEl.textContent = 'Pembayaran non-tunai dianggap pas sesuai total.';
            } else if (paid === 0) {
                hintEl.textContent = 'Isi uang diterima untuk menghitung kembalian.';
            } else if (change < 0) {
                hintEl.textContent = 'Uang diterima kurang ' + YW.rupiah(Math.abs(change)) + '.';
            } else {
                hintEl.textContent = 'Kembalian untuk pelanggan: ' + YW.rupiah(change) + '.';
            }
        }

        bindRupiahInputs(root);

        itemRows.addEventListener('input', function (e) {
            if (e.target.classList.contains('js-qty')) {
                var val = parseInt(e.target.value, 10);
                if (!isNaN(val) && val > 99) e.target.value = '99';
                recalcStruk();
            }
        });

        itemRows.addEventListener('change', function (e) {
            if (e.target.classList.contains('js-service')) recalcStruk();
        });

        addItemBtn.addEventListener('click', function () {
            var rows = itemRows.querySelectorAll('.item-row');
            if (rows.length >= MAX_ITEMS) return;

            var holder = document.createElement('div');
            holder.innerHTML = itemRowHtml(services, services[0].id, 1);
            var clone = holder.firstElementChild;
            itemRows.appendChild(clone);
            updateAddButton();
            recalcStruk();
            var select = clone.querySelector('.js-service');
            if (select) select.focus();
        });

        itemRows.addEventListener('click', function (e) {
            var removeBtn = e.target.closest('.js-remove-item');
            if (!removeBtn) return;

            var row = removeBtn.closest('.item-row');
            if (!row) return;

            var rows = itemRows.querySelectorAll('.item-row');
            if (rows.length <= 1) {
                var qty = row.querySelector('.js-qty');
                if (qty) qty.value = '1';
            } else {
                row.remove();
            }
            updateAddButton();
            recalcStruk();
        });

        if (methodSelect) methodSelect.addEventListener('change', recalcStruk);

        if (paidInput) {
            paidInput.addEventListener('input', function () {
                if (paidInput.dataset.auto === '1') delete paidInput.dataset.auto;
                recalcStruk();
            });
        }

        updateAddButton();
        recalcStruk();

        /* Submit struk */
        strukForm.addEventListener('submit', function (e) {
            e.preventDefault();

            var customer = root.querySelector('#customer').value.trim();
            var phoneRaw = root.querySelector('#phone').value.trim();
            var method = root.querySelector('#method').value;
            var paidRaw = root.querySelector('#paid').value.trim();
            var note = root.querySelector('#note').value.trim();
            var errs = [];

            var serviceMap = {};
            services.forEach(function (s) { serviceMap[s.id] = s; });

            var rows = Array.prototype.slice.call(itemRows.querySelectorAll('.item-row'));
            var items = [];
            var postedItems = [];

            rows.forEach(function (row) {
                var serviceId = row.querySelector('.js-service').value;
                var qty = parseInt(row.querySelector('.js-qty').value, 10);
                var safeQty = qty > 0 ? qty : 1;
                postedItems.push({ service: serviceId, qty: safeQty });

                if (!serviceMap[serviceId]) {
                    errs.push('Pilih layanan yang valid untuk setiap item.');
                    return;
                }
                if (isNaN(qty) || qty < 1 || qty > 99) {
                    errs.push('Jumlah pasang setiap item harus antara 1 dan 99.');
                    return;
                }
                items.push({
                    name: serviceMap[serviceId].name,
                    price: serviceMap[serviceId].price,
                    qty: qty
                });
            });

            if (postedItems.length === 0 || items.length === 0) {
                errs.push('Tambahkan minimal satu item cuci sepatu.');
            }
            if (postedItems.length > MAX_ITEMS) {
                errs.push('Maksimal ' + MAX_ITEMS + ' item per struk.');
            }
            if (len(customer) < 2 || len(customer) > 60) {
                errs.push('Nama pelanggan harus 2–60 karakter.');
            }

            var phone = '';
            if (phoneRaw !== '') {
                phone = YW.normalizeWhatsapp(phoneRaw);
                if (!YW.isValidWhatsapp(phone)) {
                    errs.push('Nomor WhatsApp pelanggan tidak valid. Gunakan format 08xx... atau 628xx....');
                }
            }

            if (METHODS.indexOf(method) < 0) errs.push('Metode pembayaran tidak dikenal.');
            if (len(note) > 150) errs.push('Catatan maksimal 150 karakter.');

            var total = items.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
            var paidDigits = paidRaw.replace(/\D+/g, '');
            var paid = paidDigits === '' ? total : parseInt(paidDigits, 10);
            if (paid < total) {
                errs.push('Uang diterima tidak boleh kurang dari total pembayaran (' + YW.rupiah(total) + ').');
            }

            if (errs.length > 0) {
                renderStruk({
                    errors: errs,
                    form: { customer: customer, phone: phoneRaw, method: method, paid: paidRaw, note: note },
                    formItems: postedItems
                });
                return;
            }

            var latestOrders = YW.getOrders();
            var order = {
                id: YW.nextOrderId(latestOrders),
                created_at: YW.nowJakarta(),
                customer: customer,
                phone: phone,
                items: items,
                total: total,
                method: method,
                paid: paid,
                change: paid - total,
                note: note,
                cashier: YW.currentAdminName()
            };

            latestOrders.push(order);
            if (YW.saveOrders(latestOrders)) {
                flash('success', 'Struk ' + order.id + ' berhasil dibuat.');
                window.location.href = 'struk-cetak.html?id=' + encodeURIComponent(order.id) + '&baru=1';
                return;
            }

            errs.push('Struk gagal disimpan. Penyimpanan browser mungkin penuh atau diblokir.');
            renderStruk({
                errors: errs,
                form: { customer: customer, phone: phoneRaw, method: method, paid: paidRaw, note: note },
                formItems: postedItems
            });
        });
    }

    /* ----------------------------------------------------------------------
     * VIEW: Pengaturan
     * ------------------------------------------------------------------- */

    function renderPengaturan(opts) {
        opts = opts || {};
        var site = app.site;
        var admin = YW.getAdmin();
        var identityErrors = opts.identityErrors || [];
        var logoErrors = opts.logoErrors || [];
        var accountErrors = opts.accountErrors || [];
        var identity = opts.identity || {
            brand: site.brand,
            subtitle: site.subtitle,
            whatsapp: site.whatsapp
        };
        var account = opts.account || { username: admin.username };

        var isDefaultPw = YW.isDefaultPassword(admin);
        var logoUrl = YW.resolveLogo(site.logo, '../');
        var hasCustomLogo = site.logo !== YW.DEFAULT_LOGO;

        var html = '<div class="page-intro">' +
            '<p>Perbarui identitas toko, nomor WhatsApp, logo, dan keamanan akun admin.</p>' +
            '<a class="btn btn-soft btn-sm" href="../index.html" target="_blank" rel="noopener">' +
            SVG.external + ' Lihat website</a></div>' +
            '<div class="settings-grid">';

        /* Identitas toko */
        html += '<section class="card card--wide"><div class="card-head"><div>' +
            '<h2 class="card-title">Identitas toko</h2>' +
            '<p class="card-subtitle">Nama, tagline, dan kontak WhatsApp yang tampil di website.</p></div></div>' +
            errorBox('Periksa kembali isian berikut:', identityErrors) +
            '<form class="form" autocomplete="off" id="identityForm">' +
            '<div class="field-row">' +
            '<div class="field"><label for="brand">Nama toko</label>' +
            '<input type="text" id="brand" value="' + h(identity.brand) + '" maxlength="40" required>' +
            '<span class="hint">Tampil di logo teks, judul halaman, dan pesan WhatsApp.</span></div>' +
            '<div class="field"><label for="subtitle">Tagline</label>' +
            '<input type="text" id="subtitle" value="' + h(identity.subtitle) + '" maxlength="60" required>' +
            '<span class="hint">Contoh: Cuci Sepatu Pribadi.</span></div></div>' +
            '<div class="field"><label for="whatsapp">Nomor WhatsApp</label>' +
            '<div class="input-prefix"><span class="input-prefix-label" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M20.5 11.6a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.5a8.4 8.4 0 1 1 15.4-4.4z"/></svg></span>' +
            '<input type="tel" id="whatsapp" value="' + h(identity.whatsapp) + '" inputmode="tel" placeholder="08xxxxxxxxxx"></div>' +
            '<span class="hint">Tulis nomor dengan format <code>08xx...</code> atau <code>628xx...</code> (hanya angka). ' +
            'Nomor akan dirapikan otomatis menjadi format <code>62…</code>. Kosongkan jika tombol pesan WhatsApp belum ingin ditampilkan.</span></div>' +
            '<div class="form-actions"><button type="submit" class="btn btn-primary">' + SVG.check + ' Simpan identitas</button></div></form></section>';

        /* Logo toko */
        html += '<section class="card"><div class="card-head"><div>' +
            '<h2 class="card-title">Logo toko</h2>' +
            '<p class="card-subtitle">Tampil di hero, footer, dan panel admin.</p></div></div>' +
            errorBox('Logo belum berhasil diunggah:', logoErrors) +
            '<div class="logo-preview-row">' +
            '<div class="logo-preview logo-preview--lg">' +
            '<img src="' + h(logoUrl) + '" alt="Logo saat ini" id="logoCurrentPreview" width="112" height="112"></div>' +
            '<div class="logo-info"><strong>' + (hasCustomLogo ? 'Logo kustom' : 'Logo bawaan') + '</strong>' +
            '<p>Gunakan gambar persegi (1:1), minimal 200 × 200 piksel, agar tidak terpotong di lingkaran logo.</p></div></div>' +
            '<form class="form" id="logoForm" enctype="multipart/form-data">' +
            '<div class="field"><label for="logo">Ganti logo</label>' +
            '<label class="dropzone dropzone--sm" for="logo" id="logoDropzone">' +
            '<input type="file" id="logo" name="logo" class="dropzone-input" accept="image/jpeg,image/png,image/webp" data-preview-target="logoCurrentPreview" required>' +
            '<span class="dropzone-empty" data-dropzone-empty><strong>Pilih file logo</strong><span>JPG, PNG, atau WebP · maks. 2 MB</span></span>' +
            '<span class="dropzone-change" aria-hidden="true">Ganti logo</span></label></div>' +
            '<div class="form-actions"><button type="submit" class="btn btn-primary btn-sm" id="logoSubmit">Upload logo</button></div></form>';

        if (hasCustomLogo) {
            html += '<form class="logo-reset-form" id="logoResetForm">' +
                '<button type="submit" class="text-btn">Kembalikan logo bawaan</button></form>';
        }
        html += '</section>';

        /* Akun admin */
        html += '<section class="card" id="akun"><div class="card-head"><div>' +
            '<h2 class="card-title">Akun admin</h2>' +
            '<p class="card-subtitle">Ubah username atau ganti password login.</p></div>' +
            (isDefaultPw ? '<span class="pill pill--warn">Password bawaan</span>' : '<span class="pill pill--on">Aman</span>') +
            '</div>';

        if (isDefaultPw) {
            html += '<div class="notice notice--warn notice--compact">' +
                '<span class="notice-icon" aria-hidden="true">' +
                '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M12 3l9.5 16.5h-19z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="16.8" r=".6" fill="currentColor"/></svg></span>' +
                '<div class="notice-body"><strong>Masih menggunakan password bawaan.</strong>' +
                '<span>Segera buat password baru minimal 8 karakter.</span></div></div>';
        }

        html += errorBox('Akun belum berhasil disimpan:', accountErrors) +
            '<form class="form" autocomplete="off" id="accountForm">' +
            '<div class="field"><label for="username">Username</label>' +
            '<input type="text" id="username" value="' + h(account.username) + '" maxlength="30" required autocomplete="username">' +
            '<span class="hint">3–30 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.</span></div>' +
            '<div class="field"><label for="current_password">Password saat ini</label>' +
            '<input type="password" id="current_password" autocomplete="current-password" required>' +
            '<span class="hint">Wajib diisi untuk mengonfirmasi perubahan akun.</span></div>' +
            '<div class="field-row">' +
            '<div class="field"><label for="new_password">Password baru <span class="optional">(opsional)</span></label>' +
            '<input type="password" id="new_password" autocomplete="new-password" minlength="8" maxlength="72" placeholder="Minimal 8 karakter"></div>' +
            '<div class="field"><label for="confirm_password">Ulangi password baru</label>' +
            '<input type="password" id="confirm_password" autocomplete="new-password" minlength="8" maxlength="72" placeholder="Ketik ulang password baru"></div>' +
            '</div><span class="hint hint--block">Kosongkan kolom password baru jika hanya ingin mengganti username.</span>' +
            '<div class="form-actions"><button type="submit" class="btn btn-primary">' + SVG.check + ' Simpan akun</button></div></form></section>';

        /* Cadangan data (karena data tersimpan di browser) */
        html += '<section class="card card--wide"><div class="card-head"><div>' +
            '<h2 class="card-title">Cadangan data</h2>' +
            '<p class="card-subtitle">Seluruh data (situs, struk, akun, dan foto) tersimpan di browser ini. ' +
            'Ekspor berkala agar data aman bila cache browser dibersihkan atau pindah perangkat.</p></div></div>' +
            '<div class="form-actions">' +
            '<button type="button" class="btn btn-primary" id="exportBtn">Ekspor data (JSON)</button>' +
            '<label class="btn btn-soft" for="importFile">Impor data</label>' +
            '<input type="file" id="importFile" accept="application/json,.json" hidden>' +
            '</div>' +
            '<p class="hint hint--block">Impor akan mengganti seluruh data di browser ini dengan isi berkas cadangan.</p>' +
            '</section>';

        html += '</div>';

        var root = setView(html);
        bindDropzones(root);

        /* Identitas toko */
        root.querySelector('#identityForm').addEventListener('submit', function (e) {
            e.preventDefault();
            var brand = root.querySelector('#brand').value.trim();
            var subtitle = root.querySelector('#subtitle').value.trim();
            var whatsappRaw = root.querySelector('#whatsapp').value.trim();
            var errs = [];

            if (len(brand) < 2 || len(brand) > 40) errs.push('Nama toko harus 2–40 karakter.');
            if (len(subtitle) < 2 || len(subtitle) > 60) errs.push('Tagline harus 2–60 karakter.');

            var waNormalized = YW.normalizeWhatsapp(whatsappRaw);
            if (whatsappRaw !== '' && !YW.isValidWhatsapp(waNormalized)) {
                errs.push('Nomor WhatsApp tidak valid. Gunakan format 08xx... atau 628xx... (hanya angka).');
            }

            if (errs.length > 0) {
                renderPengaturan({
                    identityErrors: errs,
                    identity: { brand: brand, subtitle: subtitle, whatsapp: whatsappRaw }
                });
                return;
            }

            var latest = YW.getSite();
            latest.brand = brand;
            latest.subtitle = subtitle;
            latest.whatsapp = waNormalized;
            if (YW.saveSite(latest)) {
                flash('success', 'Identitas toko berhasil diperbarui.');
                navigate('#/pengaturan');
            } else {
                renderPengaturan({
                    identityErrors: ['Pengaturan gagal disimpan. Penyimpanan browser mungkin penuh atau diblokir.'],
                    identity: { brand: brand, subtitle: subtitle, whatsapp: whatsappRaw }
                });
            }
        });

        /* Logo */
        root.querySelector('#logoForm').addEventListener('submit', function (e) {
            e.preventDefault();
            var input = root.querySelector('#logo');
            var file = input.files && input.files[0];
            var errs = [];

            if (!file) {
                errs.push('Pilih file logo yang ingin diunggah.');
            } else {
                if (!imageExt(file)) errs.push('Format logo tidak didukung. Gunakan JPG, PNG, atau WebP.');
                if (file.size <= 0) errs.push('Pilih file logo yang ingin diunggah.');
                else if (file.size > 2 * 1024 * 1024) errs.push('Ukuran logo maksimal 2 MB.');
            }

            if (errs.length > 0) {
                renderPengaturan({ logoErrors: errs });
                return;
            }

            var ext = imageExt(file);
            var submitBtn = root.querySelector('#logoSubmit');
            if (submitBtn) submitBtn.disabled = true;

            canDecodeImage(file).then(function (ok) {
                if (!ok) {
                    renderPengaturan({ logoErrors: ['File bukan gambar yang valid. Gunakan JPG, PNG, atau WebP.'] });
                    return;
                }
                var newName = 'logo-' + fileStamp() + '-' + YW.randomHex(3) + '.' + ext;
                return YW.addImage(newName, file).then(function () {
                    var latest = YW.getSite();
                    var oldLogo = latest.logo;
                    latest.logo = 'assets/img/' + newName;
                    if (!YW.saveSite(latest)) {
                        return YW.removeImage(newName).then(function () {
                            renderPengaturan({
                                logoErrors: ['Pengaturan logo gagal disimpan. Penyimpanan browser mungkin penuh.']
                            });
                        });
                    }
                    if (oldLogo.indexOf('assets/img/logo-') === 0) {
                        return YW.removeImage(YW.fileBaseName(oldLogo)).then(function () {
                            flash('success', 'Logo toko berhasil diperbarui.');
                            navigate('#/pengaturan');
                        });
                    }
                    flash('success', 'Logo toko berhasil diperbarui.');
                    navigate('#/pengaturan');
                });
            }).catch(function () {
                renderPengaturan({ logoErrors: ['Logo gagal disimpan ke penyimpanan browser.'] });
            });
        });

        var resetForm = root.querySelector('#logoResetForm');
        if (resetForm) {
            resetForm.addEventListener('submit', function (e) {
                e.preventDefault();
                if (!window.confirm('Kembalikan logo ke tampilan bawaan?')) return;

                var latest = YW.getSite();
                var oldLogo = latest.logo;
                latest.logo = YW.DEFAULT_LOGO;
                if (!YW.saveSite(latest)) {
                    flash('error', 'Logo gagal dikembalikan.');
                    navigate('#/pengaturan');
                    return;
                }
                var done = function () {
                    flash('success', 'Logo dikembalikan ke logo bawaan.');
                    navigate('#/pengaturan');
                };
                if (oldLogo.indexOf('assets/img/logo-') === 0) {
                    YW.removeImage(YW.fileBaseName(oldLogo)).then(done, done);
                } else {
                    done();
                }
            });
        }

        /* Akun admin */
        root.querySelector('#accountForm').addEventListener('submit', function (e) {
            e.preventDefault();
            var username = root.querySelector('#username').value.trim();
            var currentPassword = root.querySelector('#current_password').value;
            var newPassword = root.querySelector('#new_password').value;
            var confirmPassword = root.querySelector('#confirm_password').value;
            var errs = [];

            if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) {
                errs.push('Username harus 3–30 karakter dan hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.');
            }
            if (currentPassword === '') {
                errs.push('Masukkan password saat ini untuk menyimpan perubahan akun.');
            } else if (!YW.verifyPassword(currentPassword, admin.password_hash)) {
                errs.push('Password saat ini salah.');
            }

            if (newPassword !== '') {
                if (len(newPassword) < 8) errs.push('Password baru minimal 8 karakter.');
                else if (len(newPassword) > 72) errs.push('Password baru maksimal 72 karakter.');
                if (newPassword !== confirmPassword) errs.push('Konfirmasi password baru tidak sama.');
                if (YW.verifyPassword(newPassword, admin.password_hash)) {
                    errs.push('Password baru tidak boleh sama dengan password saat ini.');
                }
            }

            if (errs.length > 0) {
                renderPengaturan({ accountErrors: errs, account: { username: username } });
                return;
            }

            var updated = {
                username: username,
                password_hash: admin.password_hash
            };
            var passwordChanged = false;
            if (newPassword !== '') {
                try {
                    updated.password_hash = YW.hashPassword(newPassword);
                } catch (err) {
                    renderPengaturan({
                        accountErrors: ['Gagal memproses password baru. Muat ulang halaman lalu coba lagi.'],
                        account: { username: username }
                    });
                    return;
                }
                passwordChanged = true;
            }

            if (YW.saveAdmin(updated)) {
                try {
                    sessionStorage.setItem('yanshoes.session.v1', JSON.stringify({
                        user: updated.username,
                        lastActivity: Date.now()
                    }));
                } catch (err) { /* abaikan */ }
                flash('success', passwordChanged
                    ? 'Username dan password admin berhasil diperbarui.'
                    : 'Username admin berhasil diperbarui.');
                navigate('#/pengaturan');
            } else {
                renderPengaturan({
                    accountErrors: ['Akun admin gagal disimpan. Penyimpanan browser mungkin diblokir.'],
                    account: { username: username }
                });
            }
        });

        /* Cadangan data */
        root.querySelector('#exportBtn').addEventListener('click', function () {
            var btn = this;
            btn.disabled = true;
            YW.exportData().then(function (data) {
                var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                var url = URL.createObjectURL(blob);
                var a = document.createElement('a');
                a.href = url;
                a.download = 'yanshoes-wash-backup-' + YW.nowJakarta().slice(0, 10).replace(/-/g, '') + '.json';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
                flash('success', 'Cadangan data berhasil diekspor.');
            }).catch(function () {
                flash('error', 'Gagal mengekspor data.');
            }).then(function () {
                btn.disabled = false;
            });
        });

        root.querySelector('#importFile').addEventListener('change', function () {
            var input = this;
            var file = input.files && input.files[0];
            if (!file) return;

            if (!window.confirm('Impor cadangan ini? Seluruh data di browser akan diganti.')) {
                input.value = '';
                return;
            }

            var reader = new FileReader();
            reader.onload = function () {
                var payload;
                try {
                    payload = JSON.parse(String(reader.result || ''));
                } catch (err) {
                    flash('error', 'Berkas cadangan tidak valid (bukan JSON).');
                    navigate('#/pengaturan');
                    return;
                }
                YW.importData(payload).then(function () {
                    flash('success', 'Data berhasil diimpor. Memuat ulang…');
                    window.location.reload();
                }).catch(function (err) {
                    flash('error', 'Impor gagal: ' + (err && err.message ? err.message : 'berkas tidak valid.'));
                    navigate('#/pengaturan');
                });
            };
            reader.onerror = function () {
                flash('error', 'Berkas cadangan gagal dibaca.');
                navigate('#/pengaturan');
            };
            reader.readAsText(file);
        });

        /* Fokus ke bagian akun bila diminta (#/pengaturan?fokus=akun) */
        if (opts.scrollToAkun) {
            var akun = root.querySelector('#akun');
            if (akun && akun.scrollIntoView) akun.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    /* ----------------------------------------------------------------------
     * Mulai
     * ------------------------------------------------------------------- */

    function init() {
        initSidebar();

        var logoutForm = document.getElementById('logoutForm');
        if (logoutForm) {
            logoutForm.addEventListener('submit', function (e) {
                e.preventDefault();
                YW.logout();
                window.location.replace('login.html?logout=1');
            });
        }

        window.addEventListener('hashchange', function () {
            renderRoute();
        });

        YW.init({ dataBase: '../data/' }).then(function () {
            if (!YW.isLoggedIn()) {
                window.location.replace('login.html');
                return;
            }
            renderRoute();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
