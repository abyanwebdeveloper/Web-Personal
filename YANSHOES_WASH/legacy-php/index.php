<?php
/**
 * YANSHOES_WASH – halaman depan.
 * Semua konten (layanan, harga, testimoni, WhatsApp, logo) diatur dari /admin.
 */

declare(strict_types=1);

require __DIR__ . '/includes/app.php';

$site     = load_site();
$brand    = $site['brand'];
$subtitle = $site['subtitle'];
$whatsapp = $site['whatsapp'];
$logo     = $site['logo'];
$services = $site['services'];

// Foto testimoni diambil dari folder assets/img/testimoni (diisi lewat admin).
$testiFoto = testimonial_files();
$testiSlot = max(3, (int) (ceil(count($testiFoto) / 3) * 3));

if (count($services) > 0) {
    $priceList = array_map(
        static fn(array $s): string => $s['name'] . ' ' . rupiah((int) $s['price']),
        $services
    );
    $metaDesc = $brand . ', jasa cuci sepatu pribadi. ' . implode(', ', $priceList) . '.';
} else {
    $metaDesc = $brand . ', jasa cuci sepatu pribadi.';
}

$cssVer = @filemtime(__DIR__ . '/assets/css/style.css') ?: '1';
$jsVer  = @filemtime(__DIR__ . '/assets/js/app.js') ?: '1';
?>
<!DOCTYPE html>
<html lang="id">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= e($brand) ?> – <?= e($subtitle) ?></title>
    <meta name="description" content="<?= e($metaDesc) ?>">
    <meta name="theme-color" content="#0a8f9c">
    <link rel="icon" href="<?= e($logo) ?>">

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link
        href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Figtree:wght@400;500;600&display=swap"
        rel="stylesheet">
    <link rel="stylesheet" href="assets/css/style.css?v=<?= e($cssVer) ?>">
</head>

<body data-brand="<?= e($brand) ?>">

    <header class="topbar">
        <a class="wordmark" href="#atas" aria-label="<?= e($brand) ?>">
            <span class="wordmark-dot" aria-hidden="true"></span>
            <?= e($brand) ?>
        </a>
        <nav class="topbar-nav">
            <a class="topbar-text" href="#testimoni">Testimoni</a>
            <a class="topbar-link" href="#harga">Lihat harga</a>
        </nav>
    </header>

    <main id="atas">

        <!-- HERO -->
        <section class="hero">
            <div class="hero-text">
                <p class="hero-kicker"><?= e($subtitle) ?></p>
                <h1>Sepatu bersih,<br>langkah lebih percaya diri.</h1>
                <p class="hero-lead">
                    Dua pilihan cuci yang jelas dan harga yang terjangkau.
                    Pilih sesuai kondisi sepatumu.
                </p>
                <div class="hero-actions">
                    <a class="btn btn-primary" href="#harga">Lihat harga</a>
                </div>
            </div>

            <div class="hero-visual" id="bubbleField">
                <div class="logo-disc">
                    <img src="<?= e($logo) ?>" alt="Logo <?= e($brand) ?>" width="500" height="500">
                </div>
                <!-- gelembung dibuat oleh JavaScript -->
            </div>
        </section>

        <!-- TESTIMONI -->
        <section class="testi" id="testimoni">
            <div class="testi-head">
                <h2>Testimoni pelanggan</h2>
                <p>Foto sepatu pelanggan setelah dicuci.</p>
            </div>

            <div class="polaroids">
                <?php for ($i = 0; $i < $testiSlot; $i++): ?>
                <?php if (isset($testiFoto[$i])):
                    $fileUrl = 'assets/img/testimoni/' . rawurlencode($testiFoto[$i]);
                    $caption = testimonial_caption($site, $testiFoto[$i]);
                ?>
                <figure class="polaroid has-photo">
                    <button type="button" class="polaroid-btn" data-full="<?= e($fileUrl) ?>"
                        data-caption="<?= e($caption) ?>" aria-label="Perbesar foto testimoni <?= $i + 1 ?>">
                        <img src="<?= e($fileUrl) ?>" alt="Testimoni pelanggan <?= $i + 1 ?>" loading="lazy">
                    </button>
                    <?php if ($caption !== ''): ?><figcaption><?= e($caption) ?></figcaption>
                    <?php endif; ?>
                </figure>
                <?php else: ?>
                <figure class="polaroid is-empty">
                    <div class="polaroid-empty">
                        <svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor"
                            stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <rect x="5" y="12" width="38" height="28" rx="6" />
                            <path d="M17 12l2.5-5h9L31 12" />
                            <circle cx="24" cy="26" r="7" />
                        </svg>
                        <span>Tempat foto testimoni</span>
                    </div>
                    <figcaption>Foto belum diisi</figcaption>
                </figure>
                <?php endif; ?>
                <?php endfor; ?>
            </div>
        </section>

        <!-- HARGA -->
        <section class="pricing" id="harga">
            <div class="pricing-head">
                <h2>Harga cuci sepatu</h2>
                <p>Harga per pasang. Atur jumlah untuk melihat total.</p>
            </div>

            <?php if (count($services) === 0): ?>
            <p class="tags-empty">Belum ada layanan cuci sepatu. Silakan tambahkan layanan melalui admin.</p>
            <?php else: ?>
            <div class="tags">
                <?php foreach ($services as $index => $s): ?>
                <article class="tag tag-<?= e($s['id']) ?><?= $index % 2 === 1 ? ' tag-alt' : '' ?>"
                    data-id="<?= e($s['id']) ?>" data-name="<?= e($s['name']) ?>" data-price="<?= (int) $s['price'] ?>">
                    <div class="tag-string" aria-hidden="true"></div>
                    <div class="tag-body">
                        <span class="tag-hole" aria-hidden="true"></span>
                        <h3><?= e($s['name']) ?></h3>
                        <p class="tag-desc"><?= e($s['desc']) ?></p>

                        <p class="tag-price">
                            <span class="amount"><?= rupiah((int) $s['price']) ?></span>
                            <span class="per">/ pasang</span>
                        </p>

                        <div class="stepper" role="group" aria-label="Jumlah pasang <?= e($s['name']) ?>">
                            <button type="button" class="step-btn" data-step="-1" aria-label="Kurangi jumlah">−</button>
                            <output class="step-val" aria-live="polite">0</output>
                            <button type="button" class="step-btn" data-step="1" aria-label="Tambah jumlah">+</button>
                            <span class="step-label">pasang</span>
                        </div>

                        <p class="subtotal">Subtotal <strong class="subtotal-val">Rp 0</strong></p>
                    </div>
                </article>
                <?php endforeach; ?>
            </div>
            <?php endif; ?>

            <div class="total-bar" id="totalBar">
                <div>
                    <p class="total-label">Total pesanan</p>
                    <p class="total-val" id="totalVal">Rp 0</p>
                </div>
                <p class="total-hint" id="totalHint">Belum ada sepatu dipilih.</p>
                <?php if ($whatsapp !== ''): ?>
                <a class="btn btn-light" id="waBtn" href="#" data-wa="<?= e($whatsapp) ?>" aria-disabled="true">Pesan
                    lewat WhatsApp</a>
                <?php endif; ?>
            </div>
        </section>

    </main>

    <footer class="footer">
        <img src="<?= e($logo) ?>" alt="" width="56" height="56">
        <p><strong><?= e($brand) ?></strong></p>
        <p><?= e($subtitle) ?></p>
        <p class="copy">© <?= date('Y') ?> <?= e($brand) ?> · <a class="footer-admin" href="admin/">Admin</a></p>
    </footer>

    <dialog class="lightbox" id="lightbox">
        <form method="dialog"><button class="lightbox-close" aria-label="Tutup foto">×</button></form>
        <img src="" alt="">
        <p class="lightbox-caption"></p>
    </dialog>

    <script src="assets/js/app.js?v=<?= e($jsVer) ?>"></script>
</body>

</html>