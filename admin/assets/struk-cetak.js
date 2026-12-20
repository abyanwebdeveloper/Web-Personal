/**
 * YANSHOES_WASH – halaman cetak struk pembayaran (wajib login admin).
 */
(function () {
    'use strict';

    var YW = window.YW;
    var h = YW.escapeHtml;

    function escapeMultiline(text) {
        return h(text).replace(/\r?\n/g, '<br>');
    }

    function renderReceipt(order, site) {
        var params = new URLSearchParams(window.location.search);
        var isNew = params.has('baru');
        try {
            if (sessionStorage.getItem('yanshoes.printOrderNew.v1') === '1') {
                isNew = true;
                sessionStorage.removeItem('yanshoes.printOrderNew.v1');
            }
        } catch (err) { /* abaikan */ }
        var logoUrl = YW.resolveLogo(site.logo, '../');
        var total = YW.orderTotal(order);
        YW.setFavicon('favicon', logoUrl, '../');

        document.title = 'Struk ' + order.id + ' · ' + site.brand;
        var footBrand = document.getElementById('strukBrandFoot');
        if (footBrand) footBrand.textContent = site.brand;

        var itemsRows = order.items.map(function (item) {
            return '<tr>' +
                '<td>' + h(item.name) + '</td>' +
                '<td class="num">' + (parseInt(item.qty, 10) || 0) + '</td>' +
                '<td class="num">' + YW.rupiah(item.price) + '</td>' +
                '<td class="num">' + YW.rupiah(item.price * item.qty) + '</td>' +
                '</tr>';
        }).join('');

        var html = '';

        if (isNew) {
            html += '<p class="struk-created" role="status">' +
                '<span aria-hidden="true">✓</span> Struk berhasil dibuat. Periksa datanya lalu cetak.</p>';
        }

        html += '<main class="receipt" id="struk">' +
            '<header class="receipt-head">' +
            '<div class="receipt-brand"><span class="receipt-logo">' +
            '<img src="' + h(logoUrl) + '" alt=""></span>' +
            '<div><p class="receipt-brand-name">' + h(site.brand) + '</p>' +
            '<p class="receipt-brand-sub">' + h(site.subtitle) + '</p></div></div>' +
            '<p class="receipt-doc-title">Struk Pembayaran</p>' +
            '<p class="receipt-no">' + h(order.id) + '</p>' +
            '</header>' +
            '<div class="receipt-divider"></div>' +
            '<dl class="receipt-meta">' +
            '<div><dt>Tanggal</dt><dd>' + h(YW.tanggalIndonesia(order.created_at)) + '<br>' +
            h(YW.jamSaja(order.created_at)) + ' WIB</dd></div>' +
            '<div><dt>Pelanggan</dt><dd>' + h(order.customer) + '</dd></div>' +
            (order.phone !== ''
                ? '<div><dt>WhatsApp</dt><dd>+' + h(order.phone) + '</dd></div>'
                : '') +
            '<div><dt>Kasir</dt><dd>' + h(order.cashier) + '</dd></div>' +
            '</dl>' +
            '<div class="receipt-divider"></div>' +
            '<table class="receipt-items">' +
            '<thead><tr><th scope="col">Layanan</th><th scope="col" class="num">Qty</th>' +
            '<th scope="col" class="num">Harga</th><th scope="col" class="num">Subtotal</th></tr></thead>' +
            '<tbody>' + itemsRows + '</tbody>' +
            '</table>' +
            '<div class="receipt-divider"></div>' +
            '<div class="receipt-totals">' +
            '<div class="receipt-total-row"><span>Total</span><strong>' + YW.rupiah(total) + '</strong></div>' +
            '<div class="receipt-pay-row"><span>Metode</span><span>' + h(order.method) + '</span></div>' +
            '<div class="receipt-pay-row"><span>Uang diterima</span><span>' + YW.rupiah(order.paid) + '</span></div>' +
            '<div class="receipt-pay-row receipt-pay-row--change"><span>Kembalian</span><span>' +
            YW.rupiah(order.change) + '</span></div>' +
            '</div>' +
            (order.note !== ''
                ? '<div class="receipt-note"><span>Catatan</span><p>' + escapeMultiline(order.note) + '</p></div>'
                : '') +
            '<span class="receipt-stamp" aria-hidden="true">LUNAS</span>' +
            '<div class="receipt-divider receipt-divider--dashed"></div>' +
            '<footer class="receipt-foot">' +
            '<p class="receipt-thanks">Terima kasih sudah mencuci sepatu di ' + h(site.brand) + '!</p>' +
            '<p class="receipt-tagline">Sepatu bersih, langkah lebih percaya diri.</p>' +
            (site.whatsapp !== ''
                ? '<p class="receipt-wa">WhatsApp: +' + h(site.whatsapp) + '</p>'
                : '') +
            '<p class="receipt-legal">Simpan struk ini sebagai bukti pembayaran yang sah.</p>' +
            '</footer></main>';

        document.getElementById('strukRoot').innerHTML = html;
    }

    document.getElementById('printBtn').addEventListener('click', function () {
        window.print();
    });

    YW.init({ dataBase: '../data/' }).then(function () {
        if (!YW.isLoggedIn()) {
            window.location.replace('login.html?next=' + encodeURIComponent('struk-cetak.html' + window.location.search));
            return;
        }

        var params = new URLSearchParams(window.location.search);
        var id = (params.get('id') || '').trim();
        if (id === '' && window.location.hash) {
            try {
                id = decodeURIComponent(window.location.hash.replace(/^#/, '')).trim();
            } catch (err) {
                id = window.location.hash.replace(/^#/, '').trim();
            }
        }
        if (id === '') {
            try {
                id = (sessionStorage.getItem('yanshoes.printOrderId.v1') || '').trim();
            } catch (err) { /* abaikan */ }
        }
        var order = id !== '' ? YW.findOrder(YW.getOrders(), id) : null;

        if (!order) {
            try {
                sessionStorage.setItem('yanshoes.flash.v1', JSON.stringify([{
                    type: 'error',
                    message: 'Struk tidak ditemukan atau sudah dihapus.'
                }]));
            } catch (err) { /* abaikan */ }
            window.location.replace('index.html#/struk');
            return;
        }

        renderReceipt(order, YW.getSite());
    }).catch(function () {
        window.location.replace('index.html#/struk');
    });
})();
