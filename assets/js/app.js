/**
 * YANSHOES_WASH – interaksi halaman depan.
 * Semua konten (layanan, harga, testimoni, WhatsApp, logo) dibaca dari
 * penyimpanan lokal yang diisi lewat panel admin.
 */
(function () {
    'use strict';

    var YW = window.YW;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ----------------------------------------------------------------------
     * Render konten dari data situs
     * ------------------------------------------------------------------- */

    function testimonialCaption(site, file) {
        if (Object.prototype.hasOwnProperty.call(site.testimonials, file)) {
            return String(site.testimonials[file] || '');
        }
        var caption = String(file).replace(/\.[^.]+$/, '').replace(/[_\-]+/g, ' ').trim();
        if (caption === '' || /^\d+$/.test(caption) || /^[0-9a-f]{8,}$/i.test(caption)) {
            return '';
        }
        return caption;
    }

    function renderTestimonials(site, photos) {
        var wrap = document.getElementById('polaroids');
        if (!wrap) return;

        var html = '';
        var shown = 0;

        photos.forEach(function (file) {
            var url = YW.imageUrl(file);
            if (!url) return;
            var caption = testimonialCaption(site, file);
            shown++;
            html += '<figure class="polaroid has-photo">' +
                '<button type="button" class="polaroid-btn" data-full="' + YW.escapeHtml(url) + '"' +
                ' data-caption="' + YW.escapeHtml(caption) + '"' +
                ' aria-label="Perbesar foto testimoni ' + shown + '">' +
                '<img src="' + YW.escapeHtml(url) + '" alt="Testimoni pelanggan ' + shown + '" loading="lazy">' +
                '</button>' +
                (caption !== '' ? '<figcaption>' + YW.escapeHtml(caption) + '</figcaption>' : '') +
                '</figure>';
        });

        wrap.innerHTML = html;

        // Sembunyikan bagian testimoni bila belum ada foto agar halaman tetap rapi.
        var hasPhotos = shown > 0;
        var section = document.getElementById('testimoni');
        if (section) section.hidden = !hasPhotos;
        document.querySelectorAll('[data-testi-link]').forEach(function (link) {
            link.hidden = !hasPhotos;
        });
    }

    function renderServices(services) {
        var body = document.getElementById('pricingBody');
        if (!body) return;

        if (services.length === 0) {
            body.innerHTML = '<p class="tags-empty">Belum ada layanan cuci sepatu. ' +
                'Silakan tambahkan layanan melalui admin.</p>';
            return;
        }

        var html = '<div class="tags">';
        services.forEach(function (service, index) {
            var id = YW.escapeHtml(service.id);
            var name = YW.escapeHtml(service.name);
            var desc = YW.escapeHtml(service.desc);
            var price = parseInt(service.price, 10) || 0;

            html += '<article class="tag tag-' + id + (index % 2 === 1 ? ' tag-alt' : '') + '"' +
                ' data-id="' + id + '" data-name="' + name + '" data-price="' + price + '">' +
                '<div class="tag-string" aria-hidden="true"></div>' +
                '<div class="tag-body">' +
                '<span class="tag-hole" aria-hidden="true"></span>' +
                '<h3>' + name + '</h3>' +
                '<p class="tag-desc">' + desc + '</p>' +
                '<p class="tag-price"><span class="amount">' + YW.rupiah(price) + '</span>' +
                '<span class="per">/ pasang</span></p>' +
                '<div class="stepper" role="group" aria-label="Jumlah pasang ' + name + '">' +
                '<button type="button" class="step-btn" data-step="-1" aria-label="Kurangi jumlah">−</button>' +
                '<output class="step-val" aria-live="polite">0</output>' +
                '<button type="button" class="step-btn" data-step="1" aria-label="Tambah jumlah">+</button>' +
                '<span class="step-label">pasang</span>' +
                '</div>' +
                '<p class="subtotal">Subtotal <strong class="subtotal-val">Rp 0</strong></p>' +
                '</div>' +
                '</article>';
        });
        html += '</div>';
        body.innerHTML = html;
    }

    function formatWaNumber(raw) {
        var digits = String(raw || '').replace(/\D+/g, '');
        if (!/^62\d{8,}$/.test(digits)) return raw ? '+' + digits : '';
        var rest = digits.slice(2);
        var parts = [rest.slice(0, 3), rest.slice(3, 7), rest.slice(7)].filter(Boolean);
        return '+62 ' + parts.join('-');
    }

    function renderSite(site, photos) {
        var brand = site.brand;
        var logoUrl = YW.resolveLogo(site.logo, '');
        var metaDesc = document.querySelector('meta[name="description"]');

        document.title = brand + ' – ' + site.subtitle;
        document.body.setAttribute('data-brand', brand);

        var priceList = site.services.map(function (s) {
            return s.name + ' ' + YW.rupiah(s.price);
        });
        var pageDesc = site.services.length > 0
            ? brand + ', jasa cuci sepatu pribadi. ' + priceList.join(', ') + '.'
            : brand + ', jasa cuci sepatu pribadi dengan harga transparan.';
        if (metaDesc) metaDesc.setAttribute('content', pageDesc);
        document.querySelectorAll('meta[property="og:description"], meta[name="twitter:description"]')
            .forEach(function (m) { m.setAttribute('content', pageDesc); });
        document.querySelectorAll('meta[property="og:title"], meta[name="twitter:title"]')
            .forEach(function (m) { m.setAttribute('content', document.title); });
        YW.setFavicon('favicon', logoUrl, '');

        setText('brandWordmark', brand);
        setText('heroKicker', site.subtitle);
        setText('footerBrand', brand);
        setText('footerSubtitle', site.subtitle);
        setText('footerBrand2', brand);
        setText('footerYear', String(new Date().getFullYear()));

        var navLogo = document.getElementById('navLogo');
        if (navLogo) navLogo.src = logoUrl;
        var heroLogo = document.getElementById('heroLogo');
        if (heroLogo) {
            heroLogo.src = logoUrl;
            heroLogo.alt = 'Logo ' + brand;
        }
        var footerLogo = document.getElementById('footerLogo');
        if (footerLogo) footerLogo.src = logoUrl;

        var wordmark = document.querySelector('.wordmark');
        if (wordmark) wordmark.setAttribute('aria-label', brand);

        var waBtn = document.getElementById('waBtn');
        if (waBtn) {
            if (site.whatsapp !== '') {
                waBtn.hidden = false;
                waBtn.dataset.wa = site.whatsapp;
            } else {
                waBtn.hidden = true;
                waBtn.setAttribute('aria-disabled', 'true');
                waBtn.href = '#';
            }
        }

        // Tautan WhatsApp di hero, CTA, dan footer mengikuti nomor dari admin.
        var waTargets = [
            { id: 'heroWa', text: 'Halo ' + brand + ', saya mau konsultasi cuci sepatu.' },
            { id: 'ctaWa', text: 'Halo ' + brand + ', saya mau tanya layanan cuci sepatu.' },
            { id: 'footerWa', text: 'Halo ' + brand + ', saya mau tanya layanan cuci sepatu.' }
        ];
        waTargets.forEach(function (item) {
            var el = document.getElementById(item.id);
            if (!el) return;
            if (site.whatsapp !== '') {
                el.hidden = false;
                el.href = 'https://wa.me/' + site.whatsapp + '?text=' + encodeURIComponent(item.text);
            } else {
                el.hidden = true;
                el.href = '#';
            }
        });

        var footerNumber = document.getElementById('footerWaNumber');
        if (footerNumber) {
            footerNumber.textContent = site.whatsapp !== '' ? formatWaNumber(site.whatsapp) : '';
            footerNumber.hidden = site.whatsapp === '';
        }

        // Badge harga mulai di hero mengikuti layanan termurah.
        var priceBadge = document.getElementById('priceBadge');
        if (priceBadge) {
            var cheapest = site.services.reduce(function (min, s) {
                return min === null || s.price < min ? s.price : min;
            }, null);
            if (cheapest !== null) {
                setText('priceFrom', YW.rupiah(cheapest));
                priceBadge.hidden = false;
            } else {
                priceBadge.hidden = true;
            }
        }

        updateSchema(brand, site, pageDesc);

        renderTestimonials(site, photos);
        renderServices(site.services);
    }

    function updateSchema(brand, site, description) {
        var el = document.getElementById('siteSchema');
        if (!el) return;
        var data = {
            '@context': 'https://schema.org',
            '@type': 'LocalBusiness',
            name: brand,
            description: description,
            image: site.logo || 'assets/img/logo.jpeg',
            priceRange: 'Rp',
            makesOffer: site.services.map(function (s) {
                return {
                    '@type': 'Offer',
                    itemOffered: { '@type': 'Service', name: s.name, description: s.desc || undefined },
                    price: String(s.price),
                    priceCurrency: 'IDR'
                };
            })
        };
        if (site.whatsapp !== '') data.telephone = '+' + site.whatsapp;
        try {
            el.textContent = JSON.stringify(data);
        } catch (err) { /* abaikan */ }
    }

    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = value;
    }

    /* ----------------------------------------------------------------------
     * Gelembung sabun (klik untuk memecahkan)
     * ------------------------------------------------------------------- */

    function initBubbles() {
        var field = document.getElementById('bubbleField');
        if (!field) return;

        // Posisi gelembung di sekeliling logo (persen dari kotak)
        var spots = [
            [4, 12, 38],
            [14, 4, 22],
            [80, 6, 44],
            [90, 26, 20],
            [92, 62, 34],
            [82, 86, 24],
            [8, 70, 40],
            [2, 50, 18],
            [26, 90, 26],
            [60, 94, 18],
            [70, 0, 18]
        ];

        function makeBubble(spot, index) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'bubble';
            b.setAttribute('aria-label', 'Pecahkan gelembung');
            b.style.left = spot[0] + '%';
            b.style.top = spot[1] + '%';
            b.style.width = spot[2] + 'px';
            b.style.height = spot[2] + 'px';
            b.style.padding = '0';
            b.style.setProperty('--dur', (7 + (index % 5) * 1.3) + 's');
            b.style.setProperty('--delay', (-index * 0.9) + 's');
            b.style.setProperty('--dx', ((index % 2 ? 1 : -1) * (8 + (index % 4) * 4)) + 'px');
            b.style.setProperty('--dy', (-(14 + (index % 3) * 8)) + 'px');

            b.addEventListener('click', function () {
                b.classList.add('pop');
                setTimeout(function () {
                    b.classList.remove('pop');
                }, 2600);
            });
            return b;
        }

        spots.forEach(function (spot, index) {
            field.appendChild(makeBubble(spot, index));
        });
    }

    /* ----------------------------------------------------------------------
     * Kartu harga: stepper jumlah pasang + total otomatis + WhatsApp
     * ------------------------------------------------------------------- */

    function initPricing() {
        var brand = document.body.getAttribute('data-brand') || 'YANSHOES_WASH';
        var tags = Array.prototype.slice.call(document.querySelectorAll('.tag'));
        var totalVal = document.getElementById('totalVal');
        var totalHint = document.getElementById('totalHint');
        var waBtn = document.getElementById('waBtn');

        if (!totalVal || !totalHint) return;

        function recalc() {
            var total = 0;
            var pairs = 0;
            var lines = [];

            tags.forEach(function (tag) {
                var valEl = tag.querySelector('.step-val');
                var qty = parseInt(valEl.textContent, 10) || 0;
                var price = parseInt(tag.dataset.price, 10) || 0;
                var sub = qty * price;

                tag.querySelector('.subtotal-val').textContent = YW.rupiah(sub);
                tag.querySelector('[data-step="-1"]').disabled = qty === 0;
                tag.querySelector('[data-step="1"]').disabled = qty >= 99;

                total += sub;
                pairs += qty;
                if (qty > 0) {
                    lines.push(qty + ' pasang ' + tag.dataset.name + ' (' + YW.rupiah(sub) + ')');
                }
            });

            totalVal.textContent = YW.rupiah(total);
            totalVal.classList.remove('bump');
            void totalVal.offsetWidth; // restart animasi
            totalVal.classList.add('bump');

            totalHint.textContent = pairs === 0 ?
                'Belum ada sepatu dipilih.' :
                pairs + ' pasang sepatu dipilih.';

            if (waBtn && waBtn.dataset.wa) {
                if (pairs === 0) {
                    waBtn.setAttribute('aria-disabled', 'true');
                    waBtn.href = '#';
                } else {
                    var msg = 'Halo ' + brand + ', saya mau cuci sepatu:\n' +
                        lines.join('\n') + '\nTotal: ' + YW.rupiah(total);
                    waBtn.href = 'https://wa.me/' + waBtn.dataset.wa + '?text=' + encodeURIComponent(msg);
                    waBtn.removeAttribute('aria-disabled');
                }
            }
        }

        tags.forEach(function (tag) {
            tag.querySelectorAll('.step-btn').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var out = tag.querySelector('.step-val');
                    var next = (parseInt(out.textContent, 10) || 0) + parseInt(btn.dataset.step, 10);
                    out.textContent = String(Math.max(0, Math.min(99, next)));
                    recalc();
                });
            });
        });

        if (waBtn) {
            waBtn.addEventListener('click', function (e) {
                if (waBtn.getAttribute('aria-disabled') === 'true') e.preventDefault();
            });
        }

        recalc();
        totalVal.classList.remove('bump');
    }

    /* ----------------------------------------------------------------------
     * Kartu harga bergoyang sekali saat terlihat
     * ------------------------------------------------------------------- */

    function initSwing() {
        if (reduceMotion || !('IntersectionObserver' in window)) return;

        var tags = Array.prototype.slice.call(document.querySelectorAll('.tag'));
        if (!tags.length) return;

        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('swing');
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.4 });

        tags.forEach(function (tag) {
            io.observe(tag);
        });
    }

    /* ----------------------------------------------------------------------
     * Lightbox foto testimoni
     * ------------------------------------------------------------------- */

    function initLightbox() {
        var box = document.getElementById('lightbox');
        var triggers = document.querySelectorAll('.polaroid-btn');
        if (!box || !triggers.length || typeof box.showModal !== 'function') return;

        var boxImg = box.querySelector('img');
        var boxCap = box.querySelector('.lightbox-caption');

        triggers.forEach(function (btn) {
            btn.addEventListener('click', function () {
                boxImg.src = btn.dataset.full;
                boxImg.alt = btn.dataset.caption || 'Foto testimoni';
                boxCap.textContent = btn.dataset.caption || '';
                box.showModal();
            });
        });

        box.addEventListener('click', function (e) {
            if (e.target === box) box.close();
        });
    }

    /* ----------------------------------------------------------------------
     * Scroll animation ala ReactBits (SplitText + BlurReveal + Parallax)
     * ------------------------------------------------------------------- */

    function splitTextIntoWords(el, baseDelay, stepMs) {
        if (!el || el.dataset.rbSplitDone === '1') return;
        el.dataset.rbSplitDone = '1';
        el.classList.add('rb-split');

        var wordIndex = 0;
        var nodes = Array.prototype.slice.call(el.childNodes);
        var frag = document.createDocumentFragment();

        nodes.forEach(function (node) {
            if (node.nodeType === 3) {
                var parts = String(node.nodeValue || '').split(/(\s+)/);
                parts.forEach(function (part) {
                    if (!part) return;
                    if (/^\s+$/.test(part)) {
                        frag.appendChild(document.createTextNode(part));
                    } else {
                        var mask = document.createElement('span');
                        mask.className = 'rb-word-mask';
                        var word = document.createElement('span');
                        word.className = 'rb-word';
                        word.textContent = part;
                        word.style.setProperty('--rb-delay', (baseDelay + wordIndex * stepMs) + 'ms');
                        wordIndex++;
                        mask.appendChild(word);
                        frag.appendChild(mask);
                    }
                });
            } else {
                frag.appendChild(node.cloneNode(true));
            }
        });

        el.innerHTML = '';
        el.appendChild(frag);
    }

    function markReveal(el, opts) {
        if (!el) return;
        var cfg = opts || {};
        el.classList.add('rb-reveal');
        if (cfg.delay !== undefined) el.style.setProperty('--rb-delay', cfg.delay + 'ms');
        if (cfg.y !== undefined) el.style.setProperty('--rb-y', cfg.y + 'px');
        if (cfg.scale !== undefined) el.style.setProperty('--rb-scale', String(cfg.scale));
    }

    function initReactBitsScroll() {
        if (reduceMotion || !('IntersectionObserver' in window)) return;

        document.documentElement.classList.add('rb-ready');

        /* 1. Progress bar di topbar */
        var topbar = document.querySelector('.topbar');
        var progressBar = null;
        if (topbar && !topbar.querySelector('.scroll-progress')) {
            progressBar = document.createElement('span');
            progressBar.className = 'scroll-progress';
            progressBar.setAttribute('aria-hidden', 'true');
            topbar.appendChild(progressBar);
        }

        /* 2. Hero SplitText + BlurReveal */
        var heroTargets = [];
        var heroKicker = document.querySelector('.hero-kicker');
        var heroTitle = document.querySelector('.hero h1');
        var heroLead = document.querySelector('.hero-lead');
        var heroActions = document.querySelector('.hero-actions');
        var heroVisual = document.getElementById('bubbleField');

        markReveal(heroKicker, { delay: 40, y: 18, scale: 0.96 });
        if (heroTitle) splitTextIntoWords(heroTitle, 90, 55);
        markReveal(heroLead, { delay: 280, y: 22, scale: 0.98 });
        markReveal(heroActions, { delay: 380, y: 20, scale: 0.96 });

        [heroKicker, heroTitle, heroLead, heroActions, heroVisual].forEach(function (el) {
            if (el) heroTargets.push(el);
        });

        /* 3. Section headings & staggered cards */
        var testiTitle = document.querySelector('.testi-head h2');
        var testiSub = document.querySelector('.testi-head p');
        if (testiTitle) splitTextIntoWords(testiTitle, 0, 60);
        markReveal(testiSub, { delay: 140, y: 20, scale: 0.98 });

        document.querySelectorAll('.polaroid').forEach(function (card, i) {
            markReveal(card, { delay: (i % 3) * 95 + Math.floor(i / 3) * 60, y: 36, scale: 0.94 });
        });

        /* Bagian keunggulan, cara kerja, FAQ, dan CTA */
        document.querySelectorAll('.band-light .section-head, .steps .section-head, .faq .section-head')
            .forEach(function (head) {
                if (head.querySelector('h2')) splitTextIntoWords(head.querySelector('h2'), 0, 55);
                markReveal(head, { delay: 0, y: 24, scale: 0.98 });
            });

        document.querySelectorAll('.feature-card').forEach(function (card, i) {
            markReveal(card, { delay: (i % 4) * 80, y: 30, scale: 0.97 });
        });

        document.querySelectorAll('.step-card').forEach(function (card, i) {
            markReveal(card, { delay: (i % 3) * 90, y: 30, scale: 0.97 });
        });

        document.querySelectorAll('.faq-item').forEach(function (item, i) {
            markReveal(item, { delay: (i % 5) * 60, y: 22, scale: 0.98 });
        });

        var ctaInner = document.querySelector('.cta-inner');
        if (ctaInner) {
            var ctaTitle = ctaInner.querySelector('h2');
            if (ctaTitle) splitTextIntoWords(ctaTitle, 0, 55);
            markReveal(ctaInner, { delay: 40, y: 28, scale: 0.98 });
        }

        var pricingTitle = document.querySelector('.pricing-head h2');
        var pricingSub = document.querySelector('.pricing-head p');
        if (pricingTitle) splitTextIntoWords(pricingTitle, 0, 60);
        markReveal(pricingSub, { delay: 140, y: 20, scale: 0.98 });
        markReveal(document.querySelector('.pricing-head .eyebrow'), { delay: 40, y: 16, scale: 0.96 });

        document.querySelectorAll('.tag').forEach(function (tag, i) {
            markReveal(tag, { delay: (i % 2) * 120, y: 40, scale: 0.95 });
        });

        markReveal(document.querySelector('.tags-empty'), { delay: 100, y: 24, scale: 0.97 });
        markReveal(document.getElementById('totalBar'), { delay: 120, y: 28, scale: 0.97 });
        markReveal(document.querySelector('.footer'), { delay: 80, y: 24, scale: 0.98 });

        /* 4. Trigger hero masuk langsung setelah render */
        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                heroTargets.forEach(function (el) {
                    el.classList.add('is-visible');
                });
            });
        });

        /* 5. IntersectionObserver untuk semua elemen yang direveal saat di-scroll */
        var scrollTargets = document.querySelectorAll('.rb-reveal, .rb-split');

        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });

        scrollTargets.forEach(function (el) {
            io.observe(el);
        });

        /* 6. Scroll-linked progress & subtle hero parallax */
        var ticking = false;
        function updateOnScroll() {
            ticking = false;
            var scrollY = window.scrollY || window.pageYOffset || 0;
            var maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            var progress = Math.min(1, Math.max(0, scrollY / maxScroll));

            if (topbar) topbar.classList.toggle('is-scrolled', scrollY > 12);
            if (progressBar) progressBar.style.setProperty('--scroll-progress', progress.toFixed(4));

            if (heroVisual) {
                var heroProgress = Math.min(1, Math.max(0, scrollY / 520));
                heroVisual.style.setProperty('--rb-logo-parallax', (-heroProgress * 26).toFixed(1) + 'px');
                heroVisual.style.setProperty('--rb-field-parallax', (heroProgress * 14).toFixed(1) + 'px');
            }
        }

        window.addEventListener('scroll', function () {
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(updateOnScroll);
            }
        }, { passive: true });
        updateOnScroll();
    }

    /* ----------------------------------------------------------------------
     * Menu navigasi seluler
     * ------------------------------------------------------------------- */

    function initMobileNav() {
        var toggle = document.getElementById('navToggle');
        var panel = document.getElementById('mobileNav');
        if (!toggle || !panel) return;

        function setOpen(open) {
            panel.classList.toggle('is-open', open);
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            toggle.setAttribute('aria-label', open ? 'Tutup menu navigasi' : 'Buka menu navigasi');
        }

        toggle.addEventListener('click', function () {
            setOpen(!panel.classList.contains('is-open'));
        });

        panel.addEventListener('click', function (e) {
            if (e.target.closest('a')) setOpen(false);
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') setOpen(false);
        });

        window.addEventListener('resize', function () {
            if (window.innerWidth > 960) setOpen(false);
        });
    }

    /* ----------------------------------------------------------------------
     * Mulai
     * ------------------------------------------------------------------- */

    initMobileNav();

    YW.init({ dataBase: 'data/' }).then(function () {
        var site = YW.getSite();
        return YW.listImages().then(function (records) {
            var photos = records
                .map(function (row) { return row.name; })
                .filter(function (name) { return /\.(jpe?g|png|webp)$/i.test(name); });

            renderSite(site, photos);
            initBubbles();
            initPricing();
            initSwing();
            initLightbox();
            initReactBitsScroll();
        });
    }).catch(function () {
        // Tetap tampilkan konten bawaan bila penyimpanan gagal.
        renderSite(YW.normalizeSite(window.YW.DEFAULT_SITE), []);
        initBubbles();
        initPricing();
        initSwing();
        initLightbox();
        initReactBitsScroll();
    });
})();
