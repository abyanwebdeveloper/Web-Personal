<?php
/**
 * Dashboard admin.
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';
require_login();

$site        = load_site();
$admin       = load_admin();
$services    = $site['services'];
$testiFiles  = testimonial_files();
$countServ   = count($services);
$countTesti  = count($testiFiles);
$prices      = array_map(static fn(array $s): int => (int) $s['price'], $services);
$minPrice    = $countServ > 0 ? min($prices) : 0;
$maxPrice    = $countServ > 0 ? max($prices) : 0;
$hasWhatsapp = $site['whatsapp'] !== '';
$isDefaultPw = is_default_password($admin);

$pageTitle   = 'Dashboard';
$pageEyebrow = 'Ringkasan toko';
$activeNav   = 'dashboard';

require __DIR__ . '/partials/header.php';
?>

<?php if ($isDefaultPw): ?>
<div class="notice notice--warn">
    <span class="notice-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9"
            stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3l9.5 16.5h-19z"/>
            <path d="M12 9.5v4.5"/>
            <circle cx="12" cy="16.8" r=".6" fill="currentColor"/>
        </svg>
    </span>
    <div class="notice-body">
        <strong>Password admin masih bawaan.</strong>
        <span>Segera ganti password <code>admin123</code> agar panel admin tetap aman.</span>
    </div>
    <a class="btn btn-sm btn-outline" href="pengaturan.php#akun">Ganti password</a>
</div>
<?php endif; ?>

<section class="welcome-card">
    <div class="welcome-text">
        <p class="welcome-kicker">Halo, <?= e($admin['username']) ?>!</p>
        <h2>Semua kebutuhan toko cuci sepatumu ada di sini.</h2>
        <p class="welcome-lead">
            Atur layanan, harga, foto testimoni, kontak WhatsApp, dan buat struk pembayaran pelanggan.
            Setiap perubahan langsung tampil di halaman depan <?= e($site['brand']) ?>.
        </p>
        <div class="welcome-actions">
            <a class="btn btn-primary" href="struk.php#form-struk">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9"
                    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/>
                    <path d="M9 8h6M9 12h6"/>
                </svg>
                Buat struk
            </a>
            <a class="btn btn-soft" href="layanan.php">Kelola layanan</a>
            <a class="btn btn-soft" href="testimoni.php">Upload testimoni</a>
        </div>
    </div>
    <div class="welcome-art" aria-hidden="true">
        <span class="art-bubble art-bubble--1"></span>
        <span class="art-bubble art-bubble--2"></span>
        <span class="art-bubble art-bubble--3"></span>
        <div class="welcome-logo">
            <img src="../<?= e($site['logo']) ?>" alt="" width="150" height="150">
        </div>
    </div>
</section>

<section class="stats-grid" aria-label="Statistik toko">

    <article class="stat-card">
        <div class="stat-head">
            <span class="stat-icon stat-icon--teal" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/>
                    <circle cx="7.5" cy="7.5" r="1.5"/>
                </svg>
            </span>
            <span class="stat-label">Layanan aktif</span>
        </div>
        <strong class="stat-value"><?= $countServ ?></strong>
        <p class="stat-note">
            <?= $countServ > 0 ? 'Harga mulai ' . rupiah($minPrice) . ' per pasang' : 'Belum ada layanan' ?>
        </p>
    </article>

    <article class="stat-card">
        <div class="stat-head">
            <span class="stat-icon stat-icon--sun" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="3"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <path d="M21 15l-5-5L5 21"/>
                </svg>
            </span>
            <span class="stat-label">Foto testimoni</span>
        </div>
        <strong class="stat-value"><?= $countTesti ?></strong>
        <p class="stat-note">
            <?= $countTesti > 0 ? 'Tampil di halaman depan' : 'Belum ada foto diunggah' ?>
        </p>
    </article>

    <article class="stat-card">
        <div class="stat-head">
            <span class="stat-icon stat-icon--green" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20.5 11.6a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.5a8.4 8.4 0 1 1 15.4-4.4z"/>
                    <path d="M9 10.5c.6 2.1 2.4 3.9 4.5 4.5l1.2-1.4-1.8-1-.9.8c-.8-.5-1.4-1.1-1.9-1.9l.8-.9-1-1.8z" fill="currentColor" stroke="none"/>
                </svg>
            </span>
            <span class="stat-label">Tombol WhatsApp</span>
        </div>
        <strong class="stat-value stat-value--status<?= $hasWhatsapp ? ' is-on' : '' ?>">
            <?= $hasWhatsapp ? 'Aktif' : 'Belum diatur' ?>
        </strong>
        <p class="stat-note">
            <?= $hasWhatsapp ? '+' . e($site['whatsapp']) : 'Atur nomor di menu Pengaturan' ?>
        </p>
    </article>

    <article class="stat-card">
        <div class="stat-head">
            <span class="stat-icon stat-icon--ink" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="9"/>
                    <path d="M12 7v5l3 2"/>
                </svg>
            </span>
            <span class="stat-label">Kisaran harga</span>
        </div>
        <strong class="stat-value stat-value--price">
            <?php if ($countServ === 0): ?>
            —
            <?php elseif ($minPrice === $maxPrice): ?>
            <?= rupiah($minPrice) ?>
            <?php else: ?>
            <?= rupiah($minPrice) ?> – <?= rupiah($maxPrice) ?>
            <?php endif; ?>
        </strong>
        <p class="stat-note">Harga per pasang sepatu</p>
    </article>

</section>

<div class="dash-grid">

    <section class="card card--table">
        <div class="card-head">
            <div>
                <h2 class="card-title">Layanan &amp; harga</h2>
                <p class="card-subtitle">Daftar layanan yang tampil di halaman depan.</p>
            </div>
            <a class="link-more" href="layanan.php">Kelola <span aria-hidden="true">→</span></a>
        </div>

        <?php if ($countServ === 0): ?>
        <div class="empty-state empty-state--sm">
            <p>Belum ada layanan. Tambahkan layanan pertamamu agar tampil di halaman depan.</p>
            <a class="btn btn-primary btn-sm" href="layanan.php?new=1">Tambah layanan</a>
        </div>
        <?php else: ?>
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr>
                        <th scope="col">Layanan</th>
                        <th scope="col">Harga</th>
                        <th scope="col"><span class="sr-only">Aksi</span></th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($services as $s): ?>
                    <tr>
                        <td>
                            <div class="table-main"><?= e($s['name']) ?></div>
                            <div class="table-sub"><?= e($s['desc']) ?></div>
                        </td>
                        <td class="table-price"><?= rupiah((int) $s['price']) ?></td>
                        <td class="table-action">
                            <a class="icon-btn" href="layanan.php?edit=<?= e(rawurlencode($s['id'])) ?>"
                                title="Edit <?= e($s['name']) ?>" aria-label="Edit <?= e($s['name']) ?>">
                                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                                    stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3z"/>
                                    <path d="M14.5 7.5l2 2"/>
                                </svg>
                            </a>
                        </td>
                    </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        </div>
        <?php endif; ?>
    </section>

    <div class="dash-side">

        <section class="card">
            <div class="card-head">
                <div>
                    <h2 class="card-title">Testimoni terbaru</h2>
                    <p class="card-subtitle">Foto sepatu pelanggan setelah dicuci.</p>
                </div>
                <a class="link-more" href="testimoni.php">Kelola <span aria-hidden="true">→</span></a>
            </div>

            <?php if ($countTesti === 0): ?>
            <div class="empty-state empty-state--sm">
                <p>Belum ada foto testimoni. Unggah foto pertama untuk ditampilkan di halaman depan.</p>
                <a class="btn btn-primary btn-sm" href="testimoni.php">Upload foto</a>
            </div>
            <?php else: ?>
            <div class="mini-gallery">
                <?php foreach (array_slice($testiFiles, 0, 6) as $file):
                    $caption = testimonial_caption($site, $file);
                ?>
                <figure class="mini-photo">
                    <img src="../assets/img/testimoni/<?= e(rawurlencode($file)) ?>" alt="<?= e($caption !== '' ? $caption : 'Foto testimoni') ?>"
                        loading="lazy">
                    <figcaption><?= e($caption !== '' ? $caption : 'Tanpa caption') ?></figcaption>
                </figure>
                <?php endforeach; ?>
            </div>
            <?php endif; ?>
        </section>

        <section class="card">
            <div class="card-head">
                <div>
                    <h2 class="card-title">Info toko</h2>
                    <p class="card-subtitle">Identitas yang tampil di website.</p>
                </div>
                <a class="link-more" href="pengaturan.php">Ubah <span aria-hidden="true">→</span></a>
            </div>
            <dl class="info-list">
                <div>
                    <dt>Nama toko</dt>
                    <dd><?= e($site['brand']) ?></dd>
                </div>
                <div>
                    <dt>Tagline</dt>
                    <dd><?= e($site['subtitle']) ?></dd>
                </div>
                <div>
                    <dt>WhatsApp</dt>
                    <dd>
                        <?php if ($hasWhatsapp): ?>
                        <span class="pill pill--on">Aktif</span> +<?= e($site['whatsapp']) ?>
                        <?php else: ?>
                        <span class="pill pill--off">Belum diatur</span>
                        <?php endif; ?>
                    </dd>
                </div>
            </dl>
        </section>

    </div>
</div>

<?php require __DIR__ . '/partials/footer.php'; ?>
