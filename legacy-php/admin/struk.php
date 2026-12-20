<?php
/**
 * Buat struk pembayaran cuci sepatu.
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';
require_login();

$site    = load_site();
$orders  = load_orders();
$methods = ['Tunai', 'QRIS', 'Transfer Bank', 'E-Wallet'];
$maxItems = 8;

$errors = [];
$form = [
    'customer' => '',
    'phone'    => '',
    'method'   => 'Tunai',
    'paid'     => '',
    'note'     => '',
];
$formItems = [
    ['service' => $site['services'][0]['id'] ?? '', 'qty' => 1],
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf('struk.php');
    $action = (string) ($_POST['action'] ?? '');

    if ($action === 'delete') {
        $deleteId = trim((string) ($_POST['id'] ?? ''));
        $before   = count($orders);
        $orders   = array_values(array_filter($orders, static fn(array $o): bool => $o['id'] !== $deleteId));

        if (count($orders) < $before) {
            if (save_orders($orders)) {
                flash('success', 'Struk berhasil dihapus.');
            } else {
                flash('error', 'Struk gagal dihapus karena data tidak dapat disimpan.');
            }
        } else {
            flash('error', 'Struk tidak ditemukan.');
        }
        redirect('struk.php');
    }

    if ($action === 'create') {
        $form = [
            'customer' => trim((string) ($_POST['customer'] ?? '')),
            'phone'    => trim((string) ($_POST['phone'] ?? '')),
            'method'   => trim((string) ($_POST['method'] ?? 'Tunai')),
            'paid'     => trim((string) ($_POST['paid'] ?? '')),
            'note'     => trim((string) ($_POST['note'] ?? '')),
        ];

        $serviceMap = [];
        foreach ($site['services'] as $s) {
            $serviceMap[$s['id']] = $s;
        }

        $postedServices = $_POST['item_service'] ?? [];
        $postedQty      = $_POST['item_qty'] ?? [];
        $postedServices = is_array($postedServices) ? $postedServices : [];
        $postedQty      = is_array($postedQty) ? $postedQty : [];

        $formItems = [];
        $items     = [];
        foreach ($postedServices as $i => $serviceId) {
            $serviceId = (string) $serviceId;
            $qty       = (int) ($postedQty[$i] ?? 0);
            $formItems[] = ['service' => $serviceId, 'qty' => $qty > 0 ? $qty : 1];

            if (!isset($serviceMap[$serviceId])) {
                $errors[] = 'Pilih layanan yang valid untuk setiap item.';
                continue;
            }
            if ($qty < 1 || $qty > 99) {
                $errors[] = 'Jumlah pasang setiap item harus antara 1 dan 99.';
                continue;
            }
            $items[] = [
                'name'  => $serviceMap[$serviceId]['name'],
                'price' => (int) $serviceMap[$serviceId]['price'],
                'qty'   => $qty,
            ];
        }

        if (count($formItems) === 0 || count($items) === 0) {
            $errors[] = 'Tambahkan minimal satu item cuci sepatu.';
        }
        if (count($formItems) > $maxItems) {
            $errors[] = 'Maksimal ' . $maxItems . ' item per struk.';
        }
        if (mb_strlen($form['customer']) < 2 || mb_strlen($form['customer']) > 60) {
            $errors[] = 'Nama pelanggan harus 2–60 karakter.';
        }
        if ($form['phone'] !== '') {
            $phone = normalize_whatsapp($form['phone']);
            if (!preg_match('/^62\d{8,13}$/', $phone)) {
                $errors[] = 'Nomor WhatsApp pelanggan tidak valid. Gunakan format 08xx... atau 628xx....';
            }
            $form['phone'] = $phone;
        }
        if (!in_array($form['method'], $methods, true)) {
            $errors[] = 'Metode pembayaran tidak dikenal.';
        }
        if (mb_strlen($form['note']) > 150) {
            $errors[] = 'Catatan maksimal 150 karakter.';
        }

        $total = 0;
        foreach ($items as $item) {
            $total += $item['price'] * $item['qty'];
        }

        $paidDigits = preg_replace('/\D+/', '', $form['paid']) ?? '';
        $paid = $paidDigits === '' ? $total : (int) $paidDigits;
        if ($paid < $total) {
            $errors[] = 'Uang diterima tidak boleh kurang dari total pembayaran (' . rupiah($total) . ').';
        }

        if (count($errors) === 0) {
            $order = [
                'id'         => next_order_id($orders),
                'created_at' => date('Y-m-d H:i:s'),
                'customer'   => $form['customer'],
                'phone'      => $form['phone'],
                'items'      => $items,
                'total'      => $total,
                'method'     => $form['method'],
                'paid'       => $paid,
                'change'     => $paid - $total,
                'note'       => $form['note'],
                'cashier'    => current_admin_name(),
            ];

            $orders[] = $order;
            if (save_orders($orders)) {
                flash('success', 'Struk ' . $order['id'] . ' berhasil dibuat.');
                redirect('struk-cetak.php?id=' . rawurlencode($order['id']) . '&baru=1');
            }
            $errors[] = 'Struk gagal disimpan. Pastikan folder data dapat ditulis oleh server.';
        }
    }
}

if (count($formItems) === 0) {
    $formItems = [['service' => $site['services'][0]['id'] ?? '', 'qty' => 1]];
}

$today       = date('Y-m-d');
$todayOrders = array_filter($orders, static fn(array $o): bool => str_starts_with($o['created_at'], $today));
$todayTotal  = 0;
foreach ($todayOrders as $o) {
    $todayTotal += (int) $o['total'];
}
$recentOrders = array_slice($orders, 0, 8);

$pageTitle   = 'Struk & Pembayaran';
$pageEyebrow = 'Transaksi';
$activeNav   = 'struk';

require __DIR__ . '/partials/header.php';
?>

<div class="page-intro">
    <p>Buat struk pembayaran untuk pelanggan, lalu cetak atau simpan sebagai PDF. Total dihitung otomatis dari harga layanan.</p>
    <a class="btn btn-soft btn-sm" href="#form-struk">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2"
            stroke-linecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14"/>
        </svg>
        Struk baru
    </a>
</div>

<div class="struk-grid">

    <section class="card form-card struk-form-card" id="form-struk">
        <div class="card-head">
            <div>
                <h2 class="card-title">Buat struk baru</h2>
                <p class="card-subtitle">Isi data pelanggan dan item cuci sepatu. Nomor struk dibuat otomatis.</p>
            </div>
            <span class="pill pill--info">Pembayaran</span>
        </div>

        <?php if (count($errors) > 0): ?>
        <div class="form-errors" role="alert">
            <strong>Periksa kembali isian berikut:</strong>
            <ul>
                <?php foreach ($errors as $err): ?>
                <li><?= e($err) ?></li>
                <?php endforeach; ?>
            </ul>
        </div>
        <?php endif; ?>

        <?php if (count($site['services']) === 0): ?>
        <div class="empty-state empty-state--sm">
            <h3>Belum ada layanan</h3>
            <p>Tambahkan layanan dan harga terlebih dahulu di menu <a href="layanan.php">Layanan &amp; Harga</a>.</p>
        </div>
        <?php else: ?>

        <form method="post" action="struk.php" class="form" autocomplete="off" id="strukForm">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="create">

            <div class="field-row">
                <div class="field">
                    <label for="customer">Nama pelanggan</label>
                    <input type="text" id="customer" name="customer" value="<?= e($form['customer']) ?>"
                        placeholder="Contoh: Budi Santoso" maxlength="60" required>
                </div>
                <div class="field">
                    <label for="phone">No. WhatsApp pelanggan <span class="optional">(opsional)</span></label>
                    <input type="tel" id="phone" name="phone" value="<?= e($form['phone']) ?>"
                        placeholder="08xxxxxxxxxx" inputmode="tel">
                </div>
            </div>

            <div class="field">
                <label>Item cuci sepatu</label>
                <div class="item-head" aria-hidden="true">
                    <span>Layanan</span>
                    <span>Qty</span>
                    <span>Subtotal</span>
                    <span></span>
                </div>
                <div class="item-rows" id="itemRows">
                    <?php foreach ($formItems as $fi): ?>
                    <div class="item-row">
                        <select name="item_service[]" class="js-service" aria-label="Layanan" required>
                            <?php foreach ($site['services'] as $s): ?>
                            <option value="<?= e($s['id']) ?>" data-price="<?= (int) $s['price'] ?>"
                                <?= $fi['service'] === $s['id'] ? 'selected' : '' ?>>
                                <?= e($s['name']) ?> — <?= rupiah((int) $s['price']) ?>
                            </option>
                            <?php endforeach; ?>
                        </select>
                        <input type="number" name="item_qty[]" class="js-qty" value="<?= (int) $fi['qty'] ?>"
                            min="1" max="99" step="1" inputmode="numeric" aria-label="Jumlah pasang" required>
                        <span class="item-subtotal js-subtotal">Rp 0</span>
                        <button type="button" class="item-remove js-remove-item" aria-label="Hapus item" title="Hapus item">×</button>
                    </div>
                    <?php endforeach; ?>
                </div>
                <div class="item-actions">
                    <button type="button" class="btn btn-ghost btn-sm" id="addItem">
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                            stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                            <path d="M12 5v14M5 12h14"/>
                        </svg>
                        Tambah item
                    </button>
                    <span class="hint">Maks. 8 item. Jumlah pasang 1–99.</span>
                </div>
            </div>

            <div class="field-row">
                <div class="field">
                    <label for="method">Metode pembayaran</label>
                    <select id="method" name="method">
                        <?php foreach ($methods as $m): ?>
                        <option value="<?= e($m) ?>" <?= $form['method'] === $m ? 'selected' : '' ?>><?= e($m) ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div class="field">
                    <label for="paid">Uang diterima <span class="optional">(untuk tunai)</span></label>
                    <div class="input-prefix">
                        <span class="input-prefix-label">Rp</span>
                        <input type="text" id="paid" name="paid" value="<?= e($form['paid']) ?>"
                            placeholder="Otomatis sesuai total" inputmode="numeric" data-rupiah>
                    </div>
                </div>
            </div>

            <div class="field">
                <label for="note">Catatan <span class="optional">(opsional)</span></label>
                <textarea id="note" name="note" rows="2" maxlength="150"
                    placeholder="Contoh: sepatu diambil besok, tambah parfum, dll."><?= e($form['note']) ?></textarea>
            </div>

            <div class="struk-summary" aria-live="polite">
                <div class="summary-row summary-row--total">
                    <span>Total pembayaran</span>
                    <strong id="strukTotal">Rp 0</strong>
                </div>
                <div class="summary-row summary-row--change">
                    <span>Kembalian</span>
                    <strong id="strukChange">Rp 0</strong>
                </div>
                <p class="summary-note" id="strukHint">Isi uang diterima untuk menghitung kembalian.</p>
            </div>

            <div class="form-actions">
                <button type="submit" class="btn btn-primary btn-block">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                        stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/>
                        <path d="M9 8h6M9 12h6"/>
                    </svg>
                    Simpan &amp; cetak struk
                </button>
            </div>
        </form>
        <?php endif; ?>
    </section>

    <section class="card struk-history">
        <div class="card-head">
            <div>
                <h2 class="card-title">Struk terakhir</h2>
                <p class="card-subtitle">
                    <?= count($orders) ?> struk tersimpan · omzet hari ini <?= rupiah($todayTotal) ?>
                    (<?= count($todayOrders) ?> struk).
                </p>
            </div>
        </div>

        <?php if (count($recentOrders) === 0): ?>
        <div class="empty-state empty-state--sm">
            <span class="empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7"
                    stroke-linecap="round" stroke-linejoin="round">
                    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/>
                    <path d="M9 8h6M9 12h6"/>
                </svg>
            </span>
            <h3>Belum ada struk</h3>
            <p>Struk yang kamu buat akan muncul di sini dan bisa dicetak ulang kapan saja.</p>
        </div>
        <?php else: ?>
        <div class="order-list">
            <?php foreach ($recentOrders as $o): ?>
            <div class="order-row">
                <div class="order-info">
                    <span class="order-id"><?= e($o['id']) ?></span>
                    <span class="order-customer"><?= e($o['customer']) ?></span>
                    <span class="order-meta">
                        <?= e(date('d/m/Y H:i', strtotime($o['created_at']))) ?> · <?= e($o['method']) ?>
                    </span>
                </div>
                <div class="order-side">
                    <strong class="order-total"><?= rupiah((int) $o['total']) ?></strong>
                    <div class="order-actions">
                        <a class="icon-btn" href="struk-cetak.php?id=<?= e(rawurlencode($o['id'])) ?>"
                            title="Cetak <?= e($o['id']) ?>" aria-label="Cetak struk <?= e($o['id']) ?>">
                            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                                stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M7 8V3h10v5M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                                <rect x="7" y="14" width="10" height="7" rx="1"/>
                            </svg>
                        </a>
                        <form method="post" action="struk.php"
                            data-confirm="Hapus struk <?= e($o['id']) ?>? Tindakan ini tidak dapat dibatalkan.">
                            <?= csrf_field() ?>
                            <input type="hidden" name="action" value="delete">
                            <input type="hidden" name="id" value="<?= e($o['id']) ?>">
                            <button type="submit" class="icon-btn icon-btn--danger"
                                title="Hapus <?= e($o['id']) ?>" aria-label="Hapus struk <?= e($o['id']) ?>">
                                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                                    stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>
                                </svg>
                            </button>
                        </form>
                    </div>
                </div>
            </div>
            <?php endforeach; ?>
        </div>
        <?php endif; ?>

        <div class="struk-tip">
            <strong>Tips:</strong> gunakan tombol cetak di halaman struk untuk mencetak ke printer thermal
            atau menyimpan sebagai PDF dari dialog print browser.
        </div>
    </section>

</div>

<?php require __DIR__ . '/partials/footer.php'; ?>
