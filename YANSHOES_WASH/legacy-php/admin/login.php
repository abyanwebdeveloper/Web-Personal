<?php
/**
 * Halaman login admin.
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

if (is_admin_logged_in()) {
    redirect('index.php');
}

$site    = load_site();
$errors  = [];
$username = '';
$loggedOut = isset($_GET['logout']);
$lockedUntil = login_locked_until();
$showDefaultHint = is_default_password();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $username = trim((string) ($_POST['username'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');

    if (!verify_csrf()) {
        $errors[] = 'Sesi keamanan sudah berakhir. Muat ulang halaman lalu coba lagi.';
    } elseif ($lockedUntil > time()) {
        $errors[] = 'Terlalu banyak percobaan gagal. Coba lagi dalam ' . ($lockedUntil - time()) . ' detik.';
    } elseif ($username === '' || $password === '') {
        $errors[] = 'Username dan password wajib diisi.';
    } elseif (login_admin($username, $password)) {
        flash('success', 'Selamat datang kembali, ' . $username . '!');
        redirect('index.php');
    } else {
        register_login_failure();
        $lockedUntil = login_locked_until();
        if ($lockedUntil > time()) {
            $errors[] = 'Terlalu banyak percobaan gagal. Akun dikunci sementara selama 60 detik.';
        } else {
            $errors[] = 'Username atau password salah. Silakan coba lagi.';
        }
    }
}

$flashes = take_flashes();
$logoUrl = '../' . ltrim($site['logo'], '/');
?>
<!DOCTYPE html>
<html lang="id">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>Masuk Admin · <?= e($site['brand']) ?></title>
    <link rel="icon" href="<?= e($logoUrl) ?>">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link
        href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap"
        rel="stylesheet">
    <link rel="stylesheet" href="assets/admin.css?v=<?= e(@filemtime(__DIR__ . '/assets/admin.css') ?: '1') ?>">
</head>

<body class="login-body">

    <main class="login-wrap">

        <section class="login-showcase" aria-label="Tentang panel admin">
            <div class="login-bubbles" aria-hidden="true">
                <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
            </div>

            <a class="login-brand" href="../index.php">
                <span class="login-brand-logo">
                    <img src="<?= e($logoUrl) ?>" alt="" width="50" height="50">
                </span>
                <span><?= e($site['brand']) ?></span>
            </a>

            <div class="login-copy">
                <p class="login-kicker">Panel Admin</p>
                <h1>Kelola toko cuci sepatumu dengan mudah.</h1>
                <p class="login-lead">
                    Atur layanan dan harga, unggah foto testimoni, lengkapi kontak WhatsApp,
                    dan perbarui identitas toko dari satu tempat.
                </p>
                <ul class="login-points">
                    <li>
                        <span class="login-point-icon" aria-hidden="true">✓</span>
                        Perubahan langsung tampil di halaman depan
                    </li>
                    <li>
                        <span class="login-point-icon" aria-hidden="true">✓</span>
                        Kelola layanan &amp; harga tanpa mengedit kode
                    </li>
                    <li>
                        <span class="login-point-icon" aria-hidden="true">✓</span>
                        Upload dan hapus foto testimoni pelanggan
                    </li>
                </ul>
            </div>

            <p class="login-showcase-foot">&copy; <?= date('Y') ?> <?= e($site['brand']) ?> · <?= e($site['subtitle']) ?></p>
        </section>

        <section class="login-panel">
            <div class="login-card">

                <div class="login-head">
                    <span class="login-lock" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
                            stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="4" y="10" width="16" height="11" rx="3"/>
                            <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                            <circle cx="12" cy="15.5" r="1.4"/>
                        </svg>
                    </span>
                    <h2>Masuk ke Admin</h2>
                    <p>Gunakan akun admin untuk melanjutkan.</p>
                </div>

                <?php if ($loggedOut): ?>
                <div class="alert alert--success" role="status">Anda telah keluar dari panel admin.</div>
                <?php endif; ?>

                <?php foreach ($flashes as $f):
                    $type = in_array($f['type'] ?? '', ['success', 'error', 'info'], true) ? $f['type'] : 'info';
                ?>
                <div class="alert alert--<?= e($type) ?>" role="<?= $type === 'error' ? 'alert' : 'status' ?>">
                    <?= e($f['message'] ?? '') ?>
                </div>
                <?php endforeach; ?>

                <?php foreach ($errors as $err): ?>
                <div class="alert alert--error" role="alert"><?= e($err) ?></div>
                <?php endforeach; ?>

                <form class="login-form" method="post" action="login.php" novalidate>
                    <?= csrf_field() ?>

                    <div class="field">
                        <label for="username">Username</label>
                        <div class="input-icon">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                                stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <circle cx="12" cy="8" r="4"/>
                                <path d="M4 20c0-3.6 3.6-6 8-6s8 2.4 8 6"/>
                            </svg>
                            <input type="text" id="username" name="username" value="<?= e($username) ?>"
                                placeholder="Masukkan username" autocomplete="username" autofocus required>
                        </div>
                    </div>

                    <div class="field">
                        <label for="password">Password</label>
                        <div class="input-icon input-icon--action">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                                stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <rect x="4" y="10" width="16" height="11" rx="3"/>
                                <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                            </svg>
                            <input type="password" id="password" name="password" placeholder="Masukkan password"
                                autocomplete="current-password" required>
                            <button type="button" class="pw-toggle" data-password-toggle="password"
                                aria-label="Tampilkan password">Lihat</button>
                        </div>
                    </div>

                    <button type="submit" class="btn btn-primary btn-block">
                        Masuk
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                            stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M5 12h14M13 6l6 6-6 6"/>
                        </svg>
                    </button>
                </form>

                <?php if ($showDefaultHint): ?>
                <div class="login-hint">
                    <strong>Masuk pertama kali?</strong>
                    <span>Username <code>admin</code> dan password <code>admin123</code>. Segera ganti password di menu Pengaturan.</span>
                </div>
                <?php endif; ?>

                <a class="login-back" href="../index.php">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M19 12H5M11 18l-6-6 6-6"/>
                    </svg>
                    Kembali ke website
                </a>
            </div>
        </section>
    </main>

    <script src="assets/admin.js?v=<?= e(@filemtime(__DIR__ . '/assets/admin.js') ?: '1') ?>"></script>
</body>

</html>
