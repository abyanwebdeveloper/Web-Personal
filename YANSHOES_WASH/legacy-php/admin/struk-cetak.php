<?php
/**
 * Halaman cetak struk pembayaran.
 * Hanya bisa dibuka oleh admin yang sudah login.
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';
require_login();

$site  = load_site();
$orders = load_orders();
$orderId = trim((string) ($_GET['id'] ?? ''));
$order   = $orderId !== '' ? find_order($orders, $orderId) : null;

if ($order === null) {
    flash('error', 'Struk tidak ditemukan atau sudah dihapus.');
    redirect('struk.php');
}

$isNew   = isset($_GET['baru']);
$total   = order_total($order);
$logoUrl = '../' . ltrim($site['logo'], '/');
$waUrl   = $site['whatsapp'] !== '' ? 'https://wa.me/' . $site['whatsapp'] : '';
$created = strtotime($order['created_at']) ?: time();
?>
<!DOCTYPE html>
<html lang="id">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>Struk <?= e($order['id']) ?> · <?= e($site['brand']) ?></title>
    <link rel="icon" href="<?= e($logoUrl) ?>">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link
        href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
        rel="stylesheet">
    <link rel="stylesheet" href="assets/struk.css?v=<?= e(@filemtime(__DIR__ . '/assets/struk.css') ?: '1') ?>">
</head>

<body class="struk-body">

    <div class="struk-actions">
        <a class="struk-back" href="struk.php">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M19 12H5M11 18l-6-6 6-6"/>
            </svg>
            Kembali ke struk
        </a>
        <div class="struk-action-buttons">
            <a class="struk-btn struk-btn--ghost" href="struk.php#form-struk">Buat struk baru</a>
            <button type="button" class="struk-btn struk-btn--primary" id="printBtn">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9"
                    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M7 8V3h10v5M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                    <rect x="7" y="14" width="10" height="7" rx="1"/>
                </svg>
                Cetak / Simpan PDF
            </button>
        </div>
    </div>

    <?php if ($isNew): ?>
    <p class="struk-created" role="status">
        <span aria-hidden="true">✓</span> Struk berhasil dibuat. Periksa datanya lalu cetak.
    </p>
    <?php endif; ?>

    <main class="receipt" id="struk">

        <header class="receipt-head">
            <div class="receipt-brand">
                <span class="receipt-logo">
                    <img src="<?= e($logoUrl) ?>" alt="">
                </span>
                <div>
                    <p class="receipt-brand-name"><?= e($site['brand']) ?></p>
                    <p class="receipt-brand-sub"><?= e($site['subtitle']) ?></p>
                </div>
            </div>

            <p class="receipt-doc-title">Struk Pembayaran</p>
            <p class="receipt-no"><?= e($order['id']) ?></p>
        </header>

        <div class="receipt-divider"></div>

        <dl class="receipt-meta">
            <div>
                <dt>Tanggal</dt>
                <dd><?= e(tanggal_indonesia($order['created_at'])) ?><br><?= e(date('H:i', $created)) ?> WIB</dd>
            </div>
            <div>
                <dt>Pelanggan</dt>
                <dd><?= e($order['customer']) ?></dd>
            </div>
            <?php if ($order['phone'] !== ''): ?>
            <div>
                <dt>WhatsApp</dt>
                <dd>+<?= e($order['phone']) ?></dd>
            </div>
            <?php endif; ?>
            <div>
                <dt>Kasir</dt>
                <dd><?= e($order['cashier']) ?></dd>
            </div>
        </dl>

        <div class="receipt-divider"></div>

        <table class="receipt-items">
            <thead>
                <tr>
                    <th scope="col">Layanan</th>
                    <th scope="col" class="num">Qty</th>
                    <th scope="col" class="num">Harga</th>
                    <th scope="col" class="num">Subtotal</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($order['items'] as $item): ?>
                <tr>
                    <td><?= e($item['name']) ?></td>
                    <td class="num"><?= (int) $item['qty'] ?></td>
                    <td class="num"><?= rupiah((int) $item['price']) ?></td>
                    <td class="num"><?= rupiah((int) $item['price'] * (int) $item['qty']) ?></td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>

        <div class="receipt-divider"></div>

        <div class="receipt-totals">
            <div class="receipt-total-row">
                <span>Total</span>
                <strong><?= rupiah($total) ?></strong>
            </div>
            <div class="receipt-pay-row">
                <span>Metode</span>
                <span><?= e($order['method']) ?></span>
            </div>
            <div class="receipt-pay-row">
                <span>Uang diterima</span>
                <span><?= rupiah((int) $order['paid']) ?></span>
            </div>
            <div class="receipt-pay-row receipt-pay-row--change">
                <span>Kembalian</span>
                <span><?= rupiah((int) $order['change']) ?></span>
            </div>
        </div>

        <?php if ($order['note'] !== ''): ?>
        <div class="receipt-note">
            <span>Catatan</span>
            <p><?= nl2br(e($order['note'])) ?></p>
        </div>
        <?php endif; ?>

        <span class="receipt-stamp" aria-hidden="true">LUNAS</span>

        <div class="receipt-divider receipt-divider--dashed"></div>

        <footer class="receipt-foot">
            <p class="receipt-thanks">Terima kasih sudah mencuci sepatu di <?= e($site['brand']) ?>!</p>
            <p class="receipt-tagline">Sepatu bersih, langkah lebih percaya diri.</p>
            <?php if ($waUrl !== ''): ?>
            <p class="receipt-wa">WhatsApp: +<?= e($site['whatsapp']) ?></p>
            <?php endif; ?>
            <p class="receipt-legal">Simpan struk ini sebagai bukti pembayaran yang sah.</p>
        </footer>

    </main>

    <p class="struk-foot-note">Struk ini dibuat otomatis oleh panel admin <?= e($site['brand']) ?>.</p>

    <script>
    document.getElementById('printBtn').addEventListener('click', function () {
        window.print();
    });
    </script>
</body>

</html>
